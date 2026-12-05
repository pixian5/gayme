#!/usr/bin/env bash
# should-restart.sh 的隔离自测：在临时 git 仓库里造提交，不碰主仓库。
# 用法：bash tools/test_should_restart.sh
set -u

HERE=$(cd "$(dirname "$0")" && pwd)
SRC="$HERE/should-restart.sh"
W=$(mktemp -d /tmp/should-restart-test.XXXXXX)
trap 'rm -rf "$W"' EXIT
REPO="$W/repo"

git init -q "$REPO"
cd "$REPO" || exit 1
git config user.name "should-restart-test"
git config user.email "should-restart-test@example.invalid"
mkdir -p tools .github/workflows server docs
cp "$SRC" tools/should-restart.sh
chmod +x tools/should-restart.sh
printf 'base\n' > base.txt
git add .
git commit -q -m "base"
BASE=$(git rev-parse HEAD)

fail=0
run_case() {
  local name="$1" base="$2" target="$3" want_first="$4" want_rc="$5" want_line="${6:-}"
  local out rc first
  out=$(bash tools/should-restart.sh "$base" "$target" 2>&1)
  rc=$?
  printf '\n=== %s ===\n%s\nEXIT:%s\n' "$name" "$out" "$rc"
  first=$(printf '%s\n' "$out" | head -n1)
  if [ "$first" != "$want_first" ]; then
    echo "  失败：首行是「$first」，预期「$want_first」"
    fail=1
  fi
  if [ "$rc" -ne "$want_rc" ]; then
    echo "  失败：退出码是 $rc，预期 $want_rc"
    fail=1
  fi
  if [ -n "$want_line" ] && ! printf '%s\n' "$out" | grep -Fqx -- "$want_line"; then
    echo "  失败：输出里找不到「$want_line」"
    fail=1
  fi
}

# 例 1：只改 tools/ → 非运行时，skip
printf 'x\n' > tools/x
git add tools/x
git commit -q -m "case tools/x"
C1=$(git rev-parse HEAD)
run_case "只改 tools/x" "$BASE" "$C1" "skip" 0

# 例 2：只改 .github/workflows/ → 非运行时，skip
printf 'y\n' > .github/workflows/y
git add .github/workflows/y
git commit -q -m "case .github/workflows/y"
C2=$(git rev-parse HEAD)
run_case "只改 .github/workflows/y" "$C1" "$C2" "skip" 0

# 例 3：只改 server/ → 运行时，restart 并列出文件
printf 'z\n' > server/z
git add server/z
git commit -q -m "case server/z"
C3=$(git rev-parse HEAD)
run_case "只改 server/z" "$C2" "$C3" "restart" 1 "server/z"

# 附加：中文运行时路径，确认 core.quotePath=false 未失效
printf 'zh\n' > 'server/中文.js'
git add -- 'server/中文.js'
git commit -q -m "case server/中文.js"
C4=$(git rev-parse HEAD)
run_case "中文运行时路径 server/中文.js" "$C3" "$C4" "restart" 1 "server/中文.js"

echo
if [ "$fail" -eq 0 ]; then
  echo "should-restart 自测：全部通过"
else
  echo "should-restart 自测：有失败"
  exit 1
fi
