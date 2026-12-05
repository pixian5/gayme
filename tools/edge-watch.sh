#!/usr/bin/env bash
# 边缘 TTFB 巡检（edge-watch）：每 10 分钟测一次 InstaBox 边缘首页。
# 只依赖 curl + awk，不依赖 node / python / bc；只测量、只写标记，不改线上文件。
#
# 记录：logs/edge-ttfb.tsv
#   列：time / dns_ms / tcp_ms / tls_ms / ttfb_ms / total_ms
#   每次 3 个样本，取 TTFB 中位样本的 DNS/TCP/TLS/总耗时，保证一行是同一请求链路。
#
# 阈值（v3.5.34 起）：
#   total > 500ms 或 tls > 400ms  -> WARN，写 /var/lib/sakura-deploy/alert-edge-ttfb
#   total > 1000ms 或 tls > 1000ms -> ALERT，同一标记文件内容升级为 ALERT
#   全部正常 -> 删除标记；箱内 /root/sakura-deploy.sh 的 runtime_check 读取该标记并推送。
#
# 用法：
#   bash tools/edge-watch.sh              # 测一次并追加历史
#   bash tools/edge-watch.sh --last 3     # 只打印最近 3 条，不测量
#   EDGE_WATCH_STATE_DIR=/tmp/e bash tools/edge-watch.sh   # 本地测试用临时状态目录
#
# 注意：拿不到的值写 NA，不补数；cron 由盒子上 root 安装，脚本路径 /data/home/gayme-deploy/tools/edge-watch.sh。

set -u

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT_DIR=$(dirname "$SCRIPT_DIR")
LOG_DIR="${EDGE_WATCH_LOG_DIR:-$ROOT_DIR/logs}"
HISTORY_FILE="${EDGE_WATCH_HISTORY_FILE:-$LOG_DIR/edge-ttfb.tsv}"
STATE_DIR="${EDGE_WATCH_STATE_DIR:-/var/lib/sakura-deploy}"
MARKER="$STATE_DIR/alert-edge-ttfb"

URL="${EDGE_WATCH_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/}"
case "$URL" in */) ;; *) URL="$URL/" ;; esac
SAMPLES="${EDGE_WATCH_SAMPLES:-3}"
case "$SAMPLES" in ''|*[!0-9]*|0) SAMPLES=3 ;; esac
CONNECT_TIMEOUT="${EDGE_WATCH_CONNECT_TIMEOUT:-5}"
MAX_TIME="${EDGE_WATCH_MAX_TIME:-20}"
BASELINE_MS="${EDGE_WATCH_BASELINE_MS:-209}"
WARN_TOTAL_MS="${EDGE_WATCH_WARN_TOTAL_MS:-500}"
WARN_TLS_MS="${EDGE_WATCH_WARN_TLS_MS:-400}"
ALERT_MS="${EDGE_WATCH_ALERT_MS:-1000}"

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
state="ok"
reason=""
row_time="$now"
row_dns="NA"; row_tcp="NA"; row_tls="NA"; row_ttfb="NA"; row_total="NA"

if [ "$valid" -eq 0 ]; then
  state="alert"
  reason="unreachable"
elif [ "$valid" -lt "$SAMPLES" ]; then
  # 不足 3 个有效样本：仍记录已有中位，但按 WARN 处理，避免把抖动当正常。
  state="warn"
  reason="partial samples=${valid}/${SAMPLES}"
fi

if [ "$valid" -gt 0 ]; then
  median_row=$(sort -n -k4,4 "$ROWS" | sed -n "$(( (valid + 1) / 2 ))p")
  IFS=$'\t' read -r row_dns row_tcp row_tls row_ttfb row_total <<< "$median_row"
  # 不足 3 个样本时保留 warn/partial；只有满样本才允许回到 ok。
  if [ "$state" = "ok" ] || [ "$state" = "warn" ]; then
    if awk -v t="$row_total" -v l="$row_tls" -v a="$ALERT_MS" 'BEGIN { exit !(t + 0 > a || l + 0 > a) }'; then
      state="alert"
      reason="${reason:-threshold}"
    elif [ "$state" = "ok" ] && awk -v t="$row_total" -v l="$row_tls" -v wt="$WARN_TOTAL_MS" -v wl="$WARN_TLS_MS" 'BEGIN { exit !(t + 0 > wt || l + 0 > wl) }'; then
      state="warn"
      reason="threshold"
    fi
  fi
fi

# 首次运行时写表头；已存在就不重复。
if [ ! -s "$HISTORY_FILE" ]; then
  printf 'time\tdns_ms\ttcp_ms\ttls_ms\tttfb_ms\ttotal_ms\n' >> "$HISTORY_FILE" 2>/dev/null || true
fi
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$row_time" "$row_dns" "$row_tcp" "$row_tls" "$row_ttfb" "$row_total" >> "$HISTORY_FILE" 2>/dev/null || true

# 标记只给 box_cron_deploy.sh 的 runtime_check 读；脚本自己不推送、不重启任何服务。
if [ "$state" = "ok" ]; then
  rm -f "$MARKER" 2>/dev/null || true
else
  tmp_marker="$STATE_DIR/.alert-edge-ttfb.$$"
  {
    printf '%s total=%sms tls=%sms ttfb=%sms samples=%s/%s %s at=%s\n' \
      "$state" "$row_total" "$row_tls" "$row_ttfb" "$valid" "$SAMPLES" "${reason:-threshold}" "$now"
  } > "$tmp_marker" 2>/dev/null && mv -f "$tmp_marker" "$MARKER" 2>/dev/null || rm -f "$tmp_marker" 2>/dev/null || true
fi

printf 'EDGE WATCH | interval 10m | baseline %sms | warn %s | alert %s | samples %s | state %s\n' \
  "$BASELINE_MS" "$WARN_TOTAL_MS" "$ALERT_MS" "$valid" "$state"
printf 'READING | time %s | dns %sms | tcp %sms | tls %sms | ttfb %sms | total %sms | valid %s/%s%s\n' \
  "$row_time" "$row_dns" "$row_tcp" "$row_tls" "$row_ttfb" "$row_total" "$valid" "$SAMPLES" \
  "${reason:+ | reason $reason}"
printf 'HISTORY | %s\n' "$HISTORY_FILE"
[ "$state" = "ok" ]
