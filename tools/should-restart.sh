#!/usr/bin/env bash
# 判断两个提交之间的变更是否影响线上运行时，需要重启服务。
# 用法：tools/should-restart.sh [BASE] [TARGET]
# 默认 BASE=HEAD@{1}、TARGET=HEAD。
# 运行时路径（server/、client/、js/、css/、assets/ 等站点产物）输出 restart 并 exit 1；
# tools/、.github/、docs/、README*、*.md 等非运行时变更输出 skip 并 exit 0。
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

runtime=()
while IFS= read -r path; do
  [ -n "$path" ] || continue
  case "$path" in
    # 非运行时：工具、CI、文档、测试、构建输入、仓库元数据
    tools/*|.github/*|docs/*|tests/*|scripts/*|dist/*|qa-results/*|经验/*|会话备份/*|.githooks/*|node_modules/*|.venv/*)
      ;;
    # package.json/package-lock 只影响本地构建与工具链；cron 不构建，单独改不会改变线上产物。
    # 构建产物本身（js/、css/、assets/ 等）有变化时会走下面的运行时 allowlist，所以这里保持 skip。
    README*|*.md|.gitignore|.nojekyll|LICENSE|NOTICE*|PRIVACY*|FIRST-SCREEN-BUDGET*|INSTALL-VERIFY*|package.json|package-lock.json)
      ;;
    # 运行时：账号服务、客户端、站点资源与构建产物
    server/*|client/*|js/*|css/*|assets/*|audio/*|fonts/*|icons/*)
      runtime+=("$path") ;;
    # 根目录站点入口与元数据
    index.html|sw.js|manifest.webmanifest|favicon.svg|robots.txt|sitemap.xml|integrity.json|VERSION)
      runtime+=("$path") ;;
    # 根目录常见静态资源扩展名，避免新增资源被漏判
    *.png|*.jpg|*.jpeg|*.webp|*.gif|*.svg|*.ico|*.woff|*.woff2|*.ttf|*.otf|*.mp3|*.ogg|*.wav|*.webmanifest|*.json|*.xml|*.html|*.css|*.js)
      runtime+=("$path") ;;
    # 未列出的路径默认按非运行时处理；新增运行时目录时必须显式加进上面的 allowlist
    *) ;;
  esac
done < <(git -c core.quotePath=false diff --name-only "$BASE" "$TARGET")

if [ "${#runtime[@]}" -eq 0 ]; then
  echo "skip"
  exit 0
fi

echo "restart"
printf '%s\n' "${runtime[@]}"
exit 1
