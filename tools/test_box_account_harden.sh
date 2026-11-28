#!/bin/bash
# box_account_harden.sh（账号容器降权脚本）的离线测试
# 本机或盒子上以普通用户执行即可：不碰任何线上容器、文件、计划任务。
# 做法：把脚本复制一份后用环境变量指到临时目录；用假的 docker/curl/chown/stat 顶替。
# 用法：bash tools/test_box_account_harden.sh        （排错：KEEP=1 保留工作目录）
set -u
export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd)
SRC="$HERE/box_account_harden.sh"
W=$(mktemp -d /tmp/accountharden.XXXXXX)
trap '[ "${KEEP:-}" = "1" ] || rm -rf "$W"; [ "${KEEP:-}" = "1" ] && echo "工作目录保留：$W" >&2' EXIT
FAKE="$W/fake"
export FAKE
mkdir -p "$W/bin" "$FAKE" "$W/data/backups" "$W/app"
: > "$W/data/game.db"
: > "$W/data/game.db-wal"
echo "backup" > "$W/data/backups/game-20260101-000000.db"
fail=0
check() { if [ "$2" = "$3" ]; then echo "  通过: $1"; else echo "  失败: $1（得到「$2」，预期「$3」）"; fail=1; fi; }
has() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  通过: $1"; else echo "  失败: $1（$3 里找不到：$2）"; fail=1; fi; }
hasnot() { if grep -q -- "$2" "$3" 2>/dev/null; then echo "  失败: $1（$3 里不应出现：$2）"; fail=1; else echo "  通过: $1"; fi; }

# ---------- 假的 docker：只记录调用，按状态文件回答 inspect ----------
cat > "$W/bin/docker" << 'SH'
#!/bin/bash
echo "docker $*" >> "$FAKE/calls"
cmd=$1; shift
if [ "$cmd" = "inspect" ]; then
  if [ "$1" = "-f" ]; then fmt=$2; name=$3; else fmt=""; name=$1; fi
  case "$name" in
    *-prehardened) [ -f "$FAKE/old_exists" ] || exit 1 ;;
    *) [ -f "$FAKE/container" ] || exit 1 ;;
  esac
  case "$fmt" in
    *"Config.User"*) cat "$FAKE/user" ;;
    *"State.Running"*) cat "$FAKE/running" ;;
    *"Config.Image"*) cat "$FAKE/image" ;;
    *) echo '[]' ;;
  esac
  exit 0
fi
case "$cmd" in
  stop) echo "stopped" >> "$FAKE/calls"; echo false > "$FAKE/running" ;;
  start) echo "started" >> "$FAKE/calls"; echo true > "$FAKE/running" ;;
  rename)
    echo "renamed $1 $2" >> "$FAKE/calls"
    case "$1 $2" in
      "sakura-account sakura-account-prehardened") touch "$FAKE/old_exists" ;;
      "sakura-account-prehardened sakura-account") rm -f "$FAKE/old_exists" ;;
    esac
    ;;
  run)
    [ -f "$FAKE/run_fail" ] && exit 1
    echo "10001:10001" > "$FAKE/user"
    echo true > "$FAKE/running"
    echo "fake-container-id"
    exit 0 ;;
  rm)
    echo "rm $*" >> "$FAKE/calls"
    case "$*" in
      *-prehardened*) rm -f "$FAKE/old_exists" ;;
      *) rm -f "$FAKE/created" ;;
    esac
    ;;
esac
exit 0
SH

# ---------- 假 curl：健康接口按 health_bad 文件失败；POST 记录载荷 ----------
cat > "$W/bin/curl" << 'SH'
#!/bin/bash
echo "curl $*" >> "$FAKE/calls"
case "$*" in
  *"/api/health"*)
    [ -f "$FAKE/health_bad" ] && exit 22
    echo '{"ok":true,"service":"gayme-account","version":"3.4.71","database":"ok"}'
    ;;
  *"-X POST"*)
    prev=""
    for arg in "$@"; do
      [ "$prev" = "-d" ] && printf '%s' "$arg" > "$FAKE/bark_payload"
      prev="$arg"
    done
    ;;
esac
exit 0
SH

# ---------- 假 chown：测试用户不是 root，不能真的 chown 到 10001 ----------
cat > "$W/bin/chown" << 'SH'
#!/bin/bash
echo "chown $*" >> "$FAKE/calls"
exit 0
SH

# ---------- 假 stat：只回答数据目录/数据库/备份的属主 ----------
cat > "$W/bin/stat" << 'SH'
#!/bin/bash
if [ "$1" = "-c" ]; then
  case "$3" in
    "$SAKURA_ACCOUNT_DATA"|"$SAKURA_ACCOUNT_DATA"/*) cat "$FAKE/owner" ;;
    *) echo "0:0" ;;
  esac
  exit 0
fi
exec /usr/bin/stat "$@"
SH

cat > "$W/bin/box_backup.sh" << 'SH'
#!/bin/bash
echo "backup $*" >> "$FAKE/calls"
[ -f "$FAKE/backup_fail" ] && exit 1
exit 0
SH
chmod +x "$W/bin/docker" "$W/bin/curl" "$W/bin/chown" "$W/bin/stat" "$W/bin/box_backup.sh"
export PATH="$W/bin:$PATH"
export SAKURA_ACCOUNT_DATA="$W/data"
export SAKURA_ACCOUNT_APP="$W/app"
export SAKURA_ACCOUNT_HEALTH_URL="http://health.test/api/health"
export SAKURA_ACCOUNT_BACKUP_SCRIPT="$W/bin/box_backup.sh"
export SAKURA_HARDEN_LOG="$W/harden.log"
export SAKURA_BARK_FILE="$W/bark"
export SAKURA_ACCOUNT_TEST_ALLOW_NONROOT=1

reset_case() {
  rm -f "$FAKE/calls" "$FAKE/created" "$FAKE/old_exists" "$FAKE/run_fail" "$FAKE/health_bad" "$FAKE/backup_fail"
  echo root > "$FAKE/user"
  echo true > "$FAKE/running"
  echo 10001:10001 > "$FAKE/owner"
  echo node:24-bookworm-slim > "$FAKE/image"
  touch "$FAKE/container"
}

# 1. 已降权：--check 通过，且不重启
echo "情形 1：已降权容器的只读核对"
reset_case
echo 10001:10001 > "$FAKE/user"
if bash "$SRC" --check >/dev/null; then echo "  通过: --check 返回 0"; else echo "  失败: --check 应返回 0"; fail=1; fi
hasnot "已降权时不重启" "docker stop" "$FAKE/calls"

# 2. root 容器：--check 失败并指出预期 UID
echo "情形 2：root 容器应被检查出来"
reset_case
if bash "$SRC" --check > "$W/out2"; then echo "  失败: root 容器 --check 应返回非零"; fail=1; else echo "  通过: --check 返回非零"; fi
has "指出预期 UID" "预期 10001:10001" "$W/out2"

# 3. --apply 成功：备份 → 停 → 改名 → chown → 新容器 → 清旧容器
echo "情形 3：--apply 成功路径"
reset_case
if bash "$SRC" --apply > "$W/out3"; then echo "  通过: --apply 返回 0"; else echo "  失败: --apply 应返回 0"; cat "$W/out3"; fail=1; fi
has "先备份" "backup --backup-only --quiet" "$FAKE/calls"
has "停旧容器" "docker stop sakura-account" "$FAKE/calls"
has "旧容器改名保留" "renamed sakura-account sakura-account-prehardened" "$FAKE/calls"
has "改数据属主" "chown -R 10001:10001" "$FAKE/calls"
has "新容器以 10001 运行" "docker run" "$FAKE/calls"
has "成功后清理旧容器" "rm sakura-account-prehardened" "$FAKE/calls"
hasnot "成功路径不启动旧容器" "docker start sakura-account" "$FAKE/calls"
check "最终容器用户" "$(cat "$FAKE/user")" "10001:10001"

# 4. 备份失败：不得停容器
echo "情形 4：备份失败时不改容器"
reset_case
touch "$FAKE/backup_fail"
if bash "$SRC" --apply >/dev/null; then echo "  失败: 备份失败应返回非零"; fail=1; else echo "  通过: 备份失败返回非零"; fi
hasnot "备份失败不停容器" "docker stop" "$FAKE/calls"
check "容器仍是 root" "$(cat "$FAKE/user")" "root"

# 5. 新容器健康失败：回滚旧容器
echo "情形 5：新容器健康失败应回滚"
reset_case
rm -f "$FAKE/health_bad"
# 假 docker run 成功后让 curl 失败：用 run_fail 不行（那会走启动失败分支），
# 这里直接把 health_bad 预先放开——备份不走健康接口，所以不影响前置步骤。
touch "$FAKE/health_bad"
if bash "$SRC" --apply > "$W/out5"; then echo "  失败: 健康失败应返回非零"; fail=1; else echo "  通过: 健康失败返回非零"; fi
has "回滚信息" "回滚" "$W/out5"
has "启动旧容器" "docker start sakura-account" "$FAKE/calls"
has "删除新容器" "rm -f sakura-account" "$FAKE/calls"
has "旧容器改回原名" "renamed sakura-account-prehardened sakura-account" "$FAKE/calls"

# 6. 新容器启动失败：同样回滚
echo "情形 6：新容器启动失败应回滚"
reset_case
touch "$FAKE/run_fail"
if bash "$SRC" --apply > "$W/out6"; then echo "  失败: 启动失败应返回非零"; fail=1; else echo "  通过: 启动失败返回非零"; fi
has "启动失败回滚" "回滚" "$W/out6"
has "启动旧容器" "docker start sakura-account" "$FAKE/calls"

echo
if [ "$fail" -eq 0 ]; then echo "全部通过：box_account_harden.sh 离线测试"; else echo "存在失败项"; fi
exit "$fail"
