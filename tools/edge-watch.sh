#!/usr/bin/env bash
# 边缘 TTFB 巡检（edge-watch V2）：每 10 分钟测一次 InstaBox 边缘首页。
# 只依赖 curl + awk，不依赖 node / python / bc；只测量、只写标记，不改线上文件。
#
# 记录：logs/edge-ttfb.tsv
#   列：time / dns_ms / tcp_ms / tls_ms / ttfb_ms / total_ms
#   每次 3 个样本，取 TTFB 中位样本的 DNS/TCP/TLS/总耗时，保证一行是同一请求链路。
#
# V2 判定（抗抖动）：
#   WARN  = total 连续 2 次 > 500ms
#   ALERT = total 连续 3 次 > 1000ms
#   TREND = 最近 6 次 ttfb 中位数 > baseline 209ms × 1.5
#   恢复  = 连续 2 次 total <= 500ms 才清标记
#   TLS 仍写入 TSV 供拆解，但不再单独触发 WARN/ALERT。
#   标记文件 /var/lib/sakura-deploy/alert-edge-ttfb 由 /root/sakura-deploy.sh 的 runtime_check 读取。
#
# 用法：
#   bash tools/edge-watch.sh              # 测一次并追加历史
#   bash tools/edge-watch.sh --last 3     # 只打印最近 3 条，不测量
#   EDGE_WATCH_WARN_TOTAL_MS=400 EDGE_WATCH_STATE_DIR=/tmp/e bash tools/edge-watch.sh  # 模拟 WARN
#
# 注意：拿不到的值写 NA，不补数；cron 由盒子上 root 安装，脚本路径 /data/home/gayme-deploy/tools/edge-watch.sh。

set -u

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT_DIR=$(dirname "$SCRIPT_DIR")
LOG_DIR="${EDGE_WATCH_LOG_DIR:-$ROOT_DIR/logs}"
HISTORY_FILE="${EDGE_WATCH_HISTORY_FILE:-$LOG_DIR/edge-ttfb.tsv}"
STATE_DIR="${EDGE_WATCH_STATE_DIR:-/var/lib/sakura-deploy}"
MARKER="$STATE_DIR/alert-edge-ttfb"
TREND_FILE="$STATE_DIR/edge-ttfb.trend"

URL="${EDGE_WATCH_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/}"
case "$URL" in */) ;; *) URL="$URL/" ;; esac
SAMPLES="${EDGE_WATCH_SAMPLES:-3}"
case "$SAMPLES" in ''|*[!0-9]*|0) SAMPLES=3 ;; esac
CONNECT_TIMEOUT="${EDGE_WATCH_CONNECT_TIMEOUT:-5}"
MAX_TIME="${EDGE_WATCH_MAX_TIME:-20}"
BASELINE_MS="${EDGE_WATCH_BASELINE_MS:-209}"
WARN_TOTAL_MS="${EDGE_WATCH_WARN_TOTAL_MS:-500}"
ALERT_MS="${EDGE_WATCH_ALERT_MS:-1000}"
WARN_CONSEC="${EDGE_WATCH_WARN_CONSEC:-2}"
ALERT_CONSEC="${EDGE_WATCH_ALERT_CONSEC:-3}"
TREND_WINDOW="${EDGE_WATCH_TREND_WINDOW:-6}"
TREND_FACTOR="${EDGE_WATCH_TREND_FACTOR:-1.5}"
case "$WARN_CONSEC" in ''|*[!0-9]*|0) WARN_CONSEC=2 ;; esac
case "$ALERT_CONSEC" in ''|*[!0-9]*|0) ALERT_CONSEC=3 ;; esac
case "$TREND_WINDOW" in ''|*[!0-9]*|0) TREND_WINDOW=6 ;; esac
case "$TREND_FACTOR" in ''|*[!0-9.]*) TREND_FACTOR=1.5 ;; esac

show_last() {
  local n="${1:-3}"
  case "$n" in ''|*[!0-9]*) n=3 ;; esac
  [ "$n" -lt 1 ] && n=3
  if [ ! -s "$HISTORY_FILE" ]; then
    echo "EDGE WATCH HISTORY | empty | $HISTORY_FILE"
    return 1
  fi
  echo "EDGE WATCH HISTORY | last $n | $HISTORY_FILE"
  if command -v column >/dev/null 2>&1; then
    { head -n 1 "$HISTORY_FILE"; tail -n +2 "$HISTORY_FILE" | tail -n "$n"; } | column -t -s $'\t'
  else
    head -n 1 "$HISTORY_FILE"
    tail -n +2 "$HISTORY_FILE" | tail -n "$n"
  fi
}

if [ "${1:-}" = "--last" ]; then
  show_last "${2:-3}"
  exit $?
fi

mkdir -p "$LOG_DIR" 2>/dev/null || true
mkdir -p "$STATE_DIR" 2>/dev/null || true

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/edge-watch.XXXXXX") || exit 1
trap 'rm -rf "$TMP_DIR"' EXIT
ROWS="$TMP_DIR/rows.tsv"
: > "$ROWS"

# 秒转毫秒，保留 1 位。
ms1() { awk -v v="$1" 'BEGIN { if (v == "" || v == "NA") { print "NA"; exit } printf "%.1f", v * 1000 }'; }

# 一次请求：输出 code|dns|tcp|tls|ttfb|total（后 5 项为毫秒）。
# 只有 HTTP 200 且页面包含 id="game" 才算有效样本，防止边缘错误页被当成正常。
probe_once() {
  local body="$TMP_DIR/body.$$" out code dns conn app start total base
  out=$(curl -sS -o "$body" --connect-timeout "$CONNECT_TIMEOUT" --max-time "$MAX_TIME" \
    -w '%{http_code}|%{time_namelookup}|%{time_connect}|%{time_appconnect}|%{time_starttransfer}|%{time_total}' \
    "$URL" 2>/dev/null) || { rm -f "$body"; printf '000|NA|NA|NA|NA|NA'; return; }
  IFS='|' read -r code dns conn app start total <<< "$out"
  if [ "$code" != "200" ] || ! grep -q 'id="game"' "$body" 2>/dev/null; then
    rm -f "$body"
    printf '%s|NA|NA|NA|NA|NA' "${code:-000}"
    return
  fi
  rm -f "$body"
  # HTTPS 的 TTFB 从 TLS 握手完成算起；没有 TLS 时从 TCP 建连算起。
  base="$app"
  [ "$base" = "0.000000" ] && base="$conn"
  local dns_ms tcp_ms tls_ms ttfb_ms total_ms
  dns_ms=$(ms1 "$dns")
  tcp_ms=$(awk -v c="$conn" -v d="$dns" 'BEGIN { v=(c-d)*1000; if (v<0) v=0; printf "%.1f", v }')
  tls_ms=$(awk -v a="$app" -v c="$conn" 'BEGIN { if (a == "0.000000") { print "0.0"; exit } v=(a-c)*1000; if (v<0) v=0; printf "%.1f", v }')
  ttfb_ms=$(awk -v s="$start" -v b="$base" 'BEGIN { v=(s-b)*1000; if (v<0) v=0; printf "%.1f", v }')
  total_ms=$(ms1 "$total")
  printf '%s|%s|%s|%s|%s|%s' "$code" "$dns_ms" "$tcp_ms" "$tls_ms" "$ttfb_ms" "$total_ms"
}

# 采集 3 次；只保留有效样本，按 TTFB 排序取中位。
valid=0
i=0
while [ "$i" -lt "$SAMPLES" ]; do
  out=$(probe_once)
  IFS='|' read -r code dns tcp tls ttfb total <<< "$out"
  if [ "$code" = "200" ] && [ "$ttfb" != "NA" ]; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$dns" "$tcp" "$tls" "$ttfb" "$total" >> "$ROWS"
    valid=$((valid + 1))
  fi
  i=$((i + 1))
done

now=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
row_time="$now"
row_dns="NA"; row_tcp="NA"; row_tls="NA"; row_ttfb="NA"; row_total="NA"

if [ "$valid" -gt 0 ]; then
  median_row=$(sort -n -k4,4 "$ROWS" | sed -n "$(( (valid + 1) / 2 ))p")
  IFS=$'\t' read -r row_dns row_tcp row_tls row_ttfb row_total <<< "$median_row"
fi

# 先落历史（包括本次），再从历史尾部算连续次数；坏值保留 NA，后续判定会重置连续段。
if [ ! -s "$HISTORY_FILE" ]; then
  printf 'time\tdns_ms\ttcp_ms\ttls_ms\tttfb_ms\ttotal_ms\n' >> "$HISTORY_FILE" 2>/dev/null || true
fi
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$row_time" "$row_dns" "$row_tcp" "$row_tls" "$row_ttfb" "$row_total" >> "$HISTORY_FILE" 2>/dev/null || true

# 读旧标记的第一列（warn/alert）作为迟滞状态；恢复必须连续 2 次正常。
prev_state=$(awk 'NR==1 {print $1}' "$MARKER" 2>/dev/null)
case "$prev_state" in warn|alert) ;; *) prev_state="" ;; esac

# 连续计数：WARN 统计 total > 500 的尾部连续段；ALERT 统计 > 1000 的尾部连续段；NORMAL 统计 <= 500。
streaks=$(awk -F'\t' -v wt="$WARN_TOTAL_MS" -v at="$ALERT_MS" '
  NR == 1 && $1 == "time" { next }
  NF >= 6 {
    n++
    ok[n] = ($6 ~ /^[0-9]+([.][0-9]+)?$/) ? 1 : 0
    total[n] = $6 + 0
  }
  END {
    ws = 0; as = 0; ns = 0
    for (i = n; i >= 1; i--) { if (ok[i] && total[i] > wt) ws++; else break }
    for (i = n; i >= 1; i--) { if (ok[i] && total[i] > at) as++; else break }
    for (i = n; i >= 1; i--) { if (ok[i] && total[i] <= wt) ns++; else break }
    printf "%d %d %d\n", ws, as, ns
  }
' "$HISTORY_FILE")
set -- $streaks
warn_streak=${1:-0}
alert_streak=${2:-0}
normal_streak=${3:-0}

# 趋势：最近 6 个有效 ttfb 的中位数，超过 baseline×1.5 才记 TREND。
trend_info=$(awk -F'\t' -v win="$TREND_WINDOW" '
  NR == 1 && $1 == "time" { next }
  NF >= 6 && $5 ~ /^[0-9]+([.][0-9]+)?$/ {
    n++
    a[n] = $5 + 0
  }
  END {
    if (n == 0) { print "0 NA"; exit }
    start = n - win + 1
    if (start < 1) start = 1
    m = 0
    for (i = start; i <= n; i++) { m++; b[m] = a[i] }
    for (i = 2; i <= m; i++) {
      v = b[i]; j = i - 1
      while (j >= 1 && b[j] > v) { b[j + 1] = b[j]; j-- }
      b[j + 1] = v
    }
    if (m < win) { printf "%d NA\n", m; exit }
    if (m % 2) med = b[(m + 1) / 2]
    else med = (b[m / 2] + b[m / 2 + 1]) / 2
    printf "%d %.1f\n", m, med
  }
' "$HISTORY_FILE")
set -- $trend_info
trend_n=${1:-0}
trend_median=${2:-NA}
trend=0
if [ "$trend_n" -ge "$TREND_WINDOW" ] && [ "$trend_median" != "NA" ]; then
  if awk -v m="$trend_median" -v b="$BASELINE_MS" -v f="$TREND_FACTOR" \
    'BEGIN { exit !(m + 0 > b * f) }'; then
    trend=1
  fi
fi

# 状态机：先看恢复，再看 ALERT，最后看 WARN；旧告警在只出现 1 次正常时保持，不闪回。
state="ok"
reason=""
if [ "$valid" -eq 0 ]; then
  state="alert"
  reason="unreachable"
elif [ "$valid" -lt "$SAMPLES" ]; then
  # 采样不完整也不降级已有 ALERT：先保持最高级别，等连续 2 次完整正常再恢复。
  if [ "$prev_state" = "alert" ]; then
    state="alert"
    reason="partial samples=${valid}/${SAMPLES}; holding alert"
  else
    state="warn"
    reason="partial samples=${valid}/${SAMPLES}"
  fi
elif [ "$normal_streak" -ge 2 ]; then
  state="ok"
elif [ "$alert_streak" -ge "$ALERT_CONSEC" ]; then
  state="alert"
  reason="alert ${alert_streak}x>${ALERT_MS}"
elif [ "$prev_state" = "alert" ]; then
  state="alert"
  reason="holding alert; normal ${normal_streak}/2"
elif [ "$warn_streak" -ge "$WARN_CONSEC" ]; then
  state="warn"
  reason="warn ${warn_streak}x>${WARN_TOTAL_MS}"
elif [ "$prev_state" = "warn" ]; then
  state="warn"
  reason="holding warn; normal ${normal_streak}/2"
fi
[ "$trend" -eq 1 ] && reason="${reason:+$reason; }trend"

# 标记只给 box_cron_deploy.sh 的 runtime_check 读；脚本自己不推送、不重启任何服务。
if [ "$state" = "ok" ]; then
  rm -f "$MARKER" 2>/dev/null || true
else
  tmp_marker="$STATE_DIR/.alert-edge-ttfb.$$"
  {
    printf '%s total=%sms tls=%sms ttfb=%sms samples=%s/%s warn_streak=%s alert_streak=%s normal_streak=%s trend=%s %s at=%s\n' \
      "$state" "$row_total" "$row_tls" "$row_ttfb" "$valid" "$SAMPLES" \
      "$warn_streak" "$alert_streak" "$normal_streak" "$trend" "${reason:-threshold}" "$now"
  } > "$tmp_marker" 2>/dev/null && mv -f "$tmp_marker" "$MARKER" 2>/dev/null || rm -f "$tmp_marker" 2>/dev/null || true
fi

# 趋势独立留痕，不改变状态；state=ok 时也能看到“慢但在恢复窗口内”。
if [ "$trend" -eq 1 ]; then
  {
    printf 'trend=1 median_ttfb=%sms baseline=%sms window=%s factor=%s at=%s\n' \
      "$trend_median" "$BASELINE_MS" "$TREND_WINDOW" "$TREND_FACTOR" "$now"
  } > "$TREND_FILE" 2>/dev/null || true
else
  rm -f "$TREND_FILE" 2>/dev/null || true
fi

printf 'EDGE WATCH V2 | warn %sx%s | alert %sx%s | trend %sx%s | dedupe y | state %s\n' \
  "$WARN_CONSEC" "$WARN_TOTAL_MS" "$ALERT_CONSEC" "$ALERT_MS" "$TREND_WINDOW" "$TREND_FACTOR" "$state"
printf 'STREAK | warn %s/%s | alert %s/%s | normal %s/2 | trend %s | median6 %sms\n' \
  "$warn_streak" "$WARN_CONSEC" "$alert_streak" "$ALERT_CONSEC" "$normal_streak" "$trend" "$trend_median"
printf 'READING | time %s | dns %sms | tcp %sms | tls %sms | ttfb %sms | total %sms | valid %s/%s%s\n' \
  "$row_time" "$row_dns" "$row_tcp" "$row_tls" "$row_ttfb" "$row_total" "$valid" "$SAMPLES" \
  "${reason:+ | reason $reason}"
printf 'HISTORY | %s\n' "$HISTORY_FILE"
[ "$state" = "ok" ]
