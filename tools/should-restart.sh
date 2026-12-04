#!/usr/bin/env bash
# 判断两个提交之间的变更是否需要重启服务。
# 用法：tools/should-restart.sh [BASE] [TARGET]
# 默认 BASE=HEAD@{1}、TARGET=HEAD。
# 仅 docs/、README.md、*.md 时输出 skip 并 exit 0；
# 否则输出 restart、列出非文档文件并 exit 1。
set -u

BASE="${1:-}"
[ -n "$BASE" ] || BASE='HEAD@{1}'
TARGET="${2:-}"
[ -n "$TARGET" ] || TARGET='HEAD'

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "should-restart: 不在 git 仓库内" >&2
  exit 2
}
cd "$ROOT" || exit 2

# 提前校验提交，避免把无效参数当成“需要重启”
if ! git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null; then
  echo "should-restart: 无效提交：$BASE" >&2
  exit 2
fi
if ! git rev-parse --verify --quiet "$TARGET^{commit}" >/dev/null; then
  echo "should-restart: 无效提交：$TARGET" >&2
  exit 2
fi

non_docs=()
while IFS= read -r path; do
  [ -n "$path" ] || continue
  case "$path" in
    # docs/ 下全部视为文档；任意 .md 也视为文档，避免中文路径被转义
    docs/*|README.md|*.md) ;;
    *) non_docs+=("$path") ;;
  esac
done < <(git -c core.quotePath=false diff --name-only "$BASE" "$TARGET")

if [ "${#non_docs[@]}" -eq 0 ]; then
  echo "skip"
  exit 0
fi

echo "restart"
printf '%s\n' "${non_docs[@]}"
exit 1
