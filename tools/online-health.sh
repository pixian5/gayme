#!/usr/bin/env bash
# 线上健康巡检（v3.5.36）：部署后/定时检查公网实际可用性，不依赖 node / python。
# 检查 5 项：/VERSION、/、主 JS、CSS、/api/health。
# 每项输出状态码、耗时、字节数；非 200、超时或明显空响应都算 fail。
# 用法：
#   bash tools/online-health.sh
#   ONLINE_HEALTH_URL=https://example.com bash tools/online-health.sh
#   ONLINE_HEALTH_URL=https://example.com/wrong-path bash tools/online-health.sh  # 负例
# 输出末行：ONLINE HEALTH | version <v> | checks <n>/<n> | p95 <ms> | fail <n>
# 退出码：全通过 0，任一 fail 1。
set -u

BASE_URL="${ONLINE_HEALTH_URL:-${SAKURA_PUBLIC_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}}"
BASE_URL="${BASE_URL%/}"
CONNECT_TIMEOUT="${ONLINE_HEALTH_CONNECT_TIMEOUT:-5}"
MAX_TIME="${ONLINE_HEALTH_MAX_TIME:-15}"
TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/sakura-online-health.XXXXXX") || {
  echo "ONLINE HEALTH | version unknown | checks 0/5 | p95 0 | fail 1" >&2
  exit 1
}
trap 'rm -rf "$TMP_DIR"' EXIT
LAT_FILE="$TMP_DIR/latencies"
: > "$LAT_FILE"

TOTAL=0
PASS=0
FAIL=0
VERSION="unknown"

# 把相对路径拼到 BASE_URL；绝对 URL 原样使用。
join_url() {
  case "$1" in
    http://*|https://*) printf '%s\n' "$1" ;;
    /*) printf '%s%s\n' "$BASE_URL" "$1" ;;
    *) printf '%s/%s\n' "$BASE_URL" "$1" ;;
  esac
}

# 单次 GET：输出 "状态码 耗时ms 字节数 curl退出码"；耗时始终有值，失败不中断整轮。
fetch() {
  local url="$1" body="$2" meta code secs bytes rc=0 ms
  meta=$(curl -sS --connect-timeout "$CONNECT_TIMEOUT" --max-time "$MAX_TIME" \
    -o "$body" -w '%{http_code} %{time_total} %{size_download}' "$url" 2>/dev/null) || rc=$?
  code=$(printf '%s\n' "$meta" | awk '{print $1; exit}')
  secs=$(printf '%s\n' "$meta" | awk '{print $2; exit}')
  bytes=$(printf '%s\n' "$meta" | awk '{print $3; exit}')
  [ -n "$code" ] || code="000"
  case "$secs" in ''|*[!0-9.]*) secs="0" ;; esac
  case "$bytes" in ''|*[!0-9]*) bytes="0" ;; esac
  ms=$(awk -v v="$secs" 'BEGIN { printf "%.1f", v * 1000 }')
  printf '%s %s %s %s\n' "$code" "$ms" "$bytes" "$rc"
}

# 一项检查：$1 序号，$2 名称，$3 URL，$4 最小字节数（0 表示只要求非空）。
check() {
  local idx="$1" name="$2" url="$3" min_bytes="${4:-1}"
  local body="$TMP_DIR/body-$idx" result code ms bytes rc status ok=0
  TOTAL=$((TOTAL + 1))
  result=$(fetch "$url" "$body")
  read -r code ms bytes rc <<< "$result"
  if [ "$rc" -eq 28 ] || [ "$code" = "000" ]; then
    status="FAIL(timeout)"
  elif [ "$code" != "200" ]; then
    status="FAIL"
  elif [ "$bytes" -lt "$min_bytes" ]; then
    status="FAIL(empty)"
  else
    status="PASS"
    ok=1
  fi
  if [ "$ok" = 1 ]; then
    PASS=$((PASS + 1))
  else
    FAIL=$((FAIL + 1))
  fi
  printf 'CHECK %s/5 | %-10s | %s | %6.1fms | %6sB | %s\n' \
    "$idx" "$name" "$code" "$ms" "$bytes" "$status"
  printf '%s\n' "$ms" >> "$LAT_FILE"
}

# 1) /VERSION：既做 200 检查，也把响应体作为输出里的 version。
VERSION_BODY="$TMP_DIR/version"
VERSION_RESULT=$(fetch "$(join_url "/VERSION")" "$VERSION_BODY")
read -r VERSION_CODE VERSION_MS VERSION_BYTES VERSION_RC <<< "$VERSION_RESULT"
VERSION_RAW=$(tr -d '\r\n' < "$VERSION_BODY" 2>/dev/null | head -c 64)
case "$VERSION_RAW" in
  [0-9]*.[0-9]*.[0-9]*) VERSION="$VERSION_RAW" ;;
  *) VERSION="unknown" ;;
esac
TOTAL=$((TOTAL + 1))
if [ "$VERSION_RC" -eq 28 ] || [ "$VERSION_CODE" = "000" ]; then
  VERSION_STATUS="FAIL(timeout)"
elif [ "$VERSION_CODE" != "200" ] || [ "$VERSION" = "unknown" ]; then
  VERSION_STATUS="FAIL"
else
  VERSION_STATUS="PASS"
  PASS=$((PASS + 1))
fi
[ "$VERSION_STATUS" = "PASS" ] || FAIL=$((FAIL + 1))
printf 'CHECK 1/5 | %-10s | %s | %6.1fms | %6sB | %s\n' \
  "/VERSION" "$VERSION_CODE" "$VERSION_MS" "$VERSION_BYTES" "$VERSION_STATUS"
printf '%s\n' "$VERSION_MS" >> "$LAT_FILE"

# 2) 首页；同时从首页解析主 JS 与 CSS 路径，供后续两项使用。
check 2 "/" "$BASE_URL/" 1
INDEX_BODY="$TMP_DIR/body-2"
MAIN_JS=$(sed -n 's/.*<script[^>]*src="\([^"]*main\.bundle\.js[^"]*\)".*/\1/p' "$INDEX_BODY" 2>/dev/null | head -n1)
MAIN_CSS=$(sed -n 's/.*<link[^>]*href="\([^"]*style\.min\.css[^"]*\)".*/\1/p' "$INDEX_BODY" 2>/dev/null | head -n1)
[ -n "$MAIN_JS" ] || MAIN_JS="/js/main.bundle.js"
[ -n "$MAIN_CSS" ] || MAIN_CSS="/css/style.min.css"

# 3) 主 JS：要求 200 且解码后 >2KB，避免截断/白屏。
check 3 "main.js" "$(join_url "$MAIN_JS")" 2048
# 4) CSS：要求 200 且非空。
check 4 "style.css" "$(join_url "$MAIN_CSS")" 1
# 5) 关键接口：账号健康检查。
check 5 "api/health" "$(join_url "/api/health")" 1

P95=$(awk '
  { v[NR] = $1 + 0 }
  END {
    if (NR == 0) { print "0"; exit }
    for (i = 2; i <= NR; i++) {
      x = v[i]; j = i - 1
      while (j >= 1 && v[j] > x) { v[j + 1] = v[j]; j-- }
      v[j + 1] = x
    }
    idx = int((NR * 95 + 99) / 100)   # ceil(0.95*n)
    if (idx < 1) idx = 1
    if (idx > NR) idx = NR
    printf "%.0f", v[idx]
  }
' "$LAT_FILE")

printf 'ONLINE HEALTH | version %s | checks %s/5 | p95 %sms | fail %s\n' \
  "$VERSION" "$PASS" "$P95" "$FAIL"
[ "$FAIL" -eq 0 ]
