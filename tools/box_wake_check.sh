#!/usr/bin/env bash
# 盒内本地 wake 检查（v3.5.54）
# 目的：每 5 分钟确认本地 8090 /VERSION 可读，并把结果写入 logs/wake.log。
# 注意：这不是“自唤醒”方案。InstaBox 冷却时整台盒子暂停，盒内 systemd timer 不会运行；
# 它只在盒子被外部请求唤醒后补一次检查，用来证明“timer 有没有 catch-up”。
set -u

LOG_DIR="${WAKE_LOG_DIR:-/data/home/gayme-deploy/logs}"
LOG="$LOG_DIR/wake.log"
URL="${WAKE_URL:-http://127.0.0.1:8090/VERSION}"
mkdir -p "$LOG_DIR" 2>/dev/null || true

ts=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
body=$(mktemp "${TMPDIR:-/tmp}/gayme-wake.XXXXXX") || body=""
if [ -n "$body" ]; then
  meta=$(curl -sS -o "$body" -w '%{http_code}|%{time_starttransfer}' \
    --connect-timeout 3 --max-time 8 "$URL" 2>/dev/null) || true
  rm -f "$body"
else
  meta="000|0"
fi

code=$(printf '%s' "$meta" | cut -d'|' -f1)
ttfb=$(printf '%s' "$meta" | cut -d'|' -f2)
code=${code:-000}
ttfb=${ttfb:-0}

# 200 = 正常；409 = 冷却/平台保护，也算“检查完成”，不能当失败。
case "$code" in
  200|409) result=ok ;;
  *) result=error ;;
esac

printf '%s\t%s\t%s\t%s\n' "$ts" "$code" "$ttfb" "$result" >> "$LOG" 2>/dev/null || true
[ "$result" = "ok" ] || exit 1
exit 0
