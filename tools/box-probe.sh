#!/usr/bin/env bash
# 盒内可用性探针：只依赖 curl + awk，不依赖 node / python / bc。
# 测三项：
#   1) 首页 TTFB（多次采样取中位数，单位 ms；中位 > 1200ms 判失败）
#   2) 静态资源 content-encoding（是否为 gzip / br；非 gzip/br 判失败）
#   3) CDN 命中头（cf-cache-status 或 x-cache；没有就明确 N/A，不计失败）
#
# 退出码：0 = PROBE OK；1 = 有 PROBE_WARN。
# 用法：
#   bash tools/box-probe.sh
#   BASE_URL=https://example.com SAMPLES=7 bash tools/box-probe.sh
#   bash tools/box-probe.sh https://example.com
#
# 注意：拿不到的值一律输出 N/A 或 ERR，不补数、不猜测。

set -u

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
fi
exit "$probe_warn"
