#!/bin/bash
# 手动直推 InstaBox 盒子（现役自有服务器，默认盒子名 sbjp）——不等 cron 的发版通道
# 用法：bash tools/deploy_box.sh            # 可用 SAKURA_BOX=<盒子名> 覆盖默认盒子
# v3.4.55：动线上文件之前先备份数据库（备份失败则中止）；部署后刷新每日备份计划任务
# 原理：instabox push 把 git 跟踪文件（gzipped tar，≤1GiB）推到盒子暂存区
#       /data/home/sakura-incoming/gayme（push 会按本地目录名落盘，故先暂存），
#       再盒内 rsync --delete 同步到站点根 /data/home/sakura——与盒子 cron 的
#       /root/sakura-deploy.sh 同一套清理语义，避免残留旧文件。
# 站点根被 sakura-web（8090 明文）与 sakura-tls（2096 TLS）两个 nginx:alpine 容器只读挂载。
# 常规发版 push origin(GitHub) 后 cron 每 3 分钟自动拉取；本脚本用于不想等 cron 的手动直推。
# 服务器端配置见 docs/20261107-0200-服务器迁移盒子与域名切换-GLM.md
set -euo pipefail
cd "$(dirname "$0")/.."

BOX="${SAKURA_BOX:-sbjp}"   # 盒子曾名 box-c6119b、xjp，2026-11-24 起为 sbjp
INCOMING="/data/home/sakura-incoming"
WEB="${SAKURA_WEB:-/data/home/sakura}"
URL="${SAKURA_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
LOCAL_V="$(tr -d '\r\n' < VERSION)"

command -v instabox >/dev/null || { echo "缺 instabox CLI（https://instabox.sh）"; exit 1; }

echo "==> 推送 git 跟踪文件到 $BOX:$INCOMING"
instabox push "$BOX" . "$INCOMING"

echo "==> 盒内定位暂存内容并 rsync 到 $WEB （--delete 清残留）"
REMOTE_SCRIPT=$(cat <<'EOS'
set -e
INCOMING="$1"
WEB="$2"
SRC="$INCOMING"
if [ ! -f "$SRC/VERSION" ]; then
  SRC=$(find "$INCOMING" -maxdepth 2 -name VERSION -printf '%h\n' 2>/dev/null | head -1)
fi
[ -n "$SRC" ] || SRC="$INCOMING"
# v3.4.55：动线上文件之前先备份数据库（新版本可能带表结构迁移）；备份失败则中止本次部署
if [ -f "$SRC/tools/box_backup.sh" ]; then
  sudo -n bash "$SRC/tools/box_backup.sh" --backup-only --quiet
fi
# 站点根只放运行文件（与 tools/box_cron_deploy.sh 的 EX 保持一致；--delete-excluded 会清掉线上已有的非运行文件）
sudo -n rsync -a --checksum --delete --delete-excluded --exclude .git --exclude .DS_Store --exclude .github --exclude .githooks --exclude .gitignore --exclude .nojekyll --exclude docs --exclude tests --exclude tools --exclude 经验 --exclude 会话备份 --exclude .workbuddy --exclude qa-results --exclude server --exclude scripts --exclude dist --exclude package.json --exclude package-lock.json --exclude README.md --exclude 文档索引.md "$SRC/" "$WEB/"
echo "SYNCED_FROM=$SRC"
# 账号服务代码同步到非公开目录，并重启容器；站点根不能出现 server/ 源码
ACCOUNT_APP=/data/home/gayme-account/app
sudo -n install -d -m 755 "$ACCOUNT_APP"
sudo -n rsync -a --delete "$SRC/server/" "$ACCOUNT_APP/server/"
sudo -n cp "$SRC/VERSION" "$ACCOUNT_APP/VERSION"
sudo -n chmod -R a+rX "$ACCOUNT_APP"
if sudo -n docker inspect sakura-account >/dev/null 2>&1; then
  sudo -n docker restart sakura-account >/dev/null   # 手动直推没有「上一次部署的提交」可比，照常重启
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
# v3.4.55：仓库默认关闭账号功能；盒子带账号服务，打开它（打不开则中止——否则账号面板会消失）
if [ -f "$SRC/tools/patch_account_flag.py" ]; then
  sudo -n python3 "$SRC/tools/patch_account_flag.py" on "$WEB"
fi
# 刷新每日备份计划任务（幂等）
if [ -f "$SRC/tools/box_backup.sh" ]; then
  sudo -n bash "$SRC/tools/box_backup.sh" --install-only --quiet || echo "!! 备份计划任务刷新失败" >&2
fi
EOS
)
instabox exec "$BOX" -- bash -lc "$REMOTE_SCRIPT" _ "$INCOMING" "$WEB"

echo "==> 清理暂存区"
instabox exec "$BOX" -- sudo -n rm -rf "$INCOMING"

echo "==> 健康检查 $URL"
sleep 1
REMOTE_V=$(curl -s --max-time 15 "$URL/VERSION" | tr -d '\r\n')
echo "    线上 v${REMOTE_V:-未知} / 本地 v${LOCAL_V}"
if [ "${REMOTE_V:-}" != "$LOCAL_V" ]; then
  echo "!! 版本不一致：若刚推的是新版本，CDN 可能仍在刷新，稍后再查" >&2
  exit 1
fi

# ---------- CDS 引用检查（v3.4.86） ----------
# 部署后抓首页，确认 app.chunk0 的 URL commit 与 build-manifest.json 一致。
# 防止“manifest 已换 commit、首页仍指旧 commit”或“只移动 tag”的静默错配。
echo "==> CDS 引用检查"
CDS_TOTAL=0
CDS_PASS=0
cds_ok() { CDS_TOTAL=$((CDS_TOTAL + 1)); CDS_PASS=$((CDS_PASS + 1)); echo "    通过: $1"; }
cds_bad() { CDS_TOTAL=$((CDS_TOTAL + 1)); echo "!! 失败: $1${2:+（$2）}" >&2; }
MANIFEST_COMMIT=$(python3 - <<'PYM'
import json, re
try:
    m = json.load(open("js/build-manifest.json", encoding="utf-8"))
    base = m.get("assetBase") or ""
    hit = re.search(r"@([0-9a-f]{7,40})/?$", base)
    print(hit.group(1) if hit else "")
except Exception:
    print("")
PYM
)
if [ -n "$MANIFEST_COMMIT" ]; then
  cds_ok "manifest 固定 commit ${MANIFEST_COMMIT:0:7}"
else
  cds_bad "manifest 未使用固定 commit（禁止 @tag/相对路径）"
fi

CDS_TMP=$(mktemp /tmp/gayme-cds.XXXXXX)
trap 'rm -f "$CDS_TMP"' EXIT
curl -sS --max-time 20 "$URL/?cds=$(date +%s)" -o "$CDS_TMP" || true
CHUNK0_URL=$(grep -oE '(https://[^" ]+/js/app\.chunk0\.js|js/app\.chunk0\.js)\?v=[^" ]+' "$CDS_TMP" | head -1 || true)
if [ -n "$CHUNK0_URL" ]; then
  cds_ok "首页存在 app.chunk0 URL"
else
  cds_bad "首页找不到 app.chunk0 URL"
fi
PAGE_COMMIT=$(printf '%s' "$CHUNK0_URL" | sed -n 's/.*@\([0-9a-f]\{7,40\}\)\/js\/app\.chunk0\.js.*/\1/p')
if [ -n "$MANIFEST_COMMIT" ] && [ "$PAGE_COMMIT" = "$MANIFEST_COMMIT" ]; then
  cds_ok "app.chunk0 commit 与 manifest 一致"
else
  cds_bad "app.chunk0 commit 与 manifest 不一致" "页面=${PAGE_COMMIT:-无} manifest=${MANIFEST_COMMIT:-无}"
fi
echo "    CDS_CHECK ${CDS_PASS}/${CDS_TOTAL}"
if [ "$CDS_PASS" -ne "$CDS_TOTAL" ]; then
  echo "!! CDS 引用检查失败，停止发版成功标记" >&2
  exit 1
fi
echo "==> 部署成功 ✓  $URL"
