#!/usr/bin/env bash
# HRR（HelloRetryRequest）探针：对比默认 ClientHello 与强制 P-256 的 key_share / 握手轮数。
# 用法：HOST=... SAMPLES=9 bash tools/hrr-probe.sh
# 说明：controllable 默认 n，因为站点/浏览器用户无法改首包 key_share；实验室强制 P-256 只用于证明原因。
set -uo pipefail

HOST="${HOST:-8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
SAMPLES="${SAMPLES:-7}"
TIMEOUT="${TIMEOUT:-15}"
CONTROLLABLE="${HRR_CONTROLLABLE:-n}"

command -v openssl >/dev/null 2>&1 || { echo "HRR FIX | error openssl missing"; exit 1; }

TD="$(mktemp -d)"
trap 'rm -rf "$TD"' EXIT
REQ="$TD/req.txt"
printf 'GET / HTTP/1.1\r\nHost: %s\r\nConnection: close\r\n\r\n' "$HOST" > "$REQ"

# 默认握手：OpenSSL 3 默认首包只带 X25519 / 部分版本带混合组，不带 P-256。
openssl s_client -connect "$HOST:443" -servername "$HOST" -tls1_3 -trace \
  < "$REQ" > "$TD/default.trace" 2>&1 || true

# 强制客户端首包带 P-256；服务端不必再发 HRR。
openssl s_client -connect "$HOST:443" -servername "$HOST" -tls1_3 -groups P-256 -trace \
  < "$REQ" > "$TD/p256.trace" 2>&1 || true

client_group() {
  awk '
    /ClientHello, Length/ { in_ch = 1; next }
    in_ch && /NamedGroup:/ { print $2; exit }
  ' "$1"
}

server_group() {
  awk '
    /ServerHello, Length/ { in_sh = 1; next }
    in_sh && /NamedGroup:/ { print $2; exit }
  ' "$1"
}

hello_count() {
  grep -c 'ClientHello, Length' "$1" 2>/dev/null || true
}

C_GROUP="$(client_group "$TD/default.trace")"
S_GROUP="$(server_group "$TD/default.trace")"
P_GROUP="$(client_group "$TD/p256.trace")"
C_HELLO="$(hello_count "$TD/default.trace")"
P_HELLO="$(hello_count "$TD/p256.trace")"

MISSING="$S_GROUP"
case "$MISSING" in
  secp256r1) MISSING="P-256" ;;
  ecdh_x25519) MISSING="X25519" ;;
esac
[ -n "$C_GROUP" ] && [ "$C_GROUP" = "$S_GROUP" ] && MISSING="none"
RTT_BEFORE=1
[ "$C_HELLO" -gt 1 ] 2>/dev/null && RTT_BEFORE=2
RTT_AFTER=1
[ "$P_HELLO" -gt 1 ] 2>/dev/null && RTT_AFTER=2

# 从 tls-cost 取重复采样的 TLS 中位；它已经做了 full / 强制 P-256 成对采样。
TLS_OUT="$(TLS_COST_SAMPLES="$SAMPLES" TLS_COST_TIMEOUT="$TIMEOUT" bash "$(dirname "$0")/tls-cost.sh" 2>&1 || true)"
FULL_TLS="$(printf '%s\n' "$TLS_OUT" | sed -n 's/.*full_tls \([0-9.]*\)ms.*/\1/p' | head -1)"
P256_TLS="$(printf '%s\n' "$TLS_OUT" | sed -n 's/.*p256_tls \([0-9.]*\)ms.*/\1/p' | head -1)"
[ -n "$FULL_TLS" ] || FULL_TLS="NA"
[ -n "$P256_TLS" ] || P256_TLS="NA"

echo "HRR TRACE | default client=${C_GROUP:-NA} server=${S_GROUP:-NA} hello=${C_HELLO} | p256 client=${P_GROUP:-NA} hello=${P_HELLO}"
echo "HRR TRACE | ticket/resumption: $(printf '%s\n' "$TLS_OUT" | sed -n 's/^TLS COST | /TLS COST | /p' | head -1)"
echo "HRR FIX | missing-group ${MISSING:-NA} | rtt before/after ${RTT_BEFORE}/${RTT_AFTER} | tls before/after ${FULL_TLS}/${P256_TLS} | controllable ${CONTROLLABLE}"
