#!/usr/bin/env bash
# TTFB 拆解：公网 -> InstaBox 边缘 -> docker-proxy -> sakura-web nginx -> app
# 只读测量，不改线上。默认在盒子内运行；每项 3 次取中位数。
set -uo pipefail

PUBLIC_URL="${TTFB_PUBLIC_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
NGINX_URL="${TTFB_NGINX_URL:-http://127.0.0.1:8090}"
APP_URL="${TTFB_APP_URL:-http://172.17.0.1:8096}"
CONTAINER_URL="${TTFB_CONTAINER_URL:-http://172.17.0.2}"
HOST80_URL="${TTFB_HOST80_URL:-http://127.0.0.1:80}"
SAMPLES="${TTFB_SAMPLES:-3}"
TIMEOUT="${TTFB_TIMEOUT:-10}"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/ttfb-split.XXXXXX")" || exit 1
trap 'rm -rf "$TMP_DIR"' EXIT
ROWS="$TMP_DIR/rows.tsv"
: > "$ROWS"

ms() { awk -v v="$1" 'BEGIN { if (v == "") v=0; printf "%.3f", v*1000 }'; }
num_or_na() { [ "$1" = "NA" ] || [ -z "$1" ] && printf 'NA' || printf '%.1f' "$1"; }

# 读一个 URL，输出：code|dns|tcp|tls|ttfb|total|size（单位秒，后转 ms）
probe_once() {
  local url="$1" out code dns conn app start total size ttfb base
  out=$(curl -sS -o /dev/null --max-time "$TIMEOUT" \
    -w '%{http_code}|%{time_namelookup}|%{time_connect}|%{time_appconnect}|%{time_starttransfer}|%{time_total}|%{size_download}' \
    "$url" 2>/dev/null) || { printf '000|0|0|0|0|0|0'; return; }
  IFS='|' read -r code dns conn app start total size <<< "$out"
  base="$app"
  [ "$base" = "0.000000" ] && base="$conn"
  ttfb=$(awk -v s="$start" -v b="$base" 'BEGIN { d=s-b; if (d < 0) d=0; printf "%.6f", d }')
  printf '%s|%s|%s|%s|%s|%s|%s' "$code" "$dns" "$conn" "$app" "$ttfb" "$total" "$size"
}

measure() {
  local label="$1" url="$2" i out code dns conn app ttfb total size
  for i in $(seq 1 "$SAMPLES"); do
    out=$(probe_once "$url")
    IFS='|' read -r code dns conn app ttfb total size <<< "$out"
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
      "$label" "$code" "$(ms "$dns")" "$(ms "$conn")" "$(ms "$app")" "$(ms "$ttfb")" "$(ms "$total")" "$size" "$i" >> "$ROWS"
  done
}

median() {
  local label="$1" col="$2"
  awk -F'\t' -v L="$label" -v C="$col" '$1==L && $2==200 {print $C}' "$ROWS" \
    | sort -n \
    | awk '{a[NR]=$1} END { if (NR==0) {print "NA"} else if (NR%2) {printf "%.1f", a[(NR+1)/2]} else {printf "%.1f", (a[NR/2]+a[NR/2+1])/2} }'
}

# 公网：首页（静态）与 API（走 nginx 反代）
measure "public-root" "$PUBLIC_URL/"
measure "public-api" "$PUBLIC_URL/api/health"
# 箱内：宿主 8090 -> 容器 nginx；容器 80 是 nginx 自身；8096 是 Node app
measure "box-host8090-root" "$NGINX_URL/"
measure "box-host8090-api" "$NGINX_URL/api/health"
measure "box-container80-root" "$CONTAINER_URL/"
measure "box-app8096-api" "$APP_URL/api/health"
measure "box-host80-root" "$HOST80_URL/"

PUBLIC_ROOT=$(median "public-root" 6)
PUBLIC_API=$(median "public-api" 6)
NGINX_ROOT=$(median "box-host8090-root" 6)
NGINX_API=$(median "box-host8090-api" 6)
CONTAINER_ROOT=$(median "box-container80-root" 6)
APP_API=$(median "box-app8096-api" 6)
HOST80=$(median "box-host80-root" 6)

# edge = 公网静态 TTFB - 箱内 nginx 静态 TTFB
# nginx = nginx 反代 /api TTFB - app 直连 TTFB
# upstream = app 直连 TTFB
EDGE=$(awk -v p="$PUBLIC_ROOT" -v n="$NGINX_ROOT" 'BEGIN { if (p=="NA"||n=="NA") {print "NA"; exit} d=p-n; if (d<0) d=0; printf "%.1f", d }')
NGINX=$(awk -v p="$NGINX_API" -v a="$APP_API" 'BEGIN { if (p=="NA"||a=="NA") {print "NA"; exit} d=p-a; if (d<0) d=0; printf "%.1f", d }')
UPSTREAM=$(num_or_na "$APP_API")

# 代理层：edge(TLS/路由) + sakura-web nginx = 2 个 HTTP 代理；docker-proxy 只是 L4 端口转发，不计
LAYERS=2
BOTTLENECK=$(awk -v e="$EDGE" -v n="$NGINX" -v u="$UPSTREAM" 'BEGIN {
  if (u=="NA") u=0; if (n=="NA") n=0; if (e=="NA") e=0;
  if (u >= 50 && u >= n && u >= e) print "upstream";
  else if (n >= 50 && n >= e) print "nginx";
  else if (e >= 50) print "edge";
  else if (e >= n && e >= u) print "edge";
  else if (n >= u) print "nginx";
  else print "upstream";
}')

printf 'TTFB SPLIT | edge %s | nginx %s | upstream %s | layers %s | bottleneck %s\n' \
  "$(num_or_na "$EDGE")ms" "$(num_or_na "$NGINX")ms" "$(num_or_na "$UPSTREAM")ms" "$LAYERS" "$BOTTLENECK"

echo "SAMPLES | public=${SAMPLES}x2 box=${SAMPLES}x5 | TTFB medians (ms):"
for label in public-root public-api box-host8090-root box-host8090-api box-container80-root box-app8096-api box-host80-root; do
  printf '  %-20s %s\n' "$label" "$(median "$label" 6)"
done

echo "PATH | client -> instabox edge(TLS) -> docker-proxy:8090 -> sakura-web nginx:80 -> static file; /api -> node:8096"
echo "ROUTE | host80=$(num_or_na "$HOST80") (404, not site) container80=$(num_or_na "$CONTAINER_ROOT")ms host8090=$(num_or_na "$NGINX_ROOT")ms"
echo "EDGE | public-root=$(num_or_na "$PUBLIC_ROOT")ms nginx-root=$(num_or_na "$NGINX_ROOT")ms edge=$(num_or_na "$EDGE")ms"
echo "HOPS | client -> edge -> docker-proxy:8090 -> nginx:80 -> static; /api -> node:8096"
echo "PROXY | nginx-api=$(num_or_na "$NGINX_API")ms app-api=$(num_or_na "$APP_API")ms nginx-overhead=$(num_or_na "$NGINX")ms"

HOST=$(printf '%s' "$PUBLIC_URL" | sed -E 's#^https?://([^/]+).*#\1#')
echo "DNS | $(getent ahostsv4 "$HOST" 2>/dev/null | awk '{print $1}' | sort -u | paste -sd, -)"
HEADERS=$(curl -sS -D - -o /dev/null --max-time "$TIMEOUT" "$PUBLIC_URL/" 2>/dev/null || true)
SERVER=$(printf '%s' "$HEADERS" | awk 'BEGIN{IGNORECASE=1}/^server:/{gsub("\r","");print $2;exit}')
VIA=$(printf '%s' "$HEADERS" | awk 'BEGIN{IGNORECASE=1}/^via:/{gsub("\r","");print $2;exit}')
CFRAY=$(printf '%s' "$HEADERS" | awk 'BEGIN{IGNORECASE=1}/^cf-ray:/{gsub("\r","");print $2;exit}')
ROBOTS=$(printf '%s' "$HEADERS" | awk 'BEGIN{IGNORECASE=1}/^x-robots-tag:/{sub(/^[^:]+: */,"");gsub("\r","");print;exit}')
ISSUER=$(echo | openssl s_client -connect "$HOST:443" -servername "$HOST" 2>/dev/null | openssl x509 -noout -issuer 2>/dev/null | head -1)
echo "HEADERS | server=${SERVER:-?} via=${VIA:-none} cf-ray=${CFRAY:-none} x-robots-tag=${ROBOTS:-none}"
echo "TLS | issuer=${ISSUER:-unknown}"

exit 0
