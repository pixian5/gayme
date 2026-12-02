#!/usr/bin/env bash
# 樱时信笺 · Android 一键验收（内部技术测试）
#
# 重要边界：
# 1) 默认只接受物理 Android 设备；检测到模拟器会直接 BLOCKED，避免把模拟器结果
#    冒充真机。确实要跑模拟器冒烟时必须显式加 --allow-emulator，报告首行会写
#    「Android 模拟器，非真机」。
# 2) adb 能注入按键、旋转屏幕、截图，但不能替人判断 PWA 是否真的装到桌面、
#    飞行模式冷启动是否白屏、省电模式是否杀后台。脚本把这些项标成 MANUAL/SEMI，
#    绝不写成 PASS。
# 3) 真机首次跑之前，先在手机上打开「开发者选项 → USB 调试」，用数据线连接并
#    在手机上点「允许 USB 调试」。
#
# 用法（仓库根目录）：
#   bash scripts/android-acceptance.sh
#   bash scripts/android-acceptance.sh --serial <设备序列号>
#   bash scripts/android-acceptance.sh --url <测试地址>
#   bash scripts/android-acceptance.sh --dry-run
#   bash scripts/android-acceptance.sh --allow-emulator --skip-long   # 仅模拟器冒烟
#
# 退出码：0 自动项通过（人工项仍须做）；1 自动项失败；2 预检阻塞；4 参数错误。
# --dry-run 不要求 adb/设备在线，只生成 8 项验收模板并以 0 退出，方便真机一接就照着跑。
# 输出：qa-results/android-acceptance-YYYYmmdd-HHMMSS/
set -u
set -o pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE_URL="${ANDROID_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/}"
SERIAL="${ANDROID_SERIAL:-}"
OUT_DIR=""
ALLOW_EMULATOR=0
SKIP_LONG=0
DRY_RUN=0
ADB="${ADB:-}"
EXIT_CODE=0
BLOCK_REASON=""
EMULATOR=0
DEVICE_LABEL=""
ANDROID_RELEASE=""
ANDROID_SDK=""
MODEL=""
ABI=""

usage() {
  cat <<'EOF'
Android 一键验收（默认只认真机）

选项：
  --serial <序列号>   指定 adb 设备；不传则自动选第一台 online 设备
  --url <URL>         测试站点，默认线上最新测试版（必须 http:// 或 https://）
  --out <DIR>         输出目录，默认 qa-results/android-acceptance-时间戳
  --allow-emulator    允许 Android 模拟器；报告会明确标「Android 模拟器，非真机」
  --skip-long         跳过多任务/省电模式的等待（仅冒烟，不作为验收通过）
  --dry-run           不要求 adb/设备，生成 8 项报告模板后退出 0
  --help              显示帮助

退出码：0 自动项通过（人工项仍须做）；1 自动项失败；2 预检阻塞；4 参数错误。
EOF
}

die_arg() {
  echo "参数错误：$1" >&2
  usage >&2
  exit 4
}

# 参数校验：缺值、值被下一个选项占用、空串、非法 URL 都直接 4，避免静默跑错站。
need_value() {
  [ $# -ge 2 ] || die_arg "$1 缺少参数值"
  case "$2" in
    ""|--*) die_arg "$1 的参数值不能为空或以 -- 开头（得到：$2）" ;;
  esac
}

while [ $# -gt 0 ]; do
  case "$1" in
    --serial) need_value "$@"; SERIAL="$2"; shift 2 ;;
    --url) need_value "$@"; SITE_URL="$2"; shift 2 ;;
    --out) need_value "$@"; OUT_DIR="$2"; shift 2 ;;
    --allow-emulator) ALLOW_EMULATOR=1; shift ;;
    --skip-long) SKIP_LONG=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    --help|-h) usage; exit 0 ;;
    *) die_arg "未知参数：$1" ;;
  esac
done

case "${SITE_URL}" in
  http://*|https://*) ;;
  *) die_arg "--url 必须以 http:// 或 https:// 开头（得到：${SITE_URL}）" ;;
esac
if [ -n "${SERIAL}" ] && ! printf '%s' "${SERIAL}" | grep -Eq '^[A-Za-z0-9._:-]+$'; then
  die_arg "--serial 含非法字符（只允许字母、数字、点、下划线、冒号、短横线）"
fi

if [ -z "${OUT_DIR}" ]; then
  OUT_DIR="${ROOT}/qa-results/android-acceptance-$(date +%Y%m%d-%H%M%S)"
fi
mkdir -p "${OUT_DIR}/screenshots" "${OUT_DIR}/failures" || die_arg "无法创建输出目录：${OUT_DIR}"
ITEMS="${OUT_DIR}/items.tsv"
REPORT="${OUT_DIR}/report.md"
MANUAL="${OUT_DIR}/manual-checklist.md"
PRE="${OUT_DIR}/preflight.md"
LOG="${OUT_DIR}/run.log"
: > "${ITEMS}"
: > "${REPORT}"
: > "${MANUAL}"
: > "${PRE}"
: > "${LOG}"

log() {
  printf '%s\n' "$*" | tee -a "${LOG}"
}

md_escape() {
  printf '%s' "$1" | tr '\n\t' '  ' | sed 's/|/\\|/g'
}

record() {
  # id | 项目 | 自动化级别 | 结果 | 说明
  printf '%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" "$(md_escape "$5")" >> "${ITEMS}"
}

find_adb() {
  if [ -n "${ADB}" ] && [ -x "${ADB}" ]; then return 0; fi
  if command -v adb >/dev/null 2>&1; then ADB="$(command -v adb)"; return 0; fi
  local candidate
  for candidate in \
    "${ANDROID_HOME:-}/platform-tools/adb" \
    "${ANDROID_SDK_ROOT:-}/platform-tools/adb" \
    "${HOME}/Android/Sdk/platform-tools/adb" \
    "${HOME}/Library/Android/sdk/platform-tools/adb" \
    "/home/user/android-sdk/platform-tools/adb"; do
    if [ -n "${candidate}" ] && [ -x "${candidate}" ]; then ADB="${candidate}"; return 0; fi
  done
  return 1
}

adb_cmd() {
  "${ADB}" -s "${SERIAL}" "$@"
}

capture() {
  local dest="$1"
  adb_cmd exec-out screencap -p > "${dest}" 2>"${dest}.err" || return 1
  [ -s "${dest}" ] || return 1
  return 0
}

fail_shot() {
  local id="$1" label="$2" dest
  dest="${OUT_DIR}/failures/${id}-${label}-$(date +%H%M%S).png"
  if capture "${dest}"; then
    printf '%s\t%s\n' "${id}" "${dest}" >> "${OUT_DIR}/failures.tsv"
  fi
}

blocked() {
  BLOCK_REASON="$1"
  EXIT_CODE=2
  log "BLOCKED：${BLOCK_REASON}"
  {
    echo "# Android 验收预检"
    echo
    echo "**BLOCKED：** $(md_escape "${BLOCK_REASON}")"
    echo
    echo "- 时间：$(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo "- 站点：${SITE_URL}"
    echo "- adb：${ADB:-未找到}"
    echo "- 设备：${SERIAL:-未指定}"
  } >> "${PRE}"
  write_manual_checklist
  write_report
  exit 2
}

write_report() {
  {
    if [ "${DRY_RUN}" -eq 1 ]; then
      echo "# Android 验收报告（dry-run 模板）"
    else
      echo "# Android 验收报告"
    fi
    echo
    if [ "${DRY_RUN}" -eq 1 ]; then
      echo "> **模板：dry-run 未连接设备、未启动浏览器；所有项目均为 NOT_RUN，不能当验收通过。**"
      echo
    fi
    if [ "${EMULATOR}" -eq 1 ]; then
      echo "> **设备类型：Android 模拟器，非真机。本报告不能替代 Android 真机验收。**"
      echo
    fi
    echo "- 时间：$(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo "- 站点：${SITE_URL}"
    echo "- 设备：${DEVICE_LABEL:-未识别}"
    echo "- 型号：${MODEL:-未知}"
    echo "- Android：${ANDROID_RELEASE:-未知}（API ${ANDROID_SDK:-未知}，${ABI:-未知}）"
    echo "- adb：${ADB:-未找到}"
    echo
    if [ -n "${BLOCK_REASON}" ]; then
      echo "## 结论"
      echo
      echo "**BLOCKED**：$(md_escape "${BLOCK_REASON}")"
      echo
    else
      echo "## 自动项结果"
      echo
      echo "| # | 项目 | 自动化级别 | 结果 | 说明 |"
      echo "|---|---|---|---|---|"
      if [ -s "${ITEMS}" ]; then
        while IFS=$'\t' read -r id item level status note; do
          echo "| ${id} | ${item} | ${level} | **${status}** | ${note} |"
        done < "${ITEMS}"
      else
        echo "| - | 未执行 | - | **NOT_RUN** | 预检未通过，未启动浏览器 |"
      fi
      echo
      if [ "${DRY_RUN}" -eq 1 ]; then
        echo "**DRY_RUN 模板**：以上 8 项全部 NOT_RUN；真机接入后去掉 \`--dry-run\`，按同一批项目执行。"
        echo
      fi
      echo "## 边界"
      echo
      echo "- \`PASS\` 只代表脚本执行的自动检查通过；\`SEMI\` 仍需肉眼/人工补判；\`MANUAL\` 未执行，不能算通过。"
      echo "- PWA 安装、离线冷启动、省电模式、多任务恢复必须人工在设备上完成。"
      if [ "${EMULATOR}" -eq 1 ]; then
        echo "- 本次为 Android 模拟器，非真机；模拟器通过不等于真机通过。"
      fi
    fi
    echo
    echo "## 证据"
    echo
    if [ -d "${OUT_DIR}/screenshots" ] && [ -n "$(find "${OUT_DIR}/screenshots" -type f -name '*.png' -print -quit 2>/dev/null)" ]; then
      find "${OUT_DIR}/screenshots" -type f -name '*.png' -printf '- `%p`\n' | sort
    else
      echo "- 无截图"
    fi
    echo
    echo "## 人工清单"
    echo
    echo "见 \`manual-checklist.md\`；脚本不会把人工项写成通过。"
  } > "${REPORT}"
}

write_manual_checklist() {
  cat > "${MANUAL}" <<'EOF'
# Android 真机人工 checklist（8 项）

> 自动项通过不等于整体通过。每项失败先截图/录屏，再记机型和复现路径。

## 1. 首次打开
- [ ] 冷启动浏览器打开测试站，标题页 3 秒内出现「开始」，无白屏、无横向滚动条。

## 2. 返回键
- [ ] 游戏中按系统返回键，不直接退出到桌面；应回上一级或弹确认。

## 3. 多任务 10 分钟
- [ ] 第 2 天按 Home 切走 10 分钟，回来进度还在，BGM/语音不重叠。

## 4. PWA 安装
- [ ] Chrome 菜单「安装应用/添加到主屏幕」，从桌面图标启动全屏无地址栏。

## 5. 离线冷启动
- [ ] 飞行模式冷启动已安装 PWA：能进标题页并开新局，不白屏（媒体可缺）。

## 6. 存储紧张
- [ ] 设备剩余空间 <500MB 时启动，有明确提示，不静默丢存档。

## 7. 横屏
- [ ] 旋转到横屏，按钮不被刘海/手势条遮挡；转回竖屏布局正常。

## 8. 省电模式 10 分钟
- [ ] 开省电模式玩 10 分钟，不闪退、不严重掉帧；回来音频正常。

## 记录格式
机型 / Android 版本 / 浏览器版本 / 网络 → 最短复现步骤 → 现象 → 截图路径。
EOF
}

# ---------- dry-run：不碰 adb/设备，直接生成 8 项模板 ----------
if [ "${DRY_RUN}" -eq 1 ]; then
  DEVICE_LABEL="dry-run（未连接设备）"
  log "dry-run：跳过 adb/设备预检，生成 8 项验收模板。"
  {
    echo "# Android 验收预检（dry-run 模板）"
    echo
    echo "- 时间：$(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo "- 模式：dry-run（未连接设备、未启动浏览器）"
    echo "- 站点：${SITE_URL}"
    echo "- adb：未检查（dry-run）"
    echo "- 设备：未连接（dry-run）"
    echo "- 用途：真机接入后去掉 --dry-run，用同一批 8 项跑自动/半自动检查。"
    echo
  } > "${PRE}"
  record 1 "首次打开" "AUTO+肉眼" "NOT_RUN" "dry-run 模板：真机接入后执行冷启动与首屏截图"
  record 2 "返回键" "AUTO+肉眼" "NOT_RUN" "dry-run 模板：真机接入后注入 BACK 并截图"
  record 3 "多任务 10 分钟" "SEMI" "NOT_RUN" "dry-run 模板：Home 10 分钟后回前台；可用 --skip-long 冒烟"
  record 4 "PWA 安装" "SEMI" "NOT_RUN" "dry-run 模板：真机 Chrome 菜单安装并全屏启动"
  record 5 "离线冷启动" "MANUAL" "NOT_RUN" "dry-run 模板：飞行模式冷启动已安装 PWA"
  record 6 "存储紧张" "SEMI" "NOT_RUN" "dry-run 模板：/data <500MB 场景需人工构造"
  record 7 "横屏" "AUTO+肉眼" "NOT_RUN" "dry-run 模板：真机接入后旋转并截图"
  record 8 "省电模式 10 分钟" "MANUAL" "NOT_RUN" "dry-run 模板：人工开省电模式玩 10 分钟"
  write_manual_checklist
  write_report
  exit 0
fi

# ---------- 预检 ----------
if ! find_adb; then
  blocked "未找到 adb。请安装 Android SDK platform-tools，或设置 ADB=/path/to/adb。"
fi
log "adb：${ADB}"

DEVICES="$("${ADB}" devices -l 2>&1 || true)"
# 即使设备 offline，也先按序列号识别模拟器，保证 BLOCKED 报告不会漏标「非真机」
if printf '%s\n' "${DEVICES}" | grep -qE '^emulator-[0-9]+'; then
  EMULATOR=1
fi
if ! printf '%s\n' "${DEVICES}" | grep -qE '[[:space:]]device([[:space:]]|$)'; then
  blocked "没有 online 的 Android 设备。请插线并允许 USB 调试；当前 adb devices：$(printf '%s' "${DEVICES}" | tr '\n' ' ')"
fi

if [ -z "${SERIAL}" ]; then
  SERIAL="$(printf '%s\n' "${DEVICES}" | awk '$2=="device"{print $1; exit}')"
fi
if [ -z "${SERIAL}" ]; then
  blocked "未能选择设备序列号。"
fi
if ! printf '%s\n' "${DEVICES}" | awk -v s="${SERIAL}" '$1==s && $2=="device"{found=1} END{exit found?0:1}'; then
  blocked "设备 ${SERIAL} 不是 online 状态；当前：$(printf '%s' "${DEVICES}" | tr '\n' ' ')"
fi

MODEL="$(adb_cmd shell getprop ro.product.model 2>/dev/null | tr -d '\r')"
ANDROID_RELEASE="$(adb_cmd shell getprop ro.build.version.release 2>/dev/null | tr -d '\r')"
ANDROID_SDK="$(adb_cmd shell getprop ro.build.version.sdk 2>/dev/null | tr -d '\r')"
ABI="$(adb_cmd shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r')"
QEMU_PROP="$(adb_cmd shell getprop ro.kernel.qemu 2>/dev/null | tr -d '\r')"
CHARACTERISTICS="$(adb_cmd shell getprop ro.build.characteristics 2>/dev/null | tr -d '\r')"
DEVICE_LABEL="${SERIAL} / ${MODEL:-unknown} / Android ${ANDROID_RELEASE:-?}"

if [ "${QEMU_PROP}" = "1" ] || printf '%s' "${CHARACTERISTICS}" | grep -qi 'emulator'; then
  EMULATOR=1
fi

{
  echo "# Android 验收预检"
  echo
  echo "- 时间：$(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo "- adb：${ADB}"
  echo "- 设备：${DEVICE_LABEL}"
  echo "- SDK：${ANDROID_SDK:-未知}"
  echo "- ABI：${ABI:-未知}"
  echo "- ro.kernel.qemu：${QEMU_PROP:-空}"
  echo "- ro.build.characteristics：${CHARACTERISTICS:-空}"
  echo "- 判定：$([ "${EMULATOR}" -eq 1 ] && echo 'Android 模拟器，非真机' || echo '物理设备')"
  echo
} >> "${PRE}"

if [ "${EMULATOR}" -eq 1 ] && [ "${ALLOW_EMULATOR}" -ne 1 ]; then
  blocked "检测到 Android 模拟器（ro.kernel.qemu=${QEMU_PROP:-空}）。默认拒绝模拟器冒充真机；仅跑冒烟请加 --allow-emulator，报告会标「Android 模拟器，非真机」。"
fi

if [ "${DRY_RUN}" -eq 1 ]; then
  log "dry-run：预检通过，不启动浏览器。"
  write_report
  exit 0
fi

# ---------- 自动项 ----------
BROWSER_HINT="$(adb_cmd shell cmd package resolve-activity --brief -a android.intent.action.VIEW -d "${SITE_URL}" 2>/dev/null | tr -d '\r' | tail -1)"
log "默认 VIEW 处理组件：${BROWSER_HINT:-未知}"

# 1. 首次打开：force-stop 浏览器（如果解析到包名），冷启动 URL，截图
PKG=""
case "${BROWSER_HINT}" in
  */*) PKG="${BROWSER_HINT%%/*}" ;;
esac
if [ -n "${PKG}" ]; then
  adb_cmd shell am force-stop "${PKG}" >/dev/null 2>&1 || true
fi
START_OUT="$(adb_cmd shell am start -W -a android.intent.action.VIEW -d "${SITE_URL}" 2>&1 | tr -d '\r')"
sleep 3
if capture "${OUT_DIR}/screenshots/01-launch.png"; then
  record 1 "首次打开" "AUTO+肉眼" "SEMI" "已冷启动并截图；白屏/3 秒内可点开始需肉眼判。am start：$(printf '%s' "${START_OUT}" | tr '\n' ' ' | cut -c1-180)"
else
  record 1 "首次打开" "AUTO+肉眼" "FAIL" "启动后截图失败；am start：$(printf '%s' "${START_OUT}" | tr '\n' ' ' | cut -c1-180)"
  fail_shot 1 launch
  EXIT_CODE=1
fi

# 2. 返回键：记录当前前台 Activity，按 BACK，再记录；只证明按键被分发，不证明业务正确
BEFORE_ACT="$(adb_cmd shell dumpsys activity activities 2>/dev/null | grep -m1 -E 'mResumedActivity|topResumedActivity' | tr -d '\r')"
adb_cmd shell input keyevent KEYCODE_BACK >/dev/null 2>&1 || true
sleep 1
AFTER_ACT="$(adb_cmd shell dumpsys activity activities 2>/dev/null | grep -m1 -E 'mResumedActivity|topResumedActivity' | tr -d '\r')"
if capture "${OUT_DIR}/screenshots/02-back.png"; then
  record 2 "返回键" "AUTO+肉眼" "SEMI" "已注入 BACK 并截图；是否回上一级/弹确认需肉眼。before=$(printf '%s' "${BEFORE_ACT}" | cut -c1-100) after=$(printf '%s' "${AFTER_ACT}" | cut -c1-100)"
else
  record 2 "返回键" "AUTO+肉眼" "FAIL" "BACK 后截图失败"
  fail_shot 2 back
  EXIT_CODE=1
fi

# 3. 多任务 10 分钟：只做 Home 往返；长等待默认执行，冒烟可 --skip-long
if [ "${SKIP_LONG}" -eq 1 ]; then
  record 3 "多任务 10 分钟" "MANUAL" "SKIPPED" "--skip-long 已跳过；未验证后台恢复与音频焦点"
else
  adb_cmd shell input keyevent KEYCODE_HOME >/dev/null 2>&1 || true
  log "多任务：已切到后台，等待 600 秒……"
  sleep 600
  adb_cmd shell am start -W -a android.intent.action.VIEW -d "${SITE_URL}" >/dev/null 2>&1 || true
  sleep 2
  if capture "${OUT_DIR}/screenshots/03-multitask.png"; then
    record 3 "多任务 10 分钟" "SEMI" "SEMI" "已后台 600 秒并回前台截图；进度是否保留、音频是否重叠需肉眼/听"
  else
    record 3 "多任务 10 分钟" "SEMI" "FAIL" "回前台截图失败"
    fail_shot 3 multitask
    EXIT_CODE=1
  fi
fi

# 4. PWA 安装：只检查 manifest 契约；安装动作必须人工
MANIFEST_URL="${SITE_URL%/}/manifest.webmanifest"
MANIFEST_BODY="$(curl -fsSL --max-time 15 "${MANIFEST_URL}" 2>/dev/null || true)"
if printf '%s' "${MANIFEST_BODY}" | grep -q '"display"[[:space:]]*:[[:space:]]*"standalone"'; then
  record 4 "PWA 安装" "SEMI" "SEMI" "manifest 可访问且 display=standalone；是否真的装到桌面、全屏启动需人工"
else
  record 4 "PWA 安装" "SEMI" "FAIL" "manifest 不可访问或未声明 standalone：${MANIFEST_URL}"
  EXIT_CODE=1
fi

# 5. 离线冷启动：不替用户切飞行模式，只给出操作入口
record 5 "离线冷启动" "MANUAL" "NOT_RUN" "需人工开飞行模式后冷启动已安装 PWA；脚本不改设备网络"

# 6. 存储紧张：读 /data 剩余空间，只作环境记录
DATA_LINE="$(adb_cmd shell df -h /data 2>/dev/null | tr -d '\r' | tail -1)"
record 6 "存储紧张" "SEMI" "INFO" "当前 /data：$(printf '%s' "${DATA_LINE}" | tr -s ' ' ' ' | cut -c1-160)；<500MB 场景需人工构造"

# 7. 横屏：自动旋转并截图，再恢复
ORIG_ACCEL="$(adb_cmd shell settings get system accelerometer_rotation 2>/dev/null | tr -d '\r')"
ORIG_ROT="$(adb_cmd shell settings get system user_rotation 2>/dev/null | tr -d '\r')"
adb_cmd shell settings put system accelerometer_rotation 0 >/dev/null 2>&1 || true
adb_cmd shell settings put system user_rotation 1 >/dev/null 2>&1 || true
sleep 2
if capture "${OUT_DIR}/screenshots/07-landscape.png"; then
  record 7 "横屏" "AUTO+肉眼" "SEMI" "已切横屏并截图；刘海/手势条遮挡与转回竖屏需肉眼"
else
  record 7 "横屏" "AUTO+肉眼" "FAIL" "横屏截图失败"
  fail_shot 7 landscape
  EXIT_CODE=1
fi
adb_cmd shell settings put system user_rotation "${ORIG_ROT:-0}" >/dev/null 2>&1 || true
adb_cmd shell settings put system accelerometer_rotation "${ORIG_ACCEL:-1}" >/dev/null 2>&1 || true

# 8. 省电模式 10 分钟：只记录电池状态，不自动改系统省电开关
BATTERY_LINE="$(adb_cmd shell dumpsys battery 2>/dev/null | tr -d '\r' | grep -E 'level:|AC powered:|USB powered:|status:' | tr '\n' ' ')"
record 8 "省电模式 10 分钟" "MANUAL" "NOT_RUN" "需人工开省电模式玩 10 分钟；当前电池：$(printf '%s' "${BATTERY_LINE}" | cut -c1-180)"

write_manual_checklist
write_report

AUTO_FAIL="$(awk -F'\t' '$4=="FAIL"{n++} END{print n+0}' "${ITEMS}")"
if [ "${AUTO_FAIL}" -gt 0 ]; then
  log "自动项失败 ${AUTO_FAIL} 项，退出码 1。"
  exit 1
fi
log "自动项通过；人工项仍未执行，不能算整体验收通过。"
exit 0
