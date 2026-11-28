#!/bin/bash
# 樱时信笺 · 盒子账号容器降权（v3.4.71）
#
# 目标：把 sakura-account 从 root 改成专用 UID/GID（默认 10001:10001）运行，
#       同时把数据库、WAL、备份目录交给这个 UID；容器仍然只读挂载代码、只监听本机端口。
#
# 用法（盒子上的 root）：
#   sudo bash tools/box_account_harden.sh --check   # 只读核对，不改任何东西
#   sudo bash tools/box_account_harden.sh --apply   # 备份 → 停旧容器 → 改属主 → 用降权参数重建 → 健康检查
#   sudo bash tools/box_account_harden.sh --help
#
# 设计要点：
#   - 先跑一次数据库备份；备份失败就原地停止，不进入任何改动。
#   - 旧容器不直接删，先改名为 sakura-account-prehardened；新容器健康检查通过后才删除，
#     失败则删新容器、把旧容器改回来并启动，数据权限保持 10001（root 旧容器仍能读写）。
#   - 只在 --apply 时改文件与容器；--check 可随时跑，供部署后复核。
#
# 可用环境变量调整（离线测试也靠这些变量）：
#   SAKURA_ACCOUNT_CONTAINER（默认 sakura-account）
#   SAKURA_ACCOUNT_APP（默认 /data/home/gayme-account/app）
#   SAKURA_ACCOUNT_DATA（默认 /data/home/gayme-account/data）
#   SAKURA_ACCOUNT_IMAGE（默认 node:24-bookworm-slim；实际优先沿用旧容器镜像）
#   SAKURA_ACCOUNT_UID / SAKURA_ACCOUNT_GID（默认 10001 / 10001）
#   SAKURA_ACCOUNT_HOST_IP / SAKURA_ACCOUNT_PORT（默认 172.17.0.1 / 8096）
#   SAKURA_ACCOUNT_HEALTH_URL（默认 http://172.17.0.1:8096/api/health，容器端口发布在该网关地址）
#   SAKURA_ACCOUNT_BACKUP_SCRIPT（默认与本脚本同目录的 box_backup.sh）
#   SAKURA_HARDEN_LOG（默认 /var/log/sakura-account-harden.log）
#   SAKURA_BARK_FILE（默认 /root/.sakura-bark；失败时推送）
set -uo pipefail

CONTAINER="${SAKURA_ACCOUNT_CONTAINER:-sakura-account}"
CONTAINER_OLD="${CONTAINER}-prehardened"
APP_DIR="${SAKURA_ACCOUNT_APP:-/data/home/gayme-account/app}"
DATA_DIR="${SAKURA_ACCOUNT_DATA:-/data/home/gayme-account/data}"
IMAGE_DEFAULT="${SAKURA_ACCOUNT_IMAGE:-node:24-bookworm-slim}"
RUN_UID="${SAKURA_ACCOUNT_UID:-10001}"
RUN_GID="${SAKURA_ACCOUNT_GID:-10001}"
HOST_IP="${SAKURA_ACCOUNT_HOST_IP:-172.17.0.1}"
PORT="${SAKURA_ACCOUNT_PORT:-8096}"
HEALTH_URL="${SAKURA_ACCOUNT_HEALTH_URL:-http://${HOST_IP}:${PORT}/api/health}"
BACKUP_SCRIPT="${SAKURA_ACCOUNT_BACKUP_SCRIPT:-$(cd "$(dirname "$0")" && pwd)/box_backup.sh}"
LOG="${SAKURA_HARDEN_LOG:-/var/log/sakura-account-harden.log}"
BARK_FILE="${SAKURA_BARK_FILE:-/root/.sakura-bark}"
MODE="${1:---check}"

log() { echo "$(date '+%F %T') $*" >> "$LOG" 2>/dev/null || true; }
say() { echo "$*"; log "$*"; }

notify() {
  [ -s "$BARK_FILE" ] || return 0
  local url payload
  url=$(head -n 1 "$BARK_FILE" | tr -d '[:space:]')
  [ -n "$url" ] || return 0
  payload=$(python3 -c 'import json,sys; print(json.dumps({"title":"樱时信笺·盒子","body":sys.argv[1]}, ensure_ascii=False))' "$1" 2>/dev/null) || return 0
  [ -n "$payload" ] || return 0
  curl -s --max-time 10 -X POST "$url" -H "Content-Type: application/json; charset=utf-8" \
    -d "$payload" >/dev/null 2>&1 || true
}

usage() {
  cat <<'EOF'
用法：
  sudo bash tools/box_account_harden.sh --check   # 只读核对
  sudo bash tools/box_account_harden.sh --apply   # 备份并降权重建账号容器
  sudo bash tools/box_account_harden.sh --help
EOF
}

container_exists() { docker inspect "$CONTAINER" >/dev/null 2>&1; }
container_user() { docker inspect -f '{{.Config.User}}' "$CONTAINER" 2>/dev/null; }
container_running() { docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null; }
container_image() { docker inspect -f '{{.Config.Image}}' "$CONTAINER" 2>/dev/null; }

# 只读检查：容器存在、用户是目标 UID、DB/WAL/备份目录属主正确、健康接口正常。
# 返回 0 表示全部通过；失败项逐条打印，方便部署日志直接定位。
check_state() {
  local bad=0 user running owner
  if ! container_exists; then
    say "检查失败：容器 ${CONTAINER} 不存在"
    return 1
  fi
  user=$(container_user)
  running=$(container_running)
  if [ "$user" != "${RUN_UID}:${RUN_GID}" ]; then
    say "检查失败：容器用户为「${user:-root}」，预期 ${RUN_UID}:${RUN_GID}"
    bad=1
  else
    say "通过：容器用户 ${RUN_UID}:${RUN_GID}"
  fi
  if [ "$running" != "true" ]; then
    say "检查失败：容器未运行（State.Running=${running:-空}）"
    bad=1
  else
    say "通过：容器运行中"
  fi
  if [ ! -f "$DATA_DIR/game.db" ]; then
    say "检查失败：数据库 ${DATA_DIR}/game.db 不存在"
    bad=1
  else
    owner=$(stat -c '%u:%g' "$DATA_DIR/game.db" 2>/dev/null || true)
    if [ "$owner" != "${RUN_UID}:${RUN_GID}" ]; then
      say "检查失败：game.db 属主为 ${owner:-未知}，预期 ${RUN_UID}:${RUN_GID}"
      bad=1
    else
      say "通过：game.db 属主 ${owner}"
    fi
  fi
  for name in game.db-wal game.db-shm; do
    [ -e "$DATA_DIR/$name" ] || continue
    owner=$(stat -c '%u:%g' "$DATA_DIR/$name" 2>/dev/null || true)
    if [ "$owner" != "${RUN_UID}:${RUN_GID}" ]; then
      say "检查失败：${name} 属主为 ${owner:-未知}，预期 ${RUN_UID}:${RUN_GID}"
      bad=1
    fi
  done
  owner=$(stat -c '%u:%g' "$DATA_DIR" 2>/dev/null || true)
  if [ "$owner" != "${RUN_UID}:${RUN_GID}" ]; then
    say "检查失败：数据目录属主为 ${owner:-未知}，预期 ${RUN_UID}:${RUN_GID}"
    bad=1
  fi
  if [ -d "$DATA_DIR/backups" ]; then
    owner=$(stat -c '%u:%g' "$DATA_DIR/backups" 2>/dev/null || true)
    if [ "$owner" != "${RUN_UID}:${RUN_GID}" ]; then
      say "检查失败：备份目录属主为 ${owner:-未知}，预期 ${RUN_UID}:${RUN_GID}"
      bad=1
    fi
  fi
  if curl -fsS --max-time 3 "$HEALTH_URL" 2>/dev/null | grep -q '"database":"ok"'; then
    say "通过：健康接口 database=ok"
  else
    say "检查失败：健康接口没有返回 database=ok（${HEALTH_URL}）"
    bad=1
  fi
  [ "$bad" -eq 0 ]
}

# 容器内备份数据库；备份失败就绝不改容器。
run_backup() {
  if [ ! -f "$BACKUP_SCRIPT" ]; then
    say "备份失败：找不到 ${BACKUP_SCRIPT}"
    return 1
  fi
  say "先做一次数据库备份（失败则不做任何改动）"
  if bash "$BACKUP_SCRIPT" --backup-only --quiet >> "$LOG" 2>&1; then
    say "备份完成"
    return 0
  fi
  say "备份失败：已中止，未改容器与文件权限"
  notify "账号容器降权：备份失败，未执行"
  return 1
}

# 把数据目录整体交给目标 UID；目录 700、数据库与备份 600。
fix_ownership() {
  say "调整 ${DATA_DIR} 属主为 ${RUN_UID}:${RUN_GID}"
  chown -R "${RUN_UID}:${RUN_GID}" "$DATA_DIR" || return 1
  chmod 700 "$DATA_DIR" 2>/dev/null || true
  if [ -d "$DATA_DIR/backups" ]; then
    chmod 700 "$DATA_DIR/backups" 2>/dev/null || true
    find "$DATA_DIR/backups" -type f -name 'game-*.db' -exec chmod 600 {} + 2>/dev/null || true
  fi
  find "$DATA_DIR" -maxdepth 1 -type f \( -name 'game.db' -o -name 'game.db-wal' -o -name 'game.db-shm' \) \
    -exec chmod 600 {} + 2>/dev/null || true
}

# 新容器参数与线上原来的一致，额外做了三件事：
#   --user 10001:10001（不再 root）
#   --cap-drop ALL（Node 监听 8096 不需要任何 capability）
#   --security-opt no-new-privileges:true（禁止提权）
run_container() {
  local image="$1" id
  say "重建容器：user=${RUN_UID}:${RUN_GID}，镜像 ${image}，端口 ${HOST_IP}:${PORT}"
  id=$(docker run -d --name "$CONTAINER" \
    --restart unless-stopped \
    --user "${RUN_UID}:${RUN_GID}" \
    --cap-drop ALL \
    --security-opt no-new-privileges:true \
    -p "${HOST_IP}:${PORT}:${PORT}" \
    -v "${APP_DIR}:/app:ro" \
    -v "${DATA_DIR}:/data" \
    -e GAYME_ACCOUNT_PORT="$PORT" \
    -e GAYME_DB_PATH=/data/game.db \
    -e GAYME_TRUST_PROXY=1 \
    -e GAYME_COOKIE_SECURE=auto \
    -e GAYME_LOG_REQUESTS=1 \
    -e GAYME_ACCOUNT_HOST=0.0.0.0 \
    "$image" node /app/server/index.mjs 2>>"$LOG")
  local rc=$?
  if [ $rc -ne 0 ] || [ -z "$id" ]; then
    say "docker run 失败（退出码 ${rc}）"
    return 1
  fi
  echo "$id"
  return 0
}

wait_health() {
  local i out
  for i in $(seq 1 30); do
    out=$(curl -fsS --max-time 2 "$HEALTH_URL" 2>/dev/null || true)
    case "$out" in
      *'"database":"ok"'*) echo "$out"; return 0 ;;
    esac
    sleep 1
  done
  return 1
}

# rollback 只处理「旧容器还在 prehardened 名下」这一种状态；数据属主保持 10001，
# root 旧容器仍能读写，不需要再把属主改回去。
rollback() {
  local reason="$1"
  say "回滚：${reason}"
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  if docker inspect "$CONTAINER_OLD" >/dev/null 2>&1; then
    docker rename "$CONTAINER_OLD" "$CONTAINER" >/dev/null 2>&1 || true
    docker start "$CONTAINER" >/dev/null 2>&1 || true
    if curl -fsS --max-time 5 "$HEALTH_URL" 2>/dev/null | grep -q '"database":"ok"'; then
      say "回滚完成：旧容器已恢复并健康"
    else
      say "!! 回滚后旧容器仍不健康，请人工检查（docker logs ${CONTAINER}）"
    fi
  else
    say "!! 找不到旧容器 ${CONTAINER_OLD}，无法自动回滚，请人工检查"
  fi
  notify "账号容器降权失败：${reason}；已尝试回滚"
}

apply() {
  local old_image rc
  # 仅离线测试可绕过；线上必须 root
  if [ "$(id -u)" != "0" ] && [ "${SAKURA_ACCOUNT_TEST_ALLOW_NONROOT:-}" != "1" ]; then
    say "必须以 root 执行（--apply 会改容器与文件属主）"
    return 2
  fi
  if ! container_exists; then
    say "容器 ${CONTAINER} 不存在；本脚本只负责降权，不负责首次创建"
    return 1
  fi
  if docker inspect "$CONTAINER_OLD" >/dev/null 2>&1; then
    say "旧容器 ${CONTAINER_OLD} 已存在，请先人工确认并删除后重试"
    return 1
  fi
  if [ "$(container_user)" = "${RUN_UID}:${RUN_GID}" ]; then
    say "容器已经是 ${RUN_UID}:${RUN_GID}，进入只读核对"
    if check_state; then
      return 0
    fi
    return 1
  fi
  run_backup || return 1
  old_image=$(container_image)
  [ -n "$old_image" ] || old_image="$IMAGE_DEFAULT"
  say "停旧容器并保留为 ${CONTAINER_OLD}（健康检查通过后才删除）"
  docker stop "$CONTAINER" >/dev/null 2>>"$LOG" || { say "停止旧容器失败"; return 1; }
  if ! docker rename "$CONTAINER" "$CONTAINER_OLD" >/dev/null 2>>"$LOG"; then
    say "改名旧容器失败，重新启动旧容器"
    docker start "$CONTAINER" >/dev/null 2>&1 || true
    return 1
  fi
  if ! fix_ownership; then
    rollback "改文件属主失败"
    return 1
  fi
  if ! run_container "$old_image" >/dev/null; then
    rollback "新容器启动失败"
    return 1
  fi
  if ! wait_health >/dev/null; then
    rollback "新容器健康检查超时"
    return 1
  fi
  if ! check_state; then
    rollback "降权后只读核对未通过"
    return 1
  fi
  docker rm "$CONTAINER_OLD" >/dev/null 2>>"$LOG" || say "旧容器清理失败，请人工删除 ${CONTAINER_OLD}"
  say "降权完成：${CONTAINER} 以 ${RUN_UID}:${RUN_GID} 运行，数据库与备份目录已交给该 UID"
  return 0
}

case "$MODE" in
  --check) check_state; exit $? ;;
  --apply) apply; exit $? ;;
  --help|-h) usage; exit 0 ;;
  *) usage; exit 2 ;;
esac
