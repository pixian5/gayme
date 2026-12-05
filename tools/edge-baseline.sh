#!/usr/bin/env bash
# 边缘基线复测（edge-baseline）：同一首页路径，同时测「公网边缘」与「箱内源站」。
# 目的：把 205ms TTFB 与 483ms total 分开，判断是边缘常态还是节点退化。
#
# 每行记录（logs/edge-baseline.tsv）：
#   time / edge_code / edge_dns_ms / edge_tls_ms / edge_ttfb_ms / edge_total_ms / edge_bytes
#   / origin_code / origin_ttfb_ms / origin_total_ms / origin_bytes
#   / nginx_ttfb_ms / upstream_code / upstream_ttfb_ms / upstream_total_ms / upstream_bytes
#   / body_match
#
# 口径：
#   edge_ttfb_ms   = 公网请求 time_starttransfer - time_appconnect（TLS 完成到首字节）
#   edge_total_ms  = 公网请求 time_total（客户端感知的端到端）
#   origin_ttfb_ms = 箱内 http://127.0.0.1:8090 的 time_starttransfer - time_connect
#   nginx_ttfb_ms  = 容器 172.17.0.2:80 的 time_starttransfer - time_connect
#   upstream_ms    = Node /api/health 的 time_starttransfer - time_connect
#   body_match     = 公网与源站首页字节完全一致时为 1
#
# 用法：
#   bash tools/edge-baseline.sh --once                    # 采 1 次（小时 cron 用）
#   bash tools/edge-baseline.sh --samples 6 --interval 50 # 快采 6 次（本轮定位用）
#   bash tools/edge-baseline.sh --summary                 # 读最近 6 条并输出结论
#   bash tools/edge-baseline.sh --last 10                 # 查看最近 10 条
#   sudo bash tools/edge-baseline.sh --install-cron       # 安装每小时采 1 次
#
# 注意：脚本只读测量，不改站点；源站端口/容器 IP 可用环境变量覆盖。
# 盒内安装：/data/home/gayme-deploy/tools/edge-baseline.sh

set -u

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT_DIR=$(dirname "$SCRIPT_DIR")
LOG_DIR="${EDGE_BASELINE_LOG_DIR:-$ROOT_DIR/logs}"
OUT_FILE="${EDGE_BASELINE_FILE:-$LOG_DIR/edge-baseline.tsv}"
PUBLIC_URL="${EDGE_BASELINE_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/}"
PUBLIC_URL="${PUBLIC_URL%/}/"
ORIGIN_URL="${EDGE_BASELINE_ORIGIN_URL:-http://127.0.0.1:8090/}"
ORIGIN_URL="${ORIGIN_URL%/}/"
CONTAINER_URL="${EDGE_BASELINE_CONTAINER_URL:-http://172.17.0.2/}"
CONTAINER_URL="${CONTAINER_URL%/}/"
UPSTREAM_URL="${EDGE_BASELINE_UPSTREAM_URL:-http://172.17.0.1:8096/api/health}"
PUBLIC_HOST="${EDGE_BASELINE_HOST:-8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
BASELINE_MS="${EDGE_BASELINE_BASELINE_MS:-209}"
DEGRADE_FACTOR="${EDGE_BASELINE_DEGRADE_FACTOR:-1.5}"
CONNECT_TIMEOUT="${EDGE_BASELINE_CONNECT_TIMEOUT:-5}"
MAX_TIME="${EDGE_BASELINE_MAX_TIME:-20}"
SUMMARY_N="${EDGE_BASELINE_SUMMARY_N:-6}"
SAMPLES="${EDGE_BASELINE_SAMPLES:-1}"
INTERVAL="${EDGE_BASELINE_INTERVAL:-3600}"
MODE="sample"

usage() {
  sed -n '2,32p' "$0" | sed 's/^# \{0,1\}//'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --once) MODE="sample"; SAMPLES=1; shift ;;
    --samples) SAMPLES="${2:-1}"; shift 2 ;;
    --interval) INTERVAL="${2:-3600}"; shift 2 ;;
    --summary) MODE="summary"; shift ;;
    --last) MODE="last"; SUMMARY_N="${2:-6}"; shift 2 ;;
    --install-cron) MODE="install-cron"; shift ;;
    --uninstall-cron) MODE="uninstall-cron"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "未知参数: $1" >&2; usage >&2; exit 2 ;;
  esac
done

case "$SAMPLES" in ''|*[!0-9]*|0) SAMPLES=1 ;; esac
case "$INTERVAL" in ''|*[!0-9]*|0) INTERVAL=3600 ;; esac
case "$SUMMARY_N" in ''|*[!0-9]*|0) SUMMARY_N=6 ;; esac

# 毫秒化；空值/非法值统一给 NA，不补 0。
ms1() {
  awk -v v="${1:-}" 'BEGIN {
    if (v == "" || v == "NA" || v !~ /^[0-9]+([.][0-9]+)?$/) { print "NA"; exit }
    printf "%.1f", v * 1000
  }'
}

# 读一个 HTML 页面；输出 code|dns|tcp|tls|ttfb|total|bytes。
# 只有 HTTP 200 且正文含 id="game" 才算有效页面，避免错误页混入基线。
probe_html() {
  local url="$1" body="$2" host="${3:-}" out rc=0
  local code dns conn app start total size
  local args=(-sS --connect-timeout "$CONNECT_TIMEOUT" --max-time "$MAX_TIME" -o "$body" \
    -w '%{http_code}|%{time_namelookup}|%{time_connect}|%{time_appconnect}|%{time_starttransfer}|%{time_total}|%{size_download}')
  [ -n "$host" ] && args+=(-H "Host: $host")
  out=$(curl "${args[@]}" "$url" 2>/dev/null) || rc=$?
  [ -n "$out" ] || { printf '000|NA|NA|NA|NA|NA|NA'; return; }
  IFS='|' read -r code dns conn app start total size <<< "$out"
  if [ "$rc" -ne 0 ] || [ "$code" != "200" ] || ! grep -q 'id="game"' "$body" 2>/dev/null; then
    printf '%s|NA|NA|NA|NA|NA|%s' "${code:-000}" "${size:-0}"
    return
  fi
  local base="$app"
  [ "$base" = "0.000000" ] && base="$conn"
  printf '%s|%s|%s|%s|%s|%s|%s' \
    "$code" \
    "$(ms1 "$dns")" \
    "$(awk -v c="$conn" -v d="$dns" 'BEGIN { v=(c-d)*1000; if (v<0) v=0; printf "%.1f", v }')" \
    "$(awk -v a="$app" -v c="$conn" 'BEGIN { if (a=="0.000000") {print "0.0"; exit} v=(a-c)*1000; if (v<0) v=0; printf "%.1f", v }')" \
    "$(awk -v s="$start" -v b="$base" 'BEGIN { v=(s-b)*1000; if (v<0) v=0; printf "%.1f", v }')" \
    "$(ms1 "$total")" \
    "${size:-0}"
}

# 读 /api/health；输出 code|ttfb|total|bytes。
probe_upstream() {
  local out rc=0 code dns conn app start total size
  out=$(curl -sS --connect-timeout "$CONNECT_TIMEOUT" --max-time "$MAX_TIME" -o /dev/null \
    -w '%{http_code}|%{time_namelookup}|%{time_connect}|%{time_appconnect}|%{time_starttransfer}|%{time_total}|%{size_download}' \
    "$UPSTREAM_URL" 2>/dev/null) || rc=$?
  [ -n "$out" ] || { printf '000|NA|NA|NA'; return; }
  IFS='|' read -r code dns conn app start total size <<< "$out"
  if [ "$rc" -ne 0 ] || [ "$code" != "200" ]; then
    printf '%s|NA|NA|%s' "${code:-000}" "${size:-0}"
    return
  fi
  local base="$app"
  [ "$base" = "0.000000" ] && base="$conn"
  printf '%s|%s|%s|%s' "$code" \
    "$(awk -v s="$start" -v b="$base" 'BEGIN { v=(s-b)*1000; if (v<0) v=0; printf "%.1f", v }')" \
    "$(ms1 "$total")" \
    "${size:-0}"
}

ensure_header() {
  mkdir -p "$(dirname "$OUT_FILE")" 2>/dev/null || true
  if [ ! -s "$OUT_FILE" ]; then
    printf 'time\tedge_code\tedge_dns_ms\tedge_tls_ms\tedge_ttfb_ms\tedge_total_ms\tedge_bytes\torigin_code\torigin_ttfb_ms\torigin_total_ms\torigin_bytes\tnginx_ttfb_ms\tupstream_code\tupstream_ttfb_ms\tupstream_total_ms\tupstream_bytes\tbody_match\n' >> "$OUT_FILE"
  fi
}

append_sample() {
  local idx="$1" total="$2"
  local tmp edge origin nginx up now edge_code edge_dns edge_tcp edge_tls edge_ttfb edge_total edge_bytes
  local origin_code origin_ttfb origin_total origin_bytes nginx_ttfb upstream_code upstream_ttfb upstream_total upstream_bytes
  local body_match=0 valid=0
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/edge-baseline.XXXXXX") || return 1
  edge=$(probe_html "$PUBLIC_URL" "$tmp/edge.body" "")
  origin=$(probe_html "$ORIGIN_URL" "$tmp/origin.body" "$PUBLIC_HOST")
  nginx=$(probe_html "$CONTAINER_URL" "$tmp/nginx.body" "$PUBLIC_HOST")
  up=$(probe_upstream)

  IFS='|' read -r edge_code edge_dns edge_tcp edge_tls edge_ttfb edge_total edge_bytes <<< "$edge"
  IFS='|' read -r origin_code origin_dns origin_tcp origin_tls origin_ttfb origin_total origin_bytes <<< "$origin"
  IFS='|' read -r nginx_code nginx_dns nginx_tcp nginx_tls nginx_ttfb nginx_total nginx_bytes <<< "$nginx"
  IFS='|' read -r upstream_code upstream_ttfb upstream_total upstream_bytes <<< "$up"
  if cmp -s "$tmp/edge.body" "$tmp/origin.body"; then body_match=1; fi
  if [ "$edge_code" = "200" ] && [ "$origin_code" = "200" ] && [ "$body_match" = "1" ]; then valid=1; fi

  now=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$now" "$edge_code" "$edge_dns" "$edge_tls" "$edge_ttfb" "$edge_total" "$edge_bytes" \
    "$origin_code" "$origin_ttfb" "$origin_total" "$origin_bytes" \
    "$nginx_ttfb" "$upstream_code" "$upstream_ttfb" "$upstream_total" "$upstream_bytes" "$body_match" \
    >> "$OUT_FILE"

  printf 'SAMPLE %s/%s | edge %s %sms (ttfb %sms tls %sms) | origin %s %sms | nginx %sms | upstream %s %sms | bytes %s/%s | match %s\n' \
    "$idx" "$total" "$edge_code" "$edge_total" "$edge_ttfb" "$edge_tls" "$origin_code" "$origin_total" \
    "$nginx_ttfb" "$upstream_code" "$upstream_ttfb" "$edge_bytes" "$origin_bytes" "$body_match"
  rm -rf "$tmp"
  [ "$valid" = "1" ]
}

median_col() {
  local col="$1" file="$2"
  awk -F'\t' -v c="$col" '{print $c}' "$file" | awk '
    $1 ~ /^[0-9]+([.][0-9]+)?$/ { n++; a[n]=$1+0 }
    END {
      if (n == 0) { print "NA"; exit }
      for (i=2; i<=n; i++) { v=a[i]; j=i-1; while (j>=1 && a[j]>v) { a[j+1]=a[j]; j-- } a[j+1]=v }
      if (n%2) printf "%.1f", a[(n+1)/2]; else printf "%.1f", (a[n/2]+a[n/2+1])/2
    }'
}

min_col() {
  local col="$1" file="$2"
  awk -F'\t' -v c="$col" '$c ~ /^[0-9]+([.][0-9]+)?$/ { if (n==0 || $c+0<min) min=$c+0; n=1 } END { if (n) printf "%.1f", min; else print "NA" }' "$file"
}

max_col() {
  local col="$1" file="$2"
  awk -F'\t' -v c="$col" '$c ~ /^[0-9]+([.][0-9]+)?$/ { if (n==0 || $c+0>max) max=$c+0; n=1 } END { if (n) printf "%.1f", max; else print "NA" }' "$file"
}

summary() {
  local rows edge origin delta n et origin_t nginx up edge_ttfb tls dns edge_total_min edge_total_max edge_ttfb_min edge_ttfb_max
  local threshold verdict status body_bytes reason=""
  if [ ! -s "$OUT_FILE" ]; then
    printf 'EDGE BASELINE | edge NA | origin NA | delta NA | samples 0 | verdict degraded\n'
    return 1
  fi
  rows=$(mktemp "${TMPDIR:-/tmp}/edge-baseline-rows.XXXXXX") || return 1
  awk -F'\t' 'NR==1 {next} $2=="200" && $8=="200" && $17=="1" {print}' "$OUT_FILE" | tail -n "$SUMMARY_N" > "$rows"
  n=$(wc -l < "$rows" | tr -d ' ')
  if [ "$n" -eq 0 ]; then
    printf 'EDGE BASELINE | edge NA | origin NA | delta NA | samples 0 | verdict degraded\n'
    rm -f "$rows"; return 1
  fi
  edge=$(median_col 6 "$rows")
  origin=$(median_col 10 "$rows")
  edge_ttfb=$(median_col 5 "$rows")
  tls=$(median_col 4 "$rows")
  dns=$(median_col 3 "$rows")
  nginx=$(median_col 12 "$rows")
  up=$(median_col 14 "$rows")
  edge_total_min=$(min_col 6 "$rows")
  edge_total_max=$(max_col 6 "$rows")
  edge_ttfb_min=$(min_col 5 "$rows")
  edge_ttfb_max=$(max_col 5 "$rows")
  delta=$(awk -v e="$edge" -v o="$origin" 'BEGIN { if (e=="NA"||o=="NA") {print "NA"; exit} printf "%.1f", e-o }')
  threshold=$(awk -v b="$BASELINE_MS" -v f="$DEGRADE_FACTOR" 'BEGIN { printf "%.1f", b*f }')
  verdict="normal"
  if [ "$n" -lt "$SUMMARY_N" ]; then verdict="degraded"; reason="insufficient samples"; fi
  if [ "$edge_ttfb" != "NA" ] && awk -v x="$edge_ttfb" -v t="$threshold" 'BEGIN { exit !(x+0 > t+0) }'; then
    verdict="degraded"; reason="edge_ttfb ${edge_ttfb}ms > ${threshold}ms"
  fi
  if [ "$origin" != "NA" ] && awk -v x="$origin" 'BEGIN { exit !(x+0 > 50) }'; then
    verdict="degraded"; reason="origin ${origin}ms > 50ms"
  fi
  if [ "$edge" != "NA" ] && awk -v x="$edge" 'BEGIN { exit !(x+0 > 800) }'; then
    verdict="degraded"; reason="edge_total ${edge}ms > 800ms"
  fi
  status=$(awk -F'\t' 'NR==1 {e=$2; o=$8} END {print e "/" o}' "$rows")
  body_bytes=$(awk -F'\t' 'NR==1 {print $7 "/" $11}' "$rows")
  printf 'EDGE BASELINE | edge %sms | origin %sms | delta %sms | samples %s | verdict %s\n' \
    "$edge" "$origin" "$delta" "$n" "$verdict"
  printf 'DETAIL | edge_ttfb %sms | tls %sms | dns %sms | nginx %sms | upstream %sms | status %s | bytes %s | body_match %s/%s%s\n' \
    "$edge_ttfb" "$tls" "$dns" "$nginx" "$up" "$status" "$body_bytes" "$n" "$n" "${reason:+ | reason $reason}"
  printf 'RANGE | edge_total %s-%sms | edge_ttfb %s-%sms | baseline %sms | degrade_at %sms\n' \
    "$edge_total_min" "$edge_total_max" "$edge_ttfb_min" "$edge_ttfb_max" "$BASELINE_MS" "$threshold"
  rm -f "$rows"
  [ "$verdict" = "normal" ]
}

show_last() {
  if [ ! -s "$OUT_FILE" ]; then
    echo "EDGE BASELINE | empty | $OUT_FILE"
    return 1
  fi
  echo "EDGE BASELINE | last $SUMMARY_N | $OUT_FILE"
  if command -v column >/dev/null 2>&1; then
    { head -n 1 "$OUT_FILE"; tail -n +2 "$OUT_FILE" | tail -n "$SUMMARY_N"; } | column -t -s $'\t'
  else
    head -n 1 "$OUT_FILE"
    tail -n +2 "$OUT_FILE" | tail -n "$SUMMARY_N"
  fi
}

install_cron() {
  local line current
  line="17 * * * * EDGE_BASELINE_INTERVAL=3600 /data/home/gayme-deploy/tools/edge-baseline.sh --once >> /var/log/sakura-edge-baseline.log 2>&1 # sakura-edge-baseline"
  current=$(crontab -l 2>/dev/null || true)
  current=$(printf '%s\n' "$current" | grep -v 'sakura-edge-baseline' || true)
  { [ -n "$current" ] && printf '%s\n' "$current"; printf '%s\n' "$line"; } | crontab -
  echo "EDGE BASELINE CRON | installed | $line"
}

uninstall_cron() {
  local current
  current=$(crontab -l 2>/dev/null || true)
  current=$(printf '%s\n' "$current" | grep -v 'sakura-edge-baseline' || true)
  { [ -n "$current" ] && printf '%s\n' "$current"; } | crontab -
  echo "EDGE BASELINE CRON | removed"
}

if [ "$MODE" = "install-cron" ]; then install_cron; exit $?; fi
if [ "$MODE" = "uninstall-cron" ]; then uninstall_cron; exit $?; fi
if [ "$MODE" = "last" ]; then show_last; exit $?; fi
if [ "$MODE" = "summary" ]; then summary; exit $?; fi

ensure_header
fail=0
i=1
while [ "$i" -le "$SAMPLES" ]; do
  if ! append_sample "$i" "$SAMPLES"; then fail=1; fi
  if [ "$i" -lt "$SAMPLES" ]; then sleep "$INTERVAL"; fi
  i=$((i + 1))
done

summary
[ "$fail" -eq 0 ] || true
exit 0
