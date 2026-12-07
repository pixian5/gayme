#!/bin/bash
# test-auto-rollback.sh —— 一键回归四条自动回滚负例（v3.5.34 工具；v3.5.60 加 reset 失败）
# 只调用 tools/test_box_cron_deploy.sh 的 ROLLBACK_ONLY 快跑模式，不碰线上文件、容器、计划任务。
# 断言每条负例的 result 字段、退出码、failed.sha、仓库 HEAD 是否回到上一提交、站点版本。
# 用法：bash tools/test-auto-rollback.sh
set -u
export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d /tmp/autorb.XXXXXX)
trap 'rm -rf "$TMP"' EXIT
OUT="$TMP/fixture.log"

# 快跑模式复用完整部署测试的假仓库、假 curl、路径改写与 run()。
ROLLBACK_ONLY=1 bash "$HERE/test_box_cron_deploy.sh" >"$OUT" 2>&1
fixture_ec=$?
grep '^ROLLBACK_RESULT|' "$OUT" > "$TMP/cases" 2>/dev/null || true

ok=0
total=4
line=""

field() {
  # 从当前 $line 里取 key=value 字段，value 可含空格，不允许再含 |
  printf '%s\n' "$line" | awk -F'|' -v key="$1" '{
    for (i = 1; i <= NF; i++) {
      if (index($i, key "=") == 1) {
        print substr($i, length(key) + 2)
        exit
      }
    }
  }'
}

check_case() {
  local idx="$1" name="$2" want_exit="$3" want_result="$4" want_web="$5" want_fallback="$6" want_head="${7:-prev}"
  local got_exit got_result got_failed got_head got_prev got_bad got_web got_status got_fallback expected_head
  local reasons=""
  line=$(awk -F'|' -v n="$name" '$2 == n { print; exit }' "$TMP/cases")
  if [ -z "$line" ]; then
    echo "ROLLBACK CASE $idx/$total FAIL | $name | 未找到 ROLLBACK_RESULT 记录"
    return 1
  fi
  got_exit=$(field exit)
  got_result=$(field result)
  got_failed=$(field failed)
  got_head=$(field head)
  got_prev=$(field prev)
  got_bad=$(field bad)
  got_web=$(field web)
  got_fallback=$(field fallback)
  got_status=$(field status)

  [ "$got_exit" = "$want_exit" ] || reasons="$reasons; exit=$got_exit(want $want_exit)"
  [ "$got_result" = "$want_result" ] || reasons="$reasons; result=$got_result(want $want_result)"
  [ "$got_failed" = "$got_bad" ] || reasons="$reasons; failed=$got_failed(want bad=$got_bad)"
  if [ "$want_head" = "bad" ]; then expected_head="$got_bad"; else expected_head="$got_prev"; fi
  [ "$got_head" = "$expected_head" ] || reasons="$reasons; head=$got_head(want $expected_head)"
  [ "$got_web" = "$want_web" ] || reasons="$reasons; web=$got_web(want $want_web)"
  [ "$got_fallback" = "$want_fallback" ] || reasons="$reasons; fallback=$got_fallback(want $want_fallback)"
  [ "$got_status" = "OK" ] || reasons="$reasons; fixture_status=$got_status"
  if ! printf '%s\n' "$got_bad" | grep -Eq '^[0-9a-f]{40}$'; then
    reasons="$reasons; bad=$got_bad(不是 40 位提交号)"
  fi
  reasons="${reasons#; }"
  if [ -n "$reasons" ]; then
    echo "ROLLBACK CASE $idx/$total FAIL | $name | $reasons"
    return 1
  fi
  echo "ROLLBACK CASE $idx/$total OK | $name | result=$got_result exit=$got_exit failed=${got_failed:0:7} head=${got_head:0:7} web=$got_web fallback=$got_fallback"
  return 0
}

# 顺序按用户可读的四条负例排列；快跑模式内部按版本历史执行。
check_case 1 newonly 0 ROLLED_BACK "3.5.32" no && ok=$((ok + 1))
check_case 2 always 1 FAIL "3.5.32" yes && ok=$((ok + 1))
check_case 3 timeout 1 FAIL "3.4.62" yes && ok=$((ok + 1))
check_case 4 resetfail 1 FAIL "3.5.35" yes bad && ok=$((ok + 1))

if [ "$fixture_ec" != "0" ]; then
  echo "ROLLBACK TEST $ok/$total FAIL | fixture exit=$fixture_ec"
  echo "--- fixture 输出尾部 ---"
  tail -n 25 "$OUT"
  exit 1
fi
if [ "$ok" = "$total" ]; then
  echo "ROLLBACK TEST $ok/$total OK"
  exit 0
fi
echo "ROLLBACK TEST $ok/$total FAIL"
echo "--- fixture 输出尾部 ---"
tail -n 25 "$OUT"
exit 1
