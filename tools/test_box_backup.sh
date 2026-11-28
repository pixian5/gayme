#!/bin/bash
# box_backup.sh 的离线测试：不碰真实容器、备份目录、计划任务与 Bark。
# 做法：用假的 docker / curl / crontab 顶替；数据目录、日志、Bark 文件都指向临时目录。
# 用法：bash tools/test_box_backup.sh
set -u
export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd)
SRC="$HERE/box_backup.sh"
W=$(mktemp -d /tmp/backuptest.XXXXXX)
trap 'rm -rf "$W"' EXIT
FAKE="$W/fake"; BIN="$W/bin"
mkdir -p "$FAKE" "$BIN" "$W/data/backups" "$W/app" "$W/log"
export FAKE
fail=0
check() { if [ "$2" = "$3" ]; then echo "  通过: $1"; else echo "  失败: $1（得到「$2」，预期「$3」）"; fail=1; fi; }
has() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  通过: $1"; else echo "  失败: $1（$3 里找不到：$2）"; fail=1; fi; }
hasnot() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  失败: $1（$3 里不应出现：$2）"; fail=1; else echo "  通过: $1"; fi; }
yesno() { if eval "$1"; then echo 有; else echo 无; fi; }
bark_field() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8"))[sys.argv[2]])' "$FAKE/bark_payload" "$1" 2>/dev/null; }

cat > "$BIN/docker" << 'SH'
#!/bin/bash
echo "docker $*" >> "$FAKE/calls"
case "$1" in
  inspect)
    [ "$2" = "sakura-account" ] && [ -f "$FAKE/container" ] && exit 0
    [ "$2" = "cid123" ] && [ ! -f "$FAKE/run_bad" ] && exit 0
    exit 1 ;;
  run)
    [ -f "$FAKE/run_bad" ] && { echo ""; exit 1; }
    echo "cid123"; exit 0 ;;
  exec) echo "users=5 saves=3"; exit 0 ;;
  rm|start) exit 0 ;;
esac
SH
cat > "$BIN/curl" << 'SH'
#!/bin/bash
echo "curl $*" >> "$FAKE/calls"
case "$*" in
  *"-X POST"*)
    echo "bark $*" >> "$FAKE/calls"
    prev=""
    for arg in "$@"; do
      [ "$prev" = "-d" ] && printf '%s' "$arg" > "$FAKE/bark_payload"
      prev="$arg"
    done ;;
  *"/api/health"*)
    [ -f "$FAKE/health_ok" ] && echo '{"database":"ok"}' || exit 22 ;;
esac
SH
cat > "$BIN/df" << 'SH'
#!/bin/bash
echo "df $*" >> "$FAKE/calls"
pct=$(cat "$FAKE/disk_pct" 2>/dev/null || echo 10)
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\nfakefs 100000 1 99999 %s%% /tmp\n' "$pct"
SH
cat > "$BIN/crontab" << 'SH'
#!/bin/bash
if [ "$1" = "-l" ]; then cat "$FAKE/crontab" 2>/dev/null || exit 1; else cp "$1" "$FAKE/crontab"; fi
SH
chmod +x "$BIN/docker" "$BIN/curl" "$BIN/crontab" "$BIN/df"
export PATH="$BIN:$PATH"
touch "$FAKE/container" "$FAKE/health_ok"
export SAKURA_ACCOUNT_DATA="$W/data"
export SAKURA_ACCOUNT_APP="$W/app"
export SAKURA_BACKUP_LOG="$W/log/backup.log"
export SAKURA_BARK_FILE="$W/bark"
echo "http://bark.test/push" > "$SAKURA_BARK_FILE"

run() { bash "$SRC" "$@"; }

echo "情形 1：恢复演练成功——最新备份能起临时实例、健康检查通过、读出表行数"
printf 'fake-sqlite' > "$W/data/backups/game-20260101-000000.db"
: > "$FAKE/calls"; : > "$W/log/backup.log"
run --verify-only --quiet; check "退出码" "$?" "0"
has "日志：演练通过" "恢复演练通过：game-20260101-000000.db" "$W/log/backup.log"
has "日志：读到行数" "users=5 saves=3" "$W/log/backup.log"
hasnot "成功不推 Bark" "bark " "$FAKE/calls"
check "临时容器已清理" "$(yesno 'grep -q "docker rm -f cid123" "$FAKE/calls"')" "有"

echo "情形 2：没有备份文件——演练失败并告警"
rm -f "$W/data/backups/game-"*.db
: > "$FAKE/calls"; : > "$W/log/backup.log"
run --verify-only --quiet; check "退出码" "$?" "1"
has "日志：没有备份" "没有可用的备份文件，无法演练" "$W/log/backup.log"
check "Bark 标题" "$(bark_field title)" "樱时信笺·盒子"
check "Bark 正文" "$(bark_field body)" "没有可用的备份文件，恢复演练无法进行"

echo "情形 3：临时实例起不来——演练失败并告警"
printf 'fake-sqlite' > "$W/data/backups/game-20260102-000000.db"
touch "$FAKE/run_bad"
: > "$FAKE/calls"; : > "$W/log/backup.log"
run --verify-only --quiet; check "退出码" "$?" "1"
has "日志：启动失败" "临时实例启动失败" "$W/log/backup.log"
check "Bark 正文" "$(bark_field body)" "恢复演练：临时实例启动失败"
rm -f "$FAKE/run_bad"

echo "情形 4：临时实例健康检查不过——演练失败并告警"
rm -f "$FAKE/health_ok"
: > "$FAKE/calls"; : > "$W/log/backup.log"
run --verify-only --quiet; check "退出码" "$?" "1"
has "日志：健康检查失败" "恢复演练失败" "$W/log/backup.log"
check "Bark 正文" "$(bark_field body)" "账号数据库恢复演练失败"
touch "$FAKE/health_ok"

echo "情形 5：安装计划任务——两条新条目，保留别人的条目，重复执行幂等"
echo "5 1 * * * /usr/bin/other-job" > "$FAKE/crontab"
run --install-only --quiet; check "退出码" "$?" "0"
check "条目数" "$(grep -c . "$FAKE/crontab")" "3"
has "保留别人的条目" "other-job" "$FAKE/crontab"
has "每日备份条目" "# sakura-account-backup$" "$FAKE/crontab"
has "每周演练条目" "# sakura-account-backup-verify$" "$FAKE/crontab"
run --install-only --quiet; check "再次执行退出码" "$?" "0"
check "条目数仍为 3（幂等）" "$(grep -c . "$FAKE/crontab")" "3"

echo "情形 6：数据盘使用率超过 80%——推送告警，但不改变演练结果"
echo 82 > "$FAKE/disk_pct"; : > "$FAKE/calls"; : > "$W/log/backup.log"
run --verify-only --quiet; check "退出码" "$?" "0"
has "日志：数据盘告警" "!! 数据盘使用率 82%" "$W/log/backup.log"
check "Bark 正文" "$(bark_field body)" "数据盘使用率 82%"
rm -f "$FAKE/disk_pct"

echo
echo "===== 备份日志全文 ====="
cat "$W/log/backup.log" 2>/dev/null
echo "======================="
[ $fail = 0 ] && echo "备份脚本离线测试：全部通过" || { echo "备份脚本离线测试：有失败"; exit 1; }
