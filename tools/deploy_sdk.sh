#!/bin/bash
# 手动直推 InstaBox 盒子 —— SDK/git 通道版（当前环境的唯一可用通道）
#
# 背景：tools/deploy_box.sh 依赖 PATH 上的 `instabox` CLI，而本机（云电脑）从来没装过，
# 它第一行 `command -v instabox` 就直接 exit 1；v3.5.328→352 共 25 版因此全部推了 git 却上不了线。
# 实测盒子自己能访问 GitHub（`git ls-remote https://github.com/pixian5/gayme.git HEAD` 可用），
# 所以这条通道不需要把 75MB 站点包传过去：**盒子侧 git clone 指定提交**，再跑与 deploy_box.sh
# 完全同一套 rsync 语义。上传只剩几行脚本本身（SDK files.write 单次上限 10MB）。
#
# 用法：
#   bash tools/deploy_sdk.sh              # 部署本地 HEAD 对应提交（必须是已推送的）
#   DRY_RUN=1 bash tools/deploy_sdk.sh    # 只 clone + 校验版本，不动线上
#   REF=<sha> bash tools/deploy_sdk.sh    # 部署指定提交
#
# 前置：盒子必须处于运行状态。被平台 pause 时 SDK connect 会自动 resume；
#       若 curl 返回 503「Sandbox offline」，先跑 `node /home/user/instabox-run.js "true"` 唤醒。
set -euo pipefail
cd "$(dirname "$0")/.."

BOX_ID="${SAKURA_BOX_ID:-m_agqxoy6u363jxgfufg2onqxbm4}"
INCOMING="/data/home/sakura-incoming"
STAGE="$INCOMING/gayme"
WEB="${SAKURA_WEB:-/data/home/sakura}"
URL="${SAKURA_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
REPO="${SAKURA_REPO:-https://github.com/pixian5/gayme.git}"
LOCAL_V="$(tr -d '\r\n' < VERSION)"
SHA="${REF:-$(git rev-parse HEAD)}"

echo "==> 部署目标：$SHA（本地 VERSION=$LOCAL_V）"

# 本地工作区必须干净且该提交已推送，否则「部署的到底是什么」不可回溯
if [ -n "$(git status --porcelain | head -1)" ]; then
  echo "!! 工作区有未提交改动；本脚本只部署已提交内容，请先 commit" >&2
  exit 1
fi
if ! git cat-file -e "$SHA^{commit}" 2>/dev/null; then
  echo "!! 本地没有提交 $SHA" >&2
  exit 1
fi

echo "==> 盒内 clone 指定提交并校验"
timeout 600 node /home/user/instabox-run.js "
set -e
sudo -n rm -rf '$STAGE'
sudo -n mkdir -p '$INCOMING'
sudo -n git clone --quiet --depth 1 '$REPO' '$STAGE'
cd '$STAGE'
HEAD_SHA=\$(sudo -n git rev-parse HEAD)
echo \"CLONED=\$HEAD_SHA\"
echo \"VERSION=\$(sudo -n cat VERSION)\"
if [ \"\$HEAD_SHA\" != '$SHA' ]; then
  echo '!! 盒子拉到的提交与目标不一致（远端可能还没同步），中止' >&2; exit 2
fi
" 2>&1 | tail -6

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "!! DRY_RUN=1：已 clone 到 $STAGE，未动线上"
  exit 0
fi

# —— 以下与 tools/deploy_box.sh 的盒内段逐字一致（备份 → rsync → 账号服务 → nginx/flag → 备份任务）——
REMOTE_SCRIPT=$(cat <<'EOS'
set -e
SRC="$1"
WEB="$2"
URL="$3"
if [ ! -f "$SRC/VERSION" ]; then echo "!! 暂存区没有 VERSION" >&2; exit 1; fi
if [ -f "$SRC/tools/box_backup.sh" ]; then
  sudo -n bash "$SRC/tools/box_backup.sh" --backup-only --quiet
fi
sudo -n rsync -a --checksum --delete --delete-excluded --exclude .git --exclude .DS_Store --exclude .github --exclude .githooks --exclude .gitignore --exclude .nojekyll --exclude docs --exclude tests --exclude tools --exclude 经验 --exclude 会话备份 --exclude art-source --exclude .workbuddy --exclude qa-results --exclude server --exclude scripts --exclude dist --exclude logs --exclude package.json --exclude package-lock.json --exclude README.md --exclude 文档索引.md --exclude integrity.json "$SRC/" "$WEB/"
echo "SYNCED_FROM=$SRC"
ACCOUNT_APP=/data/home/gayme-account/app
sudo -n install -d -m 755 "$ACCOUNT_APP"
sudo -n rsync -a --delete "$SRC/server/" "$ACCOUNT_APP/server/"
sudo -n cp "$SRC/VERSION" "$ACCOUNT_APP/VERSION"
sudo -n chmod -R a+rX "$ACCOUNT_APP"
if sudo -n docker inspect sakura-account >/dev/null 2>&1; then
  sudo -n docker restart sakura-account >/dev/null
fi
if [ -f "$SRC/tools/patch_site_origin.py" ]; then
  ( cd "$WEB" && sudo -n python3 "$SRC/tools/patch_site_origin.py" "$URL" ) || echo "!! origin 注入失败" >&2
fi
if [ -f "$SRC/tools/patch_nginx.py" ]; then
  sudo -n python3 "$SRC/tools/patch_nginx.py" || echo "!! nginx 修正失败（站点仍可访问）" >&2
fi
if [ -f "$SRC/tools/patch_nginx_account.py" ]; then
  sudo -n python3 "$SRC/tools/patch_nginx_account.py" || echo "!! 账号代理修正失败" >&2
fi
if [ -f "$SRC/tools/patch_account_flag.py" ]; then
  sudo -n python3 "$SRC/tools/patch_account_flag.py" on "$WEB"
fi
if [ -f "$SRC/tools/box_backup.sh" ]; then
  sudo -n bash "$SRC/tools/box_backup.sh" --install-only --quiet || echo "!! 备份计划任务刷新失败" >&2
fi
EOS
)
echo "==> 盒内同步到 $WEB"
timeout 900 node /home/user/instabox-run.js "bash -lc $(printf '%q' "$REMOTE_SCRIPT") _ '$STAGE' '$WEB' '$URL'"

echo "==> 清理暂存区（保留 clone 供回滚比对）"
timeout 120 node /home/user/instabox-run.js "sudo -n rm -rf $INCOMING/gayme.tar.gz 2>/dev/null || true" >/dev/null || true

echo "==> 健康检查 $URL"
sleep 2
REMOTE_V=$(curl -sk --max-time 20 "$URL/VERSION?ts=$RANDOM" | tr -d '\r\n')
echo "    线上 v${REMOTE_V:-未知} / 本地 v${LOCAL_V}"
if [ "${REMOTE_V:-}" != "$LOCAL_V" ]; then
  echo "!! 版本不一致：CDN/容器可能仍在刷新，稍后用 tools/verify_release.sh 复查" >&2
  exit 1
fi
echo "==> 部署成功 ✓  $URL"

# v3.5.367 轮：部署完直接跑功能冒烟（tools/smoke_features.mjs）。
# 为什么要接在这里：verify_release.sh 的四道门全是性能/缓存口径，证明不了「这次改的行为在线上成立」；
# 以前靠人肉点，漏点就等玩家报。冒烟失败**不阻断**（代码已经上去了，回滚是另一件事），
# 但必须把失败清单和回滚命令打出来，让人一眼看到该做什么。
if [ "${SKIP_SMOKE:-0}" != "1" ] && command -v node >/dev/null 2>&1; then
  echo "==> 功能冒烟（tools/smoke_features.mjs，SKIP_SMOKE=1 可跳过）"
  SAKURA_URL="$URL" node tools/smoke_features.mjs
  SMOKE_RC=$?
  if [ "$SMOKE_RC" -eq 0 ]; then
    echo "==> 功能冒烟通过 ✓"
  elif [ "$SMOKE_RC" -eq 3 ]; then
    # 3 = 环境/版本问题（盒子冷却、/VERSION 不是期望版本）—— 不是功能回归，别误导人去回滚
    echo "!! 功能冒烟未能执行完（环境或版本原因，非功能失败）；稍后补跑：npm run smoke:features" >&2
  else
    echo "!! 功能冒烟有失败项；站点已更新，请按需回滚或修复后重发" >&2
    echo "   回滚到上一版：git checkout <上一版 sha> && REF=<上一版 sha> bash tools/deploy_sdk.sh" >&2
    echo "   仅回滚代码不动数据；数据库备份在盒子 /data/home/gayme-deploy/backups（box_backup.sh 每日）" >&2
    exit 2
  fi
fi
