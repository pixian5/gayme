#!/usr/bin/env bash
# 解锁守候 + 发版后自动核验（v3.5.367 轮新增，2026-12-26）
#
# 为什么需要它：
#   盒子有 root cron 每 3 分钟跑 /root/sakura-deploy.sh，走 **GitCode** 拉 main 自动部署，
#   脚本内置 cooldown_preflight：探到 409 冷却就 cooldown_skip 退出 0（不告警、不写 failed.sha），
#   所以「冷却结束 → 自动发版」本来就是盒子自己完成的，**不需要也不应该**再手动跑 deploy_sdk.sh
#   （手动跑会走 GitHub 通道，和盒内 cron 抢同一份站点目录）。
#   但盒子发完没人核对：这次要发 8 个版本（3.5.360～367），发没发上去、行为对不对，
#   不能等下一个人来点。本脚本就是那个「盯着并留证据」的角色。
#
# 做什么（只观察，绝不部署）：
#   每 POLL 秒调 tools/box_lock_watch.sh --quiet
#     退出码 3（LOCKED / 不可达）→ 继续等
#     退出码 2（已解锁，线上落后）→ 盒子 cron 该动了，等 5 分钟再查，最多等 DEPLOY_WAIT 分钟
#     退出码 0（线上 = 本地 VERSION）→ 立刻跑 verify_release.sh + smoke_features.mjs，写结论并退出
#   超过 MAX_HOURS 小时仍未上线 → 写一行 GIVEUP 后退出（不无限占进程）
#
# 用法：
#   bash tools/release_watch_loop.sh                 # 前台
#   (setsid nohup bash tools/release_watch_loop.sh >/dev/null 2>&1 < /dev/null &)   # 后台常驻
#   环境变量：POLL=900（15 分钟）、DEPLOY_WAIT=30（分钟）、MAX_HOURS=16
# 退出码：0 = 已上线且核验通过；1 = 已上线但核验有失败；4 = 超时放弃；5 = 已有实例在跑
set -u

ROOT_DIR=$(cd "$(dirname "$0")/.." && pwd)
POLL="${POLL:-900}"
DEPLOY_WAIT="${DEPLOY_WAIT:-30}"
MAX_HOURS="${MAX_HOURS:-16}"
STAMP=$(date '+%Y%m%d-%H%M%S')
LOG="$ROOT_DIR/logs/release-watch.$STAMP.log"
LOCKF="$ROOT_DIR/logs/.release-watch.lock"
mkdir -p "$ROOT_DIR/logs" 2>/dev/null || true

# 单实例：同机不允许两个守候进程（会重复跑 verify/smoke 抢浏览器与端口）
if [ -e "$LOCKF" ] && kill -0 "$(cat "$LOCKF" 2>/dev/null)" 2>/dev/null; then
  echo "已有守候进程在跑（pid $(cat "$LOCKF")），本次退出"
  exit 5
fi
echo $$ > "$LOCKF"
trap 'rm -f "$LOCKF"' EXIT

log() { printf '%s %s\n' "$(date '+%F %T')" "$*" >> "$LOG"; }

LOCAL_VER=$(tr -d '[:space:]' < "$ROOT_DIR/VERSION" 2>/dev/null)
log "START local=$LOCAL_VER poll=${POLL}s deploy_wait=${DEPLOY_WAIT}min max=${MAX_HOURS}h"

DEADLINE=$(( $(date +%s) + MAX_HOURS * 3600 ))
last_state=""
ready_since=0

while :; do
  if [ "$(date +%s)" -gt "$DEADLINE" ]; then
    log "GIVEUP 超过 ${MAX_HOURS}h 仍未上线（最后一次状态：${last_state:-无}）"
    exit 4
  fi

  bash "$ROOT_DIR/tools/box_lock_watch.sh" --quiet
  rc=$?

  case "$rc" in
    0) state=DEPLOYED ;;
    2) state=READY_FOR_DEPLOY ;;
    3) state=LOCKED_OR_UNREACHABLE ;;
    *) state="UNEXPECTED_RC$rc" ;;
  esac

  # 状态变化才写一行，避免每 15 分钟刷同样内容
  if [ "$state" != "$last_state" ]; then
    log "STATE $state (rc=$rc)"
    last_state="$state"
  fi

  if [ "$rc" -eq 0 ]; then
    # v3.5.368：LOCAL_VER 是启动时快照，守候跨版本运行时会过期（本轮 18:07 起于 3.5.367，
    # 之后 bump 到 368，解锁时日志会写成「线上已 = 本地 3.5.367」误导人）。这里重读一次。
    LOCAL_VER=$(tr -d '[:space:]' < "$ROOT_DIR/VERSION" 2>/dev/null)
    log "ONLINE 线上已 = 本地 $LOCAL_VER，开始核验"
    if bash "$ROOT_DIR/tools/verify_release.sh" >> "$LOG" 2>&1; then
      log "VERIFY OK（四道门全绿）"
      verify_ok=1
    else
      log "VERIFY FAIL（见上方 [INP]/[FIRST]/[CDN]/[HEADERS] 段落）"
      verify_ok=0
    fi

    # 冒烟默认读本地 VERSION 作期望版本，无需再传 --expect
    if SAKURA_URL="${BOX_BASE:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}" \
       node "$ROOT_DIR/tools/smoke_features.mjs" >> "$LOG" 2>&1; then
      log "SMOKE OK（8 项功能）"
      smoke_ok=1
    else
      log "SMOKE FAIL（见上方逐项 PASS/FAIL）"
      smoke_ok=0
    fi

    if [ "$verify_ok" = 1 ] && [ "$smoke_ok" = 1 ]; then
      log "RESULT PASS verify=1 smoke=1 version=$LOCAL_VER"
      exit 0
    fi
    log "RESULT FAIL verify=$verify_ok smoke=$smoke_ok version=$LOCAL_VER（站点已更新，按需修复或 REF=<旧sha> 回滚）"
    exit 1
  fi

  if [ "$rc" -eq 2 ]; then
    now=$(date +%s)
    [ "$ready_since" -eq 0 ] && ready_since=$now
    waited=$(( (now - ready_since) / 60 ))
    if [ "$waited" -ge "$DEPLOY_WAIT" ]; then
      log "ALERT 已解锁 ${waited} 分钟但线上仍落后（盒子 cron 可能没跑），需人工看盒内 /root/sakura-deploy.sh 与 logs/deploy-history.tsv"
      exit 1
    fi
  else
    ready_since=0
  fi

  sleep "$POLL"
done
