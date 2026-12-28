#!/bin/bash
# 发版后线上自检：一次核对站点版本、账号健康检查、响应头、缓存标记与目录泄露。
# 起因：v3.4.57 部署后站点已是 3.4.57，/api/health 却还报 3.4.56（账号服务缓存了 VERSION），
#       手工 curl 两条地址很容易漏看其中一条。本脚本把这类不一致变成非零退出码。
#
# 用法：
#   bash tools/verify_release.sh                    # 核默认线上地址
#   bash tools/verify_release.sh <网址>              # 核指定站点（如本机预览）
#   bash tools/verify_release.sh --with-box         # 额外核盒内 2096 的响应头（需要 INSTABOX_API_KEY）
#   GAYME_EXPECTED_VERSION=3.4.60 bash ...          # 临时改期望版本（离线测试用）
#   GAYME_SITE_URL=... bash ...                     # 环境变量指定网址
# 入口层稳定性：实测丢失约一半连接（连发 /VERSION 得到 200,200,000,000,200），
#           `get` 默认 4 次尝试（GAYME_FETCH_ATTEMPTS 可调）、单次 12s；不要降到 1–2 次。
# 第 5 段判读：404 才算通过；000 只在「站点在线（/VERSION 200）」时记 WARN(known)，
#           站点离线时仍算失败——用来区分「入口层抖动」与「真的目录泄露」。
# 4b 起逐字节核对线上产物：js/engine.bundle.js、js/post.bundle.js、sw.js 必须与本地一致。
# 起因：手工核对时把远端落盘路径拼错、curl 又拿到 000 不落盘，`cmp -s` 因「文件不存在」报非 0，
#       同一条命令里 `wc -c` 输出为空串，人眼容易读成「一致」（v3.5.182 核对轮踩过）。
#       本脚本把「200 + 非空 + cmp 0」三件套写死，并打印两侧字节数；入口层抖动自动重试 3 次。
# 已知告警：盒子无 node/Playwright、当前构建 assetBase 为空；打印 WARN(known)，不计失败。
# 退出码：0 全部通过；1 有问题；2 用法/环境错误。
set -u
export LC_ALL=C

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
SITE="${GAYME_SITE_URL:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
WITH_BOX=0
# v3.5.418：默认盒子名原先硬编码 sbjp —— 盒子 2026-12-25 已改名 hqlak47，
# 于是 --with-box 的三项 2096 检查每次都报「首页不可用 / 缺两个头」，
# 看着像线上退回，实则只是连到一个不存在的盒子（out 为空，三条全 fail）。
# 默认值跟着改，仍可用 GAYME_BOX 覆盖（换盒子时不必改脚本）。
BOX="${GAYME_BOX:-${SAKURA_BOX:-hqlak47}}"

# ---------- 参数 ----------
for arg in "$@"; do
  case "$arg" in
    --with-box) WITH_BOX=1 ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    http://*|https://*) SITE="$arg" ;;
    *) echo "未知参数：$arg（只接受网址或 --with-box）" >&2; exit 2 ;;
  esac
done
SITE="${SITE%/}"
# 重试间隔：默认沿用线上实测值；离线回归（tools/test-fixtures）把它设 0 换秒级反馈，
# 只影响等待时间，不改变「几次尝试」「何时算失败」的判定。
RETRY_SLEEP="${GAYME_RETRY_SLEEP:-3}"
VERIFY_SLEEP="${GAYME_VERIFY_SLEEP:-5}"
HEADERS_SLEEP="${GAYME_HEADERS_SLEEP:-4}"

LOCAL_VER=$(tr -d '[:space:]' < "$ROOT/VERSION")
EXPECT_VER="${GAYME_EXPECTED_VERSION:-$LOCAL_VER}"

# ---------- 计数与输出 ----------
pass=0
fail=0
known_count=0
ok()   { pass=$((pass + 1)); echo "  通过: $1"; }
bad()  { fail=$((fail + 1)); echo "  失败: $1${2:+（$2）}"; }
# 已知告警：盒子无 node、当前构建的 assetBase 为空，属于环境/构建形态限制，不算发版失败。
# 已知告警：同时记住明细，汇总处逐条打印——每轮 known 的落点不同（入口随机丢连接），
# 只打条数时跨轮比对看不出「哪条在抖」，得把它列出来。
known_list=""
known() { known_count=$((known_count + 1)); echo "  WARN(known): $1"; known_list="${known_list}$1"$'\n'; }
have() { # 名称 实际值 期望值
  if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "得到「$2」，预期「$3」"; fi
}
have_ci() { # 同上，忽略大小写（响应头名大小写随服务器而变，BSD awk 又不支持 IGNORECASE）
  a=$(printf '%s' "$2" | tr '[:upper:]' '[:lower:]')
  e=$(printf '%s' "$3" | tr '[:upper:]' '[:lower:]')
  if [ "$a" = "$e" ]; then ok "$1"; else bad "$1" "得到「$2」，预期「$3」"; fi
}
contain() { # 名称 文本 期望子串
  case "$2" in *"$3"*) ok "$1" ;; *) bad "$1" "找不到：$3" ;; esac
}

tmp=$(mktemp -d /tmp/verifyrelease.XXXXXX)
trap 'rm -rf "$tmp"' EXIT

# 入口层（盒子/隧道）间歇回 000：单次失败不足以下结论，统一重试 3 次、间隔 4s。
# 起因：v3.5.182 核对轮 /api/health 单次 000 就被判失败，四秒后其实可用。
get() { # get <路径> <输出文件> → 打印 HTTP 状态码（000/空 会重试 4 次）
  # 实测入口层会「丢约一半连接」：连发 5 次 /VERSION 得到 200,200,000,000,200（间隔 3s 也一样）。
  # 因此小文件按 4 次尝试、单次 12s；50% 掉线率下 4 次全挂只剩 6% 概率，配合 4b 的 3 次够用。
  local code=""
  local attempt=1
  local tries="${GAYME_FETCH_ATTEMPTS:-4}"
  while [ "$attempt" -le "$tries" ]; do
    code=$(curl -sS --max-time 12 -o "$2" -w '%{http_code}' "$SITE$1" 2>"$tmp/curlerr" || true)
    case "$code" in
      000|"") ;;
      *) printf '%s' "$code"; return 0 ;;
    esac
    attempt=$((attempt + 1))
    if [ "$attempt" -le "$tries" ]; then sleep "$RETRY_SLEEP"; fi
  done
  printf '%s' "$code"
}
head_code() { # head_code <路径>（000/空 只重试 1 次：404 不会因抖动变成别的值）
  # 第 5 段 7 条路径串行，若每条都按 3 次 × 15s 重试，入口一抖总时长就冲到 300s+（v3.5.183 实测被 timeout 截断）。
  # 因此这里改成「2 次尝试 + 单次 8s」，仍能吸收一次瞬时 000，又不会把整轮拖死。
  local code="" attempt=1
  while [ "$attempt" -le 2 ]; do
    code=$(curl -sS --max-time 8 -o /dev/null -w '%{http_code}' -I "$SITE$1" 2>/dev/null || true)
    case "$code" in
      000|"") ;;
      *) printf '%s' "$code"; return 0 ;;
    esac
    attempt=$((attempt + 1))
    if [ "$attempt" -le 2 ]; then sleep "$RETRY_SLEEP"; fi
  done
  printf '%s' "$code"
}
headers_of() { # headers_of <路径> <输出文件>（000/空 会重试 3 次）
  local code="" attempt=1
  while [ "$attempt" -le 3 ]; do
    code=$(curl -sS --max-time 15 -D "$2" -o /dev/null -w '%{http_code}' "$SITE$1" 2>/dev/null || true)
    case "$code" in
      000|"") ;;
      *) return 0 ;;
    esac
    attempt=$((attempt + 1))
    if [ "$attempt" -le 3 ]; then sleep "$HEADERS_SLEEP"; fi
  done
  return 0
}

echo "发版自检：$SITE（本地 VERSION $LOCAL_VER，期望 $EXPECT_VER）"

HAVE_NODE=0
PERF_ENV_OK=0
command -v node >/dev/null 2>&1 && HAVE_NODE=1
if [ "$HAVE_NODE" -eq 1 ]; then
  # 盒子可能装了 node 却没有 playwright；INP/首样本都会直接 ERR_MODULE_NOT_FOUND。
  if [ "${GAYME_SKIP_PERF_GATES:-0}" = "1" ] \
     || node -e "import('playwright').then(()=>process.exit(0),()=>process.exit(1))" >/dev/null 2>&1; then
    PERF_ENV_OK=1
  fi
elif [ "${GAYME_SKIP_PERF_GATES:-0}" = "1" ]; then
  PERF_ENV_OK=1
fi
if [ "$PERF_ENV_OK" -ne 1 ]; then
  known "node/Playwright 环境缺失，跳过 INP 与首样本性能门"
fi

# ---------- 1. 站点版本 ----------
echo "[1/6] 站点版本"
SITE_ONLINE=0
code=$(get /VERSION "$tmp/version")
# 站点是否可达：后面第 5 段的 404 检查要靠它区分「真泄露」与「入口层 000」。
# 起因：v3.5.183/v3.5.184 每轮都固定留 2 条假失败（/tests/static.test.mjs、/tools/box_cron_deploy.sh
# 返回 000），手工 HEAD 复核其实都是 404——入口抖动被当成了泄露。
[ "$code" = "200" ] && SITE_ONLINE=1
site_ver=$(tr -d '[:space:]' < "$tmp/version" 2>/dev/null)
have "GET /VERSION 返回 200" "$code" "200"
have "/VERSION 与本地一致" "$site_ver" "$EXPECT_VER"

# ---------- 2. 账号健康检查 ----------
echo "[2/6] 账号健康检查"
code=$(get /api/health "$tmp/health")
have "GET /api/health 返回 200" "$code" "200"
health_out=$(python3 - "$tmp/health" "$EXPECT_VER" << 'PY'
import json, sys
try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
except Exception as exc:
    print(f"  失败: /api/health 不是合法 JSON（{exc}）")
    sys.exit(1)
expect = sys.argv[2]
checks = [
    ("ok 为 true", data.get("ok") is True, data.get("ok")),
    ("database 为 ok", data.get("database") == "ok", data.get("database")),
    ("版本号与本地一致", data.get("version") == expect, data.get("version")),
]
bad = 0
for name, good, val in checks:
    if good:
        print(f"  通过: {name}")
    else:
        print(f"  失败: {name}（得到「{val}」）")
        bad += 1
sys.exit(1 if bad else 0)
PY
)
printf '%s\n' "$health_out"
pass=$((pass + $(printf '%s\n' "$health_out" | grep -c '^  通过')))
fail=$((fail + $(printf '%s\n' "$health_out" | grep -c '^  失败')))

# ---------- 3. 首页响应头（防嵌入） ----------
echo "[3/6] 首页响应头"
headers_of / "$tmp/head"
# 统一小写后再解析：线上 nginx 走 HTTP/2 时头名是小写，本地假站点可能是大写
tr -d '\r' < "$tmp/head" | tr '[:upper:]' '[:lower:]' > "$tmp/head.lower"
xfo=$(awk '/^x-frame-options:/{sub(/^[^:]*:[ ]*/,""); print; exit}' "$tmp/head.lower")
csp=$(awk '/^content-security-policy:/{sub(/^[^:]*:[ ]*/,""); print; exit}' "$tmp/head.lower")
have_ci "X-Frame-Options: SAMEORIGIN" "$xfo" "SAMEORIGIN"
contain "CSP 含 frame-ancestors 'self'" "$csp" "frame-ancestors 'self'"

# ---------- 4. 首页内容标记 ----------
echo "[4/6] 首页与缓存标记"
code=$(get /index.html "$tmp/index")
have "GET /index.html 返回 200" "$code" "200"
contain "index.html 带当前版本参数" "$(cat "$tmp/index")" "?v=$EXPECT_VER"
account_tag=$(grep -o 'name="gayme-account-api" content="[^"]*"' "$tmp/index" 2>/dev/null | head -1)
have "账号开关为同源（content 为空）" "$account_tag" 'name="gayme-account-api" content=""'
code=$(get /sw.js "$tmp/sw")
have "GET /sw.js 返回 200" "$code" "200"
contain "sw.js 缓存仓版本正确" "$(cat "$tmp/sw")" "sakura-v$EXPECT_VER"

# ---------- 4b. 产物与本地逐字节一致 ----------
echo "[4b] 产物逐字节核对（200 + 非空 + cmp 0）"
for rel in js/main.bundle.js js/engine.bundle.js js/post.bundle.js css/style.css sw.js; do
  local_file="$ROOT/$rel"
  if [ ! -f "$local_file" ]; then
    bad "$rel 本地不存在" "先跑 python3 tools/build_bundles.py"
    continue
  fi
  name=$(basename "$rel")
  out="$tmp/remote-$name"
  rm -f "$out"
  code=""
  attempt=1
  while [ "$attempt" -le 3 ]; do
    code=$(get "/$rel" "$out")
    # 三件套之一：状态码 200 且落盘非空；缺一就重试（盒子/隧道入口层常回 000）
    if [ "$code" = "200" ] && [ -s "$out" ]; then break; fi
    attempt=$((attempt + 1))
    if [ "$attempt" -le 3 ]; then sleep "$VERIFY_SLEEP"; fi
  done
  if [ "$code" != "200" ]; then
    bad "$rel 下载失败" "3 次重试后状态码仍是 $code（入口层未建连）"
    continue
  fi
  if [ ! -s "$out" ]; then
    bad "$rel 下载为空" "状态码 200 但 0 字节"
    continue
  fi
  remote_size=$(wc -c < "$out" | tr -d ' ')
  local_size=$(wc -c < "$local_file" | tr -d ' ')
  if cmp -s "$out" "$local_file"; then
    ok "$rel 与本地一致（${remote_size}B）"
  else
    bad "$rel 与本地不一致" "线上 ${remote_size}B / 本地 ${local_size}B"
  fi
done

# ---------- 5. 公开目录不该泄露 ----------
echo "[5/6] 敏感路径应 404"
for path in /server/api.mjs /tests/static.test.mjs /tools/box_cron_deploy.sh /docs/发版流程.md /经验/ /文档索引.md /.github/workflows/test.yml; do
  c=$(head_code "$path")
  case "$c" in
    404) ok "$path 不可访问（404）" ;;
    000|"")
      # 站点本身在线（/VERSION 200）却拿不到状态码 → 入口层建连失败，记 known 而不是失败；
      # 站点离线时仍然算失败，避免把「整站挂了」当成抖动放过去。
      if [ "$SITE_ONLINE" = "1" ]; then
        known "$path 未取到状态码（站点在线，入口层 000）"
      else
        bad "$path 不可访问" "站点离线且该路径未取到状态码（$c）"
      fi
      ;;
    *)
      bad "$path 不可访问" "得到「$c」，预期「404」（该路径能被访问，属于目录泄露）"
      ;;
  esac
done

# ---------- 6. 盒内 2096（可选） ----------
echo "[6/6] 盒内 2096 响应头"
if [ "$WITH_BOX" = "1" ]; then
  if ! command -v instabox >/dev/null 2>&1; then
    bad "找不到 instabox 命令（跳过 2096 检查）"
  elif [ -z "${INSTABOX_API_KEY:-}" ]; then
    bad "未设置 INSTABOX_API_KEY（跳过 2096 检查）"
  else
    out=$(INSTABOX_API_KEY="$INSTABOX_API_KEY" instabox exec "$BOX" -- \
      'curl -k -sI https://127.0.0.1:2096/' 2>/dev/null)
    case "$out" in
      *"200"*) ok "2096 首页返回 200" ;;
      *) bad "2096 首页不可用" "${out:0:80}" ;;
    esac
    printf '%s' "$out" | grep -qi 'x-frame-options: *SAMEORIGIN' \
      && ok "2096 有 X-Frame-Options" || bad "2096 缺少 X-Frame-Options"
    printf '%s' "$out" | grep -qi "frame-ancestors 'self'" \
      && ok "2096 有 CSP frame-ancestors" || bad "2096 缺少 CSP frame-ancestors"
  fi
else
  echo "  跳过: 默认不查盒内 2096（需要时加 --with-box）"
fi

# ---------- INP 回归门（核心 20 项之外；>180ms 直接 fail） ----------
inp_ok=1
if [ "${GAYME_SKIP_PERF_GATES:-0}" = "1" ]; then
  echo "[INP] 跳过（GAYME_SKIP_PERF_GATES=1；离线假站点测试用）"
elif [ "$PERF_ENV_OK" -ne 1 ]; then
  echo "[INP] 跳过（node/Playwright 缺失，已记 known）"
else
echo "[INP] 4× CPU INP 回归门（最大值 >180ms 直接 fail）"
INP_BASE="${SITE%/}/"
if GAYME_BASE="$INP_BASE" INP_CPU=4 INP_RUNS=3 node "$ROOT/tools/inp_budget.mjs" >"$tmp/inp.out" 2>&1; then
  inp_json="$ROOT/qa-results/inp-${EXPECT_VER}-cpu4.json"
  if python3 - "$inp_json" << 'PYEOF'
import json, sys
try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    summary = data.get("summary") or data
    value = summary.get("inpMaxMs")
    gate = summary.get("passInpGate180")
except Exception as exc:
    print(f"  失败: 无法读取 INP 结果（{exc}）")
    sys.exit(1)
print(f"  INP 4× 最大值 {value}ms，门限 180ms")
sys.exit(0 if gate is True else 1)
PYEOF
  then
    echo "  通过: INP 回归门"
  else
    echo "  失败: INP 回归门（4× 最大值 >180ms 或结果不可读）"
    inp_ok=0
  fi
else
  echo "  失败: INP 测量命令未跑通（见下）"
  sed -n '1,40p' "$tmp/inp.out" | sed 's/^/    /'
  inp_ok=0
fi
fi

# ---------- 全新 profile 首样本硬门（核心 20 项之外；P95 >180ms 直接 fail） ----------
first_ok=1
if [ "${GAYME_SKIP_PERF_GATES:-0}" = "1" ]; then
  echo "[FIRST] 跳过（GAYME_SKIP_PERF_GATES=1；离线假站点测试用）"
elif [ "$PERF_ENV_OK" -ne 1 ]; then
  echo "[FIRST] 跳过（node/Playwright 缺失，已记 known）"
else
echo "[FIRST] 全新 profile 首样本（main-start → first-screen-js，4× CPU，3 个新进程）"
FIRST_BASE="${GAYME_FIRST_SAMPLE_BASE:-http://127.0.0.1:8098/}"
if GAYME_BASE="$FIRST_BASE" RUNS=3 node "$ROOT/tools/first_sample_budget.mjs" >"$tmp/first.out" 2>&1; then
  first_json="$ROOT/qa-results/first-sample-${EXPECT_VER}-cpu4.json"
  if python3 - "$first_json" << 'PYEOF'
import json, sys
try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    summary = data.get("summary") or data
    p95 = summary.get("firstSampleP95Ms")
    # v3.5.353：判据从「绝对 180ms」改为工具算出的总判据（绝对门 OR 同机基线相对门）。
    # 绝对门在换机器后会永久假红（本机实测同代码 263~273ms，两版一致），
    # 而相对门用同机基线 × 容差抓真回归，数字都在下面打出来。
    gate = summary.get("passFirstSampleGate")
    base_p95 = summary.get("baselineP95Ms")
    rel_limit = summary.get("relativeLimitMs")
    abs_gate = summary.get("passFirstSampleGate180")
except Exception as exc:
    print(f"  失败: 无法读取首样本结果（{exc}）")
    sys.exit(1)
if base_p95:
    print(f"  首样本 P95 {p95}ms；绝对门 180ms {'通过' if abs_gate else '未过'}；"
          f"同机基线 {base_p95}ms → 相对门上限 {rel_limit}ms")
else:
    print(f"  首样本 P95 {p95}ms，绝对门 180ms（目标 150ms）；本机无基线，只按绝对门判")
sys.exit(0 if gate is True else 1)
PYEOF
  then
    echo "  通过: 全新 profile 首样本门"
  else
    echo "  失败: 全新 profile 首样本门（既未过 180ms 绝对门，也未过同机基线相对门，或结果不可读）"
    first_ok=0
  fi
else
  echo "  失败: 首样本测量命令未跑通（见下）"
  sed -n '1,30p' "$tmp/first.out" | sed 's/^/    /'
  first_ok=0
fi
fi

# ---------- CDN 扩展检查（核心 20 项之外；不计入 20/20） ----------
cdn_ok=1
if [ "${GAYME_SKIP_CDN_GATES:-0}" = "1" ]; then
  echo "[CDN] 跳过（GAYME_SKIP_CDN_GATES=1；离线假站点测试用）"
else
  echo "[CDN] chunk 发布一致性（硬校验，不计入核心 20 项）"
  if python3 "$ROOT/tools/check_cdn_release.py" >"$tmp/cdn.out" 2>&1; then
    cat "$tmp/cdn.out"
    echo "[CDN] jsDelivr 可达性（警告，不阻断）"
    python3 "$ROOT/tools/probe_cdn.py" --json "$ROOT/qa-results/cdn-probe-latest.json" || true
  elif grep -qF '失败: assetBase 使用固定 commit（(空)）' "$tmp/cdn.out"; then
    # 当前构建使用相对 assetBase；CDN 固定 commit 校验没有输入，记已知告警，不让发版误失败。
    known "assetBase 为空（相对路径），跳过 CDN chunk 硬校验"
  else
    cat "$tmp/cdn.out"
    cdn_ok=0
  fi
fi

# ---------- 缓存与安全头（核心 20 项之外；可控头缺失也只告警，不阻断发布） ----------
echo "[HEADERS] 缓存与安全头（可控项缺失告警，不阻断发布）"
if [ "$HAVE_NODE" -eq 1 ]; then
  if ! node "$ROOT/tools/check_headers.mjs" --warn-only; then
    echo "  警告: check_headers 运行失败（已忽略，不阻断发布）"
  fi
fi

# ---------- 汇总 ----------
echo "-----"
echo "通过 $pass 项，失败 $fail 项（核心 20 项；已知告警 $known_count 项）"
# known 明细：K1/K2… 逐条列出，跨轮对比「哪一条在抖」
if [ "$known_count" -gt 0 ]; then
  echo "已知告警明细（不计失败）："
  kn=0
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    kn=$((kn + 1))
    echo "  K${kn}) $line"
  done <<< "$known_list"
fi
if [ "$fail" -ne 0 ] || [ "$cdn_ok" -ne 1 ] || [ "$inp_ok" -ne 1 ] || [ "$first_ok" -ne 1 ]; then
  echo "发版自检未通过：请核对上面的失败项（部署日志见盒内 /var/log/sakura-deploy.log）" >&2
  exit 1
fi
if [ "$known_count" -gt 0 ]; then
  echo "发版自检通过（已知告警 $known_count 项）"
else
  echo "发版自检全部通过（CDN 一致性通过）"
fi
