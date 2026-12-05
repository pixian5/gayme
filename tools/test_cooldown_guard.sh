#!/bin/bash
# 冷却守卫回归（v3.5.35）：409 跳过 / 正常部署 / 超时失败 三例。
# 复用 tools/test_box_cron_deploy.sh 的假仓库、假 curl 与路径改写，不碰线上。
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$(COOLDOWN_ONLY=1 bash "$HERE/test_box_cron_deploy.sh" 2>&1)
RC=$?
if [ "$RC" -eq 0 ]; then
  printf '%s\n' "$OUT" | grep -E '^COOLDOWN GUARD \|' | tail -n1
  exit 0
fi
printf '%s\n' "$OUT" | tail -n 30 >&2
printf 'COOLDOWN GUARD | FAIL\n' >&2
exit 1
