#!/bin/bash
# 离线回归：用假站点把 tools/verify_release.sh 整轮跑一遍，断言脚本本身的分支正确。
# 用途：改自检脚本（4b、000 重试、known 明细、404 判读）后，本地 2 秒内验证，不必等线上入口不抖。
# 用法：bash tools/test-fixtures/run_verify_offline.sh       或   npm run test:verify-release
# 退出码：0 断言全过；1 自检或断言失败。
set -u
export LC_ALL=C

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
LOG=$(mktemp -t vr-offline.XXXXXX)

python3 "$HERE/fake_site.py" 0 > "$LOG.port" 2>"$LOG.srv" &
SRV_PID=$!
cleanup() { kill "$SRV_PID" 2>/dev/null; wait "$SRV_PID" 2>/dev/null; }
trap cleanup EXIT

# 等端口行出现（最多 5s）
for _ in $(seq 1 50); do
  PORT=$(head -1 "$LOG.port" 2>/dev/null)
  [ -n "${PORT:-}" ] && break
  sleep 0.1
done
if [ -z "${PORT:-}" ]; then
  echo "假站点未启动：$(cat "$LOG.srv")" >&2
  exit 1
fi

GAYME_SKIP_PERF_GATES=1 bash "$ROOT/tools/verify_release.sh" "http://127.0.0.1:$PORT" > "$LOG" 2>&1
RC=$?

fail=0
check() { # 描述 命令…
  if "${@:2}"; then echo "  ok  $1"; else echo "  FAIL $1"; fail=$((fail + 1)); fi
}

echo "离线自检退出码：$RC（日志 $LOG）"
check "自检退出码为 0" test "$RC" -eq 0
check "汇总为 0 失败" grep -q "失败 0 项" "$LOG"
check "4b 五产物逐字节通过" test "$(grep -c '与本地一致' "$LOG")" -ge 5
check "敏感路径按 404 通过" grep -q "不可访问（404）" "$LOG"
check "known 明细小节存在" grep -q "已知告警明细（不计失败）" "$LOG"
check "known 明细逐条编号" grep -qE "^  K1\) " "$LOG"

if [ "$fail" -eq 0 ]; then
  echo "离线回归通过（假站点 + 自检脚本分支）"
  exit 0
fi
echo "离线回归失败 $fail 项：" >&2
sed -n '1,80p' "$LOG" >&2
exit 1
