#!/usr/bin/env bash
# verify-fallback.sh — 发布后快速验证 GitHub Pages 的 fallback 镜像是否真的生效。
# 用法：
#   tools/verify-fallback.sh [--base URL] [--wait N]
#   --wait N  失败后每 15 秒重试，最多额外重试 N 次；PASS 立即退出。
# 默认 base：https://pixian5.github.io/gayme/fallback/
set -u

BASE="https://pixian5.github.io/gayme/fallback/"
WAIT_MAX=0
TOTAL=5
PASS_COUNT=0

# 期望版本与指纹从当前仓库读取，避免每次发版手改脚本。
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXPECTED_VERSION="$(tr -d '\r\n' < "$ROOT/VERSION" 2>/dev/null || true)"
EXPECTED_FP="$(grep -oE '\?v=[0-9]+\.[0-9]+\.[0-9]+-[0-9a-f]+' "$ROOT/index.html" 2>/dev/null | head -1 | sed 's/^?v=//')"
if [ -z "$EXPECTED_VERSION" ] || [ -z "$EXPECTED_FP" ]; then
  echo "无法从仓库读取 VERSION 或构建指纹" >&2
  exit 2
fi

usage() {
  cat <<'EOF'
用法: tools/verify-fallback.sh [--base URL] [--wait N]

  --base URL  覆盖默认 base（默认 https://pixian5.github.io/gayme/fallback/）
  --wait N    失败后每 15 秒重试，最多额外重试 N 次；PASS 立即退出
  -h, --help  显示帮助

退出码：0=PASS，1=FAIL，2=参数错误
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --base)
      if [ "$#" -lt 2 ]; then
        echo "缺少 --base 的 URL" >&2
        exit 2
      fi
      BASE="$2"
      shift 2
      ;;
    --wait)
      if [ "$#" -lt 2 ]; then
        echo "缺少 --wait 的次数" >&2
        exit 2
      fi
      WAIT_MAX="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "未知参数: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

case "$WAIT_MAX" in
  ''|*[!0-9]*)
    echo "--wait 必须是非负整数" >&2
    exit 2
    ;;
esac

# 统一保留尾部斜杠，避免 base/VERSION、base/sw.js 拼错。
BASE="${BASE%/}/"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# 固定选取一个 JS 和一个图片，确保部署包确实带上了按需资源。
JS_PATH="js/main.bundle.js"
IMG_PATH="assets/cg/cg_festival-480.webp"

# 返回最终 HTTP 码；网络错误返回 000，不中断后续检查。
fetch() {
  local url="$1"
  local out="$2"
  local code
  code="$(curl -sS -L --max-time 20 -o "$out" -w '%{http_code}' "$url" 2>/dev/null || true)"
  [ -n "$code" ] || code="000"
  printf '%s' "$code"
}

# 输出单条检查：HTTP 码、关键字符串命中情况、PASS/FAIL。
report() {
  local name="$1"
  local code="$2"
  local key="$3"
  local ok="$4"
  local result="FAIL"

  if [ "$ok" -eq 1 ]; then
    PASS_COUNT=$((PASS_COUNT + 1))
    result="PASS"
  fi

  printf '%-10s HTTP %-3s  %-34s %s\n' "$name" "$code" "$key" "$result"
}

run_checks() {
  PASS_COUNT=0

  # 1) 首页：HTTP 200 且包含新的内容指纹。
  local code h ok
  code="$(fetch "$BASE" "$TMP/base.html")"
  h="n"
  if grep -Fq "?v=${EXPECTED_FP}" "$TMP/base.html" 2>/dev/null; then
    h="y"
  fi
  ok=0
  [ "$code" = "200" ] && [ "$h" = "y" ] && ok=1
  report "base" "$code" "fp:?v=${EXPECTED_FP}=$h" "$ok"

  # 2) VERSION：HTTP 200 且正文精确等于当前仓库版本。
  local version h ok
  code="$(fetch "${BASE}VERSION" "$TMP/version")"
  version=""
  if [ -f "$TMP/version" ]; then
    version="$(tr -d '\r\n' < "$TMP/version" 2>/dev/null || true)"
  fi
  h="n"
  [ "$version" = "$EXPECTED_VERSION" ] && h="y"
  ok=0
  [ "$code" = "200" ] && [ "$h" = "y" ] && ok=1
  report "VERSION" "$code" "body=${EXPECTED_VERSION}=$h" "$ok"

  # 3) sw.js：HTTP 200，且同时含 302 跳转、409 分支和当前缓存版本。
  local h302 h409 hcache ok
  code="$(fetch "${BASE}sw.js" "$TMP/sw.js")"
  h302="n"
  h409="n"
  hcache="n"
  if grep -Fq '302' "$TMP/sw.js" 2>/dev/null; then
    h302="y"
  fi
  if grep -Fq 'status === 409' "$TMP/sw.js" 2>/dev/null; then
    h409="y"
  fi
  if grep -Fq "sakura-v${EXPECTED_VERSION}" "$TMP/sw.js" 2>/dev/null; then
    hcache="y"
  fi
  ok=0
  [ "$code" = "200" ] && [ "$h302" = "y" ] && [ "$h409" = "y" ] && [ "$hcache" = "y" ] && ok=1
  report "sw.js" "$code" "302=$h302 409=$h409 cache=$hcache" "$ok"

  # 4) 任取一个 JS：HTTP 200 且非空。
  local size
  code="$(fetch "${BASE}${JS_PATH}" "$TMP/main.js")"
  size=0
  if [ -f "$TMP/main.js" ]; then
    size="$(wc -c < "$TMP/main.js" | tr -d ' ')"
  fi
  h="n"
  [ "$code" = "200" ] && [ "$size" -gt 0 ] && h="y"
  ok=0
  [ "$h" = "y" ] && ok=1
  report "js" "$code" "nonempty=$h" "$ok"

  # 5) 任取一个图片：HTTP 200 且非空。
  code="$(fetch "${BASE}${IMG_PATH}" "$TMP/image.webp")"
  size=0
  if [ -f "$TMP/image.webp" ]; then
    size="$(wc -c < "$TMP/image.webp" | tr -d ' ')"
  fi
  h="n"
  [ "$code" = "200" ] && [ "$size" -gt 0 ] && h="y"
  ok=0
  [ "$h" = "y" ] && ok=1
  report "image" "$code" "nonempty=$h" "$ok"

  echo "RESULT: $([ "$PASS_COUNT" -eq "$TOTAL" ] && echo PASS || echo FAIL) ($PASS_COUNT/$TOTAL)"
  [ "$PASS_COUNT" -eq "$TOTAL" ]
}

attempt=0
while :; do
  echo "=== fallback verify attempt $((attempt + 1)) ==="
  echo "base: $BASE"
  if run_checks; then
    exit 0
  fi

  if [ "$attempt" -ge "$WAIT_MAX" ]; then
    exit 1
  fi

  attempt=$((attempt + 1))
  echo "WAIT: 15 秒后重试（$attempt/$WAIT_MAX）"
  sleep 15
done
