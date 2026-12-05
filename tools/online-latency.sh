#!/usr/bin/env bash
# 线上延迟拆解（v3.5.37）：对 5 个关键路径各采样 3 次，拆出 DNS / TCP / TLS / TTFB / total，
# 并在盒子内用 127.0.0.1 测同一服务作对照，区分应用慢与公网绕行。
# 用法（盒子内跑最完整）：
#   bash tools/online-latency.sh
#   ONLINE_LATENCY_URL=https://example.com bash tools/online-latency.sh
# 输出末行：ONLINE LATENCY | dns <ms> | tcp <ms> | tls <ms> | ttfb <ms> | total <ms> | local <ms> | bottleneck <段>
set -u

PUBLIC_URL="${ONLINE_LATENCY_URL:-${SAKURA_PUBLIC_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}}"
PUBLIC_URL="${PUBLIC_URL%/}"
LOCAL_URL="${ONLINE_LATENCY_LOCAL_URL:-http://127.0.0.1:8090}"
LOCAL_URL="${LOCAL_URL%/}"
SAMPLES="${ONLINE_LATENCY_SAMPLES:-3}"
case "$SAMPLES" in ''|*[!0-9]*|0) SAMPLES=3 ;; esac
CONNECT_TIMEOUT="${ONLINE_LATENCY_CONNECT_TIMEOUT:-5}"
MAX_TIME="${ONLINE_LATENCY_MAX_TIME:-15}"
TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/sakura-latency.XXXXXX") || exit 1
trap 'rm -rf "$TMP_DIR"' EXIT
ROWS="$TMP_DIR/rows"
: > "$ROWS"

# 毫秒化；空值按 0 处理，失败样本仍保留在分母里。
ms() {
  awk -v v="${1:-0}" 'BEGIN { if (v == "" || v !~ /^[0-9.]+$/) v = 0; printf "%.1f", v * 1000 }'
}

# 单次请求，输出一行 TSV：scope item code dns_ms tcp_ms tls_ms ttfb_ms total_ms bytes
one() {
  local scope="$1" item="$2" url="$3" body="$4"
  local meta code dns_s tcp_s tls_s ttfb_s total_s bytes rc=0
  local dns_ms tcp_ms tls_ms ttfb_ms total_ms
  meta=$(curl -sS --connect-timeout "$CONNECT_TIMEOUT" --max-time "$MAX_TIME" \
    -o "$body" -w '%{http_code} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total} %{size_download}' \
    "$url" 2>/dev/null) || rc=$?
  read -r code dns_s tcp_s tls_s ttfb_s total_s bytes <<< "$meta"
  [ -n "$code" ] || code="000"
  [ "$rc" -eq 28 ] && code="000"
  [ -n "$bytes" ] || bytes="0"
  dns_ms=$(ms "$dns_s")
  tcp_ms=$(awk -v a="$(ms "$tcp_s")" -v b="$(ms "$dns_s")" 'BEGIN{printf "%.1f", a-b}')
  if [ "${tls_s:-0}" != "0" ] && [ "${tls_s:-0}" != "0.000000" ]; then
    tls_ms=$(awk -v a="$(ms "$tls_s")" -v b="$(ms "$tcp_s")" 'BEGIN{printf "%.1f", a-b}')
    ttfb_ms=$(awk -v a="$(ms "$ttfb_s")" -v b="$(ms "$tls_s")" 'BEGIN{printf "%.1f", a-b}')
  else
    tls_ms="0.0"
    ttfb_ms=$(awk -v a="$(ms "$ttfb_s")" -v b="$(ms "$tcp_s")" 'BEGIN{printf "%.1f", a-b}')
  fi
  total_ms=$(ms "$total_s")
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$scope" "$item" "$code" "$dns_ms" "$tcp_ms" "$tls_ms" "$ttfb_ms" "$total_ms" "$bytes" >> "$ROWS"
}

# 一个 scope 的 5 项 × SAMPLES 次；index 的最后一个响应体用于解析主 JS/CSS。
measure_scope() {
  local scope="$1" base="$2" i main_js main_css index_body js_url css_url
  index_body="$TMP_DIR/${scope}-index.body"
  for i in $(seq 1 "$SAMPLES"); do
    one "$scope" "version" "$base/VERSION" "$TMP_DIR/${scope}-version.body"
  done
  for i in $(seq 1 "$SAMPLES"); do
    one "$scope" "index" "$base/" "$index_body"
  done
  main_js=$(sed -n 's/.*<script[^>]*src="\([^"]*main\.bundle\.js[^"]*\)".*/\1/p' "$index_body" 2>/dev/null | head -n1)
  main_css=$(sed -n 's/.*<link[^>]*href="\([^"]*style\.min\.css[^"]*\)".*/\1/p' "$index_body" 2>/dev/null | head -n1)
  [ -n "$main_js" ] || main_js="/js/main.bundle.js"
  [ -n "$main_css" ] || main_css="/css/style.min.css"
  case "$main_js" in http://*|https://*) js_url="$main_js" ;; /*) js_url="$base$main_js" ;; *) js_url="$base/$main_js" ;; esac
  case "$main_css" in http://*|https://*) css_url="$main_css" ;; /*) css_url="$base$main_css" ;; *) css_url="$base/$main_css" ;; esac
  for i in $(seq 1 "$SAMPLES"); do
    one "$scope" "main-js" "$js_url" "$TMP_DIR/${scope}-main-js.body"
    one "$scope" "css" "$css_url" "$TMP_DIR/${scope}-css.body"
    one "$scope" "api-health" "$base/api/health" "$TMP_DIR/${scope}-api.body"
  done
}

# 取某 scope 的 5 项总耗时中位数；没有有效样本输出 N/A。
median_total() {
  local scope="$1" f
  f="$TMP_DIR/${scope}-totals"
  awk -F '\t' -v s="$scope" '$1 == s && $3 == "200" {print $8}' "$ROWS" | sort -n > "$f"
  if [ ! -s "$f" ]; then printf 'N/A\n'; return; fi
  awk '{a[NR]=$1} END { if (NR % 2) print a[(NR+1)/2]; else printf "%.1f\n", (a[NR/2]+a[NR/2+1])/2 }' "$f"
}

# 取所有 public 样本某列的中位数（dns/tcp/tls/ttfb/total 对应列 4..8）。
median_public_col() {
  local col="$1" f
  f="$TMP_DIR/public-col-$col"
  awk -F '\t' -v c="$col" '$1 == "public" && $3 == "200" {print $c}' "$ROWS" | sort -n > "$f"
  if [ ! -s "$f" ]; then printf 'N/A\n'; return; fi
  awk '{a[NR]=$1} END { if (NR % 2) print a[(NR+1)/2]; else printf "%.1f\n", (a[NR/2]+a[NR/2+1])/2 }' "$f"
}

measure_scope public "$PUBLIC_URL"
measure_scope local "$LOCAL_URL"

DNS=$(median_public_col 4)
TCP=$(median_public_col 5)
TLS=$(median_public_col 6)
TTFB=$(median_public_col 7)
TOTAL=$(median_public_col 8)
LOCAL=$(median_total local)

# 判定：local 快而 public 慢 → 公网路径；TLS/TTFB 占大头则标出具体段。
if [ "$LOCAL" = "N/A" ]; then
  BOTTLENECK="unknown"
elif [ "$(awk -v x="$LOCAL" 'BEGIN{print (x > 100)}')" = "1" ]; then
  BOTTLENECK="box/app"
elif [ "$(awk -v x="$TLS" 'BEGIN{print (x >= 100)}')" = "1" ] && \
     [ "$(awk -v x="$TTFB" 'BEGIN{print (x >= 100)}')" = "1" ]; then
  BOTTLENECK="public-tls+ttfb"
elif [ "$(awk -v x="$TTFB" 'BEGIN{print (x >= 100)}')" = "1" ]; then
  BOTTLENECK="public-ttfb"
elif [ "$(awk -v x="$TCP" 'BEGIN{print (x >= 50)}')" = "1" ] || \
     [ "$(awk -v x="$DNS" 'BEGIN{print (x >= 50)}')" = "1" ]; then
  BOTTLENECK="public-connect"
else
  BOTTLENECK="public-route"
fi

printf 'ONLINE LATENCY | dns %sms | tcp %sms | tls %sms | ttfb %sms | total %sms | local %sms | bottleneck %s\n' \
  "$DNS" "$TCP" "$TLS" "$TTFB" "$TOTAL" "$LOCAL" "$BOTTLENECK"
printf 'SAMPLES | public=5x%s local=5x%s | totals by item (ms):\n' "$SAMPLES" "$SAMPLES"
awk -F '\t' '
  $3 != "200" { next }
  { key=$1 "/" $2; n[key]++; sum[key]+=$8 }
  END {
    for (k in n) printf "  %-20s %6.1f\n", k, sum[k]/n[k]
  }
' "$ROWS" | sort
