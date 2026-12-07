#!/bin/bash
# sakura-deploy.sh —— 樱时信笺盒子自动部署（InstaBox 盒子上由 root 的计划任务每 3 分钟执行）
# 仓库留档：tools/box_cron_deploy.sh；盒子上安装为 /root/sakura-deploy.sh。
# v3.4.55 起入库（此前只存在于盒子上，换盒子要靠记忆重写）。
#
# 迁移到新盒子：
#   sudo cp tools/box_cron_deploy.sh /root/sakura-deploy.sh && sudo chmod +x /root/sakura-deploy.sh
#   (sudo crontab -l 2>/dev/null; echo "*/3 * * * * /root/sakura-deploy.sh >/dev/null 2>&1") | sudo crontab -
#   sudo bash tools/box_backup.sh            # 顺带装好每日备份
#   如需跳过「部署前备份」：sudo touch /var/lib/sakura-deploy/skip-backup
#
# 流程：GitCode 拉取 → 部署前备份数据库 → 同步站点（并打开账号功能开关）→ 同步账号服务（代码有变才重启）
#       → 网页 / 账号服务 / 账号开关 / 站点文件完整性 健康检查
#       → 公网首页 selfcheck（HTTP/版本/根节点/主 JS 大小/MIME 共 5 项）
#       → selfcheck 非 OK 自动回滚：上一提交 → 同步 → 重启账号 → 复检；成功/失败打印 AUTO ROLLBACK
#       → selfcheck 结果写入 logs/selfcheck-history.tsv；--selfcheck-history 可查看最近 10 条
#       → 部署汇总写入 logs/deploy-history.tsv；连续 3 次 FAIL/TIMEOUT 打印 ALERT（不阻断）
#       → 失败时抓本次日志尾部 40 行到 logs/deploy-fail-<分钟>.log（最多保留 20 份）
#       → --deploy-history [N] 查看最近 N 条（默认 10）、DEPLOY STATS 与 LASTFAIL
#       → 连续 3 次失败时 ALERT 后紧跟同一 LASTFAIL 行
#       → 失败则整体回滚并记住该提交（不再反复重试）；拉取/备份/回滚/自更新失败都会推送 Bark
#          （同一故障只推一次，见 alert_once）
#       → 刷新备份计划任务 → 部署脚本自更新（仓库里的版本与本文件不同时，下次运行起用新版）
# 运行巡检：没有新提交时检查首页、账号健康与 2096 证书，状态变化才推 Bark（v3.4.63）
# 自愈（有没有新提交都会做，按这个顺序）：
#       ① 站点版本与已部署提交对不上（换盒子、站点目录被重建）→ 重新同步（同步时顺带打开账号开关）
#       ② 上一次同步被确认不完整（/var/lib/sakura-deploy/incomplete 还在）→ 重新同步并核对
#       ③ 账号开关是关的 → 补打开
#       修不好的（磁盘满、文件缺失）一律留下 incomplete 标记：之后每次运行静默重试，补齐后才写一行日志
# v3.4.67 起加并发锁：一次部署可能超过 cron 的 3 分钟间隔，后一次运行直接跳过，避免两个实例同时同步/重启/写失败记录。
# v3.5.35 起部署前探测公网 409/machine_cooldown：只记 COOLDOWN until 并跳过，不告警、不回滚；冷却结束下一轮自动恢复。
# v3.4.68 起锁持有超过 10 分钟会在「拿不到锁」的那一轮推一次告警，避免部署卡死后只留一行日志没人发现。
# v3.4.72 起心跳文件增加第三列「本轮心跳写入次数」，部署退出时写一行统计日志；
#             只增列不改变前两列的含义，旧读者仍按第一、二列判断。
# 离线流程测试：bash tools/test_box_cron_deploy.sh（不碰任何线上文件）
set -u
LOG=/var/log/sakura-deploy.log
REPO=/data/home/gayme-deploy
WEB=/data/home/sakura
ACCOUNT_APP=/data/home/gayme-account/app
STATE_DIR=/var/lib/sakura-deploy
FAILED_SHA="$STATE_DIR/failed.sha"
INCOMPLETE="$STATE_DIR/incomplete"    # 存在 = 上一次同步被确认不完整：每次运行先补同步，核对成功才清除
LOCK_START="$STATE_DIR/deploy.lock.start"   # 当前持锁实例写入的拿锁时间（epoch 秒）
LOCK_ALERT="$STATE_DIR/alert-lock"          # 锁持有超时告警的去重标记
PHASE_FILE="$STATE_DIR/deploy.phase"        # 当前阶段：锁开始时间、阶段开始时间、阶段名、具体命令
PHASE_BEAT="$STATE_DIR/deploy.phase.beat"   # 阶段心跳：锁开始时间、最近一次心跳时间、本轮写入次数（证明进程还在动）
HEARTBEAT_SECONDS="${SAKURA_HEARTBEAT_SECONDS:-5}"   # 心跳间隔；测试可调小
case "$HEARTBEAT_SECONDS" in ''|*[!0-9]*|0) HEARTBEAT_SECONDS=5 ;; esac
DEPLOY_START=$(date +%s)             # 汇总行 elapsed 的起点
DEPLOY_RESULT=""                     # OK / FAIL / TIMEOUT / SKIP / ROLLED_BACK；空值由退出码兜底
SELFCHECK_STATUS="SKIPPED"           # OK / FAIL / TIMEOUT / SKIPPED
SELFCHECK_FAIL_ITEM=""               # 最近一次 selfcheck 失败项，自动回滚失败时输出
ROLLED_BACK_VER=""                   # 自动回滚成功后实际恢复到的版本
LOCK_STUCK_SECONDS="${SAKURA_LOCK_STUCK_SECONDS:-600}"   # 超过 10 分钟视为疑似卡死
SELF=/root/sakura-deploy.sh          # 本脚本在盒子上的安装位置（自更新的目标）
PUBLIC_URL="${SAKURA_PUBLIC_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
# 自动回滚也失败时的最终兜底入口：GitHub Pages 上的完整备用站。
# 只写静态页，不依赖主站 JS/接口；页面加载后由用户选择去备用站或重试主站。
EMERGENCY_URL="${SAKURA_EMERGENCY_URL:-https://pixian5.github.io/gayme/fallback/}"
SELFCHECK_HISTORY="${SELFCHECK_HISTORY_FILE:-$REPO/logs/selfcheck-history.tsv}"
DEPLOY_HISTORY="${DEPLOY_HISTORY_FILE:-$REPO/logs/deploy-history.tsv}"
DEPLOY_FAIL_DIR="${DEPLOY_FAIL_DIR:-$REPO/logs}"
DEPLOY_FAIL_KEEP="${DEPLOY_FAIL_KEEP:-20}"
case "$DEPLOY_FAIL_KEEP" in ''|*[!0-9]*|0) DEPLOY_FAIL_KEEP=20 ;; esac
LOG_START_LINES=0
if [ -f "$LOG" ]; then
  LOG_START_LINES=$(wc -l < "$LOG" 2>/dev/null | tr -d ' ')
  case "$LOG_START_LINES" in ''|*[!0-9]*) LOG_START_LINES=0 ;; esac
fi
CURL_CONNECT_TIMEOUT="${SAKURA_CURL_CONNECT_TIMEOUT:-5}"
SELFCHECK_MAX_TIME="${SAKURA_SELFCHECK_MAX_TIME:-20}"
COOLDOWN_MAX_TIME="${SAKURA_COOLDOWN_MAX_TIME:-8}"   # 409 冷却预检只做一次短请求，不拖慢 cron
# 主 JS 小于该字节数视为白屏/截断；当前 main.bundle.js raw≈3.7KB，阈值取 2KB。
SELFCHECK_MAIN_JS_MIN_BYTES="${SAKURA_MAIN_JS_MIN_BYTES:-${SELFCHECK_MAIN_JS_MIN_BYTES:-2048}}"
GIT_FETCH_TIMEOUT="${SAKURA_GIT_FETCH_TIMEOUT:-90}"
VERIFY_TIMEOUT="${SAKURA_VERIFY_TIMEOUT:-300}"
SSH_CONNECT_TIMEOUT="${SAKURA_SSH_CONNECT_TIMEOUT:-10}"
SSH_ALIVE_INTERVAL="${SAKURA_SSH_ALIVE_INTERVAL:-5}"
SSH_ALIVE_COUNT="${SAKURA_SSH_ALIVE_COUNT:-2}"
# Git 走 SSH 时也受超时约束；GitCode 走 HTTPS 时该变量不参与，由 git 自身超时兜底。
export GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh -o ConnectTimeout=$SSH_CONNECT_TIMEOUT -o ServerAliveInterval=$SSH_ALIVE_INTERVAL -o ServerAliveCountMax=$SSH_ALIVE_COUNT -o BatchMode=yes}"
BARK_FILE="${SAKURA_BARK_FILE:-/root/.sakura-bark}"   # 一行推送地址（Bark）；没有就只写日志
# 站点根只放运行文件：server/ 源码、开发资料、构建产物、仓库配置一律不进公开目录。
# 配合 --delete-excluded：线上站点根里已有的这些文件会在下次部署时被清掉。
# v3.4.55 实测补充：此前 dist/（itch 上架截图）与 scripts/check-meta.mjs 虽无敏感内容，但公网可直接下载
EX="--exclude .git --exclude .DS_Store --exclude .github --exclude .githooks --exclude .gitignore --exclude .nojekyll --exclude docs --exclude tests --exclude tools --exclude 经验 --exclude 会话备份 --exclude .workbuddy --exclude qa-results --exclude server --exclude scripts --exclude dist --exclude logs --exclude package.json --exclude package-lock.json --exclude README.md --exclude 文档索引.md --exclude integrity.json"

log() { echo "$(date '+%F %T') $*" >> "$LOG"; }

# 网络步骤超时：统一打印一行并退出，避免 cron 下一轮叠上来继续写。
deploy_timeout() {
  local step="$1"
  local msg="DEPLOY TIMEOUT: $step"
  DEPLOY_RESULT="TIMEOUT"
  printf '%s\n' "$msg" >&2
  log "$msg"
  exit 1
}

# InstaBox 免费计划 max-run 冷却（v3.5.35）：公网/接口会返回 HTTP 409，
# 响应体含 code=machine_cooldown 与 retryAfterSeconds。冷却不是站点故障，
# 不能走 selfcheck 失败自动回滚；本轮只记一行 COOLDOWN until，下一轮 cron 自动恢复。
is_cooldown_response() {
  local code="${1:-}" body="${2:-}" headers="${3:-}"
  [ "$code" = "409" ] && return 0
  [ -s "$body" ] && grep -qE 'machine_cooldown|retryAfter|retry-after' "$body" 2>/dev/null && return 0
  [ -s "$headers" ] && grep -qiE '^HTTP/[0-9.]+ 409|^Retry-After:' "$headers" 2>/dev/null && return 0
  return 1
}

# epoch 秒转 UTC ISO；兼容 GNU date 与 BSD/macOS date。
cooldown_epoch_to_iso() {
  local epoch="$1"
  date -u -d "@$epoch" '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null \
    || date -u -r "$epoch" '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null \
    || printf 'unknown\n'
}

# 从响应体或 Retry-After 头取冷却截止时间；优先用服务端返回的 until 原值。
cooldown_timestamp_from_body() {
  local body="${1:-}" headers="${2:-}" ts="" secs=""
  if [ -s "$body" ]; then
    ts=$(sed -n 's/.*until[[:space:]]\{1,\}\([0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z\).*/\1/p' "$body" 2>/dev/null | head -n1)
  fi
  if [ -z "$ts" ] && [ -s "$body" ]; then
    secs=$(sed -n 's/.*"retryAfterSeconds"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$body" 2>/dev/null | head -n1)
  fi
  if [ -z "$ts" ] && [ -s "$headers" ]; then
    secs=$(awk 'BEGIN{IGNORECASE=1} /^Retry-After:/ {gsub("\r",""); print $2; exit}' "$headers" 2>/dev/null)
    case "$secs" in ''|*[!0-9]*) secs="" ;; esac
  fi
  if [ -z "$ts" ] && [ -n "$secs" ]; then
    ts=$(cooldown_epoch_to_iso "$(( $(date +%s) + secs ))")
  fi
  printf '%s\n' "${ts:-unknown}"
}

# 冷却时统一出口：只写一行，退出 0，不告警、不回滚、不写 failed.sha。
cooldown_skip() {
  local until="${1:-unknown}"
  [ -n "$until" ] || until="unknown"
  DEPLOY_RESULT="SKIP"
  printf 'COOLDOWN until %s\n' "$until"
  log "COOLDOWN until ${until}"
  exit 0
}

# 部署前冷却预检：正常返回 0 继续部署；409/retryAfter 直接跳过；
# curl 超时按本轮失败退出 1（不重试），避免把网络超时误当成冷却。
cooldown_preflight() {
  local body headers code rc=0 until
  body=$(mktemp "${TMPDIR:-/tmp}/sakura-cooldown-body.XXXXXX") || return 0
  headers=$(mktemp "${TMPDIR:-/tmp}/sakura-cooldown-headers.XXXXXX") || {
    rm -f "$body"
    return 0
  }
  code=$(curl -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$COOLDOWN_MAX_TIME" \
    -D "$headers" -o "$body" -w '%{http_code}' "$PUBLIC_URL/VERSION" 2>/dev/null) || rc=$?
  if [ "$rc" -eq 28 ]; then
    rm -f "$body" "$headers"
    deploy_timeout "cooldown 预检"
  fi
  [ -n "$code" ] || code="000"
  if is_cooldown_response "$code" "$body" "$headers"; then
    until=$(cooldown_timestamp_from_body "$body" "$headers")
    rm -f "$body" "$headers"
    cooldown_skip "$until"
  fi
  rm -f "$body" "$headers"
  return 0
}

# 有 coreutils timeout 就用它；没有时退回直接执行（盒子 Ubuntu 自带 timeout）。
run_with_timeout() {
  local secs="$1"
  shift
  if command -v timeout >/dev/null 2>&1; then
    timeout "$secs" "$@"
  else
    "$@"
  fi
}

# 部署历史：每次汇总追加一行；写入失败只记日志，不影响部署退出码。
record_deploy_history() {
  local version="$1" selfcheck="$2" elapsed="$3" result="$4" dir
  dir="${DEPLOY_HISTORY%/*}"
  [ "$dir" = "$DEPLOY_HISTORY" ] && dir="."
  if ! mkdir -p "$dir" 2>/dev/null; then
    log "deploy-history: 无法创建目录 $dir"
    return 1
  fi
  if [ ! -s "$DEPLOY_HISTORY" ]; then
    printf 'time\tversion\tselfcheck\telapsed\tresult\n' >> "$DEPLOY_HISTORY" 2>/dev/null \
      || { log "deploy-history: 无法写入表头 $DEPLOY_HISTORY"; return 1; }
  fi
  printf '%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$version" "$selfcheck" "$elapsed" "$result" \
    >> "$DEPLOY_HISTORY" 2>/dev/null \
    || { log "deploy-history: 无法追加 $DEPLOY_HISTORY"; return 1; }
  return 0
}

# 统计 history 末尾连续 FAIL/TIMEOUT 次数；SKIP 不是失败，遇到即归零。
deploy_failure_streak() {
  [ -s "$DEPLOY_HISTORY" ] || { echo 0; return 0; }
  awk -F '\t' '
    NR == 1 && $1 == "time" { next }
    NF >= 5 { result[++n] = $5 }
    END {
      count = 0
      for (i = n; i >= 1; i--) {
        if (result[i] == "FAIL" || result[i] == "TIMEOUT") count++
        else break
      }
      print count
    }
  ' "$DEPLOY_HISTORY"
}

# 失败现场保留策略（v3.5.29）：文件名只到分钟，同一分钟重复失败复用第一份；
# 超过 20 份按修改时间从旧到新清理，只保留最近 20 份。
prune_deploy_fail_logs() {
  local dir="$1" old
  set -- "$dir"/deploy-fail-*.log
  [ -e "$1" ] || return 0
  [ "$#" -le "$DEPLOY_FAIL_KEEP" ] && return 0
  ls -1t "$dir"/deploy-fail-*.log 2>/dev/null \
    | tail -n +"$((DEPLOY_FAIL_KEEP + 1))" \
    | while IFS= read -r old; do
        rm -f -- "$old"
      done
}

# 部署失败留现场：只抓本次运行（LOG_START_LINES 之后）的最后 40 行。
# SKIP 表示没有新提交，不是部署失败，不抓现场；写入失败只记日志，不影响部署结果。
save_deploy_failure_log() {
  local result="$1" dir stamp file tmp lines
  case "$result" in
    FAIL|TIMEOUT) ;;
    *) return 0 ;;
  esac
  dir="${DEPLOY_FAIL_DIR:-$REPO/logs}"
  if ! mkdir -p "$dir" 2>/dev/null; then
    log "deploy-fail: 无法创建目录 $dir"
    return 0
  fi
  stamp=$(date '+%Y%m%d-%H%M')
  file="$dir/deploy-fail-$stamp.log"
  if [ -e "$file" ]; then
    # 同一分钟已经留过一份：不覆盖，也不重复占用保留名额。
    prune_deploy_fail_logs "$dir"
    return 0
  fi
  tmp=$(mktemp "$dir/.deploy-fail.XXXXXX") || {
    log "deploy-fail: 无法创建临时文件 $dir"
    return 0
  }
  tail -n +"$((LOG_START_LINES + 1))" "$LOG" 2>/dev/null | tail -n 40 > "$tmp"
  if ! mv -f "$tmp" "$file" 2>/dev/null; then
    rm -f "$tmp"
    log "deploy-fail: 无法写入 $file"
    return 0
  fi
  lines=$(wc -l < "$file" 2>/dev/null | tr -d ' ')
  log "部署失败现场已保存：$file（${lines:-0} 行）"
  prune_deploy_fail_logs "$dir"
  return 0
}

# 部署前后轻量探针：取 box-probe.sh --once 的中位 TTFB 与 3 个样本；失败只返回 ERR，不阻断部署。
probe_once_values() {
  local out values
  if [ ! -f "$REPO/tools/box-probe.sh" ]; then
    printf 'ERR|ERR\n'
    return 0
  fi
  out=$(BASE_URL="$PUBLIC_URL" bash "$REPO/tools/box-probe.sh" --once 2>/dev/null) || true
  values=$(printf '%s\n' "$out" | awk '
    /^PROBE_ONCE / {
      ms = "ERR"; samples = "ERR"
      for (i = 2; i <= NF; i++) {
        split($i, a, "=")
        if (a[1] == "ttfb_ms") ms = a[2]
        if (a[1] == "ttfb_samples_ms") samples = a[2]
      }
      print ms "|" samples
      exit
    }
  ')
  [ -n "$values" ] || values="ERR|ERR"
  printf '%s\n' "$values"
}

# 把毫秒值格式化成 SUMMARY 展示值；ERR/空值统一 N/A。
probe_display_ms() {
  case "${1:-}" in
    ''|*[!0-9.]*) printf 'N/A\n' ;;
    *) printf '%s\n' "$1" ;;
  esac
}

# 把 3 个样本格式化成 SUMMARY 括号里的 s1/s2/s3；ERR/空值统一 N/A。
probe_display_samples() {
  case "${1:-}" in
    ''|*[!0-9.,]*) printf 'N/A\n' ;;
    *) printf '%s\n' "$1" | tr ',' '/' ;;
  esac
}

# 退出时统一打印部署汇总；正常、失败、超时、跳过都只有这一行。
deploy_summary() {
  local rc="$1" elapsed version selfcheck result line streak history_ok=0 lastfail
  local probe_before probe_after probe_delta probe_before_samples probe_after_samples
  local probe_warn_rel=0 probe_warn_high=0
  # 部署成功、失败、回滚都会走到 EXIT；有 before 时补一次 after，
  # 测的是当前线上（成功时新版本，失败时已回滚的版本）。
  if [ -n "${PROBE_BEFORE_MS:-}" ] && [ -z "${PROBE_AFTER_MS:-}" ]; then
    probe_after_values=$(probe_once_values)
    PROBE_AFTER_MS=${probe_after_values%%|*}
    PROBE_AFTER_SAMPLES=${probe_after_values#*|}
    log "box-probe once after: ${PROBE_AFTER_MS}ms (${PROBE_AFTER_SAMPLES})"
  fi
  elapsed=$(( $(date +%s) - DEPLOY_START ))
  [ "$elapsed" -ge 0 ] || elapsed=0
  version="${VER:-}"
  [ -n "$version" ] || version=$(cat "$WEB/VERSION" 2>/dev/null)
  [ -n "$version" ] || version=$(cat "$REPO/VERSION" 2>/dev/null)
  [ -n "$version" ] || version="N/A"
  selfcheck="${SELFCHECK_STATUS:-SKIPPED}"
  result="${DEPLOY_RESULT:-}"
  if [ -z "$result" ]; then
    if [ "$rc" -eq 0 ]; then result="SKIP"; else result="FAIL"; fi
  fi
  probe_before=$(probe_display_ms "${PROBE_BEFORE_MS:-}")
  probe_after=$(probe_display_ms "${PROBE_AFTER_MS:-}")
  probe_before_samples=$(probe_display_samples "${PROBE_BEFORE_SAMPLES:-}")
  probe_after_samples=$(probe_display_samples "${PROBE_AFTER_SAMPLES:-}")
  probe_delta="N/A"
  if [ "$probe_before" != "N/A" ] && [ "$probe_after" != "N/A" ]; then
    probe_delta=$(awk -v b="$probe_before" -v a="$probe_after" \
      'BEGIN { if (b + 0 > 0) printf "%+.1f%%", (a - b) / b * 100; else print "N/A" }')
    if awk -v b="$probe_before" -v a="$probe_after" 'BEGIN { exit !(a + 0 > b * 1.5) }'; then
      probe_warn_rel=1
    fi
  fi
  # 绝对门槛独立于相对门槛：after 中位超过 800ms 即告警，避免冷/热偏差漏报。
  if [ "$probe_after" != "N/A" ] && \
     awk -v a="$probe_after" 'BEGIN { exit !(a + 0 > 800) }'; then
    probe_warn_high=1
  fi
  line="DEPLOY SUMMARY | version $version | selfcheck $selfcheck | elapsed ${elapsed}s | result $result | PROBE: before ${probe_before}ms (${probe_before_samples}) / after ${probe_after}ms (${probe_after_samples}) / delta ${probe_delta}"
  printf '%s\n' "$line"
  log "$line"
  if [ "$probe_warn_rel" -eq 1 ]; then
    printf 'WARN: TTFB 劣化\n'
    log "WARN: TTFB 劣化"
  fi
  if [ "$probe_warn_high" -eq 1 ]; then
    printf 'WARN: TTFB 过高\n'
    log "WARN: TTFB 过高"
  fi
  if record_deploy_history "$version" "$selfcheck" "$elapsed" "$result"; then
    history_ok=1
  fi
  # 先落当前失败现场，再让连续失败告警里的 LASTFAIL 指到本轮文件。
  save_deploy_failure_log "$result"
  if [ "$history_ok" -eq 1 ]; then
    streak=$(deploy_failure_streak)
    if [ "$streak" -ge 3 ]; then
      printf 'ALERT: 连续失败 %s 次\n' "$streak"
      log "ALERT: 连续失败 ${streak} 次"
      lastfail=$(deploy_last_fail_line)
      printf '%s\n' "$lastfail"
      log "$lastfail"
    fi
  fi
}

# 部署后探针：只记录结果，不改变本次部署的退出码。
# 探针自身失败（PROBE_WARN / curl 不可用 / 脚本缺失）都必须继续往下走。
run_box_probe() {
  local out rc=0
  if [ ! -f "$REPO/tools/box-probe.sh" ]; then
    log "box-probe: 脚本不存在，跳过"
    return 0
  fi
  out=$(BASE_URL="$PUBLIC_URL" bash "$REPO/tools/box-probe.sh" 2>&1) || rc=$?
  log "box-probe: exit ${rc}（仅记录，不影响部署）"
  if [ -n "$out" ]; then
    while IFS= read -r line; do
      log "box-probe| $line"
    done <<< "$out"
  else
    log "box-probe| (无输出)"
  fi
  return 0
}

# selfcheck 历史（v3.5.24）：每次公网自检追加一行，字段固定为
# time / http / page_version / expected / result；写入失败只记日志，不改变自检结果。
record_selfcheck() {
  local http="$1" page="$2" expected="$3" result="$4" dir
  dir="${SELFCHECK_HISTORY%/*}"
  [ "$dir" = "$SELFCHECK_HISTORY" ] && dir="."
  if ! mkdir -p "$dir" 2>/dev/null; then
    log "selfcheck-history: 无法创建目录 $dir"
    return 0
  fi
  if [ ! -s "$SELFCHECK_HISTORY" ]; then
    printf 'time\thttp\tpage_version\texpected\tresult\n' >> "$SELFCHECK_HISTORY" 2>/dev/null \
      || log "selfcheck-history: 无法写入表头 $SELFCHECK_HISTORY"
  fi
  printf '%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$http" "$page" "$expected" "$result" \
    >> "$SELFCHECK_HISTORY" 2>/dev/null \
    || log "selfcheck-history: 无法追加 $SELFCHECK_HISTORY"
  return 0
}

# 只读展示最近 10 条 selfcheck 历史；文件缺失/无有效记录时返回 1。
show_selfcheck_history() {
  local tmp n ok fail
  if [ ! -s "$SELFCHECK_HISTORY" ]; then
    printf 'SELFCHECK_HISTORY_ERROR: 历史文件不存在或为空: %s\n' "$SELFCHECK_HISTORY" >&2
    return 1
  fi
  tmp=$(mktemp "${TMPDIR:-/tmp}/sakura-selfcheck-history.XXXXXX") || return 1
  awk -F '\t' 'NR == 1 && $1 == "time" { next } NF >= 5 { print }' "$SELFCHECK_HISTORY" \
    | tail -n 10 > "$tmp"
  n=$(wc -l < "$tmp" | tr -d ' ')
  if [ "$n" -eq 0 ]; then
    rm -f "$tmp"
    printf 'SELFCHECK_HISTORY_ERROR: 没有有效记录: %s\n' "$SELFCHECK_HISTORY" >&2
    return 1
  fi
  ok=$(awk -F '\t' '$5 == "OK" { n++ } END { print n + 0 }' "$tmp")
  fail=$((n - ok))
  printf 'SELFCHECK_HISTORY samples=%s ok=%s fail=%s\n' "$n" "$ok" "$fail"
  awk -F '\t' '{ printf "%s http=%s page_version=%s expected=%s result=%s\n", $1, $2, $3, $4, $5 }' "$tmp"
  rm -f "$tmp"
  return 0
}

# 最近一次失败现场的展示行；没有记录时输出 LASTFAIL: none。
deploy_last_fail_line() {
  local dir file rel lines
  dir="${DEPLOY_FAIL_DIR:-$REPO/logs}"
  file=$(ls -1t "$dir"/deploy-fail-*.log 2>/dev/null | head -n 1)
  if [ -z "$file" ] || [ ! -f "$file" ]; then
    printf 'LASTFAIL: none\n'
    return 0
  fi
  lines=$(wc -l < "$file" 2>/dev/null | tr -d ' ')
  case "$file" in
    "$REPO"/*) rel="${file#"$REPO"/}" ;;
    *) rel="$file" ;;
  esac
  printf 'LASTFAIL: %s (%s lines)\n' "$rel" "${lines:-0}"
}

# 只读展示最近 N 条部署历史（默认 10）；文件缺失按 0 条处理，不报错。
show_deploy_history() {
  local n="${1:-10}" tmp
  case "$n" in ''|*[!0-9]*) n=10 ;; esac
  [ "$n" -gt 0 ] || n=10
  if [ ! -s "$DEPLOY_HISTORY" ]; then
    printf 'DEPLOY STATS: total=0 ok=0 fail=0 timeout=0 skip=0 last=N/A\n'
    deploy_last_fail_line
    return 0
  fi
  tmp=$(mktemp "${TMPDIR:-/tmp}/sakura-deploy-history.XXXXXX") || return 1
  awk -F '\t' 'NR == 1 && $1 == "time" { next } NF >= 5 { print }' "$DEPLOY_HISTORY" \
    | tail -n "$n" > "$tmp"
  cat "$tmp"
  awk -F '\t' '
    {
      total++
      if ($5 == "OK") ok++
      else if ($5 == "FAIL") fail++
      else if ($5 == "TIMEOUT") timeout++
      else if ($5 == "SKIP") skip++
      last = $5
    }
    END {
      printf "DEPLOY STATS: total=%d ok=%d fail=%d timeout=%d skip=%d last=%s\n", \
        total, ok, fail, timeout, skip, (total ? last : "N/A")
    }
  ' "$tmp"
  rm -f "$tmp"
  deploy_last_fail_line
  return 0
}

# 部署后 5 项自检（v3.5.21 起 HTTP/版本；v3.5.33 起加业务可用性）：
#   1 HTTP 200；2 页面版本；3 应用根节点；4 主 JS 200 且足够大；5 主 JS/CSS content-type。
# 任一业务失败或超时都返回 1，由调用方自动回滚（v3.5.34）；
# 超时仍打印 DEPLOY TIMEOUT: selfcheck，保留原可观测性，但不再直接退出。
selfcheck_fail() {
  local item="$1" http="${2:-N/A}" page="${3:-N/A}" expected="${4:-N/A}"
  SELFCHECK_STATUS="FAIL"
  SELFCHECK_FAIL_ITEM="$item"
  DEPLOY_RESULT="FAIL"
  printf 'SELFCHECK FAIL at %s\n' "$item"
  log "SELFCHECK FAIL at ${item} (http=$http page_version=$page expected=$expected)"
  record_selfcheck "$http" "$page" "$expected" "FAIL"
  return 1
}

selfcheck_url() {
  case "$1" in
    http://*|https://*) printf '%s\n' "$1" ;;
    /*) printf '%s%s\n' "${PUBLIC_URL%/}" "$1" ;;
    *) printf '%s/%s\n' "${PUBLIC_URL%/}" "$1" ;;
  esac
}

selfcheck() {
  local tmp js_tmp css_tmp code page_ver expected msg rc=0 until
  local main_js main_css js_url css_url js_meta js_code js_size js_type
  local css_meta css_code css_type min_js
  expected="${VER:-N/A}"
  SELFCHECK_FAIL_ITEM=""
  min_js="${SELFCHECK_MAIN_JS_MIN_BYTES:-2048}"
  case "$min_js" in ''|*[!0-9]*|0) min_js=2048 ;; esac
  tmp=$(mktemp "${TMPDIR:-/tmp}/sakura-selfcheck.XXXXXX") || {
    selfcheck_fail "tmp" "N/A" "N/A" "$expected"
    return 1
  }
  code=$(curl -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$SELFCHECK_MAX_TIME" \
    -o "$tmp" -w '%{http_code}' "$PUBLIC_URL/" 2>/dev/null) || rc=$?
  if [ "$rc" -eq 28 ]; then
    SELFCHECK_STATUS="TIMEOUT"
    SELFCHECK_FAIL_ITEM="timeout"
    DEPLOY_RESULT="TIMEOUT"
    record_selfcheck "TIMEOUT" "N/A" "$expected" "FAIL"
    rm -f "$tmp"
    # 不在这里直接退出：交给调用方自动回滚，失败时会输出 AUTO ROLLBACK FAIL | timeout。
    printf 'DEPLOY TIMEOUT: selfcheck\n' >&2
    log "DEPLOY TIMEOUT: selfcheck"
    return 1
  fi
  [ -n "$code" ] || code="000"
  # 冷却期间公网返回 409：这是平台暂停，不是新版本坏了，绝不能触发自动回滚。
  if is_cooldown_response "$code" "$tmp"; then
    until=$(cooldown_timestamp_from_body "$tmp")
    rm -f "$tmp"
    cooldown_skip "$until"
  fi
  page_ver=$(sed -n 's/.*name="gayme-version"[^>]*content="\([^"]*\)".*/\1/p' "$tmp" 2>/dev/null | head -n1)

  # 1/5 HTTP；2/5 版本；3/5 应用根节点。
  [ "$code" = "200" ] || { rm -f "$tmp"; selfcheck_fail "http" "$code" "${page_ver:-N/A}" "$expected"; return 1; }
  [ -n "$page_ver" ] && [ "$page_ver" = "$expected" ] || {
    rm -f "$tmp"; selfcheck_fail "version" "$code" "${page_ver:-N/A}" "$expected"; return 1;
  }
  grep -q 'id="game"' "$tmp" || {
    rm -f "$tmp"; selfcheck_fail "root-marker" "$code" "$page_ver" "$expected"; return 1;
  }

  # 4/5 主 JS：从首页解析路径，HTTP 200 且 raw 大小 > 阈值。
  main_js=$(sed -n 's/.*<script[^>]*src="\([^"]*main\.bundle\.js[^"]*\)".*/\1/p' "$tmp" 2>/dev/null | head -n1)
  [ -n "$main_js" ] || {
    rm -f "$tmp"; selfcheck_fail "main-js" "$code" "$page_ver" "$expected"; return 1;
  }
  js_url=$(selfcheck_url "$main_js")
  js_tmp=$(mktemp "${TMPDIR:-/tmp}/sakura-selfcheck-js.XXXXXX") || {
    rm -f "$tmp"; selfcheck_fail "main-js" "$code" "$page_ver" "$expected"; return 1;
  }
  js_meta=$(curl -sS --compressed --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$SELFCHECK_MAX_TIME" \
    -o "$js_tmp" -w '%{http_code} %{content_type}' "$js_url" 2>/dev/null) || true
  read -r js_code js_type <<< "$js_meta"
  js_code="${js_code:-000}"
  js_type="${js_type:-}"
  if is_cooldown_response "$js_code" "$js_tmp"; then
    until=$(cooldown_timestamp_from_body "$js_tmp")
    rm -f "$tmp" "$js_tmp"
    cooldown_skip "$until"
  fi
  # 用解码后的文件本体计大小，避免 gzip/br 的传输字节小于阈值造成误判。
  js_size=$(wc -c < "$js_tmp" 2>/dev/null | tr -d ' ')
  case "$js_size" in ''|*[!0-9]*) js_size=0 ;; esac
  js_type="${js_type%%;*}"
  if [ "$js_code" != "200" ] || [ "$js_size" -le "$min_js" ]; then
    rm -f "$tmp" "$js_tmp"
    selfcheck_fail "main-js" "$js_code" "$page_ver" "$expected"
    return 1
  fi

  # 5/5 关键静态资源 content-type：主 JS 与主 CSS。
  js_type=$(printf '%s' "$js_type" | tr '[:upper:]' '[:lower:]')
  case "$js_type" in
    application/javascript|text/javascript|application/x-javascript) ;;
    *) rm -f "$tmp" "$js_tmp"; selfcheck_fail "content-type" "$js_code" "$page_ver" "$expected"; return 1 ;;
  esac
  main_css=$(sed -n 's/.*<link[^>]*href="\([^"]*style\.min\.css[^"]*\)".*/\1/p' "$tmp" 2>/dev/null | head -n1)
  [ -n "$main_css" ] || {
    rm -f "$tmp" "$js_tmp"; selfcheck_fail "content-type" "$js_code" "$page_ver" "$expected"; return 1;
  }
  css_url=$(selfcheck_url "$main_css")
  css_tmp=$(mktemp "${TMPDIR:-/tmp}/sakura-selfcheck-css.XXXXXX") || {
    rm -f "$tmp" "$js_tmp"; selfcheck_fail "content-type" "$js_code" "$page_ver" "$expected"; return 1;
  }
  css_meta=$(curl -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time "$SELFCHECK_MAX_TIME" \
    -o "$css_tmp" -w '%{http_code} %{content_type}' "$css_url" 2>/dev/null) || true
  read -r css_code css_type <<< "$css_meta"
  css_code="${css_code:-000}"
  css_type="${css_type:-}"
  css_type="${css_type%%;*}"
  css_type=$(printf '%s' "$css_type" | tr '[:upper:]' '[:lower:]')
  if is_cooldown_response "$css_code" "$css_tmp"; then
    until=$(cooldown_timestamp_from_body "$css_tmp")
    rm -f "$tmp" "$js_tmp" "$css_tmp"
    cooldown_skip "$until"
  fi
  if [ "$css_code" != "200" ] || [ "$css_type" != "text/css" ]; then
    rm -f "$tmp" "$js_tmp" "$css_tmp"
    selfcheck_fail "content-type" "$css_code" "$page_ver" "$expected"
    return 1
  fi

  SELFCHECK_STATUS="OK"
  SELFCHECK_FAIL_ITEM=""
  msg="SELFCHECK 5/5 OK"
  printf '%s\n' "$msg"
  log "$msg"
  record_selfcheck "$code" "$page_ver" "$expected" "OK"
  rm -f "$tmp" "$js_tmp" "$css_tmp"
  return 0
}

# 自动回滚（v3.5.34）：selfcheck 非 OK（业务失败或超时）时回到上一提交，同步、重启、再自检。
auto_rollback() {
  local from_ver prev_ver item
  from_ver="${VER:-N/A}"
  prev_ver=$(git show "${PREV}:VERSION" 2>/dev/null | head -n1)
  [ -n "$prev_ver" ] || prev_ver="${PREV:0:7}"
  printf 'AUTO ROLLBACK START | from %s to %s\n' "$from_ver" "$prev_ver"
  log "AUTO ROLLBACK START | from ${from_ver} to ${prev_ver}"
  phase rollback "自动回滚 ${CUR:0:7}→${PREV:0:7}"
  if ! git reset -q --hard "$PREV"; then
    printf 'AUTO ROLLBACK FAIL | git-reset\n'
    log "AUTO ROLLBACK FAIL | git-reset"
    echo "$CUR" > "$FAILED_SHA" 2>/dev/null || true
    serve_emergency_page "git-reset" || true
    DEPLOY_RESULT="FAIL"
    return 1
  fi
  sync_all
  restart_account
  # 回滚也要做完整性核对；同步被打断时留下标记，下一轮自愈继续补。
  if ! site_in_sync; then
    sync_all
    if ! site_in_sync; then
      touch "$INCOMPLETE"
      printf 'AUTO ROLLBACK FAIL | sync\n'
      log "AUTO ROLLBACK FAIL | sync（站点文件仍与仓库不一致，需要人工检查：${WEB}）"
      echo "$CUR" > "$FAILED_SHA" 2>/dev/null || true
      serve_emergency_page "sync" || true
      DEPLOY_RESULT="FAIL"
      VER="$from_ver"
      return 1
    fi
  fi
  VER=$(cat "$WEB/VERSION" 2>/dev/null)
  [ -n "$VER" ] || VER="N/A"
  if selfcheck; then
    printf 'AUTO ROLLBACK OK | selfcheck 5/5\n'
    log "AUTO ROLLBACK OK | selfcheck 5/5"
    echo "$CUR" > "$FAILED_SHA"
    DEPLOY_RESULT="ROLLED_BACK"
    ROLLED_BACK_VER="$VER"
    VER="$from_ver"
    return 0
  fi
  item="${SELFCHECK_FAIL_ITEM:-unknown}"
  printf 'AUTO ROLLBACK FAIL | %s\n' "$item"
  log "AUTO ROLLBACK FAIL | ${item}"
  # 回滚后仍坏：记下坏提交，避免 cron 每 3 分钟重复部署；现场日志由 EXIT 汇总统一保存。
  echo "$CUR" > "$FAILED_SHA"
  serve_emergency_page "${item}" || true
  DEPLOY_RESULT="FAIL"
  VER="$from_ver"
  return 1
}

# 最终兜底（v3.5.59）：自动回滚也失败时，把站点根 index.html 换成自包含的静态页。
# 不引用主站 JS/CSS/接口；即使 bundle 或账号服务已经坏了，这个页面仍能显示。
# 只改 index.html，不动 VERSION；坏提交仍由 failed.sha 挡住，等新提交再部署。
serve_emergency_page() {
  local reason="${1:-rollback-failed}" page tmp
  page="$WEB/index.html"
  if [ ! -d "$WEB" ]; then
    log "!! 紧急兜底页无法写入：站点目录不存在 $WEB"
    return 1
  fi
  tmp=$(mktemp "${WEB}/.sakura-emergency.XXXXXX" 2>/dev/null) || {
    log "!! 紧急兜底页无法创建临时文件：$WEB"
    return 1
  }
  cat > "$tmp" <<EOF
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#171221">
<title>樱时信笺 · 暂时切换</title>
<style>
:root{color-scheme:dark;--ink:#fff7f2;--muted:#cbbfd4;--pink:#f3a8bd;--gold:#f6d39a;--line:rgba(255,232,239,.18);--card:rgba(32,24,44,.82)}
*{box-sizing:border-box}html,body{min-height:100%}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 18% 12%,rgba(243,168,189,.16),transparent 32rem),radial-gradient(circle at 86% 88%,rgba(246,211,154,.10),transparent 30rem),linear-gradient(145deg,#120f1b 0%,#1d1528 52%,#171221 100%);color:var(--ink);font-family:"Songti SC","Noto Serif SC","Source Han Serif SC","STSong",serif}
main{position:relative;width:min(38rem,100%);padding:clamp(28px,7vw,56px);border:1px solid var(--line);border-radius:28px;background:linear-gradient(160deg,rgba(255,255,255,.07),transparent 44%),var(--card);box-shadow:0 30px 90px rgba(0,0,0,.42);text-align:center}
.seal{display:inline-grid;place-items:center;width:52px;height:52px;margin-bottom:22px;border:1px solid rgba(243,168,189,.45);border-radius:50%;color:var(--pink);font:20px/1 "Songti SC",serif}
.eyebrow{margin:0 0 12px;color:var(--gold);font:600 11px/1.4 ui-sans-serif,system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase}
h1{margin:0;font-size:clamp(2rem,8vw,3.25rem);font-weight:600;line-height:1.28;letter-spacing:.04em}
.lead{max-width:26rem;margin:18px auto 0;color:var(--muted);font-size:clamp(15px,2.4vw,17px);line-height:1.9}
.actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:30px}
.actions a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border:1px solid rgba(255,218,228,.55);border-radius:999px;color:#2a1620;font:600 15px/1 ui-sans-serif,system-ui,sans-serif;text-decoration:none;background:linear-gradient(135deg,#f4b0c4,#efc6a0)}
.actions a.secondary{background:transparent;color:var(--ink);border-color:var(--line)}
.note{margin:24px 0 0;color:#9e91a8;font:12px/1.7 ui-sans-serif,system-ui,sans-serif}
@media(max-width:480px){body{padding:16px}main{border-radius:22px}.actions{flex-direction:column}.actions a{width:100%}}
</style>
</head>
<body>
<main data-sakura-emergency="1" aria-labelledby="title">
<div class="seal" aria-hidden="true">樱</div>
<p class="eyebrow">Sakura Letters</p>
<h1 id="title">信笺暂时合上了</h1>
<p class="lead">自动回滚没有成功，主站先切到备用入口。<br>你本机的存档不会丢失，稍后再来就好。</p>
<div class="actions">
<a href="${EMERGENCY_URL}">打开备用站</a>
<a class="secondary" href="${PUBLIC_URL}/">重试主站</a>
</div>
<p class="note">备用站可能不是最新版本；主站修复后会自动恢复。</p>
</main>
</body>
</html>
EOF
  if chmod 644 "$tmp" 2>/dev/null && mv -f "$tmp" "$page" 2>/dev/null; then
    log "EMERGENCY FALLBACK | reason=${reason} | ${EMERGENCY_URL}"
    alert_once "emergency-${CUR:0:7}" "樱时信笺·部署告警" \
      "v${VER:-?}（${CUR:0:7}）自动回滚失败，已切到静态兜底页：${EMERGENCY_URL}" || true
    return 0
  fi
  rm -f "$tmp" 2>/dev/null || true
  log "!! 紧急兜底页写入失败：${page}"
  return 1
}

# 阶段进度（v3.4.69，v3.4.70 扩为四列）：值写成「本轮锁开始时间 阶段开始时间 阶段名 具体命令」。
# 带锁开始时间是为了让超时告警能确认这条进度属于当前持锁实例，不会误读上一轮残留的阶段。
# 具体命令是给人看的短描述（不是 shell 原文），卡住时能直接指出是哪一步；
# 拿锁后、心跳循环启动前，这里负责写下第一份可读心跳（第三列次数 0）。
phase() {
  local now lock beat_count="" b_lock b_time b_count
  now=$(date +%s)
  lock=$(cat "$LOCK_START" 2>/dev/null || echo 0)
  # 保留同一轮已经累计的心跳次数；新拿锁时旧文件的锁开始时间对不上，从 0 开始。
  if [ -f "$PHASE_BEAT" ]; then
    read -r b_lock b_time b_count < "$PHASE_BEAT" 2>/dev/null || true
    if [ "$b_lock" = "$lock" ]; then
      case "${b_count:-}" in ''|*[!0-9]*) ;; *) beat_count="$b_count" ;; esac
    fi
  fi
  printf '%s %s %s %s\n' "$lock" "$now" "$1" "${2:-}" > "$PHASE_FILE.tmp" 2>/dev/null \
    && mv -f "$PHASE_FILE.tmp" "$PHASE_FILE" 2>/dev/null || true
  # 心跳循环启动后，beat 文件由它独占；phase 不再并发写，避免把刚累加的次数覆盖回旧值。
  # 拿锁后、心跳启动前，phase start 负责写下第一份可读心跳（次数 0）。
  if [ -z "${HB_PID:-}" ]; then
    printf '%s %s %s\n' "$lock" "$now" "${beat_count:-0}" > "$PHASE_BEAT.tmp" 2>/dev/null \
      && mv -f "$PHASE_BEAT.tmp" "$PHASE_BEAT" 2>/dev/null || true
  fi
}

# 阶段心跳（v3.4.70，v3.4.72 增第三列）：后台每隔 HEARTBEAT_SECONDS 秒刷新一次
# 「锁开始时间 当前时间 本轮写入次数」。
# 阶段文件本身不改，这样「当前命令已运行多久」不会被心跳冲掉；心跳只证明部署进程还活着。
# 若主进程被冻住/被杀，心跳停止，锁超时告警就能区分「命令执行很久」与「进程已卡死」。
HB_PID=""
start_heartbeat() {
  local mainpid=$$ lock now count=0
  (
    while kill -0 "$mainpid" 2>/dev/null; do
      count=$((count + 1))
      now=$(date +%s)
      lock=$(cat "$LOCK_START" 2>/dev/null || echo 0)
      printf '%s %s %s\n' "$lock" "$now" "$count" > "$PHASE_BEAT.hb.tmp" 2>/dev/null \
        && mv -f "$PHASE_BEAT.hb.tmp" "$PHASE_BEAT" 2>/dev/null || true
      sleep "$HEARTBEAT_SECONDS"
    done
    rm -f "$PHASE_BEAT.hb.tmp" 2>/dev/null || true
  ) </dev/null >/dev/null 2>&1 &
  HB_PID=$!
  # 正常退出时收掉心跳并打印汇总；被 kill -9 时由循环里的 kill -0 自行退出（最多多活一个心跳间隔）。
  trap 'rc=$?; finish_heartbeat; deploy_summary "$rc"' EXIT
}

# 退出时把本轮实际写入次数与收尾阶段写进部署日志，供 tools/heartbeat_stats.sh 汇总长期开销。
# 这次日志写入不碰心跳文件，不改变被观察的心跳写放大。
finish_heartbeat() {
  local hb_lock hb_count=0 hb_phase="未知" b_lock b_time b_count
  # 先收掉心跳并等它退出，再读第三列；否则读取之后后台还可能再写一次，日志会少记一次。
  if [ -n "${HB_PID:-}" ]; then
    kill "$HB_PID" 2>/dev/null || true
    wait "$HB_PID" 2>/dev/null || true
  fi
  hb_lock=$(cat "$LOCK_START" 2>/dev/null || echo 0)
  if [ -f "$PHASE_BEAT" ]; then
    read -r b_lock b_time b_count < "$PHASE_BEAT" 2>/dev/null || true
    if [ "$b_lock" = "$hb_lock" ]; then
      case "${b_count:-}" in ''|*[!0-9]*) ;; *) hb_count=$b_count ;; esac
    fi
  fi
  hb_phase=$(awk '{print $3}' "$PHASE_FILE" 2>/dev/null || true)
  log "本轮心跳写入 ${hb_count} 次（间隔 ${HEARTBEAT_SECONDS} 秒）；阶段 ${hb_phase:-未知}"
}

phase_label() {
  case "$1" in
    start)          echo "启动" ;;
    cooldown)       echo "冷却预检" ;;
    fetch)          echo "拉取 GitCode" ;;
    self-heal)      echo "站点自愈检查" ;;
    checkout)       echo "切换到目标提交" ;;
    sync)           echo "同步站点与账号代码" ;;
    backup)         echo "部署前备份数据库" ;;
    restart)        echo "重启账号容器" ;;
    health)         echo "健康检查" ;;
    verify)         echo "发版自检" ;;
    rollback)       echo "回滚" ;;
    backup-install) echo "刷新备份计划任务" ;;
    self-update)    echo "部署脚本自更新" ;;
    runtime)        echo "空闲运行巡检" ;;
    done)           echo "收尾" ;;
    *)              echo "未知阶段" ;;
  esac
}

account_container_exists() { docker inspect sakura-account >/dev/null 2>&1; }

# 把当前检出的提交同步到位：站点根 + 账号服务代码（非公开目录）。
# --checksum：按内容比较而不是「大小 + 修改时间」。默认规则下，同一秒内先后部署的两个
# 同大小文件（例如 3.4.55 与 3.4.58）会被判成「没变化」而不拷贝——站点只有 15MB，按内容比较代价可忽略
sync_all() {
  phase sync "rsync 站点文件"
  rsync -a --checksum --delete --delete-excluded $EX "$REPO/" "$WEB/" 2>>"$LOG"
  phase sync "创建账号服务目录"
  install -d -m 755 "$ACCOUNT_APP"
  phase sync "rsync 账号服务代码"
  rsync -a --delete "$REPO/server/" "$ACCOUNT_APP/server/" 2>>"$LOG"
  phase sync "复制账号服务 VERSION"
  cp "$REPO/VERSION" "$ACCOUNT_APP/VERSION" 2>>"$LOG"
  phase sync "修正账号目录权限"
  chmod -R a+rX "$ACCOUNT_APP" 2>>"$LOG"
  # v3.4.55：仓库里的 index.html 默认关闭账号功能（纯静态部署不去探测 /api/）；
  # 本机带账号服务，部署时打开。打不开时健康检查会判失败。
  # 每次同步都会把仓库里「关闭」的首页覆盖过来，所以每次都要重新打开；成功时的输出丢弃（否则故障期间
  # 每 3 分钟刷一行），只把失败原因（标准错误）写进日志
  if [ -f "$REPO/tools/patch_account_flag.py" ]; then
    phase sync "打开账号功能开关"
    python3 "$REPO/tools/patch_account_flag.py" on "$WEB" >/dev/null 2>>"$LOG" \
      || log "!! 账号功能开关未能打开：${WEB}/index.html"
  fi
}

# 账号功能开关是否已打开（带账号服务的部署必须打开，否则设置页不显示账号区块）
account_flag_on() {
  [ -f "$WEB/index.html" ] && grep -q 'name="gayme-account-api" content=""' "$WEB/index.html"
}

# 站点根是否与仓库内容一致（按内容逐文件比较，不靠大小与时间）。
# 用来确认同步真的完整——磁盘写满、同步中途被打断都会留下新旧混杂的文件。
# index.html 的账号开关在站点上被改写过，单独核对；只看内容差异，时间戳等属性差异不算
site_in_sync() {
  [ -f "$WEB/index.html" ] || return 1
  local patched
  patched=$(sed 's#name="gayme-account-api" content="off"#name="gayme-account-api" content=""#' "$REPO/index.html")
  [ "$patched" = "$(cat "$WEB/index.html")" ] || return 1
  if rsync -a --checksum --delete --delete-excluded $EX --dry-run --itemize-changes "$REPO/" "$WEB/" 2>/dev/null \
     | grep -v ' index\.html$' | grep -Eq '^(>f|\*deleting)'; then
    return 1
  fi
  return 0
}

# 自愈 ③：站点已经是最新的提交，但账号开关是关的（例如旧版部署脚本把新提交部署上去时还没这一步）。
# 只在带账号服务且开关未打开时才动手，平时每次计划任务只多一次 grep。
# 修不好时不反复报：记一次并留下 incomplete 标记，交给 ensure_complete 每次静默重试
ensure_account_flag() {
  account_flag_on && return 0
  account_container_exists || return 0
  [ -f "$REPO/tools/patch_account_flag.py" ] || return 0
  [ -f "$INCOMPLETE" ] && return 0
  phase self-heal "打开账号功能开关"
  if python3 "$REPO/tools/patch_account_flag.py" on "$WEB" >>"$LOG" 2>&1; then
    log "账号功能开关原本是关闭的，已自愈打开"
  else
    touch "$INCOMPLETE"
    log "!! 账号功能开关是关闭的，且自愈失败：${WEB}/index.html"
  fi
}

# 站点版本与已部署的提交是否对得上（只比 VERSION）
site_version_matches() {
  [ "$(cat "$WEB/VERSION" 2>/dev/null)" = "$(cat "$REPO/VERSION" 2>/dev/null)" ]
}

# 自愈 ①：没有新提交，但站点版本与已部署的提交对不上（换盒子后首次运行、站点目录被重建）。
# 把已检出的提交重新同步到位；账号服务目录原本是空的（新盒子）时顺带重启一次让容器加载代码。
# 只比 VERSION：不做逐文件巡检，免得把线上的临时手工改动在 3 分钟内悄悄冲掉
ensure_deployed() {
  local fresh=0
  site_version_matches && return 0
  if account_container_exists && [ ! -f "$ACCOUNT_APP/server/index.mjs" ]; then fresh=1; fi
  sync_all
  [ "$fresh" = 1 ] && restart_account
  if site_in_sync; then
    log "站点版本与已部署提交不一致，已重新同步 $(git rev-parse --short=7 HEAD 2>/dev/null) v$(cat "$REPO/VERSION" 2>/dev/null)"
  else
    log "!! 站点重新同步后仍与仓库不一致，提交 ${CUR:0:7}（之后每次运行都会重试）"
    touch "$INCOMPLETE"
  fi
}

# 自愈 ②：上一次同步被确认不完整（标记文件还在）。重新同步并核对，成功后清掉标记；
# 一直不成功就每次运行都静默重试，不刷日志。
# 核对的是仓库里当前检出的提交（HEAD），不是远端最新——失败的提交被回滚后 HEAD 就是上一版
ensure_complete() {
  [ -f "$INCOMPLETE" ] || return 0
  sync_all
  if site_in_sync; then
    rm -f "$INCOMPLETE"
    log "站点文件已补齐并与仓库一致 $(git rev-parse --short=7 HEAD 2>/dev/null) v$(cat "$REPO/VERSION" 2>/dev/null)"
  fi
}

restart_account() {
  phase restart "检查账号容器"
  if account_container_exists; then
    # docker restart 会把容器名打印到标准输出，只把错误写进日志
    phase restart "docker restart sakura-account"
    docker restart sakura-account >/dev/null 2>>"$LOG" || log "账号服务重启失败"
  else
    log "账号服务容器不存在，跳过重启（按部署文档重建）"
  fi
}

# 网页与账号服务的健康检查：成功输出 ok，失败输出原因并返回非零
health_check() {
  phase health "请求 8090 首页"
  local code i out
  code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 8 http://127.0.0.1:8090/)
  if [ "$code" != "200" ]; then echo "网页=$code"; return 1; fi
  # 同步必须完整：站点文件要与仓库逐文件一致（磁盘写满、同步被打断会留下新旧混杂的文件）
  phase health "逐文件核对站点完整性"
  if ! site_in_sync; then echo "站点文件与仓库不一致"; return 1; fi
  if account_container_exists; then
    phase health "等待账号 /api/health 就绪"
    out=""
    for i in $(seq 1 15); do
      out=$(curl -fsS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 3 http://127.0.0.1:8090/api/health 2>/dev/null) && break
      sleep 1
    done
    if ! echo "$out" | grep -q '"database":"ok"'; then echo "账号服务未就绪"; return 1; fi
    phase health "检查账号功能开关"
    if ! account_flag_on; then echo "账号功能开关未打开"; return 1; fi
  fi
  echo "ok"
}

# 告警：与备份脚本共用 /root/.sakura-bark；推送失败不影响部署。
# $1 标题，$2 正文
notify() {
  [ -s "$BARK_FILE" ] || return 0
  local url payload
  url=$(head -n 1 "$BARK_FILE" | tr -d '[:space:]')
  [ -n "$url" ] || return 0
  # 用 python 生成 JSON：失败原因里常带英文双引号（例如 name="gayme-account-api"），
  # 手工拼 JSON 会变成非法载荷（2026-11-28 演练实测 Bark 返回 400）。
  payload=$(python3 -c 'import json,sys; print(json.dumps({"title":sys.argv[1],"body":sys.argv[2]}, ensure_ascii=False))' "$1" "$2" 2>/dev/null) || return 0
  [ -n "$payload" ] || return 0
  curl -s --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 10 -X POST "$url" -H "Content-Type: application/json; charset=utf-8" \
    -d "$payload" >/dev/null 2>&1 || true
}

# 同一种故障只推一次：$1 去重键（只用字母数字与短横线），$2 标题，$3 正文。
# 失败提交本身只会部署一次（失败后写 failed.sha 等新提交），这里主要防「拉取失败 / 备份失败」
# 每 3 分钟重试时反复推送。
alert_once() {
  [ -s "$BARK_FILE" ] || return 0
  local key="$1" stamp
  stamp="$STATE_DIR/alert-$key"
  [ -f "$stamp" ] && return 1
  mkdir -p "$STATE_DIR" 2>/dev/null
  date '+%F %T' > "$stamp" 2>/dev/null || true
  notify "$2" "$3"
  return 0
}

# 锁持有超时检查（v3.4.68）：只在「拿不到锁」的分支调用。
# v3.4.69：读 deploy.phase 指出卡在哪个阶段，并校验阶段文件属于当前持锁实例（第一列等于锁开始时间）。
# v3.4.70：阶段后附具体命令；再读 deploy.phase.beat，心跳停了就说明进程本身已经不动，不只是命令慢。
# 正常部署实测 2–13 秒，10 分钟阈值远高于正常波动；持有者卡死（docker 挂起、磁盘 IO 卡住）时
# 后续每 3 分钟都会拿不到锁，这里只推一次，恢复后由下一个成功拿锁的实例清标记。
lock_stuck_check() {
  local start now held mins p_lock p_time p_key p_detail phase_name phase_secs detail="" heart_detail=""
  local b_lock b_time beat_age heart_seen=0
  start=$(cat "$LOCK_START" 2>/dev/null || true)
  case "$start" in ''|*[!0-9]*) return 0 ;; esac
  now=$(date +%s)
  held=$((now - start))
  [ "$held" -ge "$LOCK_STUCK_SECONDS" ] 2>/dev/null || return 0
  [ -f "$LOCK_ALERT" ] && return 0
  mins=$((held / 60))
  if [ -f "$PHASE_FILE" ]; then
    read -r p_lock p_time p_key p_detail < "$PHASE_FILE" 2>/dev/null || true
    case "${p_lock:-}" in ''|*[!0-9]*) p_lock="" ;; esac
    if [ "$p_lock" = "$start" ]; then
      case "${p_time:-}" in ''|*[!0-9]*) p_time="" ;; esac
      if [ -n "$p_time" ]; then
        phase_name=$(phase_label "${p_key:-}")
        [ -n "${p_detail:-}" ] && phase_name="${phase_name} › ${p_detail}"
        phase_secs=$((now - p_time))
        [ "$phase_secs" -ge 0 ] || phase_secs=0
        if [ "$phase_secs" -ge 60 ]; then
          detail="，当前停在「${phase_name}」约 $((phase_secs / 60)) 分钟"
        else
          detail="，当前停在「${phase_name}」约 ${phase_secs} 秒"
        fi
      fi
    fi
  fi
  # 心跳只认属于当前持锁实例的记录（第一列等于锁开始时间），避免上一轮残留误导判断。
  if [ -f "$PHASE_BEAT" ]; then
    # 必须读第三个变量：bash 的 read 字段多于变量时，最后一个变量会吞掉剩余列，
    # 只写两个变量会把「时间 次数」整段塞给 b_time，导致时间校验失败、误报没有心跳。
    read -r b_lock b_time _b_count < "$PHASE_BEAT" 2>/dev/null || true
    case "${b_lock:-}" in ''|*[!0-9]*) b_lock="" ;; esac
    case "${b_time:-}" in ''|*[!0-9]*) b_time="" ;; esac
    if [ "$b_lock" = "$start" ] && [ -n "${b_time:-}" ]; then
      heart_seen=1
      beat_age=$((now - b_time))
      [ "$beat_age" -ge 0 ] || beat_age=0
      if [ "$beat_age" -ge $((HEARTBEAT_SECONDS * 3)) ]; then
        if [ "$beat_age" -ge 60 ]; then
          heart_detail="，进度心跳已停止 $((beat_age / 60)) 分钟"
        else
          heart_detail="，进度心跳已停止 ${beat_age} 秒"
        fi
      fi
    fi
  fi
  if [ "$heart_seen" = 0 ]; then
    heart_detail="，未读到本轮进度心跳"
  fi
  date '+%F %T' > "$LOCK_ALERT" 2>/dev/null || true
  log "!! 部署锁已持有 ${mins} 分钟仍未释放${detail}${heart_detail}，疑似卡死"
  notify "樱时信笺·部署告警" "部署锁已持有 ${mins} 分钟仍未释放${detail}${heart_detail}；本次跳过，请检查 /root/sakura-deploy.sh 与相关进程"
}

# 运行巡检（v3.4.63）：没有新提交时也给线上做一次体检。只在状态变化时推送，避免每 3 分钟刷屏。
# 检查：8090 首页 200、账号 /api/health 的 database=ok、2096 证书剩余天数 >= 14。
# 2096 连不上就跳过证书项（可能没开 TLS）；恢复后清掉告警标记并推一条「运行恢复」。
runtime_check() {
  phase runtime "请求 8090 首页"
  local code out end left bad=0 had=0 k last now pver rc=0 pbody pcode prc=0 until edge_state edge_key
  code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 5 http://127.0.0.1:8090/ 2>/dev/null)
  if [ "$code" != "200" ]; then
    bad=1
    if alert_once "status-web" "樱时信笺·运行告警" "站点 8090 无法访问（HTTP ${code:-000}）"; then
      log "!! 运行巡检：站点 8090 无法访问（HTTP ${code:-000}）"
    fi
  fi
  if account_container_exists; then
    phase runtime "请求账号 /api/health"
    out=$(curl -fsS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 5 http://127.0.0.1:8090/api/health 2>/dev/null)
    if ! printf '%s' "$out" | grep -q '"database":"ok"'; then
      bad=1
      if alert_once "status-account" "樱时信笺·运行告警" "账号服务异常：/api/health 不可用或 database 不为 ok"; then
        log "!! 运行巡检：账号服务异常"
      fi
    fi
  fi
  # 边缘 TTFB 巡检：edge-watch.sh 每 10 分钟写 alert-edge-ttfb；这里只读标记并推送，
  # 不让测量脚本依赖 Bark/通知逻辑。标记存在就保持 bad，避免恢复逻辑把它误清。
  if [ -f "$STATE_DIR/alert-edge-ttfb" ]; then
    bad=1
    edge_state=$(tr '\n' ' ' < "$STATE_DIR/alert-edge-ttfb" 2>/dev/null | cut -c1-160)
    edge_key="status-edge-ttfb"
    case "$edge_state" in alert*) edge_key="status-edge-ttfb-alert" ;; esac
    if alert_once "$edge_key" "樱时信笺·边缘延迟" "边缘首页 TTFB 异常：${edge_state:-未知}"; then
      log "!! 运行巡检：边缘 TTFB 异常（${edge_state:-未知}）"
    fi
  fi
  # 证书到期检查：只在本机能完成 TLS 握手时做，避免没开 2096 的部署误报
  if command -v openssl >/dev/null 2>&1; then
    phase runtime "检查 2096 证书"
    if command -v timeout >/dev/null 2>&1; then
      end=$(echo | timeout 5 openssl s_client -connect 127.0.0.1:2096 -servername localhost 2>/dev/null \
            | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
    else
      end=$(echo | openssl s_client -connect 127.0.0.1:2096 -servername localhost 2>/dev/null \
            | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
    fi
    if [ -n "$end" ] && date -d "$end" +%s >/dev/null 2>&1; then
      left=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
      if [ "$left" -lt 14 ]; then
        bad=1
        if alert_once "status-cert" "樱时信笺·运行告警" "TLS 证书只剩 ${left} 天（2096）"; then
          log "!! 运行巡检：TLS 证书只剩 ${left} 天"
        fi
      fi
    fi
  fi
  # 公网探针：每 30 分钟一次，核对公网 /VERSION 与本机一致。
  # 盒内巡检看不到 DNS、域名、边缘缓存的问题，这一项专门补那一层。
  last=$(cat "$STATE_DIR/public-probe.last" 2>/dev/null || echo 0)
  case "$last" in ''|*[!0-9]*) last=0 ;; esac
  now=$(date +%s)
  if [ $((now - last)) -ge 1800 ]; then
    phase runtime "核对公网 /VERSION"
    echo "$now" > "$STATE_DIR/public-probe.last"
    pbody=$(mktemp "${TMPDIR:-/tmp}/sakura-runtime-version.XXXXXX") || pbody=""
    if [ -n "$pbody" ]; then
      pcode=$(curl -sS --connect-timeout "$CURL_CONNECT_TIMEOUT" --max-time 8 \
        -o "$pbody" -w '%{http_code}' "$PUBLIC_URL/VERSION" 2>/dev/null) || prc=$?
      if [ "$prc" -eq 28 ]; then
        rm -f "$pbody"
        deploy_timeout "runtime 公网 /VERSION"
      fi
      [ -n "$pcode" ] || pcode="000"
      if is_cooldown_response "$pcode" "$pbody"; then
        until=$(cooldown_timestamp_from_body "$pbody")
        rm -f "$pbody"
        cooldown_skip "$until"
      fi
      pver=$(tr -d '\r\n' < "$pbody" 2>/dev/null)
      rm -f "$pbody"
    else
      pcode="000"
      pver=""
    fi
    if [ "$pcode" != "200" ] || [ "$pver" != "$(cat "$WEB/VERSION" 2>/dev/null)" ]; then
      bad=1
      if alert_once "status-public" "樱时信笺·运行告警" \
        "公网版本异常：${pver:-无响应}（本机 $(cat "$WEB/VERSION" 2>/dev/null)）"; then
        log "!! 运行巡检：公网版本异常（${pver:-无响应}）"
      fi
    fi
  elif [ -f "$STATE_DIR/alert-status-public" ]; then
    # 本轮没到 30 分钟、没探测：已有的公网告警不能因为「没查」就被当成恢复
    bad=1
  fi
  for k in status-web status-account status-cert status-public status-edge-ttfb status-edge-ttfb-alert; do
    [ -f "$STATE_DIR/alert-$k" ] && had=1
  done
  if [ "$bad" = 0 ] && [ "$had" = 1 ]; then
    rm -f "$STATE_DIR"/alert-status-* 2>/dev/null
    log "运行巡检恢复正常"
    notify "樱时信笺·运行恢复" "站点、账号、公网访问与边缘延迟已恢复正常"
  fi
}

# 部署成功后的线上自检（v3.4.60）：核对公网版本、账号健康检查、响应头、缓存仓与目录泄露。
# 只告警、不回滚：这些项目大多不在仓库里（nginx 头、DNS、缓存），回滚代码解决不了；
# 每次新提交只跑一次，不会每 3 分钟重复推送。
public_verify() {
  phase verify "公网发版自检"
  local out rc fails
  if [ "${SAKURA_SKIP_PUBLIC_VERIFY:-0}" = "1" ]; then
    log "已设置跳过发版自检（SAKURA_SKIP_PUBLIC_VERIFY=1）"
    return 0
  fi
  if [ ! -f "$REPO/tools/verify_release.sh" ]; then
    log "仓库里没有发版自检脚本，跳过"
    return 0
  fi
  # 冷却开始后 verify_release 会把 409 当成发版失败并推 Bark；先探一次，冷却就整轮跳过。
  cooldown_preflight
  out=$(run_with_timeout "$VERIFY_TIMEOUT" env GAYME_SITE_URL="$PUBLIC_URL" GAYME_EXPECTED_VERSION="$VER" \
        bash "$REPO/tools/verify_release.sh" 2>&1)
  rc=$?
  if [ "$rc" -eq 124 ]; then
    deploy_timeout "public_verify"
  fi
  printf '%s\n' "$out" >> "$LOG"
  if [ "$rc" -ne 0 ]; then
    # 用 awk 拼多条失败原因：BSD 的 tr 处理多字节分隔符会截断，macOS 上曾写出乱码
    # 只取前 3 条：全量失败原因会撑爆通知，也会让日志难读
    fails=$(printf '%s\n' "$out" | awk '/^  失败/{sub(/^  /,""); printf "%s%s", (n++?"；":""), $0; if (n>=3) exit}')
    log "!! 发版自检未通过（${fails:-未知原因}）"
    notify "樱时信笺·发版自检" "v$VER 发版自检未通过：${fails:-未知原因}"
    return 1
  fi
  log "发版自检通过：$(printf '%s\n' "$out" | grep '通过 [0-9]* 项' | tail -1)"
  return 0
}

if [ "${1:-}" = "--selfcheck-history" ]; then
  show_selfcheck_history
  exit $?
fi

if [ "${1:-}" = "--deploy-history" ]; then
  show_deploy_history "${2:-10}"
  exit $?
fi

trap 'rc=$?; deploy_summary "$rc"' EXIT

mkdir -p "$STATE_DIR"
# 并发锁：cron 每 3 分钟拉起一次，而「拉取 + 备份 + 同步 + 重启 + 自检」可能超过 3 分钟。
# 没有锁时两个实例会同时 rsync 同一个站点目录、重复重启容器、争抢 failed.sha，
# 轻则白跑一轮，重则一边回滚一边同步，留下新旧混杂的文件。
# 拿不到锁就直接退出（不写日志以外的任何状态），下一轮再来。flock 不可用时退回原来的无锁行为。
if command -v flock >/dev/null 2>&1; then
  exec 9>"$STATE_DIR/deploy.lock"
  if ! flock -n 9; then
    lock_stuck_check
    log "上一次部署仍在运行，本次跳过"
    exit 0
  fi
  # 成功拿锁：记录本轮开始时间，并清掉上一轮卡死告警的标记；以后真再卡死还能再推一次
  date +%s > "$LOCK_START" 2>/dev/null || true
  rm -f "$LOCK_ALERT"
  phase start "获取并发锁"
  start_heartbeat
fi
cd "$REPO" 2>/dev/null || { log "仓库目录缺失：$REPO"; exit 1; }

phase cooldown "公网 409 冷却预检"
cooldown_preflight

phase fetch "git fetch origin main"
run_with_timeout "$GIT_FETCH_TIMEOUT" env GIT_TERMINAL_PROMPT=0 \
  git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=20 fetch -q origin main 2>>"$LOG"
fetch_rc=$?
if [ "$fetch_rc" -eq 124 ]; then
  deploy_timeout "git fetch"
fi
if [ "$fetch_rc" -ne 0 ]; then
  log "GitCode 拉取失败，保持现状（下次重试）"
  alert_once "fetch" "樱时信笺·部署告警" "GitCode 拉取失败，部署暂停（恢复后自动继续）"
  exit 1
fi
# 拉取恢复：清掉「拉取失败」的告警去重标记，下次再断才能再推一次
rm -f "$STATE_DIR/alert-fetch"

PREV=$(git rev-parse HEAD)
CUR=$(git rev-parse origin/main)

# 失败提交就是当前 HEAD 时，先别做自愈同步：
# 自动回滚可能在 git reset 之前就失败，HEAD 仍指向坏提交；此时同步会把刚写好的
# 静态兜底页覆盖回坏站点。没有新提交就直接退出；有新提交则跳过自愈，直接尝试部署。
SKIP_SELF_HEAL=0
if [ "$(cat "$FAILED_SHA" 2>/dev/null)" = "$(git rev-parse HEAD 2>/dev/null)" ]; then
  if [ "$(git rev-parse HEAD 2>/dev/null)" = "$CUR" ]; then
    log "HEAD 是已标记失败提交 ${CUR:0:7}，跳过自愈同步，保留线上兜底页"
    exit 0
  fi
  log "HEAD 是已标记失败提交，跳过自愈同步，直接尝试新提交 ${CUR:0:7}"
  SKIP_SELF_HEAL=1
fi

# 自愈与有没有新提交无关，放在最前面（否则「失败过的提交不再重试」会提前退出，走不到补齐那一步）。
# 顺序：先同步站点（目录可能是空的），再补齐，最后才单独看账号开关。
# 平时三项都只是几次文件读取，不会写任何东西
if [ "$SKIP_SELF_HEAL" = "0" ]; then
  phase self-heal "检查站点版本并补齐"
  ensure_deployed
  ensure_complete
  ensure_account_flag
fi

if [ "$PREV" = "$CUR" ]; then      # 无新提交：做一次运行巡检再退出
  runtime_check
  exit 0
fi

# 这个提交上次部署失败过：等新提交到来，不再每 3 分钟重试一次
[ "$(cat "$FAILED_SHA" 2>/dev/null)" = "$CUR" ] && exit 0

phase checkout "git reset --hard ${CUR:0:7}"
git reset -q --hard "$CUR"

# 部署前轻量探针：此时站点还是旧版本，仓库已切到新提交（探针脚本用新版本）。
phase probe-before "部署前 TTFB/VERSION 探针"
probe_before_values=$(probe_once_values)
PROBE_BEFORE_MS=${probe_before_values%%|*}
PROBE_BEFORE_SAMPLES=${probe_before_values#*|}
log "box-probe once before: ${PROBE_BEFORE_MS}ms (${PROBE_BEFORE_SAMPLES})"

# v3.4.55：动线上文件之前先备份数据库（新版本可能带表结构迁移）；备份失败则本次不部署
phase backup "检查部署前备份"
if [ -f "$REPO/tools/box_backup.sh" ]; then
  if [ -f "$STATE_DIR/skip-backup" ]; then
    phase backup "已配置跳过备份"
    log "已设置跳过部署前备份（$STATE_DIR/skip-backup），继续部署"
  else
    phase backup "box_backup.sh --backup-only"
    if ! bash "$REPO/tools/box_backup.sh" --backup-only --quiet >>"$LOG" 2>&1; then
      log "部署前数据库备份失败，本次不部署（下次重试）"
      alert_once "backup-${CUR:0:7}" "樱时信笺·部署告警" \
        "提交 ${CUR:0:7} 部署前数据库备份失败，本次未部署；修好后下次运行会重试"
      git reset -q --hard "$PREV"
      exit 1
    fi
  fi
fi

sync_all
# 观测：只记录门禁判断，不改变下面实际是否重启的行为（skip 也照旧按 server/ 变更重启）
SR=$(bash tools/should-restart.sh "$PREV" "$CUR" 2>/dev/null | head -n1)
log "should-restart: ${SR:-unknown} (${PREV:0:7}→${CUR:0:7})"
# v3.4.55：只有 server/ 有变化才重启账号容器（重启会中断在途请求、清空限流计数）
if ! git diff --quiet "$PREV" "$CUR" -- server/; then
  restart_account
fi

VER=$(cat "$WEB/VERSION" 2>/dev/null)
if RESULT=$(health_check) && [ -n "$VER" ]; then
  rm -f "$FAILED_SHA" "$INCOMPLETE"
  log "部署成功 ${PREV:0:7}→${CUR:0:7} v$VER"
  # 部署后探针：TTFB / content-encoding / CDN 只记录，失败不阻断本次部署。
  run_box_probe
  # 站点与账号已经可用；公网自检再核一遍（失败只告警，不影响本次部署结果）
  public_verify || true
else
  phase rollback "git reset --hard ${PREV:0:7}"
  log "健康检查失败（${RESULT:-未知}），回滚到 ${PREV:0:7}"
  alert_once "rollback-${CUR:0:7}" "樱时信笺·部署告警" \
    "v$VER（${CUR:0:7}）健康检查失败：${RESULT:-未知}；已回滚到 ${PREV:0:7}，该提交不再自动重试"
  git reset -q --hard "$PREV"
  sync_all
  restart_account
  # 回滚后的同步被打断会留下新旧混杂的文件：再核一次，不一致就重做一遍；
  # 仍不一致则留下标记，之后每次运行都会重试（见 ensure_complete），直到补齐为止
  if ! site_in_sync; then
    sync_all
    if ! site_in_sync; then
      touch "$INCOMPLETE"
      log "!! 回滚后站点文件仍与仓库不一致，需要人工检查：${WEB}"
      serve_emergency_page "health-sync" || true
    fi
  fi
  echo "$CUR" > "$FAILED_SHA"
  log "已回滚到 ${PREV:0:7}；提交 ${CUR:0:7} 不再自动重试，等新提交"
  exit 1
fi

# 刷新每日备份的计划任务（幂等；重装或换盒子后靠这一步恢复）
phase backup-install "box_backup.sh --install-only"
if [ -f "$REPO/tools/box_backup.sh" ]; then
  bash "$REPO/tools/box_backup.sh" --install-only --quiet >>"$LOG" 2>&1 || log "备份计划任务刷新失败"
fi

# 部署脚本自更新：仓库里的版本与本文件不同时换成仓库版本。
phase self-update "复制安装副本"
# 先写临时文件再改名（原子替换）——正在运行的这份脚本读的是旧文件，不受影响，下次运行起用新版。
if [ -f "$REPO/tools/box_cron_deploy.sh" ] && ! cmp -s "$REPO/tools/box_cron_deploy.sh" "$0" 2>/dev/null; then
  if cp "$REPO/tools/box_cron_deploy.sh" "$STATE_DIR/sakura-deploy.sh.new" \
     && mv -f "$STATE_DIR/sakura-deploy.sh.new" "$SELF" \
     && chmod 755 "$SELF"; then
    log "部署脚本已自更新为仓库版本（下次运行生效）"
  else
    log "!! 部署脚本自更新失败（不影响本次部署）"
    alert_once "selfupdate-${CUR:0:7}" "樱时信笺·部署告警" \
      "提交 ${CUR:0:7} 部署脚本自更新失败，盒子仍在用旧脚本；下次运行会再试"
  fi
fi
# 部署后公网首页自检：HTTP 200 + 版本 + 业务可用性；FAIL 自动回滚并复检。
phase selfcheck "公网首页自检"
ROLLBACK_OK=0
if ! selfcheck; then
  if auto_rollback; then
    ROLLBACK_OK=1
  else
    exit 1
  fi
fi

phase probe-after "部署后 TTFB/VERSION 探针"
probe_after_values=$(probe_once_values)
PROBE_AFTER_MS=${probe_after_values%%|*}
PROBE_AFTER_SAMPLES=${probe_after_values#*|}
log "box-probe once after: ${PROBE_AFTER_MS}ms (${PROBE_AFTER_SAMPLES})"

if [ "$ROLLBACK_OK" -eq 1 ]; then
  phase done "自动回滚完成"
  log "自动回滚完成，线上保持上一版本 ${ROLLED_BACK_VER:-N/A}"
else
  phase done "部署完成"
  DEPLOY_RESULT="OK"
fi
