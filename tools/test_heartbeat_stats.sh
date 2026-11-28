#!/bin/bash
# heartbeat_stats.sh（心跳写入统计工具）的离线测试
# 用法：bash tools/test_heartbeat_stats.sh
set -u
export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd)
W=$(mktemp -d /tmp/hbstats.XXXXXX)
trap 'rm -rf "$W"' EXIT
fail=0
check() { if [ "$2" = "$3" ]; then echo "  通过: $1"; else echo "  失败: $1（得到「$2」，预期「$3」）"; fail=1; fi; }
has() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  通过: $1"; else echo "  失败: $1（$3 里找不到：$2）"; fail=1; fi; }

echo "情形 1：正常日志汇总"
cat > "$W/log" <<'LOG'
2026-11-28 19:00:00 部署成功 old→new v3.4.71
2026-11-28 19:01:00 本轮心跳写入 2 次（间隔 5 秒）；阶段 self-heal
2026-11-28 19:02:00 本轮心跳写入 3 次（间隔 1 秒）；阶段 done
2026-11-28 19:03:00 本轮心跳写入 0 次（间隔 5 秒）；阶段 done
2026-11-28 19:04:00 这行没有统计字段，应忽略
LOG
if bash "$HERE/heartbeat_stats.sh" "$W/log" > "$W/out1"; then echo "  通过: 退出码 0"; else echo "  失败: 正常日志应返回 0"; fail=1; fi
has "统计区间" "2026-11-28 19:01:00 ~ 2026-11-28 19:03:00" "$W/out1"
has "运行轮数" "运行轮数（含空闲巡检）：3" "$W/out1"
has "done 轮数" "其中成功收尾（阶段 done）：2 轮" "$W/out1"
has "总写入" "心跳写入总计：5 次" "$W/out1"
has "平均" "平均每轮：1.7 次" "$W/out1"
has "成功部署平均" "平均每次成功部署：1.5 次" "$W/out1"
has "最大" "单轮最大：3 次" "$W/out1"

echo "情形 2：没有统计行"
printf '2026-11-28 19:00:00 部署成功 old→new v3.4.71\n' > "$W/empty"
if bash "$HERE/heartbeat_stats.sh" "$W/empty" > "$W/out2"; then echo "  失败: 无记录应返回非零"; fail=1; else echo "  通过: 无记录返回非零"; fi
has "提示" "没有找到心跳统计记录" "$W/out2"

echo "情形 3：日志不存在"
if bash "$HERE/heartbeat_stats.sh" "$W/nope" > "$W/out3" 2>&1; then echo "  失败: 缺日志应返回非零"; fail=1; else echo "  通过: 缺日志返回非零"; fi
has "提示" "找不到部署日志" "$W/out3"

echo
if [ "$fail" -eq 0 ]; then echo "全部通过：heartbeat_stats.sh 离线测试"; else echo "存在失败项"; fi
exit "$fail"
