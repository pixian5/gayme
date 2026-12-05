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
  local name="$1" base="$2" target="$3" want_first="$4" want_rc="$5" want_line="${6:-}" want_absent="${7:-}"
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
  if [ -n "$want_absent" ] && printf '%s\n' "$out" | grep -Fqx -- "$want_absent"; then
    echo "  失败：输出里不应出现「$want_absent」"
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

# 例 5：同一区间 docs/x.md + server/y.js → 运行时优先，restart，只列运行时文件
printf 'doc\n' > docs/x.md
printf 'y\n' > server/y.js
git add docs/x.md server/y.js
git commit -q -m "case docs + server"
C5=$(git rev-parse HEAD)
run_case "混合 docs/x.md + server/y.js" "$C4" "$C5" "restart" 1 "server/y.js" "docs/x.md"

# 例 6：同一区间 docs/x.md + tools/z.sh → 全部非运行时，skip
printf 'doc changed\n' >> docs/x.md
printf 'z\n' > tools/z.sh
git add docs/x.md tools/z.sh
git commit -q -m "case docs + tools"
C6=$(git rev-parse HEAD)
run_case "混合 docs/x.md + tools/z.sh" "$C5" "$C6" "skip" 0

# 例 7：VERSION 单独改 → 站点可见版本号，restart
printf '9.9.9\n' > VERSION
git add VERSION
git commit -q -m "case VERSION"
C7=$(git rev-parse HEAD)
run_case "只改 VERSION" "$C6" "$C7" "restart" 1 "VERSION"

# 例 8：package.json 单独改 → 只影响本地构建/工具链，cron 不构建，skip
printf '{"name":"test"}\n' > package.json
git add package.json
git commit -q -m "case package.json"
C8=$(git rev-parse HEAD)
run_case "只改 package.json" "$C7" "$C8" "skip" 0

echo
if [ "$fail" -eq 0 ]; then
  echo "should-restart 自测：全部通过"
else
  echo "should-restart 自测：有失败"
  exit 1
fi
