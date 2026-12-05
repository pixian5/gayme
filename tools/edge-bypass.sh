#!/usr/bin/env bash
# 边缘绕过探测：箱子公网 IP / IPv6 直连 vs InstaBox 边缘域名。
# 只读测量，不改线上。默认在盒子内运行；直连测试同时校验 Host/SNI 与首页标记。
set -uo pipefail

PUBLIC_URL="${EDGE_BYPASS_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
HOST="${EDGE_BYPASS_HOST:-$(printf '%s' "$PUBLIC_URL" | sed -E 's#^https?://([^/]+).*#\1#')}"
SAMPLES="${EDGE_BYPASS_SAMPLES:-3}"
TIMEOUT="${EDGE_BYPASS_TIMEOUT:-5}"
IP4="${EDGE_BYPASS_IP4:-}"
IP6="${EDGE_BYPASS_IP6:-}"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/edge-bypass.XXXXXX")" || exit 1
trap 'rm -rf "$TMP_DIR"' EXIT

ms() { awk -v v="$1" 'BEGIN { printf "%.1f", v*1000 }'; }
median3() { sort -n | awk '{a[NR]=$1} END { if (NR==0) print "NA"; else if (NR%2) printf "%.1f", a[(NR+1)/2]; else printf "%.1f", (a[NR/2]+a[NR/2+1])/2 }'; }
fmt_bypass() { case "$1" in n/a) printf 'n/a' ;; timeout) printf '>3000ms' ;; *) printf '%sms' "$1" ;; esac; }

# 输出 code|ttfb_ms；连接失败为 000|NA
probe() {
  local url="$1"; shift
  local out code dns conn app start total ttfb base
  out=$(curl -sS -o /dev/null --connect-timeout 3 --max-time "$TIMEOUT" \
    -w '%{http_code}|%{time_namelookup}|%{time_connect}|%{time_appconnect}|%{time_starttransfer}|%{time_total}' \
    "$@" "$url" 2>/dev/null) || { printf '000|NA'; return; }
  IFS='|' read -r code dns conn app start total <<< "$out"
  base="$app"
  [ "$base" = "0.000000" ] && base="$conn"
  ttfb=$(awk -v s="$start" -v b="$base" 'BEGIN { d=s-b; if (d < 0) d=0; printf "%.6f", d }')
  printf '%s|%s' "$code" "$(ms "$ttfb")"
}

# 3 次中位；只收 200
median_probe() {
  local url="$1"; shift
  local i out code v
  : > "$TMP_DIR/m"
  for i in $(seq 1 "$SAMPLES"); do
    out=$(probe "$url" "$@")
    IFS='|' read -r code v <<< "$out"
    [ "$code" = "200" ] && printf '%s\n' "$v" >> "$TMP_DIR/m"
  done
  median3 < "$TMP_DIR/m"
}

count_ok=0
summary=""
test_direct() {
  local label="$1" url="$2"; shift 2
  local out code v body="$TMP_DIR/body"
  out=$(curl -sS -o "$body" --connect-timeout 3 --max-time "$TIMEOUT" \
    -w '%{http_code}|%{time_total}' "$@" "$url" 2>/dev/null) || { summary="$summary $label=timeout"; return; }
  IFS='|' read -r code v <<< "$out"
  summary="$summary $label=${code}"
  if [ "$code" = "200" ] && grep -q 'id="game"' "$body" 2>/dev/null; then
    count_ok=$((count_ok + 1))
  fi
}

# 公网 IP：优先环境变量，其次外部回显
if [ -z "$IP4" ]; then
  IP4=$(curl -4 -sS --max-time 5 https://api.ipify.org 2>/dev/null || true)
  [ -n "$IP4" ] || IP4=$(curl -4 -sS --max-time 5 https://ifconfig.me 2>/dev/null || true)
fi
IP4=$(printf '%s' "${IP4:-n/a}" | tr -d '[:space:]')

# 全局 IPv6：没有就明确 n/a；只把 link-local 排除
if [ -z "$IP6" ]; then
  IP6=$(ip -6 addr show scope global 2>/dev/null | awk '/inet6 /{sub(/\/.*/,"",$2); print $2; exit}')
fi
IP6="${IP6:-n/a}"

EDGE=$(median_probe "$PUBLIC_URL/")
DIRECT_IP="timeout"
DIRECT6="n/a"

if [ "$IP4" != "n/a" ]; then
  test_direct "http80" "http://$IP4/" -H "Host: $HOST"
  test_direct "http8090" "http://$IP4:8090/" -H "Host: $HOST"
  test_direct "https443" "https://$HOST/" --resolve "$HOST:443:$IP4" -k
  test_direct "https2096" "https://oh.sbbz.tech:2096/" --resolve "oh.sbbz.tech:2096:$IP4" -k
  if [ "$count_ok" -gt 0 ]; then
    # 取第一个可用的 8090 直连做 TTFB；若只有 443，用 443
    DIRECT_IP=$(median_probe "http://$IP4:8090/" -H "Host: $HOST")
    [ "$DIRECT_IP" = "NA" ] && DIRECT_IP=$(median_probe "https://$HOST/" --resolve "$HOST:443:$IP4" -k)
  fi
fi

if [ "$IP6" != "n/a" ]; then
  DIRECT6=$(median_probe "https://[$IP6]/" -H "Host: $HOST" -k)
  [ "$DIRECT6" = "NA" ] && DIRECT6="timeout"
fi

DIRECT_OK=n
[ "$count_ok" -gt 0 ] && DIRECT_OK=y
[ "$DIRECT_IP" != "timeout" ] && [ "$DIRECT_IP" != "NA" ] || DIRECT_IP="timeout"

EDGE_FMT=$([ "$EDGE" = "NA" ] && printf 'NA' || printf '%sms' "$EDGE")
printf 'EDGE BYPASS | ip %s | ipv6 %s | edge %s | direct-ok %s | sni %s\n' \
  "$(fmt_bypass "$DIRECT_IP")" \
  "$(fmt_bypass "$DIRECT6")" \
  "$EDGE_FMT" "$DIRECT_OK" "$HOST"

echo "PUBLIC IP | $IP4 (egress; direct inbound tested)"
echo "IPV6 | $IP6 (global only; link-local ignored)"
echo "EDGE | $EDGE ms (public root, ${SAMPLES} median)"
echo "DIRECT |$summary"
echo "SNI | tested Host/SNI=$HOST; 2096 试 oh.sbbz.tech（证书 *.sbbz.tech）"
echo "RESULT | direct-ok=$DIRECT_OK (只有返回 200 且含 id=\"game\" 才算直连成功；TCP 超时即不可达)"
echo "NOTE | 若直连 200，仍需用对应证书域名作 SNI；该 IP 是出口 NAT，不代表有公网入站"
