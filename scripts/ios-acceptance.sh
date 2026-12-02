#!/usr/bin/env bash
# 樱时信笺 · iPhone 一键真机验收（内部技术测试）
#
# 设计原则：
# 1) 只报告实际执行到的结果；没有执行的清单项写 MANUAL，不写成通过。
# 2) 这是 iPhone 物理真机脚本；桌面 WebKit/Firefox 结果不混算。
# 3) devicectl 能做的事：连接/配对检查、锁屏探测、启动 Safari、截图、OCR、
#    横竖屏切换、VoiceOver 状态；它不能注入触摸，所以存读档、返回手势、
#    飞行模式等仍需要人工动作。
#
# 用法（在 MacBook Pro 上，仓库根目录执行）：
#   bash scripts/ios-acceptance.sh
#   bash scripts/ios-acceptance.sh --device 00008160-00100C5136E80036
#   bash scripts/ios-acceptance.sh --dry-run
#   bash scripts/ios-acceptance.sh --no-interactive
#
# 输出：qa-results/ios-acceptance-YYYYmmdd-HHMMSS/report.md
set -u
set -o pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UDID="${IOS_UDID:-00008160-00100C5136E80036}"
SITE_URL="${IOS_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/}"
OUT_DIR=""
INTERACTIVE=1
DRY_RUN=0
EXIT_CODE=0
REPORT_WRITTEN=0
OCR_BIN=""
UNLOCKED=0
LAUNCH_START=0
DEVICE_NAME=""
OS_VERSION=""
OS_BUILD=""
DEVICE_STATE=""
PAIR_STATE=""
DEVICE_REALITY=""
STATUS1="NOT_RUN"; NOTE1="未执行"
STATUS2="NOT_RUN"; NOTE2="未执行"
STATUS11="NOT_RUN"; NOTE11="未执行"
CACHE_NOTE="未检查"
AUDIO_NOTE="未检查"
FAIL_COUNT=0

usage() {
  cat <<'EOF'
iPhone 一键真机验收

选项：
  --device <UDID>    目标设备，默认 00008160-00100C5136E80036
  --url <URL>        测试站点，默认线上最新测试版（当前 v3.4.79）
  --out <DIR>        输出目录，默认 qa-results/ios-acceptance-时间戳
  --no-interactive   不等待人工解锁/确认；锁屏直接判 BLOCKED
  --dry-run          只做预检，不启动 Safari、不跑自动项
  --help             显示帮助

说明：
  - 需要 macOS + Xcode command line tools + 已配对的 iPhone。
  - 自动项只有：启动/首屏、横竖屏、VoiceOver 状态、截图证据。
  - 存读档、后台、锁屏、PWA、弱网、键盘、分享等需要人工，脚本生成 3 分钟 checklist。
  - devicectl 没有触摸注入能力，不能把需要点按的项伪造成自动通过。
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --device) [ $# -ge 2 ] || { echo "--device 需要参数" >&2; exit 4; }; UDID="$2"; shift 2 ;;
    --url) [ $# -ge 2 ] || { echo "--url 需要参数" >&2; exit 4; }; SITE_URL="$2"; shift 2 ;;
    --out) [ $# -ge 2 ] || { echo "--out 需要参数" >&2; exit 4; }; OUT_DIR="$2"; shift 2 ;;
    --no-interactive) INTERACTIVE=0; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    --help|-h) usage; exit 0 ;;
    *) echo "未知参数：$1" >&2; usage >&2; exit 4 ;;
  esac
done

if [ -z "${OUT_DIR}" ]; then
  OUT_DIR="${ROOT}/qa-results/ios-acceptance-$(date +%Y%m%d-%H%M%S)"
fi
mkdir -p "${OUT_DIR}/screenshots" "${OUT_DIR}/failures" "${OUT_DIR}/tools"
ITEMS="${OUT_DIR}/items.tsv"
FAILS="${OUT_DIR}/failures.tsv"
PRE="${OUT_DIR}/preflight.md"
DETAIL="${OUT_DIR}/auto-details.md"
REPORT="${OUT_DIR}/report.md"
MANUAL="${OUT_DIR}/manual-checklist.md"
: > "${ITEMS}"
: > "${FAILS}"
: > "${PRE}"
: > "${DETAIL}"

log() {
  printf '%s\n' "$*" | tee -a "${OUT_DIR}/run.log"
}

append_pre() {
  printf '%s\n' "$*" >> "${PRE}"
}

record() {
  printf '%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" "$(printf '%s' "$5" | tr '\n\t' '  ')" >> "${ITEMS}"
}

safe_md() {
  printf '%s' "$1" | tr '\n\t' '  ' | sed 's/|/\\|/g'
}

write_manual_checklist() {
  cat > "${MANUAL}" <<'EOF'
# iPhone 3 分钟人工 checklist

> 只用于自动化覆盖不到的项。每项失败时，先截屏/录屏，再记现象和复现路径。
> 不要用 WebKit/模拟器结果代替真机。

## 0:00–1:00 视觉 / 动画 / 触感

- [ ] 开局对白：文字不被刘海、底部 Home 横条遮挡；横屏后转回竖屏布局正常。
- [ ] 对白推进动画：淡入/打字机不卡顿、不跳字；音频不重叠。
- [ ] 选项点击：有触感/高亮反馈，连续点两次不会重复提交。
- [ ] 切到别的 App 停 5 分钟再回来：进度还在，音频不重叠。

## 1:00–2:00 安装态 / 离线 / 弱网

- [ ] Safari 分享 → 添加到主屏幕；从主屏图标启动，全屏无地址栏，标题页正常。
- [ ] 飞行模式冷启动已安装的 PWA：能进标题页并开新局，不白屏（媒体可缺）。
- [ ] 4G 弱网刷新：18 秒内出现标题与“开始”；失败时记运营商/信号格数。
- [ ] 锁屏/来电中断：恢复后点一次可继续，不需要重开。

## 2:00–3:00 键盘 / 分享 / 读屏

- [ ] 账号登录：点邮箱输入框，键盘不遮住输入框，可滚动到“登录”。
- [ ] 导出存档 JSON：能调起分享或复制，粘到备忘录内容完整。
- [ ] VoiceOver（可选）：标题页能听到按钮名称，选项页能听到选项。
- [ ] 返回手势：游戏中从屏幕左缘右滑，不直接退出到桌面；应回上一级或弹确认。

## 失败记录格式

机型 / 系统 / Safari 版本 / 网络（WiFi/4G/飞行）→ 最短复现步骤 → 现象 → 截图路径。
EOF
}

ensure_ocr() {
  local swift_src="${OUT_DIR}/tools/ocr.swift"
  local swift_bin="${OUT_DIR}/tools/ocr"
  cat > "${swift_src}" <<'SWIFT'
import Foundation
import Vision
import AppKit

let path = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : ""
guard !path.isEmpty else { exit(2) }
guard let image = NSImage(contentsOfFile: path) else { exit(3) }
var rect = NSRect(origin: .zero, size: image.size)
guard let cg = image.cgImage(forProposedRect: &rect, context: nil, hints: nil) else { exit(4) }
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages = ["zh-Hans", "en-US"]
request.usesLanguageCorrection = true
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
do {
    try handler.perform([request])
    for observation in request.results ?? [] {
        if let candidate = observation.topCandidates(1).first {
            print(candidate.string)
        }
    }
} catch {
    exit(5)
}
SWIFT
  if xcrun swiftc -O "${swift_src}" -o "${swift_bin}" >"${OUT_DIR}/tools/ocr-build.log" 2>&1; then
    OCR_BIN="${swift_bin}"
    log "OCR 工具已编译：${OCR_BIN}"
  else
    log "警告：OCR 编译失败，启动项只能凭截图大小判断，结果降级为 SEMI"
    tail -5 "${OUT_DIR}/tools/ocr-build.log" >> "${OUT_DIR}/run.log" 2>/dev/null || true
  fi
}

ocr_image() {
  local png="$1"
  [ -n "${OCR_BIN}" ] && [ -x "${OCR_BIN}" ] || return 0
  local tmp="${png}.ocr.png"
  sips -Z 1800 "${png}" --out "${tmp}" >/dev/null 2>&1 || cp "${png}" "${tmp}"
  "${OCR_BIN}" "${tmp}" 2>/dev/null || true
}

capture() {
  local dest="$1" i
  for i in 1 2 3; do
    if xcrun devicectl device capture screenshot --device "${UDID}" --destination "${dest}" >"${dest}.log" 2>&1 && [ -s "${dest}" ]; then
      return 0
    fi
    sleep 1
  done
  return 1
}

fail_shot() {
  local id="$1" label="$2" dest
  dest="${OUT_DIR}/failures/${id}-${label}-$(date +%H%M%S).png"
  if capture "${dest}"; then
    printf '%s\t%s\n' "${id}" "${dest}" >> "${FAILS}"
    printf '%s\n' "${dest}"
  else
    printf '\n'
  fi
}

blocked() {
  EXIT_CODE=2
  STATUS1="BLOCKED"; NOTE1="$1"
  STATUS2="BLOCKED"; NOTE2="$1"
  STATUS11="BLOCKED"; NOTE11="$1"
  record_items
  append_pre "**BLOCKED：** $1"
  log "BLOCKED：$1"
  exit 2
}

launch_safari() {
  local out="$1"
  xcrun devicectl device process launch --device "${UDID}" --terminate-existing \
    --payload-url "${SITE_URL}" com.apple.mobilesafari >"${out}" 2>&1
}

preflight() {
  log "== 1/3 预检 =="
  if [ "$(uname -s)" != "Darwin" ]; then
    blocked "当前不是 macOS，需要 Mac + Xcode command line tools。"
  fi
  if ! command -v xcrun >/dev/null 2>&1; then
    blocked "找不到 xcrun，请先安装/选择 Xcode command line tools。"
  fi
  if ! xcrun --find devicectl >/dev/null 2>&1; then
    blocked "xcrun 找不到 devicectl（需要 Xcode 15+）。"
  fi

  local devices="${OUT_DIR}/preflight-devices.txt"
  if ! xcrun devicectl list devices >"${devices}" 2>&1; then
    blocked "devicectl list devices 失败，见 ${devices}。"
  fi
  local line
  line="$(grep -F "${UDID}" "${devices}" | head -1 || true)"
  if [ -z "${line}" ]; then
    blocked "未发现 UDID ${UDID}；确认 iPhone 已连接、已配对、Mac 已解锁。"
  fi
  if printf '%s' "${line}" | grep -qE 'unavailable|disconnected'; then
    blocked "设备 ${UDID} 未连接（unavailable/disconnected）：${line}"
  fi
  append_pre "- 设备行：\`${line}\`"

  local details="${OUT_DIR}/preflight-details.txt"
  if ! xcrun devicectl device info details --device "${UDID}" >"${details}" 2>&1; then
    blocked "device info details 失败，见 ${details}。"
  fi
  DEVICE_NAME="$(grep -m1 '• Marketing Name:' "${details}" | sed 's/.*: //' || true)"
  OS_VERSION="$(grep -m1 '• OS Version:' "${details}" | sed 's/.*: //' || true)"
  OS_BUILD="$(grep -m1 '• OS Build Update:' "${details}" | sed 's/.*: //' || true)"
  DEVICE_STATE="$(grep -m1 '• Device State:' "${details}" | sed 's/.*: //' || true)"
  PAIR_STATE="$(grep -m1 '• Pairing State:' "${details}" | sed 's/.*: //' || true)"
  DEVICE_REALITY="$(grep -m1 '• Device Reality:' "${details}" | sed 's/.*: //' || true)"
  append_pre "- 机型：${DEVICE_NAME}"
  append_pre "- 系统：${OS_VERSION}（${OS_BUILD}）"
  append_pre "- 连接：state=${DEVICE_STATE}, pairing=${PAIR_STATE}, reality=${DEVICE_REALITY}"
  if [ "${DEVICE_REALITY}" != "physical" ]; then
    blocked "设备不是 physical（当前：${DEVICE_REALITY}），禁止用模拟器冒充真机。"
  fi

  local lock="${OUT_DIR}/preflight-lock.txt"
  if xcrun devicectl device info lockState --device "${UDID}" >"${lock}" 2>&1; then
    append_pre "- lockState：$(tr '\n' ' ' < "${lock}" | sed 's/  */ /g')"
  else
    append_pre "- lockState：读取失败（继续用启动探测判断）"
  fi

  if [ "${DRY_RUN}" -eq 1 ]; then
    append_pre "- dry-run：未启动 Safari、未做解锁探测。"
    EXIT_CODE=0
    return 0
  fi

  ensure_ocr
  local launch_log="${OUT_DIR}/preflight-launch.txt"
  LAUNCH_START="$(date +%s)"
  if launch_safari "${launch_log}"; then
    UNLOCKED=1
    append_pre "- 解锁探测：Safari 启动成功。"
  else
    if grep -qiE 'Locked|not, or could not be, unlocked' "${launch_log}"; then
      append_pre "- 解锁探测：设备锁屏。"
      if [ "${INTERACTIVE}" -eq 1 ] && [ -t 0 ]; then
        local attempt=1
        while [ "${attempt}" -le 2 ]; do
          printf '\n请解锁 iPhone（保持亮屏），然后按回车重试（120 秒超时）...'
          read -r -t 120 _ || true
          LAUNCH_START="$(date +%s)"
          if launch_safari "${launch_log}"; then
            UNLOCKED=1
            append_pre "- 用户解锁后 Safari 启动成功。"
            break
          fi
          attempt=$((attempt + 1))
        done
      fi
    else
      append_pre "- 解锁探测失败，输出：$(tr '\n' ' ' < "${launch_log}" | sed 's/  */ /g')"
    fi
  fi

  if [ "${UNLOCKED}" -ne 1 ]; then
    blocked "iPhone 仍锁屏或 Safari 无法启动；解锁后重跑同一条命令。"
  fi
}

run_launch_check() {
  log "== 2/3 自动项 =="
  local delay shot text elapsed=0 hit=""
  for delay in 1 2 3 5 8; do
    sleep 1
    shot="${OUT_DIR}/screenshots/01-launch-${delay}s.png"
    if capture "${shot}"; then
      text="$(ocr_image "${shot}")"
      printf '%s\n' "${text}" > "${shot%.png}.txt"
      if printf '%s' "${text}" | grep -qE '樱时|Sakura|开始|新游戏|继续'; then
        elapsed=$(( $(date +%s) - LAUNCH_START ))
        hit="${shot}"
        break
      fi
    fi
  done

  if [ -n "${hit}" ] && [ "${elapsed}" -le 3 ]; then
    STATUS1="PASS"
    NOTE1="首屏约 ${elapsed}s 出现可识别标题/开始；截图 $(basename "${hit}")"
  elif [ -n "${hit}" ]; then
    STATUS1="FAIL"
    NOTE1="首屏约 ${elapsed}s 才出现，超过 3 秒；截图 $(basename "${hit}")"
    fail_shot 1 "slow-launch" >/dev/null
    FAIL_COUNT=$((FAIL_COUNT + 1))
  else
    STATUS1="FAIL"
    NOTE1="8 秒内未识别到标题/开始；可能白屏、锁屏或 OCR 不可用"
    fail_shot 1 "no-title" >/dev/null
    FAIL_COUNT=$((FAIL_COUNT + 1))
  fi
  printf '%s\n' "- 启动/首屏：${STATUS1}，${NOTE1}" >> "${DETAIL}"
}

run_orientation_check() {
  local before after ok=1 o shot text dims
  before="$(xcrun devicectl device orientation get --device "${UDID}" 2>&1 | tr '\n' ' ' || true)"
  for o in portrait landscapeLeft portrait; do
    if ! xcrun devicectl device orientation set --device "${UDID}" "${o}" >"${OUT_DIR}/orientation-${o}.log" 2>&1; then
      ok=0
      printf '%s\n' "- 方向 ${o}：设置失败，$(tail -1 "${OUT_DIR}/orientation-${o}.log" 2>/dev/null || true)" >> "${DETAIL}"
      fail_shot 2 "orientation-${o}" >/dev/null
      break
    fi
    sleep 1
    shot="${OUT_DIR}/screenshots/02-orientation-${o}.png"
    if ! capture "${shot}"; then
      ok=0
      printf '%s\n' "- 方向 ${o}：截图失败" >> "${DETAIL}"
      fail_shot 2 "orientation-shot-${o}" >/dev/null
      break
    fi
    text="$(ocr_image "${shot}")"
    dims="$(sips -g pixelWidth -g pixelHeight "${shot}" 2>/dev/null | awk '/pixelWidth|pixelHeight/{printf "%s ",$2}')"
    printf '%s\n' "- 方向 ${o}：截图 ${dims}${text:+；OCR $(printf '%s' "${text}" | head -2 | tr '\n' ' ')}" >> "${DETAIL}"
  done
  after="$(xcrun devicectl device orientation get --device "${UDID}" 2>&1 | tr '\n' ' ' || true)"
  if [ "${ok}" -eq 1 ]; then
    STATUS2="PASS"
    NOTE2="portrait→landscapeLeft→portrait 截图完成；裁切/动画需肉眼复核（before=${before} after=${after}）"
  else
    STATUS2="FAIL"
    NOTE2="方向切换或截图失败；见 auto-details 与 failures"
    FAIL_COUNT=$((FAIL_COUNT + 1))
  fi
  printf '%s\n' "- 横竖屏：${STATUS2}，${NOTE2}" >> "${DETAIL}"
}

run_server_cache_check() {
  local sw ver header
  sw="$(curl -fsS --max-time 15 "${SITE_URL}/sw.js" 2>/dev/null | grep -oE 'sakura-v[0-9.]+' | head -1 || true)"
  ver="$(curl -fsS --max-time 15 "${SITE_URL}/VERSION" 2>/dev/null | tr -d '\r\n' || true)"
  header="$(curl -fsSI --max-time 15 "${SITE_URL}/sw.js" 2>/dev/null | tr -d '\r' | grep -i '^cache-control:' | head -1 || true)"
  if [ -n "${sw}" ]; then
    CACHE_NOTE="SW=${sw}；VERSION=${ver:-未知}；${header:-无 Cache-Control}；设备缓存/离线需人工切飞行模式"
  else
    CACHE_NOTE="无法读取 ${SITE_URL}/sw.js；设备缓存/离线需人工确认"
  fi
  printf '%s\n' "- 缓存契约（服务端）：${CACHE_NOTE}" >> "${DETAIL}"
}

run_audio_check() {
  local audio
  audio="$(xcrun devicectl device info audio --device "${UDID}" 2>&1 || true)"
  if printf '%s' "${audio}" | grep -qi 'not supported\|not available'; then
    AUDIO_NOTE="设备不支持 devicectl 音频路由查询；实际播放/静音拨片需人工"
  elif printf '%s' "${audio}" | grep -qi 'error'; then
    AUDIO_NOTE="音频查询报错；实际播放/静音拨片需人工"
  else
    AUDIO_NOTE="$(printf '%s' "${audio}" | tr '\n' ' ' | sed 's/  */ /g')；实际播放仍需人工"
  fi
  printf '%s\n' "- 音频会话：${AUDIO_NOTE}" >> "${DETAIL}"
}

run_voiceover_check() {
  local vo
  vo="$(xcrun devicectl device info voiceover --device "${UDID}" 2>&1 || true)"
  if printf '%s' "${vo}" | grep -qi 'enabled'; then
    STATUS11="AUTO"
    NOTE11="VoiceOver 已启用（${vo}）；按钮播报内容需人工听"
  elif printf '%s' "${vo}" | grep -qi 'disabled'; then
    STATUS11="AUTO"
    NOTE11="VoiceOver 当前关闭（${vo}）；开启后的播报需人工听"
  else
    STATUS11="BLOCKED"
    NOTE11="VoiceOver 状态读取失败：${vo}"
  fi
  printf '%s\n' "- VoiceOver：${NOTE11}" >> "${DETAIL}"
}

record_items() {
  record 1 "首次打开：标题页 3 秒内可点开始，无白屏/横条溢出" "AUTO" "${STATUS1}" "${NOTE1}"
  record 2 "开局对白：不被刘海/底部横条遮挡；横屏转回竖屏正常" "AUTO+肉眼" "${STATUS2}" "${NOTE2}"
  record 3 "存/读档：保存槽位 1，刷新后读回同一节点" "MANUAL" "MANUAL" "需在 Safari 内点按，devicectl 无触摸注入；见 3 分钟 checklist"
  record 4 "后台切换：第 2 天切 App 5 分钟回来，进度在、音频不重叠" "MANUAL" "MANUAL" "需人工等待 5 分钟；${AUDIO_NOTE}"
  record 5 "锁屏/来电中断：恢复后点一次可继续" "MANUAL" "MANUAL" "需人工锁屏/来电；脚本只验证解锁后 Safari 可启动"
  record 6 "添加到主屏幕：主屏图标启动全屏无地址栏" "MANUAL" "MANUAL" "需人工用 Safari 分享菜单安装"
  record 7 "离线：飞行模式冷启动已安装 PWA 能进标题页" "SEMI" "MANUAL" "服务端缓存契约已查：${CACHE_NOTE}；飞行模式需人工切换"
  record 8 "弱网：4G 下刷新 18 秒内出标题/开始" "MANUAL" "MANUAL" "需人工切 4G/弱网并计时"
  record 9 "键盘弹出：登录邮箱输入框不被键盘遮住" "SEMI" "MANUAL" "需人工点登录框；截图可人工补"
  record 10 "分享/复制：导出存档 JSON 能调起分享或复制" "SEMI" "MANUAL" "需人工点导出；分享面板需肉眼"
  record 11 "读屏（可选）：标题页/选项页能听到按钮名" "AUTO+肉眼" "${STATUS11}" "${NOTE11}"
}

write_report() {
  [ "${REPORT_WRITTEN}" -eq 1 ] && return 0
  REPORT_WRITTEN=1
  {
    printf '# iPhone 真机验收报告（%s）\n\n' "$(date '+%Y-%m-%d %H:%M:%S %Z')"
    printf '> **设备：** %s（%s）  \n' "${DEVICE_NAME:-未知}" "${UDID}"
    printf '> **系统：** %s（%s）  \n' "${OS_VERSION:-未知}" "${OS_BUILD:-未知}"
    printf '> **测试站：** %s  \n' "${SITE_URL}"
    printf '> **重要：** 本报告只含 iPhone 物理机结果。桌面 WebKit/Firefox 是桌面引擎，不等于 iOS 真机，未混算进本表。\n\n'
    printf '> 自动项只用 devicectl 做连接/启动/截图/OCR/方向/VoiceOver 状态；\n'
    printf '> devicectl 不能注入触摸，所以存读档、返回手势、飞行模式等必须人工完成。\n\n'

    printf '## 1. 预检\n\n'
    if [ -s "${PRE}" ]; then cat "${PRE}"; else printf '预检未完成。\n'; fi
    printf '\n## 2. 11 项清单\n\n'
    printf '| # | 清单项 | 类型 | 结果 | 证据 / 说明 |\n'
    printf '|---|---|---|---|---|\n'
    if [ -s "${ITEMS}" ]; then
      while IFS="$(printf '\t')" read -r id name type status note; do
        printf '| %s | %s | %s | **%s** | %s |\n' "${id}" "$(safe_md "${name}")" "$(safe_md "${type}")" "$(safe_md "${status}")" "$(safe_md "${note}")"
      done < "${ITEMS}"
    else
      printf '| - | 未生成清单 | - | BLOCKED | 预检未通过 |\n'
    fi

    printf '\n## 3. 自动检查明细\n\n'
    if [ -s "${DETAIL}" ]; then cat "${DETAIL}"; else printf '未执行自动项。\n'; fi

    printf '\n## 4. 失败截图\n\n'
    if [ -s "${FAILS}" ]; then
      printf '| 清单项 | 截图 |\n|---|---|\n'
      while IFS="$(printf '\t')" read -r id path; do
        printf '| %s | `%s` |\n' "${id}" "${path}"
      done < "${FAILS}"
    else
      printf '无自动失败截图。\n'
    fi

    printf '\n## 5. 人工 3 分钟 checklist\n\n'
    printf '见 `%s`。自动项通过不等于真机整体通过；MANUAL 项未执行时必须保持未执行。\n' "${MANUAL}"
    printf '\n## 6. 结论\n\n'
    if [ "${EXIT_CODE}" -eq 2 ]; then
      printf '**BLOCKED**：预检未通过，未执行自动项。\n'
    elif [ "${EXIT_CODE}" -eq 1 ]; then
      printf '**有自动项失败**：见第 4 节截图；人工项仍未执行。\n'
    else
      printf '**自动项完成**：启动/横竖屏/VoiceOver 已跑；人工项见 checklist，不能据此宣称 11 项全部通过。\n'
    fi
    printf '\n---\n生成命令：`bash scripts/ios-acceptance.sh --device %s`\n' "${UDID}"
  } > "${REPORT}"
  cp "${REPORT}" "${OUT_DIR}/report-copy.md"
  log "报告：${REPORT}"
}

trap 'write_report' EXIT

write_manual_checklist
preflight

if [ "${DRY_RUN}" -eq 1 ]; then
  record_items
  printf '%s\n' "- dry-run：只做预检，未启动 Safari、未执行自动项。" >> "${DETAIL}"
  write_report
  exit 0
fi

run_launch_check
run_orientation_check
run_server_cache_check
run_audio_check
run_voiceover_check
record_items

if [ "${STATUS1}" != "PASS" ] || [ "${STATUS2}" != "PASS" ]; then
  EXIT_CODE=1
fi
write_report
exit "${EXIT_CODE}"
