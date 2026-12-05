#!/usr/bin/env bash
# 盒内可用性探针：只依赖 curl + awk，不依赖 node / python / bc。
# 测三项：
#   1) 首页 TTFB（多次采样取中位数，单位 ms；中位 > 1200ms 判失败）
#   2) 静态资源 content-encoding（是否为 gzip / br；非 gzip/br 判失败）
#   3) CDN 命中头（cf-cache-status 或 x-cache；没有就明确 N/A，不计失败）
#   4) TTFB 趋势告警（含本次样本≥5 且本次中位 > 最近 20 次中位 ×1.5；只告警，不改退出码）
#   5) 历史趋势轮转：超过 1000 条数据只保留最近 1000 条（表头保留），并打印 ROTATED
#
# 退出码：0 = PROBE OK；1 = 有 PROBE_WARN。
# 用法：
#   bash tools/box-probe.sh
#   BASE_URL=https://example.com SAMPLES=7 bash tools/box-probe.sh
#   bash tools/box-probe.sh https://example.com
#   bash tools/box-probe.sh --history    # 读最近 20 条趋势，不追加新记录
#   bash tools/box-probe.sh --once       # 预热 2 次丢弃 + 连测 3 次 TTFB 取中位，并读 /VERSION
#
# 注意：拿不到的值一律输出 N/A 或 ERR，不补数、不猜测。

set -u

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT_DIR=$(dirname "$SCRIPT_DIR")
HISTORY_FILE="${PROBE_HISTORY_FILE:-$ROOT_DIR/logs/probe-history.tsv}"

# 部署前后轻量探针：不测静态资源/CDN/趋势，也不写历史，避免影响部署窗口。
if [ "${1:-}" = "--once" ]; then
  once_base="${BASE_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
  once_base="${once_base%/}"
  once_url="$once_base/?once=1"
  # 单次请求 TTFB；输出毫秒，失败返回非 0。
  once_fetch_ms() {
    local sec
    sec=$(curl -sS --connect-timeout 5 --max-time 20 -o /dev/null \
      -w '%{time_starttransfer}' "$once_url" 2>/dev/null) || return 1
    case "$sec" in
      ''|*[!0-9.]*) return 1 ;;
    esac
    awk -v v="$sec" 'BEGIN { printf "%.1f", v * 1000 }'
  }
  # 前两次只负责把连接/边缘缓存打热，结果丢弃；后三次才是样本。
  i=0
  while [ "$i" -lt 2 ]; do
    once_fetch_ms >/dev/null 2>&1 || true
    i=$((i + 1))
  done
  once_samples=""
  once_ok=1
  i=0
  while [ "$i" -lt 3 ]; do
    sample=$(once_fetch_ms) || { once_ok=0; break; }
    once_samples="${once_samples:+$once_samples,}$sample"
    i=$((i + 1))
  done
  if [ "$once_ok" -eq 1 ]; then
    once_ms=$(awk -v s="$once_samples" 'BEGIN {
      n = split(s, a, ",")
      if (n != 3) { print "ERR"; exit }
      for (i = 2; i <= n; i++) {
        v = a[i]; j = i - 1
        while (j >= 1 && a[j] > v) { a[j + 1] = a[j]; j-- }
        a[j + 1] = v
      }
      printf "%.1f", a[2]
    }')
  else
    once_ms="ERR"
    once_samples="ERR"
  fi
  once_version=$(curl -fsS --connect-timeout 5 --max-time 8 \
    "$once_base/VERSION" 2>/dev/null | tr -d '\r\n') || once_version=""
  [ -n "$once_version" ] || once_version="ERR"
  printf 'PROBE_ONCE ttfb_ms=%s ttfb_samples_ms=%s version=%s\n' \
    "$once_ms" "$once_samples" "$once_version"
  [ "$once_ms" != "ERR" ] && [ "$once_version" != "ERR" ]
  exit $?
fi

# 读最近 20 条历史，输出 "samples median min max"。
# extra 非空时把它当作本次样本追加到末尾（用于追加后的趋势判断）。
# 无文件 / 无数据 / 无有效 TTFB 时向 stderr 报错并返回 1。
history_summary() {
  awk -F '\t' -v file="$1" -v extra="${2:-}" '
    NR == 1 && $1 == "time" { next }
    NF >= 2 {
      n++
      ttfb[n] = $2
    }
    END {
      if (extra != "") {
        n++
        ttfb[n] = extra
      }
      if (n == 0) {
        printf("PROBE_HISTORY_ERROR: 历史文件没有数据: %s\n", file) > "/dev/stderr"
        exit 1
      }
      start = n - 19
      if (start < 1) start = 1
      m = 0
      for (i = start; i <= n; i++) {
        if (ttfb[i] ~ /^[0-9]+([.][0-9]+)?$/) {
          m++
          a[m] = ttfb[i] + 0
        }
      }
      if (m == 0) {
        printf("PROBE_HISTORY_ERROR: 最近 20 条没有有效 TTFB: %s\n", file) > "/dev/stderr"
        exit 1
      }
      # 插入排序，避免依赖 sort / gawk 的 asort。
      for (i = 2; i <= m; i++) {
        v = a[i]
        j = i - 1
        while (j >= 1 && a[j] > v) {
          a[j + 1] = a[j]
          j--
        }
        a[j + 1] = v
      }
      if (m % 2 == 1) {
        med = a[(m + 1) / 2]
      } else {
        med = (a[m / 2] + a[m / 2 + 1]) / 2
      }
      printf "%d %.1f %.1f %.1f\n", m, med, a[1], a[m]
    }
  ' "$1"
}

# 数据行数（不含表头）。
history_data_count() {
  awk -F '\t' 'NR == 1 && $1 == "time" { next } NF { n++ } END { print n + 0 }' "$1"
}

# 轮转：保留表头 + 最近 1000 条数据行；失败不破坏原文件。
history_rotate() {
  local tmp
  tmp=$(mktemp "${HISTORY_FILE}.tmp.XXXXXX") || return 1
  if awk -F '\t' '
    NR == 1 && $1 == "time" { header = $0; next }
    { rows[++n] = $0 }
    END {
      if (header != "") print header
      start = n - 999
      if (start < 1) start = 1
      for (i = start; i <= n; i++) print rows[i]
    }
  ' "$HISTORY_FILE" > "$tmp"; then
    mv -f "$tmp" "$HISTORY_FILE" && return 0
  fi
  rm -f "$tmp"
  return 1
}

# 打印一行趋势摘要；只读，不追加。
show_history() {
  if [ ! -f "$HISTORY_FILE" ]; then
    printf 'PROBE_HISTORY_ERROR: 历史文件不存在: %s\n' "$HISTORY_FILE" >&2
    return 1
  fi
  summary=$(history_summary "$HISTORY_FILE") || return 1
  set -- $summary
  printf 'PROBE_HISTORY samples=%d median=%.1fms min=%.1fms max=%.1fms\n' "$1" "$2" "$3" "$4"
}

if [ "${1:-}" = "--history" ]; then
  show_history
  exit $?
fi

DEFAULT_BASE_URL="https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech"
BASE_URL="${1:-${BASE_URL:-$DEFAULT_BASE_URL}}"
BASE_URL="${BASE_URL%/}"
SAMPLES="${SAMPLES:-5}"
PROBE_PATH="${PROBE_PATH:-/}"
PROBE_ASSET="${PROBE_ASSET:-/js/main.bundle.js}"
TTFB_WARN_MS="${TTFB_WARN_MS:-1200}"

# 门限必须是正数，非法值回退到 1200ms。
case "$TTFB_WARN_MS" in
  ''|*[!0-9]*) TTFB_WARN_MS=1200 ;;
esac
if [ "$TTFB_WARN_MS" -lt 1 ]; then
  TTFB_WARN_MS=1200
fi

# 采样次数必须是正整数，非法值回退到 5，避免空循环或奇怪输出。
case "$SAMPLES" in
  ''|*[!0-9]*) SAMPLES=5 ;;
esac
if [ "$SAMPLES" -lt 1 ]; then
  SAMPLES=5
fi

printf 'base_url: %s\n' "$BASE_URL"
printf 'ttfb_path: %s\n' "$PROBE_PATH"
printf 'asset: %s\n' "$PROBE_ASSET"
printf 'samples: %s\n' "$SAMPLES"
printf 'ttfb_warn_ms: %s\n' "$TTFB_WARN_MS"

# ---------- 1) TTFB ----------
printf 'ttfb_samples_ms:'
samples=""
i=1
while [ "$i" -le "$SAMPLES" ]; do
  value=$(curl -sS --max-time 20 -o /dev/null \
    -w '%{time_starttransfer}' \
    "${BASE_URL}${PROBE_PATH}" 2>/dev/null) || value=""
  if [ -n "$value" ]; then
    samples="$samples $value"
    ms=$(awk -v v="$value" 'BEGIN { printf "%.1f", v * 1000 }')
    printf ' %s' "$ms"
  else
    printf ' ERR'
  fi
  i=$((i + 1))
done
printf '\n'

median=$(printf '%s\n' $samples | awk '
  NF {
    n++
    a[n] = $1
  }
  END {
    if (n == 0) {
      print "N/A"
      exit
    }
    # 插入排序，避免依赖 sort / gawk 的 asort。
    for (i = 2; i <= n; i++) {
      v = a[i]
      j = i - 1
      while (j >= 1 && a[j] > v) {
        a[j + 1] = a[j]
        j--
      }
      a[j + 1] = v
    }
    if (n % 2 == 1) {
      med = a[(n + 1) / 2]
    } else {
      med = (a[n / 2] + a[n / 2 + 1]) / 2
    }
    printf "%.1f\n", med * 1000
  }
')

if [ "$median" = "N/A" ]; then
  printf 'ttfb_median_ms: N/A\n'
else
  printf 'ttfb_median_ms: %s\n' "$median"
fi

# ---------- 2) content-encoding + 3) CDN 命中 ----------
# 一次 GET 同时取响应头，避免重复请求；Accept-Encoding 显式声明 gzip/br。
headers=$(curl -sS --max-time 20 -D - -o /dev/null \
  -H 'Accept-Encoding: gzip, br' \
  "${BASE_URL}${PROBE_ASSET}" 2>/dev/null) || headers=""

encoding=$(printf '%s\n' "$headers" | awk '
  {
    line = $0
    sub(/\r$/, "", line)
    low = tolower(line)
    if (low ~ /^content-encoding:/) {
      sub(/^[^:]*:[ \t]*/, "", line)
      print tolower(line)
      exit
    }
  }
')

encoding_warn=0
case "$encoding" in
  gzip|br)
    printf 'content-encoding: %s (命中 gzip/br)\n' "$encoding"
    ;;
  '')
    printf 'content-encoding: N/A\n'
    encoding_warn=1
    ;;
  *)
    printf 'content-encoding: %s (非 gzip/br)\n' "$encoding"
    encoding_warn=1
    ;;
esac

cache=$(printf '%s\n' "$headers" | awk '
  {
    line = $0
    sub(/\r$/, "", line)
    low = tolower(line)
    if (low ~ /^cf-cache-status:/) {
      sub(/^[^:]*:[ \t]*/, "", line)
      print "cf-cache-status: " line
      exit
    }
    if (low ~ /^x-cache:/) {
      sub(/^[^:]*:[ \t]*/, "", line)
      print "x-cache: " line
      exit
    }
  }
')

if [ -n "$cache" ]; then
  printf 'cdn_cache: %s\n' "$cache"
else
  printf 'cdn_cache: N/A\n'
fi

# ---------- 门限判定 ----------
ttfb_warn=0
if [ "$median" = "N/A" ]; then
  ttfb_warn=1
else
  # awk 比较：median > TTFB_WARN_MS 时 exit 0（if 成立），否则 exit 1。
  if awk -v m="$median" -v t="$TTFB_WARN_MS" 'BEGIN { exit !(m + 0 > t + 0) }'; then
    ttfb_warn=1
  fi
fi

probe_warn=0
if [ "$ttfb_warn" -eq 1 ]; then
  printf 'PROBE_WARN ttfb\n'
  probe_warn=1
fi
if [ "$encoding_warn" -eq 1 ]; then
  printf 'PROBE_WARN encoding\n'
  probe_warn=1
fi
if [ "$probe_warn" -eq 0 ]; then
  printf 'PROBE OK\n'
  history_result='PROBE OK'
else
  history_result='PROBE_WARN'
  [ "$ttfb_warn" -eq 1 ] && history_result="$history_result ttfb"
  [ "$encoding_warn" -eq 1 ] && history_result="$history_result encoding"
fi

# ---------- 趋势告警 ----------
# 追加后样本数（含本次）至少 5 条才判断；中位也含本次，避免少量样本误报。
trend_warn=0
if [ -f "$HISTORY_FILE" ] && [ "$median" != "N/A" ]; then
  trend_summary=$(history_summary "$HISTORY_FILE" "$median" 2>/dev/null) || trend_summary=""
  if [ -n "$trend_summary" ]; then
    set -- $trend_summary
    if [ "$1" -ge 5 ] && awk -v cur="$median" -v base="$2" 'BEGIN { exit !(cur + 0 > base * 1.5) }'; then
      trend_warn=1
    fi
  fi
fi
if [ "$trend_warn" -eq 1 ]; then
  printf 'PROBE_WARN trend\n'
  history_result="$history_result trend"
fi

# ---------- 趋势记录 ----------
# 每次正常探测追加一行；--history 只读，不追加。
history_dir="${HISTORY_FILE%/*}"
[ "$history_dir" = "$HISTORY_FILE" ] && history_dir="."
if ! mkdir -p "$history_dir" 2>/dev/null; then
  printf 'PROBE_WARN history: 无法创建目录 %s\n' "$history_dir" >&2
else
  if [ ! -s "$HISTORY_FILE" ]; then
    printf 'time\tttfb_ms\tencoding\tresult\n' >> "$HISTORY_FILE" 2>/dev/null \
      || printf 'PROBE_WARN history: 无法写入表头 %s\n' "$HISTORY_FILE" >&2
  fi
  history_time=$(date '+%F %T')
  history_encoding="${encoding:-N/A}"
  [ -n "$history_encoding" ] || history_encoding="N/A"
  history_before=$(history_data_count "$HISTORY_FILE" 2>/dev/null || echo 0)
  if printf '%s\t%s\t%s\t%s\n' "$history_time" "$median" "$history_encoding" "$history_result" >> "$HISTORY_FILE" 2>/dev/null; then
    history_after=$(history_data_count "$HISTORY_FILE" 2>/dev/null || echo 0)
    if [ "$history_after" -gt 1000 ]; then
      if history_rotate; then
        history_new=$(history_data_count "$HISTORY_FILE" 2>/dev/null || echo 0)
        printf 'ROTATED old=%s new=%s\n' "$history_before" "$history_new"
      else
        printf 'PROBE_WARN history: 轮转失败 %s\n' "$HISTORY_FILE" >&2
      fi
    fi
  else
    printf 'PROBE_WARN history: 无法追加 %s\n' "$HISTORY_FILE" >&2
  fi
fi

exit "$probe_warn"
