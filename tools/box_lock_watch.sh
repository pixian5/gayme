#!/usr/bin/env bash
# 盒锁守卫（v3.5.328 轮新增，2026-12-25）
# 背景：Instabox 盒子被平台自动滥用检查 lock 时，线上 /、/VERSION、/api/health 全部 409，
#       只能等解锁或邮件申诉；本脚本用**轻量 curl 探活**（不碰 SDK connect，避免在平台侧刷错误日志）
#       每 10 分钟判断一次：仍锁 / 已解锁但线上落后 / 已上线。
# 用法：tools/box_lock_watch.sh            # 探一次，结果写日志并打印一行
#       tools/box_lock_watch.sh --quiet    # 只写日志
# 退出码：0 = 已上线（版本一致）；2 = 已解锁但线上落后（该发版了）；3 = 仍被锁/不可达
set -u

BASE="${BOX_BASE:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
ROOT_DIR=$(cd "$(dirname "$0")/.." && pwd)
LOCAL_VER=$(cat "$ROOT_DIR/VERSION" 2>/dev/null | tr -d '[:space:]')
LOG="${BOX_WATCH_LOG:-$ROOT_DIR/logs/box-lock-watch.log}"
QUIET=0
[ "${1:-}" = "--quiet" ] && QUIET=1
mkdir -p "$(dirname "$LOG")" 2>/dev/null || true

ts=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
out=$(curl -sk -m 12 -w '\n%{http_code}' "$BASE/VERSION?ts=$(date +%s)" 2>/dev/null) || out=$'\n000'
code=$(printf '%s' "$out" | tail -n1)
body=$(printf '%s' "$out" | sed '$d' | tr -d '\n')
code=${code:-000}
online=$(printf '%s' "$body" | grep -o '"version":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ "$code" = "200" ]; then
  if [ "$online" = "$LOCAL_VER" ]; then
    state=DEPLOYED; rc=0
  else
    state=READY_FOR_DEPLOY; rc=2
  fi
elif [ "$code" = "409" ]; then
  state=LOCKED; rc=3
else
  state=UNREACHABLE; rc=3
fi

until_utc=$(printf '%s' "$body" | grep -o 'until [0-9T:-]*Z' | head -1 | cut -d' ' -f2)
printf '%s\n' "{\"ts\":\"$ts\",\"state\":\"$state\",\"http\":\"$code\",\"online\":\"${online:-}\",\"local\":\"$LOCAL_VER\",\"until\":\"${until_utc:-}\"}" >> "$LOG"

if [ "$QUIET" = "0" ]; then
  case "$state" in
    DEPLOYED)         echo "DEPLOYED | 线上 = 本地 $LOCAL_VER" ;;
    READY_FOR_DEPLOY) echo "READY_FOR_DEPLOY | 线上 ${online:-?} < 本地 $LOCAL_VER（盒子已解锁，可发版核验）" ;;
    LOCKED)           echo "LOCKED | 盒子仍被平台暂停${until_utc:+，解锁到 $until_utc（UTC）}" ;;
    *)                echo "UNREACHABLE | http=$code（网络或路由问题，非锁）" ;;
  esac
fi
exit "$rc"
