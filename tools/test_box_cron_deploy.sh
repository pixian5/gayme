#!/bin/bash
# box_cron_deploy.sh（盒子自动部署脚本）的离线流程测试
# 本机或盒子上以普通用户执行即可：不碰任何线上文件、容器、计划任务。
# 做法：把部署脚本复制一份并改掉写死的路径；用假的 docker、curl 顶替；
#       「GitCode」用本地裸仓库模拟；每日备份脚本用桩（stub）顶替。
#       work 目录扮演开发者（提交代码），repo 目录扮演盒子上的部署克隆（只有被测脚本会动它）。
# 用法：bash tools/test_box_cron_deploy.sh        （排错：KEEP=1 保留工作目录，TRACE=1 记录执行轨迹）
#       ROLLBACK_ONLY=1 bash tools/test_box_cron_deploy.sh 只跑四条自动回滚负例（供 test-auto-rollback.sh 调用）
set -u
# 统一排序与输出规则：本机（macOS）与盒子（Ubuntu）的默认区域设置不同，文件清单类断言要可复现
export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd)
SRC="$HERE/box_cron_deploy.sh"
W=$(mktemp -d /tmp/crondeploy.XXXXXX)
trap '[ "${KEEP:-}" = "1" ] || rm -rf "$W"; [ "${KEEP:-}" = "1" ] && echo "工作目录保留：$W" >&2' EXIT
FAKE="$W/fake"
mkdir -p "$W/bin" "$FAKE" "$W/web" "$W/app" "$W/state" "$W/root" "$W/logdir"
export FAKE
export FAKE_WEB="$W/web"
fail=0
check() { if [ "$2" = "$3" ]; then echo "  通过: $1"; else echo "  失败: $1（得到「$2」，预期「$3」）"; fail=1; fi; }
has() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  通过: $1"; else echo "  失败: $1（$3 里找不到：$2）"; fail=1; fi; }
hasnot() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  失败: $1（$3 里不应出现：$2）"; fail=1; else echo "  通过: $1"; fi; }
yesno() { if eval "$1"; then echo 有; else echo 无; fi; }
# 读取最近一次 Bark 载荷里的字段（title / body），用于断言告警内容
bark_field() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8"))[sys.argv[2]])' "$FAKE/bark_payload" "$1" 2>/dev/null; }
# 日志哈希忽略 v3.4.72 的每轮心跳统计行：空闲巡检没有业务日志，但会记录本轮心跳次数。
log_hash() { grep -v '本轮心跳写入\|DEPLOY SUMMARY\|ALERT: 连续失败' "$LOG" 2>/dev/null | { if command -v md5 >/dev/null 2>&1; then md5 -q; else md5sum | cut -d' ' -f1; fi; }; }

# ---------- 假的 docker / curl ----------
cat > "$W/bin/docker" << 'SH'
#!/bin/bash
echo "docker $*" >> "$FAKE/calls"
case "$1 $2" in
  "inspect sakura-account") [ -f "$FAKE/container" ] ;;
  "restart sakura-account") touch "$FAKE/restarted"; echo "假容器名" ;;
esac
SH
cat > "$W/bin/curl" << 'SH'
#!/bin/bash
echo "curl $*" >> "$FAKE/calls"
# --once 的 TTFB 探针：测试用固定值；degrade_ttfb 让同步后变慢。
if [[ "$*" == *"time_starttransfer"* ]]; then
  if [[ "$*" == *"once=1"* ]]; then
    if [ -f "$FAKE/ttfb_high" ]; then printf '1.000'
    elif [ -f "$FAKE/ttfb_slow" ]; then printf '0.300'
    else printf '0.100'; fi
  else
    printf '200'
  fi
  exit 0
fi
if [ -f "$FAKE/selfcheck_timeout" ] && [[ "$*" == *"http://site.test/"* && "$*" != *"/VERSION"* ]]; then exit 28; fi
# 模拟部署后 selfcheck：首页带应用根节点、主 JS、CSS；资源分别返回业务标记。
if [[ "$*" == *"http://site.test/js/main.bundle.js"* ]]; then
  bad_ver=$(cat "$FAKE/main_js_404" 2>/dev/null)
  if [ -n "$bad_ver" ] && { [ "$bad_ver" = "*" ] || [[ "$*" == *"v=$bad_ver"* ]]; }; then
    printf '404 0 text/html'
    exit 0
  fi
  out=""; write=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -o) out="$2"; shift 2 ;;
      -w) write="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  body='A%.0s'
  body=$(printf "$body" $(seq 1 4096) 2>/dev/null)
  if [ -n "$out" ]; then printf '%s' "$body" > "$out"; fi
  if [[ "$write" == *"content_type"* ]]; then printf '200 application/javascript'; else printf '200'; fi
  exit 0
fi
if [[ "$*" == *"http://site.test/css/style.min.css"* ]]; then
  out=""; write=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -o) out="$2"; shift 2 ;;
      -w) write="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  body='/* test css */'
  if [ -n "$out" ]; then printf '%s' "$body" > "$out"; fi
  if [[ "$write" == *"content_type"* ]]; then printf '200 text/css'; else printf '200'; fi
  exit 0
fi
# 模拟部署后 selfcheck 拉取公网首页：一次请求同时给 body 和状态码。
if [[ "$*" == *"http://site.test/"* && "$*" != *"/VERSION"* ]]; then
  ver=$(cat "$FAKE_WEB/VERSION" 2>/dev/null)
  body='<!doctype html><html><head><meta name="gayme-version" content="'"$ver"'"><link rel="stylesheet" href="css/style.min.css?v='"$ver"'"></head><body><div id="game" role="main">test</div><script defer src="js/main.bundle.js?v='"$ver"'"></script></body></html>'
  out=""; write=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -o) out="$2"; shift 2 ;;
      -w) write="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  if [ -n "$out" ]; then printf '%s' "$body" > "$out"; else printf '%s' "$body"; fi
  [ -n "$write" ] && printf '200'
  exit 0
fi
case "$*" in
  *"/VERSION"*)
    out=""; write=""; prev=""
    for arg in "$@"; do
      case "$prev" in
        -o) out="$arg" ;;
        -w) write="$arg" ;;
      esac
      prev="$arg"
    done
    if [ -f "$FAKE/cooldown_timeout" ]; then exit 28; fi
    if [ -f "$FAKE/cooldown_409" ]; then
      body='{"error":{"code":"machine_cooldown","message":"machine is cooling down until 2026-12-05T15:58:06Z","retryAfterSeconds":1773}}'
      if [ -n "$out" ]; then printf '%s' "$body" > "$out"; else printf '%s' "$body"; fi
      [ -n "$write" ] && printf '409'
      exit 0
    fi
    if [ -f "$FAKE/public_bad" ]; then exit 22; else
      body=$(cat "$FAKE_WEB/VERSION" 2>/dev/null)
      if [ -n "$out" ]; then printf '%s' "$body" > "$out"; else printf '%s' "$body"; fi
      [ -n "$write" ] && printf '200'
    fi ;;
  *"-X POST"*)
    echo "bark $*" >> "$FAKE/calls"
    # 记下 -d 的载荷，后面断言它是合法 JSON
    prev=""
    for arg in "$@"; do
      [ "$prev" = "-d" ] && printf '%s' "$arg" > "$FAKE/bark_payload"
      prev="$arg"
    done
    ;;
  *"127.0.0.1:8090/api/health"*)
    [ -f "$FAKE/slow_health" ] && sleep 2
    [ -f "$FAKE/api_ok" ] && echo '{"status":"ok","database":"ok"}' || exit 22 ;;
  *"127.0.0.1:8090/"*)
    if [ -f "$FAKE/web_ok" ]; then printf 200; else printf 500; fi ;;
esac
SH
# 假 rsync：平时原样转交真正的 rsync；FAKE/partial 存在时，真实同步故意漏掉 js/a.js
# （模拟同步中途被打断、磁盘写满），试运行（--dry-run）不漏——完整性检查靠试运行发现问题
REAL_RSYNC=$(command -v rsync)
REAL_GIT=$(command -v git)
# 假 git：默认原样转交真 git；只有 git_reset_fail 存在且 --hard 目标是
# git_reset_fail_sha 时才失败，用来模拟自动回滚的 git reset --hard PREV 失败，
# 不干扰部署前的 git reset --hard CUR。
cat > "$W/bin/git" << SH
#!/bin/bash
if [ -f "\$FAKE/git_reset_fail" ]; then
  target=""
  prev=""
  for arg in "\$@"; do
    if [ "\$prev" = "--hard" ]; then target="\$arg"; fi
    prev="\$arg"
  done
  wanted=\$(cat "\$FAKE/git_reset_fail_sha" 2>/dev/null)
  if [ -n "\$target" ] && [ "\$target" = "\$wanted" ]; then
    echo "fake git: reset --hard \$target refused" >&2
    exit 1
  fi
fi
exec "$REAL_GIT" "\$@"
SH
cat > "$W/bin/rsync" << SH
#!/bin/bash
# 情形 18 用它模拟慢同步；--dry-run 是核对，不应被拖慢
if [ -f "$FAKE/slow_rsync" ] && [[ " \$* " != *"--dry-run"* ]]; then sleep 3; fi
if [ -f "$FAKE/degrade_ttfb" ] && [[ " \$* " != *"--dry-run"* ]]; then touch "$FAKE/ttfb_slow"; fi
if [ -f "$FAKE/degrade_ttfb_high" ] && [[ " \$* " != *"--dry-run"* ]]; then touch "$FAKE/ttfb_high"; fi
if [ -f "$FAKE/partial" ] && [[ " \$* " != *"--dry-run"* ]]; then set -- "\$@" --exclude=js/a.js; fi
exec $REAL_RSYNC "\$@"
SH
cat > "$W/bin/flock" << 'SH'
#!/bin/bash
echo "flock $*" >> "$FAKE/calls"
[ -f "$FAKE/held" ] && exit 1
exit 0
SH
chmod +x "$W/bin/docker" "$W/bin/curl" "$W/bin/git" "$W/bin/rsync" "$W/bin/flock"
export PATH="$W/bin:$PATH"
touch "$FAKE/container" "$FAKE/api_ok" "$FAKE/web_ok"
# v3.4.60：发版自检的站点地址与 Bark 文件都可改写，离线测试不碰公网、不真推送
export SAKURA_PUBLIC_URL="http://site.test"
export SAKURA_BARK_FILE="$W/bark"
export PROBE_HISTORY_FILE="$W/logdir/probe-history.tsv"
export SELFCHECK_HISTORY_FILE="$W/logdir/selfcheck-history.tsv"
export DEPLOY_HISTORY_FILE="$W/logdir/deploy-history.tsv"
export DEPLOY_FAIL_DIR="$W/logdir/deploy-fails"
echo "http://bark.test/push" > "$SAKURA_BARK_FILE"

# ---------- 模拟仓库：origin.git 扮演 GitCode；work 是开发者目录；repo 是盒子上的部署克隆 ----------
git init -q --bare "$W/origin.git"
git -C "$W/origin.git" symbolic-ref HEAD refs/heads/main   # 线上默认分支是 main
git init -q "$W/work"
# 显式指定分支名（本机默认分支可能是 master，与线上的 main 不一致）
git -C "$W/work" symbolic-ref HEAD refs/heads/main
git -C "$W/work" remote add origin "$W/origin.git"
G="git -C $W/work -c user.email=t@example.com -c user.name=test -c commit.gpgsign=false"
commit_and_push() {
  # $1 = 提交说明
  $G add -A && $G commit -q -m "$1" || { echo "脚手架：提交失败（$1）"; exit 1; }
  $G push -q origin main || { echo "脚手架：推送失败（$1）"; exit 1; }
}
cd "$W/work"
mkdir -p js server tools
# v3.4.54 及之前的写法：开关是空串（同源打开）
printf '<!doctype html><html><head><meta name="gayme-account-api" content=""></head><body>旧</body></html>\n' > index.html
echo "3.4.54" > VERSION
echo "console.log(1)" > js/a.js
echo "export const a = 1;" > server/a.mjs
echo "console.log('账号服务入口');" > server/index.mjs
cp "$HERE/patch_account_flag.py" tools/
cp "$HERE/box_cron_deploy.sh" tools/
cp "$HERE/box-probe.sh" tools/
# 仓库里的非运行文件：绝不进站点根
mkdir -p dist/itch scripts .github/workflows
echo "截图" > dist/itch/cover.png
echo "console.log('开发脚本')" > scripts/check.mjs
echo "name: test" > .github/workflows/test.yml
echo "node_modules" > .gitignore
echo "{ \"name\": \"x\" }" > package.json
echo "说明" > README.md
cat > tools/verify_release.sh << 'SH'
#!/bin/bash
echo "verify $GAYME_SITE_URL $GAYME_EXPECTED_VERSION" >> "$FAKE/calls"
if [ -f "$FAKE/verify_fail" ]; then
  echo '  失败: 假"引号"失败'
  echo '  失败: 第二条'
  echo '  失败: 第三条'
  echo '  失败: 第四条（应被截掉）'
  exit 1
fi
echo "  通过: 假检查"
echo "通过 20 项，失败 0 项"
SH
chmod +x tools/verify_release.sh
cat > tools/box_backup.sh << 'SH'
#!/bin/bash
echo "backup $*" >> "$FAKE/calls"
case "${1:-}" in
  --backup-only)
    # 情形 16 用它模拟慢备份：备份进行中每 1 秒应能看到心跳时间推进
    [ -f "$FAKE/slow_backup" ] && sleep 3
    [ ! -f "$FAKE/backup_fail" ]
    ;;
  --install-only) exit 0 ;;
esac
SH
commit_and_push "C1 旧版本"
C1=$($G rev-parse HEAD)
git clone -q "$W/origin.git" "$W/repo"
R="git -C $W/repo"
# 线上站点根里有历史遗留的非运行文件（v3.4.54 及以前会被同步上去）：部署后必须被清掉
mkdir -p "$W/web/scripts" "$W/web/dist"
echo "遗留脚本" > "$W/web/scripts/leftover.mjs"
echo "遗留截图" > "$W/web/dist/old.png"
echo "遗留说明" > "$W/web/README.md"

# ---------- 被测脚本：改掉写死的路径 ----------
rewrite() {
  sed -e "s#^LOG=/var/log/sakura-deploy.log#LOG=$W/logdir/deploy.log#" \
      -e "s#^REPO=/data/home/gayme-deploy#REPO=$W/repo#" \
      -e "s#^WEB=/data/home/sakura#WEB=$W/web#" \
      -e "s#^ACCOUNT_APP=/data/home/gayme-account/app#ACCOUNT_APP=$W/app#" \
      -e "s#^STATE_DIR=/var/lib/sakura-deploy#STATE_DIR=$W/state#" \
      -e "s#^SELF=/root/sakura-deploy.sh#SELF=$W/root/sakura-deploy.sh#" \
      "$1" > "$2"
  chmod 755 "$2"
}
rewrite "$SRC" "$W/reference.sh"
if grep -nE "^(/data|/var|/root)/" "$W/reference.sh" | grep -qv "^[0-9]*:#"; then
  echo "失败: 被测脚本里仍有未改写的绝对路径"; grep -nE "^(/data|/var|/root)/" "$W/reference.sh"; exit 1
fi
LOG="$W/logdir/deploy.log"
FLAG_ON='name="gayme-account-api" content=""'
FLAG_OFF='name="gayme-account-api" content="off"'
# TRACE=1 时把被测脚本的执行轨迹追加到 $W/trace.log，便于排错。
# 每次运行前装上「改过路径的版本」；运行后把安装副本留存为 last.sh（自更新的结果就在里面），
# 再把安装副本恢复成改过路径的版本——否则下一次运行会去动真实路径。
run() {
  cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
  if [ "${TRACE:-}" = "1" ]; then bash -x "$W/root/sakura-deploy.sh" 2>>"$W/trace.log"; else bash "$W/root/sakura-deploy.sh"; fi
  echo $? > "$W/exit"
  cp "$W/root/sakura-deploy.sh" "$W/root/last.sh"
  cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
}
webver() { cat "$W/web/VERSION" 2>/dev/null; }


# ---------- 冷却守卫三例（v3.5.35）：供 tools/test_cooldown_guard.sh 调用 ----------
# 复用完整测试的假仓库、假 curl、路径改写与 run()，只验证 409 跳过 / 正常部署 / 超时失败。
if [ "${COOLDOWN_ONLY:-}" = "1" ]; then
  echo "===== 冷却守卫三例（COOLDOWN_ONLY=1）====="
  # 先做一次正常基线部署，确保后续 409 用例有“本来可以部署”的现场。
  : > "$LOG"
  run
  check "基线部署退出码" "$(cat "$W/exit")" "0"
  check "基线站点版本" "$(webver)" "3.4.54"

  echo "3.4.55" > VERSION
  commit_and_push "C_COOL 冷却测试提交"
  COOL_SHA=$($G rev-parse HEAD)
  touch "$FAKE/cooldown_409"
  : > "$FAKE/calls"; : > "$LOG"
  run
  check "409：退出码为 0（本轮跳过，不是失败）" "$(cat "$W/exit")" "0"
  has "409：日志写 COOLDOWN until" "COOLDOWN until 2026-12-05T15:58:06Z" "$LOG"
  check "409：站点版本未变" "$(webver)" "3.4.54"
  check "409：部署克隆 HEAD 未动" "$($R rev-parse HEAD)" "$C1"
  hasnot "409：没有做部署前备份" "^backup " "$FAKE/calls"
  check "409：没有 Bark 告警" "$(grep -c '^bark ' "$FAKE/calls")" "0"
  rm -f "$FAKE/cooldown_409"

  : > "$FAKE/calls"; : > "$LOG"
  run
  check "正常：退出码 0" "$(cat "$W/exit")" "0"
  check "正常：站点已部署到新提交" "$(webver)" "3.4.55"
  has "正常：走到部署备份" "^backup --backup-only" "$FAKE/calls"
  has "正常：日志有部署成功" "部署成功" "$LOG"

  echo "3.4.56" > VERSION
  commit_and_push "C_COOL 超时测试提交"
  touch "$FAKE/cooldown_timeout"
  : > "$FAKE/calls"; : > "$LOG"
  run
  check "超时：退出码 1" "$(cat "$W/exit")" "1"
  has "超时：日志写 cooldown 预检超时" "DEPLOY TIMEOUT: cooldown 预检" "$LOG"
  check "超时：站点版本未变" "$(webver)" "3.4.55"
  hasnot "超时：没有做部署前备份" "^backup " "$FAKE/calls"
  rm -f "$FAKE/cooldown_timeout"

  if [ "$fail" = 0 ]; then
    echo "COOLDOWN GUARD | 409 skip ok | normal ok | timeout ok"
    exit 0
  fi
  echo "COOLDOWN GUARD | FAIL"
  exit 1
fi


# ---------- 自动回滚负例快跑（v3.5.34 工具）：供 tools/test-auto-rollback.sh 调用 ----------
# 复用完整测试的假仓库、假 curl、路径改写与 run()，只保留四条自动回滚负例，避免两套脚手架漂移。
if [ "${ROLLBACK_ONLY:-}" = "1" ]; then
  echo "===== 自动回滚负例（ROLLBACK_ONLY=1）====="
  rollback_result() {
    local name="$1" want_exit="$2" want_result="$3" bad="$4" prev="$5" want_web="$6" want_head="${7:-$5}"
    local ec result failed head web status fallback want_fallback
    : > "$LOG"
    run
    ec=$(cat "$W/exit")
    result=$(grep -o 'result [A-Z_]*' "$LOG" | tail -1 | awk '{print $2}')
    failed=$(cat "$W/state/failed.sha" 2>/dev/null || echo none)
    head=$($R rev-parse HEAD)
    web=$(webver)
    fallback=$(grep -q 'data-sakura-emergency' "$W/web/index.html" 2>/dev/null && echo yes || echo no)
    want_fallback=yes
    [ "$name" = "newonly" ] && want_fallback=no
    status=OK
    [ "$ec" = "$want_exit" ] || status=FAIL
    [ "$result" = "$want_result" ] || status=FAIL
    [ "$failed" = "$bad" ] || status=FAIL
    [ "$head" = "$want_head" ] || status=FAIL
    [ "$web" = "$want_web" ] || status=FAIL
    [ "$fallback" = "$want_fallback" ] || status=FAIL
    printf 'ROLLBACK_RESULT|%s|exit=%s|result=%s|failed=%s|head=%s|prev=%s|bad=%s|web=%s|fallback=%s|status=%s\n' \
      "$name" "$ec" "$result" "$failed" "$head" "$prev" "$bad" "$web" "$fallback" "$status"
    [ "$status" = "OK" ] || fail=1
  }

  # 基线 3.4.62：超时回滚要回到这个提交。
  echo "3.4.62" > VERSION
  commit_and_push "R1 自动回滚基线 3.4.62"
  R_BASE=$($G rev-parse HEAD)
  : > "$LOG"
  run
  check "R1 基线部署退出码" "$(cat "$W/exit")" "0"
  check "R1 基线站点版本" "$(webver)" "3.4.62"

  # 负例 1/3：selfcheck 超时，回滚复检仍超时，应 FAIL timeout。
  echo "3.4.63" > VERSION
  commit_and_push "R2 超时 3.4.63"
  R_TIMEOUT=$($G rev-parse HEAD)
  touch "$FAKE/selfcheck_timeout"
  rollback_result timeout 1 FAIL "$R_TIMEOUT" "$R_BASE" "3.4.62"
  has "超时：启动回滚" "AUTO ROLLBACK START | from 3.4.63 to 3.4.62" "$LOG"
  has "超时：回滚失败项" "AUTO ROLLBACK FAIL | timeout" "$LOG"
  rm -f "$FAKE/selfcheck_timeout"

  # 上一版本 3.5.32：后两条负例都应回滚到这里。
  echo "3.5.32" > VERSION
  commit_and_push "R3 上一版本 3.5.32"
  R_PREV=$($G rev-parse HEAD)
  : > "$LOG"
  run
  check "R3 上一版本部署退出码" "$(cat "$W/exit")" "0"
  check "R3 上一版本站点版本" "$(webver)" "3.5.32"

  # 负例 2/3：主 JS 始终 404，回滚复检仍失败，应 FAIL main-js。
  echo "3.5.33" > VERSION
  commit_and_push "R4 主 JS 始终 404 3.5.33"
  R_ALWAYS=$($G rev-parse HEAD)
  echo '*' > "$FAKE/main_js_404"
  rollback_result always 1 FAIL "$R_ALWAYS" "$R_PREV" "3.5.32"
  has "始终 404：启动回滚" "AUTO ROLLBACK START | from 3.5.33 to 3.5.32" "$LOG"
  has "始终 404：回滚失败项" "AUTO ROLLBACK FAIL | main-js" "$LOG"
  rm -f "$FAKE/main_js_404"

  # 负例 3/3：主 JS 仅坏在 3.5.34，回滚到 3.5.32 后应恢复 5/5，result=ROLLED_BACK。
  echo "3.5.34" > VERSION
  commit_and_push "R5 主 JS 仅新版本 404 3.5.34"
  R_NEW=$($G rev-parse HEAD)
  echo "3.5.34" > "$FAKE/main_js_404"
  rollback_result newonly 0 ROLLED_BACK "$R_NEW" "$R_PREV" "3.5.32"
  has "仅新版本 404：启动回滚" "AUTO ROLLBACK START | from 3.5.34 to 3.5.32" "$LOG"
  has "仅新版本 404：回滚成功" "AUTO ROLLBACK OK | selfcheck 5/5" "$LOG"
  rm -f "$FAKE/main_js_404"

  # 负例 4/4：自动回滚的 git reset --hard PREV 失败。HEAD 必须留在坏提交，
  # failed.sha 记坏提交，index.html 写兜底页；同一失败提交再跑一轮必须直接退出，
  # 不能做自愈同步把兜底页覆盖回坏站点。
  echo "3.5.35" > VERSION
  commit_and_push "R6 回滚 reset 失败 3.5.35"
  R_RESET_FAIL=$($G rev-parse HEAD)
  echo "$R_PREV" > "$FAKE/git_reset_fail_sha"
  touch "$FAKE/git_reset_fail"
  echo "3.5.35" > "$FAKE/main_js_404"
  rollback_result resetfail 1 FAIL "$R_RESET_FAIL" "$R_PREV" "3.5.35" "$R_RESET_FAIL"
  has "reset 失败：启动回滚" "AUTO ROLLBACK START | from 3.5.35 to 3.5.32" "$LOG"
  has "reset 失败：回滚失败项" "AUTO ROLLBACK FAIL | git-reset" "$LOG"
  has "reset 失败：写兜底页" "EMERGENCY FALLBACK | reason=git-reset" "$LOG"
  has "reset 失败：兜底页含备用站入口" "打开备用站" "$W/web/index.html"
  check "reset 失败：HEAD 留在坏提交" "$($R rev-parse HEAD)" "$R_RESET_FAIL"

  : > "$LOG"
  run
  check "reset 失败后同一提交再跑退出码" "$(cat "$W/exit")" "0"
  has "reset 失败后同一提交再跑跳过自愈" "HEAD 是已标记失败提交 ${R_RESET_FAIL:0:7}，跳过自愈同步，保留线上兜底页" "$LOG"
  check "reset 失败后同一提交再跑 HEAD 未动" "$($R rev-parse HEAD)" "$R_RESET_FAIL"
  has "reset 失败后同一提交再跑兜底页仍在" 'data-sakura-emergency="1"' "$W/web/index.html"
  rm -f "$FAKE/git_reset_fail" "$FAKE/git_reset_fail_sha" "$FAKE/main_js_404"

  [ "$fail" = 0 ] && exit 0 || exit 1
fi

echo "情形 0：首次运行——没有新提交，但站点根是空的：把已检出的提交同步到位"
: > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
check "站点版本" "$(webver)" "3.4.54"
has "日志：已重新同步" "站点版本与已部署提交不一致，已重新同步 ${C1:0:7} v3.4.54" "$LOG"
check "站点根文件清单（非运行文件不进公开目录）" "$(ls -A "$W/web" | tr '\n' ' ')" "VERSION index.html js "
check "历史遗留的 scripts/ 已被清掉" "$(yesno '[ -e "$W/web/scripts" ]')" "无"
check "历史遗留的 dist/ 已被清掉" "$(yesno '[ -e "$W/web/dist" ]')" "无"
check "历史遗留的 README.md 已被清掉" "$(yesno '[ -e "$W/web/README.md" ]')" "无"
hasnot "没有写「部署成功」（这不是一次新部署）" "部署成功" "$LOG"
hasnot "没有做部署前备份（没有要部署的新提交）" "backup" "$FAKE/calls"
hasnot "首次运行不报开关自愈失败" "自愈失败" "$LOG"
hasnot "没有新提交就不跑发版自检" "verify " "$FAKE/calls"
echo "  —— 再跑一次：无新提交且一切正常——什么都不做"
: > "$FAKE/calls"
before=$(log_hash)
run; check "退出码" "$(cat "$W/exit")" "0"
hasnot "没有备份 / 同步 / 重启（巡检只读）" "restart\|backup" "$FAKE/calls"
after=$(log_hash)
check "日志没有新增" "$after" "$before"

echo "情形 1：新提交把开关改成 off 并带来补丁工具——部署后站点上开关必须打开"
printf '<!doctype html><html><head>\n<!-- 账号开关：off = 关闭 -->\n<meta name="gayme-account-api" content="off">\n</head><body>新</body></html>\n' > index.html
echo "3.4.55" > VERSION
echo "export const a = 2;" > server/a.mjs
echo "console.log(2)" > js/a.js
commit_and_push "C2 新版本"
C2=$($G rev-parse HEAD)
rm -f "$FAKE/restarted" "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
check "站点版本" "$(webver)" "3.4.55"
has "站点首页开关已打开" "$FLAG_ON" "$W/web/index.html"
hasnot "站点首页不再有 off" "$FLAG_OFF" "$W/web/index.html"
has "仓库里的 index.html 保持默认关闭（只在站点副本上改）" "$FLAG_OFF" "$W/repo/index.html"
has "部署前做过备份" "^backup --backup-only" "$FAKE/calls"
has "server/ 有变化所以重启账号容器" "^docker restart sakura-account" "$FAKE/calls"
check "重启标记" "$(yesno '[ -f "$FAKE/restarted" ]')" "有"
has "日志：部署成功" "部署成功 ${C1:0:7}→${C2:0:7} v3.4.55" "$LOG"
has "部署后调用了发版自检（带站点地址）" "verify http://site.test" "$FAKE/calls"
has "部署后自动跑探针（失败只记录、不阻断）" "box-probe: exit 1（仅记录，不影响部署）" "$LOG"
has "日志：探针原文已写入" "PROBE_WARN ttfb" "$LOG"
has "日志：发版自检通过" "发版自检通过：通过 20 项，失败 0 项" "$LOG"
has "日志：部署后公网 selfcheck 通过" "SELFCHECK 5/5 OK" "$LOG"
hasnot "日志：selfcheck 未误报失败" "SELFCHECK FAIL" "$LOG"
has "日志：部署汇总行" "DEPLOY SUMMARY | version 3.4.55 | selfcheck OK | elapsed [0-9][0-9]*s | result OK" "$LOG"
has "部署历史表头" "time	version	selfcheck	elapsed	result" "$DEPLOY_HISTORY_FILE"
has "部署历史记录" "3.4.55	OK	[0-9][0-9]*	OK" "$DEPLOY_HISTORY_FILE"
check "deploy-history 输出 STATS 与 LASTFAIL" \
  "$(DEPLOY_HISTORY_FILE="$DEPLOY_HISTORY_FILE" bash "$W/repo/tools/box_cron_deploy.sh" --deploy-history 1 | tail -n2)" \
  "DEPLOY STATS: total=1 ok=1 fail=0 timeout=0 skip=0 last=OK
LASTFAIL: none"
has "selfcheck 历史表头" "time	http	page_version	expected	result" "$SELFCHECK_HISTORY_FILE"
has "selfcheck 历史记录" "3.4.55	3.4.55	OK" "$SELFCHECK_HISTORY_FILE"
check "selfcheck 历史最近 10 条读取" \
  "$(SELFCHECK_HISTORY_FILE="$SELFCHECK_HISTORY_FILE" bash "$W/repo/tools/box_cron_deploy.sh" --selfcheck-history | head -n1)" \
  "SELFCHECK_HISTORY samples=1 ok=1 fail=0"
check "自检通过不发 Bark 告警" "$(yesno 'grep -q bark "$FAKE/calls"')" "无"
check "失败记录已清除" "$(yesno '[ -f "$W/state/failed.sha" ]')" "无"
check "站点根文件清单（不出现 tools / server / tests）" "$(ls "$W/web" | tr '\n' ' ')" "VERSION index.html js "
check "账号服务目录清单（不出现站点文件）" "$(ls "$W/app" | tr '\n' ' ')" "VERSION server "
check "账号服务目录文件齐全" "$(ls "$W/app/server" | tr '\n' ' ')" "a.mjs index.mjs "
# 此时安装副本是「改过路径的」，与仓库版本必然不同——自更新会把仓库版本装上去（真实盒子上正是要这样）
has "日志：自更新" "部署脚本已自更新为仓库版本" "$LOG"
check "安装副本已换成仓库版本" "$(cmp -s "$W/repo/tools/box_cron_deploy.sh" "$W/root/last.sh"; echo $?)" "0"
check "安装副本可执行" "$([ -x "$W/root/last.sh" ]; echo $?)" "0"
check "阶段文件最后一阶段为收尾" "$(awk '{print $3}' "$W/state/deploy.phase")" "done"
check "阶段文件具体命令为部署完成" "$(awk '{print $4}' "$W/state/deploy.phase")" "部署完成"
check "阶段文件属于本轮锁" "$(awk '{print $1}' "$W/state/deploy.phase")" "$(cat "$W/state/deploy.lock.start")"
check "心跳文件属于本轮锁" "$(awk '{print $1}' "$W/state/deploy.phase.beat")" "$(cat "$W/state/deploy.lock.start")"

echo "情形 2：账号服务没就绪——回滚到上一提交，并记住失败提交不再重试"
rm -f "$FAKE/api_ok"
echo "console.log(3)" > js/a.js
echo "3.4.56" > VERSION
commit_and_push "C3 账号服务起不来"
C3=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "1"
check "站点回滚后的版本" "$(webver)" "3.4.55"
check "部署克隆回到上一提交" "$($R rev-parse HEAD)" "$C2"
check "记住的失败提交" "$(cat "$W/state/failed.sha")" "$C3"
has "日志：回滚" "健康检查失败（账号服务未就绪），回滚到 ${C2:0:7}" "$LOG"
has "回滚后开关仍是打开的" "$FLAG_ON" "$W/web/index.html"
check "失败现场文件数" "$(ls -1 "$DEPLOY_FAIL_DIR"/deploy-fail-*.log 2>/dev/null | wc -l | tr -d ' ')" "1"
check "失败现场不超过 40 行" "$([ "$(wc -l < "$(ls -1t "$DEPLOY_FAIL_DIR"/deploy-fail-*.log | head -1)" | tr -d ' ')" -le 40 ] && echo yes)" "yes"
has "失败现场含回滚原因" "健康检查失败" "$(ls -1t "$DEPLOY_FAIL_DIR"/deploy-fail-*.log | head -1)"
check "Bark 标题：部署告警" "$(bark_field title)" "樱时信笺·部署告警"
check "Bark 正文：回滚原因" "$(bark_field body)" "v3.4.56（${C3:0:7}）健康检查失败：账号服务未就绪；已回滚到 ${C2:0:7}，该提交不再自动重试"
echo "  —— 再跑一次：失败提交不再重试"
: > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
hasnot "没有再备份 / 同步 / 重启（巡检只读）" "restart\|backup" "$FAKE/calls"
check "部署克隆仍停在上一提交" "$($R rev-parse HEAD)" "$C2"

echo "情形 3：开关打不开（新提交把 meta 删了）——健康检查必须判失败并回滚"
touch "$FAKE/api_ok"
printf '<!doctype html><html><head></head><body>没有开关</body></html>\n' > index.html
echo "3.4.57" > VERSION
commit_and_push "C4 开关丢失"
C4=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "1"
has "日志：回滚原因写明开关" "健康检查失败（账号功能开关未打开），回滚到 ${C2:0:7}" "$LOG"
has "日志：开关补丁工具的报错原因" "账号开关 meta 的数量异常" "$LOG"
check "记住的失败提交" "$(cat "$W/state/failed.sha")" "$C4"
check "站点回滚后的版本" "$(webver)" "3.4.55"
has "回滚后开关仍是打开的" "$FLAG_ON" "$W/web/index.html"
echo "  —— 用一个新提交解套（失败的提交不再重试，但新提交照常部署）"
printf '<!doctype html><html><head><meta name="gayme-account-api" content="off"></head><body>修好了</body></html>\n' > index.html
echo "3.4.58" > VERSION
commit_and_push "C5 修好开关"
C5=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "0"
check "站点版本" "$(webver)" "3.4.58"
has "站点首页开关已打开" "$FLAG_ON" "$W/web/index.html"
check "失败记录已清除" "$(yesno '[ -f "$W/state/failed.sha" ]')" "无"

echo "情形 4：已是最新提交但站点开关被关掉——下次运行自愈"
python3 - "$W/web/index.html" << 'PY'
import sys
p = sys.argv[1]
t = open(p, encoding="utf-8").read()
open(p, "w", encoding="utf-8").write(t.replace('name="gayme-account-api" content=""', 'name="gayme-account-api" content="off"'))
PY
run; check "退出码" "$(cat "$W/exit")" "0"
has "站点首页开关已自愈打开" "$FLAG_ON" "$W/web/index.html"
has "日志：自愈" "账号功能开关原本是关闭的，已自愈打开" "$LOG"
echo "  —— 开关正常时：自愈不写日志、不动文件"
before=$(log_hash)
: > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
after=$(log_hash)
check "日志没有新增" "$after" "$before"
hasnot "只有容器存在性检查，没有任何写操作" "restart\|backup" "$FAKE/calls"

echo "情形 5：部署前备份失败——本次不部署，下次重试"
touch "$FAKE/backup_fail"
echo "console.log(5)" > js/a.js
echo "3.4.59" > VERSION
commit_and_push "C6 备份失败时的提交"
C6=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "1"
check "站点版本未变" "$(webver)" "3.4.58"
has "日志：不部署" "部署前数据库备份失败，本次不部署（下次重试）" "$LOG"
hasnot "没有同步站点" "rsync" "$LOG"
check "Bark 标题：部署告警" "$(bark_field title)" "樱时信笺·部署告警"
check "Bark 正文：备份失败" "$(bark_field body)" "提交 ${C6:0:7} 部署前数据库备份失败，本次未部署；修好后下次运行会重试"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
check "部署克隆回到部署前的提交" "$($R rev-parse HEAD)" "$C5"
echo "  —— 备份仍失败：同一个提交不重复推送"
run; check "退出码" "$(cat "$W/exit")" "1"
check "Bark 仍只推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
rm -f "$FAKE/backup_fail"
echo "  —— 重试成功，但公网自检失败：只告警，不回滚、不记失败提交"
touch "$FAKE/verify_fail"
run; check "退出码（自检失败不影响部署）" "$(cat "$W/exit")" "0"
check "站点版本" "$(webver)" "3.4.59"
has "日志：发版自检未通过（最多 3 条）" '发版自检未通过（失败: 假"引号"失败；失败: 第二条；失败: 第三条）' "$LOG"
check "Bark 载荷是合法 JSON" "$(python3 -c 'import json,sys; json.load(open(sys.argv[1], encoding="utf-8")); print(0)' "$FAKE/bark_payload" 2>/dev/null || echo 1)" "0"
check "Bark 载荷正文正确（引号保留、只 3 条）" "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8"))["body"])' "$FAKE/bark_payload" 2>/dev/null)" 'v3.4.59 发版自检未通过：失败: 假"引号"失败；失败: 第二条；失败: 第三条'
has "Bark 收到告警" "bark -s --connect-timeout 5 --max-time 10 -X POST http://bark.test/push" "$FAKE/calls"
check "失败提交记录没有被写" "$(yesno '[ -f "$W/state/failed.sha" ]')" "无"
rm -f "$FAKE/verify_fail"

echo "情形 6：只有前端变化（server/ 没变）——不重启账号容器"
rm -f "$FAKE/restarted" "$FAKE/calls"
echo "console.log(9)" > js/a.js
commit_and_push "C7 只改前端"
run; check "退出码" "$(cat "$W/exit")" "0"
check "没有重启" "$(yesno '[ -f "$FAKE/restarted" ]')" "无"
hasnot "调用记录里没有 docker restart" "docker restart" "$FAKE/calls"

echo "情形 7：部署成功后仓库里的脚本有新版本——安装副本被换成仓库版本"
printf '\n# 新版脚本的标记行\n' >> tools/box_cron_deploy.sh
commit_and_push "C8 脚本更新"
run; check "退出码" "$(cat "$W/exit")" "0"
check "安装副本已换成仓库版本" "$(cmp -s "$W/repo/tools/box_cron_deploy.sh" "$W/root/last.sh"; echo $?)" "0"
has "安装副本确实是新版" "新版脚本的标记行" "$W/root/last.sh"
has "日志：自更新" "部署脚本已自更新为仓库版本（下次运行生效）" "$LOG"

echo "情形 8：没有账号容器——不要求开关，照常部署"
rm -f "$FAKE/container"
echo "console.log(10)" > js/a.js
commit_and_push "C9 无账号容器"
C9=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：部署成功" "部署成功" "$LOG"

echo "情形 9：同步中途被打断（漏了 js/a.js）——健康检查判失败并回滚；回滚后仍不完整则留下标记"
touch "$FAKE/container"
touch "$FAKE/partial"
echo "console.log(11)" > js/a.js
echo "3.4.60" > VERSION
commit_and_push "C10 同步会漏文件的提交"
C10=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "1"
has "日志：回滚原因写明文件不一致" "健康检查失败（站点文件与仓库不一致），回滚到 ${C9:0:7}" "$LOG"
check "记住的失败提交" "$(cat "$W/state/failed.sha")" "$C10"
check "站点版本已回到上一提交" "$(webver)" "3.4.59"
has "日志：回滚后仍不一致" "!! 回滚后站点文件仍与仓库不一致，需要人工检查" "$LOG"
check "留下「不完整」标记" "$(yesno '[ -f "$W/state/incomplete" ]')" "有"
echo "  —— 故障还在时：每次运行都静默重试，不刷日志"
before=$(log_hash)
run; check "退出码" "$(cat "$W/exit")" "0"
after=$(log_hash)
check "日志没有新增" "$after" "$before"
check "标记仍在" "$(yesno '[ -f "$W/state/incomplete" ]')" "有"
echo "  —— 故障排除后：即使没有新提交，下次运行也会把站点补齐"
rm -f "$FAKE/partial"
run; check "退出码" "$(cat "$W/exit")" "0"
has "站点文件已补齐" "站点文件已补齐并与仓库一致 ${C9:0:7} v3.4.59" "$LOG"
check "标记已清除" "$(yesno '[ -f "$W/state/incomplete" ]')" "无"
check "站点根文件清单完整" "$(ls "$W/web" | tr '\n' ' ')" "VERSION index.html js "
check "补齐的是已部署的提交（不是失败的那个）" "$(webver)" "3.4.59"

echo "情形 10：换新盒子——部署克隆已是最新提交，站点根与账号服务目录是空的"
rm -rf "$W/web" "$W/app"
mkdir -p "$W/web" "$W/app"
rm -f "$FAKE/restarted"
run; check "退出码" "$(cat "$W/exit")" "0"
check "站点版本" "$(webver)" "3.4.59"
has "站点首页开关已打开" "$FLAG_ON" "$W/web/index.html"
check "站点根文件清单" "$(ls "$W/web" | tr '\n' ' ')" "VERSION index.html js "
check "账号服务目录清单" "$(ls "$W/app" | tr '\n' ' ')" "VERSION server "
has "日志：已重新同步" "站点版本与已部署提交不一致，已重新同步 ${C9:0:7} v3.4.59" "$LOG"
check "账号服务目录原本是空的，所以重启了一次容器" "$(yesno '[ -f "$FAKE/restarted" ]')" "有"
echo "  —— 再跑一次：已一致，不再同步、不写日志、不重启"
rm -f "$FAKE/restarted"
before=$(log_hash)
run; check "退出码" "$(cat "$W/exit")" "0"
after=$(log_hash)
check "日志没有新增" "$after" "$before"
check "没有重启" "$(yesno '[ -f "$FAKE/restarted" ]')" "无"
echo "  —— 站点目录被重建但账号服务目录还在：只同步站点，不重启容器"
rm -rf "$W/web"
mkdir -p "$W/web"
run; check "退出码" "$(cat "$W/exit")" "0"
has "站点文件已恢复" "$FLAG_ON" "$W/web/index.html"
check "没有重启" "$(yesno '[ -f "$FAKE/restarted" ]')" "无"
has "日志：已重新同步" "站点版本与已部署提交不一致，已重新同步 ${C9:0:7} v3.4.59" "$LOG"
echo "  —— 线上文件被手工改动（版本号没变）：空闲时不做逐文件巡检，不去冲掉它"
echo "手工热修" >> "$W/web/js/a.js"
run; check "退出码" "$(cat "$W/exit")" "0"
has "手工改动仍在" "手工热修" "$W/web/js/a.js"
echo "  —— 但下一次部署（有新提交）会把它纠正回仓库内容"
echo "console.log(12)" > js/a.js
commit_and_push "C11 纠正线上手工改动"
C11=$($G rev-parse HEAD)
run; check "退出码" "$(cat "$W/exit")" "0"
hasnot "手工改动已被仓库内容覆盖" "手工热修" "$W/web/js/a.js"
has "日志：部署成功" "部署成功 ${C9:0:7}→${C11:0:7}" "$LOG"
check "失败记录已清除" "$(yesno '[ -f "$W/state/failed.sha" ]')" "无"

echo "情形 11：空闲运行巡检——站点挂掉告警一次，恢复后清标记并推恢复"
rm -f "$FAKE/web_ok"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：运行巡检发现站点 500" "!! 运行巡检：站点 8090 无法访问（HTTP 500）" "$LOG"
check "Bark 标题：运行告警" "$(bark_field title)" "樱时信笺·运行告警"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
echo "  —— 站点仍挂：同一种故障不重复推送"
run; check "退出码" "$(cat "$W/exit")" "0"
check "Bark 仍只推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
echo "  —— 站点恢复：清标记，推一条运行恢复"
touch "$FAKE/web_ok"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：运行巡检恢复" "运行巡检恢复正常" "$LOG"
check "Bark 标题：运行恢复" "$(bark_field title)" "樱时信笺·运行恢复"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
check "运行告警标记已清除" "$(yesno '[ -f "$W/state/alert-status-web" ]')" "无"

echo "情形 12：公网探针——版本不一致告警，恢复后推恢复"
rm -f "$W/state/public-probe.last"; touch "$FAKE/public_bad"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：公网版本异常" "!! 运行巡检：公网版本异常" "$LOG"
check "Bark 标题：运行告警" "$(bark_field title)" "樱时信笺·运行告警"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
echo "  —— 30 分钟内不重复探测"
run; check "退出码" "$(cat "$W/exit")" "0"
check "Bark 仍只推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
echo "  —— 公网恢复：清标记并推恢复"
rm -f "$FAKE/public_bad" "$W/state/public-probe.last"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：运行巡检恢复" "运行巡检恢复正常" "$LOG"
check "Bark 标题：运行恢复" "$(bark_field title)" "樱时信笺·运行恢复"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
check "公网告警标记已清除" "$(yesno '[ -f "$W/state/alert-status-public" ]')" "无"

echo "情形 13：并发保护——上一轮部署未结束时，本轮直接跳过，不碰任何线上状态"
rm -f "$W/state/deploy.lock.start" "$W/state/alert-lock"
touch "$FAKE/held"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：本轮跳过" "上一次部署仍在运行，本次跳过" "$LOG"
check "没有调用 docker / curl" "$(grep -cE '^(docker|curl) ' "$FAKE/calls")" "0"
check "没有做部署前备份" "$(grep -c '^backup ' "$FAKE/calls")" "0"
rm -f "$FAKE/held"

echo "情形 14：锁持有超过 10 分钟——指出阶段、只推一次部署告警，恢复后清标记"
python3 -c 'import time; print(int(time.time()) - 700)' > "$W/state/deploy.lock.start"
LOCK_START_14=$(cat "$W/state/deploy.lock.start")
printf '%s %s sync rsync 站点文件\n' "$LOCK_START_14" "$((LOCK_START_14 + 50))" > "$W/state/deploy.phase"
# 心跳是新的（锁也在同一轮）：不应出现「心跳已停止」；写三列，覆盖 v3.4.72 新格式
printf '%s %s 0\n' "$LOCK_START_14" "$(date +%s)" > "$W/state/deploy.phase.beat"
touch "$FAKE/held"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：锁超时告警含阶段与具体命令" "!! 部署锁已持有 11 分钟仍未释放，当前停在「同步站点与账号代码 › rsync 站点文件」约 10 分钟，疑似卡死" "$LOG"
check "Bark 标题：部署告警" "$(bark_field title)" "樱时信笺·部署告警"
has "Bark 正文：阶段与具体命令" "当前停在「同步站点与账号代码 › rsync 站点文件」约 10 分钟" "$FAKE/bark_payload"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
check "锁超时告警标记已写" "$(yesno '[ -f "$W/state/alert-lock" ]')" "有"
echo "  —— 仍被占用：不重复推送"
run; check "退出码" "$(cat "$W/exit")" "0"
check "Bark 仍只推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
echo "  —— 锁释放：下一轮拿锁后清标记"
rm -f "$FAKE/held"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
check "锁超时告警标记已清除" "$(yesno '[ -f "$W/state/alert-lock" ]')" "无"

echo "情形 15：阶段文件残留——第一列不是当前锁开始时间，不采用阶段名"
rm -f "$W/state/alert-lock"
python3 -c 'import time; print(int(time.time()) - 700)' > "$W/state/deploy.lock.start"
printf '12345 %s sync rsync 站点文件\n' "$(( $(date +%s) - 650 ))" > "$W/state/deploy.phase"
printf '12345 %s\n' "$(( $(date +%s) - 30 ))" > "$W/state/deploy.phase.beat"
touch "$FAKE/held"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：无阶段也能告警（并说明没有本轮心跳）" "!! 部署锁已持有 11 分钟仍未释放，未读到本轮进度心跳，疑似卡死" "$LOG"
hasnot "Bark 不采用残留阶段" "当前停在" "$FAKE/bark_payload"
check "锁超时告警标记已写" "$(yesno '[ -f "$W/state/alert-lock" ]')" "有"
rm -f "$FAKE/held"

echo "情形 16：慢备份——阶段标记细分到具体命令，心跳在备份进行中持续推进"
echo "3.4.61" > VERSION
commit_and_push "C12 慢备份观察"
C12=$($G rev-parse HEAD)
touch "$FAKE/slow_backup"; : > "$FAKE/calls"
cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
SAKURA_HEARTBEAT_SECONDS=1 bash "$W/root/sakura-deploy.sh" &
DEPLOY_PID=$!
# 等阶段进入 backup（最多 5 秒），然后抓一份阶段文件与心跳
i=0
while [ "$i" -lt 100 ]; do
  [ "$(cut -d' ' -f4- "$W/state/deploy.phase" 2>/dev/null)" = "box_backup.sh --backup-only" ] && break
  sleep 0.05; i=$((i + 1))
done
cp "$W/state/deploy.phase" "$W/state/backup.phase.snapshot" 2>/dev/null || true
BEAT_BEFORE=$(awk '{print $2}' "$W/state/deploy.phase.beat" 2>/dev/null || echo 0)
# 在备份仍在执行时连续采样，确认心跳确实在推进；固定 sleep 容易正好撞上备份结束
BEAT_ADVANCED=no
i=0
while [ "$i" -lt 20 ]; do
  sleep 0.2
  NOW_DETAIL=$(cut -d' ' -f4- "$W/state/deploy.phase" 2>/dev/null)
  NOW_BEAT=$(awk '{print $2}' "$W/state/deploy.phase.beat" 2>/dev/null || echo 0)
  if [ "$NOW_DETAIL" = "box_backup.sh --backup-only" ] && [ "$NOW_BEAT" -gt "$BEAT_BEFORE" ]; then
    BEAT_ADVANCED=yes; break
  fi
  i=$((i + 1))
done
check "备份中阶段键" "$(awk '{print $3}' "$W/state/backup.phase.snapshot" 2>/dev/null)" "backup"
check "备份中具体命令" "$(cut -d' ' -f4- "$W/state/backup.phase.snapshot" 2>/dev/null)" "box_backup.sh --backup-only"
check "备份中心跳时间已推进" "$BEAT_ADVANCED" "yes"
wait "$DEPLOY_PID"; echo $? > "$W/exit"
cp "$W/root/sakura-deploy.sh" "$W/root/last.sh"
cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
check "退出码" "$(cat "$W/exit")" "0"
has "日志：部署成功" "部署成功 ${C11:0:7}→${C12:0:7} v3.4.61" "$LOG"
check "阶段文件最后为收尾" "$(awk '{print $3}' "$W/state/deploy.phase")" "done"
check "心跳文件属于本轮锁" "$(awk '{print $1}' "$W/state/deploy.phase.beat")" "$(cat "$W/state/deploy.lock.start")"
HB_COUNT=$(awk '{print $3}' "$W/state/deploy.phase.beat" 2>/dev/null || echo 0)
case "${HB_COUNT:-}" in ''|*[!0-9]*) HB_COUNT=0 ;; esac
check "心跳次数第三列是数字" "$([ "$HB_COUNT" -ge 0 ] && echo yes)" "yes"
check "慢备份期间至少写 1 次心跳" "$([ "$HB_COUNT" -ge 1 ] && echo yes)" "yes"
has "日志记录本轮心跳次数" "本轮心跳写入 ${HB_COUNT} 次（间隔 1 秒）" "$LOG"
rm -f "$FAKE/slow_backup"

echo "情形 17：心跳停止——锁超时告警同时指出具体命令与心跳中断"
rm -f "$W/state/alert-lock"
python3 -c 'import time; print(int(time.time()) - 700)' > "$W/state/deploy.lock.start"
LOCK_START_17=$(cat "$W/state/deploy.lock.start")
printf '%s %s health 等待账号 /api/health 就绪\n' "$LOCK_START_17" "$(( $(date +%s) - 650 ))" > "$W/state/deploy.phase"
printf '%s %s 0\n' "$LOCK_START_17" "$(( $(date +%s) - 30 ))" > "$W/state/deploy.phase.beat"
touch "$FAKE/held"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：含阶段、命令与心跳停止" "!! 部署锁已持有 11 分钟仍未释放，当前停在「健康检查 › 等待账号 /api/health 就绪」约 10 分钟，进度心跳已停止 3[01] 秒，疑似卡死" "$LOG"
has "Bark 正文：心跳停止" "进度心跳已停止 3[01] 秒" "$FAKE/bark_payload"
check "Bark 推送 1 次" "$(grep -c '^bark ' "$FAKE/calls")" "1"
rm -f "$FAKE/held"

echo "情形 18：慢同步与慢账号健康检查——阶段能分别指出 rsync 与等待 /api/health，心跳持续"
echo "3.4.62" > VERSION
commit_and_push "C13 慢同步与慢健康观察"
C13=$($G rev-parse HEAD)
touch "$FAKE/slow_rsync" "$FAKE/slow_health"; : > "$FAKE/calls"
cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
SAKURA_HEARTBEAT_SECONDS=1 bash "$W/root/sakura-deploy.sh" &
DEPLOY_PID=$!
i=0
while [ "$i" -lt 200 ]; do
  [ "$(cut -d' ' -f4- "$W/state/deploy.phase" 2>/dev/null)" = "rsync 站点文件" ] && break
  sleep 0.05; i=$((i + 1))
done
cp "$W/state/deploy.phase" "$W/state/sync.phase.snapshot" 2>/dev/null || true
SYNC_BEAT_BEFORE=$(awk '{print $2}' "$W/state/deploy.phase.beat" 2>/dev/null || echo 0)
SYNC_BEAT_ADVANCED=no
i=0
while [ "$i" -lt 25 ]; do
  sleep 0.2
  NOW_DETAIL=$(cut -d' ' -f4- "$W/state/deploy.phase" 2>/dev/null)
  NOW_BEAT=$(awk '{print $2}' "$W/state/deploy.phase.beat" 2>/dev/null || echo 0)
  if [ "$NOW_DETAIL" = "rsync 站点文件" ] && [ "$NOW_BEAT" -gt "$SYNC_BEAT_BEFORE" ]; then
    SYNC_BEAT_ADVANCED=yes; break
  fi
  i=$((i + 1))
done
check "同步中阶段键" "$(awk '{print $3}' "$W/state/sync.phase.snapshot" 2>/dev/null)" "sync"
check "同步中具体命令" "$(cut -d' ' -f4- "$W/state/sync.phase.snapshot" 2>/dev/null)" "rsync 站点文件"
check "同步中心跳时间已推进" "$SYNC_BEAT_ADVANCED" "yes"
i=0
while [ "$i" -lt 300 ]; do
  [ "$(cut -d' ' -f4- "$W/state/deploy.phase" 2>/dev/null)" = "等待账号 /api/health 就绪" ] && break
  sleep 0.05; i=$((i + 1))
done
cp "$W/state/deploy.phase" "$W/state/health.phase.snapshot" 2>/dev/null || true
check "健康检查中阶段键" "$(awk '{print $3}' "$W/state/health.phase.snapshot" 2>/dev/null)" "health"
check "健康检查中具体命令" "$(cut -d' ' -f4- "$W/state/health.phase.snapshot" 2>/dev/null)" "等待账号 /api/health 就绪"
wait "$DEPLOY_PID"; echo $? > "$W/exit"
cp "$W/root/sakura-deploy.sh" "$W/root/last.sh"
cp "$W/reference.sh" "$W/root/sakura-deploy.sh"
check "退出码" "$(cat "$W/exit")" "0"
has "日志：部署成功" "部署成功 ${C12:0:7}→${C13:0:7} v3.4.62" "$LOG"
check "阶段文件最后为收尾" "$(awk '{print $3}' "$W/state/deploy.phase")" "done"
check "心跳文件属于本轮锁" "$(awk '{print $1}' "$W/state/deploy.phase.beat")" "$(cat "$W/state/deploy.lock.start")"
rm -f "$FAKE/slow_rsync" "$FAKE/slow_health"

echo "情形 19：selfcheck 超时——TIMEOUT 也要留现场"
echo "3.4.63" > VERSION
commit_and_push "C14 selfcheck 超时"
C14=$($G rev-parse HEAD)
OLD_FAIL_DIR="$DEPLOY_FAIL_DIR"
export DEPLOY_FAIL_DIR="$W/logdir/deploy-fails-timeout"
mkdir -p "$DEPLOY_FAIL_DIR"
# 预置 25 份旧现场，超时运行后应只保留最近 20 份
for i in $(seq -w 1 25); do touch "$DEPLOY_FAIL_DIR/deploy-fail-20260101-00$i.log"; done
touch "$FAKE/selfcheck_timeout"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "1"
has "日志：selfcheck 超时" "DEPLOY TIMEOUT: selfcheck" "$LOG"
has "日志：超时也自动回滚" "AUTO ROLLBACK START | from 3.4.63 to 3.4.62" "$LOG"
has "日志：回滚复检仍超时" "AUTO ROLLBACK FAIL | timeout" "$LOG"
has "日志：超时失败后写紧急兜底页" "EMERGENCY FALLBACK | reason=timeout" "$LOG"
has "超时：index.html 是静态兜底页" 'data-sakura-emergency="1"' "$W/web/index.html"
has "日志：TIMEOUT 汇总" "DEPLOY SUMMARY | version 3.4.63 | selfcheck TIMEOUT | elapsed [0-9][0-9]*s | result FAIL" "$LOG"
TIMEOUT_SNAPSHOT=$(ls -1t "$DEPLOY_FAIL_DIR"/deploy-fail-*.log | head -1)
check "TIMEOUT 现场文件存在" "$([ -f "$TIMEOUT_SNAPSHOT" ] && echo yes)" "yes"
check "TIMEOUT 现场不超过 40 行" "$([ "$(wc -l < "$TIMEOUT_SNAPSHOT" | tr -d ' ')" -le 40 ] && echo yes)" "yes"
has "TIMEOUT 现场含超时行" "DEPLOY TIMEOUT: selfcheck" "$TIMEOUT_SNAPSHOT"
check "失败现场最多保留 20 份" "$(ls -1 "$DEPLOY_FAIL_DIR"/deploy-fail-*.log | wc -l | tr -d ' ')" "20"
export DEPLOY_FAIL_DIR="$OLD_FAIL_DIR"
rm -f "$FAKE/selfcheck_timeout"

echo "情形 20：连续失败 ≥3——ALERT 后追加 LASTFAIL"
printf '2026-12-05 18:00:00\t3.4.62\tTIMEOUT\t2\tTIMEOUT\n2026-12-05 18:01:00\t3.4.62\tFAIL\t2\tFAIL\n' >> "$DEPLOY_HISTORY_FILE"
echo "3.4.64" > VERSION
commit_and_push "C15 连续失败告警"
C15=$($G rev-parse HEAD)
rm -f "$FAKE/api_ok"
run; check "退出码" "$(cat "$W/exit")" "1"
has "日志：连续失败告警" "ALERT: 连续失败 [0-9][0-9]* 次" "$LOG"
check "告警后紧跟 LASTFAIL" "$(grep -A1 'ALERT: 连续失败 [0-9][0-9]* 次' "$LOG" | tail -1 | grep -c 'LASTFAIL: .*deploy-fail-.*\.log ([0-9]* lines)')" "1"
touch "$FAKE/api_ok"

echo "情形 21：部署后 TTFB 人为劣化——SUMMARY 标记 PROBE 并 WARN"
OLD_REPO_VERSION=$($R show HEAD:VERSION)
echo "3.5.31" > VERSION
commit_and_push "C16 TTFB 劣化"
C16=$($G rev-parse HEAD)
rm -f "$FAKE/ttfb_slow"
# 部署前自愈只比 VERSION；让站点与部署克隆的旧提交一致，并清掉 incomplete，
# 避免自愈同步在 before 取样前打开 ttfb_slow。
echo "$OLD_REPO_VERSION" > "$W/web/VERSION"
rm -f "$W/state/incomplete"
touch "$FAKE/degrade_ttfb"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：PROBE 前后中位与样本" "PROBE: before 100.0ms (100.0/100.0/100.0) / after 300.0ms (300.0/300.0/300.0) / delta +200.0%" "$LOG"
has "日志：PROBE 汇总版本" "DEPLOY SUMMARY | version 3.5.31" "$LOG"
has "日志：TTFB 劣化告警" "WARN: TTFB 劣化" "$LOG"
rm -f "$FAKE/degrade_ttfb" "$FAKE/ttfb_slow"

echo "情形 22：部署后 TTFB 人为 +900ms——绝对门槛触发 WARN: TTFB 过高"
OLD_REPO_VERSION=$($R show HEAD:VERSION)
echo "3.5.32" > VERSION
commit_and_push "C17 TTFB 过高"
C17=$($G rev-parse HEAD)
rm -f "$FAKE/ttfb_high" "$FAKE/ttfb_slow"
echo "$OLD_REPO_VERSION" > "$W/web/VERSION"
rm -f "$W/state/incomplete"
touch "$FAKE/degrade_ttfb_high"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
has "日志：PROBE 过高中位" "PROBE: before 100.0ms (100.0/100.0/100.0) / after 1000.0ms (1000.0/1000.0/1000.0) / delta +900.0%" "$LOG"
has "日志：TTFB 过高告警" "WARN: TTFB 过高" "$LOG"
rm -f "$FAKE/degrade_ttfb_high" "$FAKE/ttfb_high"

echo "情形 23：主 JS 始终 404——自动回滚也失败，必须保留 FAIL"
echo "3.5.33" > VERSION
commit_and_push "C18 主 JS 404"
C18=$($G rev-parse HEAD)
echo '*' > "$FAKE/main_js_404"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "1"
has "日志：selfcheck 主 JS 失败" "SELFCHECK FAIL at main-js" "$LOG"
has "日志：自动回滚启动" "AUTO ROLLBACK START | from 3.5.33 to 3.5.32" "$LOG"
has "日志：自动回滚复检失败" "AUTO ROLLBACK FAIL | main-js" "$LOG"
has "日志：失败后写紧急兜底页" "EMERGENCY FALLBACK | reason=main-js" "$LOG"
has "始终 404：index.html 是静态兜底页" 'data-sakura-emergency="1"' "$W/web/index.html"
has "兜底页含备用站入口" "打开备用站" "$W/web/index.html"
has "日志：selfcheck FAIL 汇总" "DEPLOY SUMMARY | version 3.5.33 | selfcheck FAIL .*result FAIL" "$LOG"
# 同一失败提交不再重试时，兜底页必须留在线上，不能被自愈同步覆盖。
: > "$LOG"
run; check "失败提交不再重试的退出码" "$(cat "$W/exit")" "0"
has "兜底页仍在 index.html" 'data-sakura-emergency="1"' "$W/web/index.html"
rm -f "$FAKE/main_js_404"

echo "情形 24：主 JS 仅坏在新版本——selfcheck 触发自动回滚并恢复上一版本"
echo "3.5.34" > VERSION
commit_and_push "C19 主 JS 仅新版本 404"
C19=$($G rev-parse HEAD)
echo "3.5.34" > "$FAKE/main_js_404"; : > "$FAKE/calls"
run; check "退出码" "$(cat "$W/exit")" "0"
check "回滚后的站点版本" "$(webver)" "3.5.32"
check "部署克隆回到上一提交" "$($R rev-parse HEAD)" "$C17"
check "记住坏提交" "$(cat "$W/state/failed.sha")" "$C19"
has "日志：自动回滚启动行" "AUTO ROLLBACK START | from 3.5.34 to 3.5.32" "$LOG"
has "日志：自动回滚成功行" "AUTO ROLLBACK OK | selfcheck 5/5" "$LOG"
has "日志：回滚完成版本" "自动回滚完成，线上保持上一版本 3.5.32" "$LOG"
has "日志：自动回滚后汇总" "DEPLOY SUMMARY | version 3.5.34 | selfcheck OK .*result ROLLED_BACK" "$LOG"
has "回滚时重启账号容器" "^docker restart sakura-account" "$FAKE/calls"
rm -f "$FAKE/main_js_404"

echo "情形 25：自动回滚 git reset --hard PREV 失败——HEAD 留在坏提交并保留兜底页"
echo "3.5.35" > VERSION
commit_and_push "C20 回滚 reset 失败"
C20=$($G rev-parse HEAD)
echo "$C17" > "$FAKE/git_reset_fail_sha"
touch "$FAKE/git_reset_fail"
echo "3.5.35" > "$FAKE/main_js_404"; : > "$FAKE/calls"
run; check "reset 失败：退出码" "$(cat "$W/exit")" "1"
check "reset 失败：站点仍是坏版本" "$(webver)" "3.5.35"
check "reset 失败：HEAD 留在坏提交" "$($R rev-parse HEAD)" "$C20"
check "reset 失败：记住坏提交" "$(cat "$W/state/failed.sha")" "$C20"
has "reset 失败：启动回滚" "AUTO ROLLBACK START | from 3.5.35 to 3.5.32" "$LOG"
has "reset 失败：回滚失败项" "AUTO ROLLBACK FAIL | git-reset" "$LOG"
has "reset 失败：写兜底页" "EMERGENCY FALLBACK | reason=git-reset" "$LOG"
has "reset 失败：兜底页标记" 'data-sakura-emergency="1"' "$W/web/index.html"
has "reset 失败：兜底页含备用站入口" "打开备用站" "$W/web/index.html"
: > "$LOG"
run; check "reset 失败后同一提交再跑退出码" "$(cat "$W/exit")" "0"
has "reset 失败后同一提交再跑跳过自愈" "HEAD 是已标记失败提交 ${C20:0:7}，跳过自愈同步，保留线上兜底页" "$LOG"
check "reset 失败后同一提交再跑 HEAD 未动" "$($R rev-parse HEAD)" "$C20"
has "reset 失败后同一提交再跑兜底页仍在" 'data-sakura-emergency="1"' "$W/web/index.html"
rm -f "$FAKE/git_reset_fail" "$FAKE/git_reset_fail_sha" "$FAKE/main_js_404"

echo
echo "===== 部署日志全文 ====="
cat "$LOG"
echo "======================="
[ $fail = 0 ] && echo "盒子部署脚本流程测试：全部通过" || { echo "盒子部署脚本流程测试：有失败"; exit 1; }
