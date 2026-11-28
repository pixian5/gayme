#!/bin/bash
# 樱时信笺 · 部署心跳写入统计（v3.4.72）
#
# 目的：心跳只在部署运行期间写。要回答「长期开销」不能只看心跳间隔，必须按实际部署轮次统计。
# 本脚本读取部署日志里每轮退出时写下的「本轮心跳写入 N 次（间隔 S 秒）」，汇总轮数、总写入、
# 平均、最大与时间范围。日志由 box_cron_deploy.sh 的 EXIT trap 追加，不额外写心跳文件。
#
# 用法：
#   bash tools/heartbeat_stats.sh                 # 默认 /var/log/sakura-deploy.log
#   bash tools/heartbeat_stats.sh <日志路径>
#
# 退出码：0 有统计结果；1 没有可用记录或文件不存在。
set -u
export LC_ALL=C

LOG="${1:-/var/log/sakura-deploy.log}"
if [ "$#" -gt 1 ]; then
  echo "用法：bash tools/heartbeat_stats.sh [部署日志路径]" >&2
  exit 1
fi
if [ ! -f "$LOG" ]; then
  echo "找不到部署日志：$LOG" >&2
  exit 1
fi

# 日志行格式：2026-11-28 19:08:33 本轮心跳写入 3 次（间隔 5 秒）
# 字段按空格切：$3=本轮心跳写入，$4=次数。不依赖单个字的字节宽度，mawk/gawk 都一致。
awk '
/^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9] / {
  if ($3 == "本轮心跳写入" && ($4 ~ /^[0-9]+$/) && ($5 ~ /^次/)) {
    n = $4 + 0
    runs++
    sum += n
    if (n > max) max = n
    # v3.4.72 的统计行末尾带「；阶段 done」；done 才是真正完成一次部署的轮次。
    if ($NF == "done") { done_runs++; done_sum += n }
    if (first == "") first = $1 " " $2
    last = $1 " " $2
  }
}
END {
  if (runs == 0) {
    print "没有找到心跳统计记录（需要部署脚本 v3.4.72 之后产生的日志）"
    exit 1
  }
  printf "统计区间：%s ~ %s\n", first, last
  printf "运行轮数（含空闲巡检）：%d\n", runs
  printf "其中成功收尾（阶段 done）：%d 轮\n", done_runs
  printf "心跳写入总计：%d 次\n", sum
  printf "平均每轮：%.1f 次\n", sum / runs
  if (done_runs > 0) printf "平均每次成功部署：%.1f 次\n", done_sum / done_runs
  printf "单轮最大：%d 次\n", max
}
' "$LOG"
