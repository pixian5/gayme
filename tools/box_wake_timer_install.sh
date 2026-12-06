#!/usr/bin/env bash
# 安装/更新盒内 5 分钟本地 wake check（systemd timer）
# 用法：sudo bash tools/box_wake_timer_install.sh
# 说明：仅安装盒内探活；它不能唤醒 machine_cooldown 中的盒子。
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "$0")/.." && pwd)
DEST_DIR="${WAKE_DEST_DIR:-/data/home/gayme-deploy/tools}"
UNIT_DIR="${WAKE_UNIT_DIR:-/etc/systemd/system}"

install -d "$DEST_DIR" "$UNIT_DIR"
install -m 0755 "$ROOT_DIR/tools/box_wake_check.sh" "$DEST_DIR/box_wake_check.sh"
install -m 0644 "$ROOT_DIR/tools/systemd/gayme-wake-check.service" "$UNIT_DIR/gayme-wake-check.service"
install -m 0644 "$ROOT_DIR/tools/systemd/gayme-wake-check.timer" "$UNIT_DIR/gayme-wake-check.timer"

systemctl daemon-reload
systemctl enable --now gayme-wake-check.timer

echo 'WAKE TIMER | installed'
systemctl list-timers gayme-wake-check.timer --all --no-pager
