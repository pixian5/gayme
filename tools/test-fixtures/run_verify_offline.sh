#!/bin/bash
# 离线回归：用假站点把 tools/verify_release.sh 整轮跑一遍，断言脚本本身的分支正确。
# 用途：改自检脚本（4b、000 重试、known 明细、404 判读）后，本地 2 秒内验证，不必等线上入口不抖。
# 用法：bash tools/test-fixtures/run_verify_offline.sh       或   npm run test:verify-release
# 退出码：0 断言全过；1 自检或断言失败。
set -u
export LC_ALL=C
# 离线回归把重试间隔压到 0：判定逻辑不变，只是不必真等 3/5 秒。
export GAYME_RETRY_SLEEP=0
export GAYME_VERIFY_SLEEP=0
export GAYME_HEADERS_SLEEP=0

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

# ---------- 模式二：抖动（关键路径首次请求断连，curl 得 000）----------
# 断言：脚本的重试把每条 000 吸收掉，整轮仍然 0 失败——线上「入口丢约一半连接」的确定性复现。
LOG2=$(mktemp -t vr-offline-drop.XXXXXX)
FAKE_DROP_FIRST=1 FAKE_DROP_FIRST_PATHS=/VERSION,/js/engine.bundle.js python3 "$HERE/fake_site.py" 0 > "$LOG2.port" 2>"$LOG2.srv" &
SRV2=$!
for _ in $(seq 1 50); do
  PORT2=$(head -1 "$LOG2.port" 2>/dev/null)
  [ -n "${PORT2:-}" ] && break
  sleep 0.1
done
GAYME_SKIP_PERF_GATES=1 bash "$ROOT/tools/verify_release.sh" "http://127.0.0.1:${PORT2:-1}" > "$LOG2" 2>&1
RC2=$?
kill "$SRV2" 2>/dev/null; wait "$SRV2" 2>/dev/null
echo "抖动模式退出码：$RC2（/VERSION 与 engine 首请求断连，日志 $LOG2）"
check "抖动模式下重试吸收 000，退出码 0" test "$RC2" -eq 0
check "抖动模式下仍 0 失败" grep -q "失败 0 项" "$LOG2"

# ---------- 模式三：站点离线（端口无人监听）----------
# 断言：站点离线时必须是失败（退出码 1），不能把「整站挂了」也当入口抖动放过。
LOG3=$(mktemp -t vr-offline-dead.XXXXXX)
GAYME_FETCH_ATTEMPTS=1 GAYME_SKIP_PERF_GATES=1 bash "$ROOT/tools/verify_release.sh" "http://127.0.0.1:1" > "$LOG3" 2>&1
RC3=$?
echo "离线模式退出码：$RC3（日志 $LOG3）"
check "站点离线时退出码为 1（不是 0，也不是 2）" test "$RC3" -eq 1
check "站点离线时汇总含失败项" grep -q "失败 [1-9]" "$LOG3"

# ---------- 模式四：假绿（产物 200 但 0 字节）----------
# 断言：4b 必须判失败（退出码 1），不能把「200 + 空体」读成「与本地一致」——
# 这正是 v3.5.182 手工核对时踩过的假绿，护栏不能退化。
LOG4=$(mktemp -t vr-offline-empty.XXXXXX)
FAKE_EMPTY_ALWAYS=/js/main.bundle.js python3 "$HERE/fake_site.py" 0 > "$LOG4.port" 2>"$LOG4.srv" &
SRV4=$!
for _ in $(seq 1 50); do
  PORT4=$(head -1 "$LOG4.port" 2>/dev/null)
  [ -n "${PORT4:-}" ] && break
  sleep 0.1
done
GAYME_SKIP_PERF_GATES=1 bash "$ROOT/tools/verify_release.sh" "http://127.0.0.1:${PORT4:-1}" > "$LOG4" 2>&1
RC4=$?
kill "$SRV4" 2>/dev/null; wait "$SRV4" 2>/dev/null
echo "假绿模式退出码：$RC4（main.bundle.js 每次 200 空体，日志 $LOG4）"
check "产物 200 但空体必须判失败（退出码 1）" test "$RC4" -eq 1
check "空体失败点在 4b 且点到 main.bundle.js" grep -q "main.bundle.js.*为空\|为空.*main.bundle.js" "$LOG4"

if [ "$fail" -eq 0 ]; then
  echo "离线回归通过（假站点 + 自检脚本分支；含抖动/离线/假绿三模式）"
  exit 0
fi
echo "离线回归失败 $fail 项：" >&2
sed -n '1,80p' "$LOG" >&2
exit 1
