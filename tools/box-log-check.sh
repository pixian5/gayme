#!/usr/bin/env bash
# 从盒子部署日志抓 `should-restart:` 观测行，做最小可用性校验。
# 用法：tools/box-log-check.sh <日志文件>
# 找到时输出三行：观测行：有 / 最后判定：skip|restart / 短 SHA：合法|不合法（旧→新）
# 找不到时输出三行并 exit 1。
set -u

LOG="${1:-}"
if [ -z "$LOG" ] || [ ! -f "$LOG" ] || [ ! -r "$LOG" ]; then
  echo "用法：$0 <日志文件>" >&2
  exit 2
fi

line=$(grep -E 'should-restart: (skip|restart)' "$LOG" 2>/dev/null | tail -n1)
if [ -z "$line" ]; then
  echo "观测行：无"
  echo "最后判定：-"
  echo "未找到观测行，可能是自更新未覆盖或本次部署早于 0.3 版本"
  exit 1
fi

verdict=$(printf '%s\n' "$line" | sed -E 's/.*should-restart: (skip|restart).*/\1/')
pair=$(printf '%s\n' "$line" | sed -nE 's/.*\(([^()]*)\).*/\1/p')
old=${pair%%→*}
new=${pair#*→}
sha_status="不合法"
if printf '%s' "$old" | grep -Eq '^[0-9a-fA-F]{7}$' \
   && printf '%s' "$new" | grep -Eq '^[0-9a-fA-F]{7}$'; then
  sha_status="合法"
fi

echo "观测行：有"
echo "最后判定：$verdict"
if [ "$sha_status" = "合法" ]; then
  echo "短 SHA：$sha_status（$old→$new）"
  exit 0
fi

echo "短 SHA：$sha_status（${pair:-未解析到}）"
exit 1
