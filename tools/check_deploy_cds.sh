#!/bin/bash
# 部署后 CDS 引用检查（v3.4.86）
# 用法：bash tools/check_deploy_cds.sh [站点 URL]
# 退出码：0 通过（CDS_CHECK 3/3）；1 不一致。
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${1:-https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
PAGE_FILE="${2:-}"
MANIFEST_PATH="${MANIFEST_PATH:-js/build-manifest.json}"
TOTAL=0
PASS=0
ok() { TOTAL=$((TOTAL + 1)); PASS=$((PASS + 1)); echo "    通过: $1"; }
bad() { TOTAL=$((TOTAL + 1)); echo "!! 失败: $1${2:+（$2）}" >&2; }

MANIFEST_COMMIT=$(python3 - <<'PY'
import json, re
try:
    import os
    m = json.load(open(os.environ.get("MANIFEST_PATH", "js/build-manifest.json"), encoding="utf-8"))
    base = m.get("assetBase") or ""
    hit = re.search(r"@([0-9a-f]{7,40})/?$", base)
    print(hit.group(1) if hit else "")
except Exception:
    print("")
PY
)
if [ -n "$MANIFEST_COMMIT" ]; then
  ok "manifest 固定 commit ${MANIFEST_COMMIT:0:7}"
else
  bad "manifest 未使用固定 commit（禁止 @tag/相对路径）"
fi

TMP=$(mktemp /tmp/gayme-cds.XXXXXX)
trap 'rm -f "$TMP"' EXIT
if [ -n "$PAGE_FILE" ]; then
  cp "$PAGE_FILE" "$TMP"
else
  curl -sS --max-time 20 "$URL/?cds=$(date +%s)" -o "$TMP" || true
fi
CHUNK0_URL=$(grep -oE '(https://[^" ]+/js/(main|app)\.bundle\.js|js/(main|app)\.bundle\.js)\?v=[^" ]+' "$TMP" | head -1 || true)
if [ -n "$CHUNK0_URL" ]; then
  ok "首页存在 main bundle URL"
else
  bad "首页找不到 main bundle URL"
fi
PAGE_COMMIT=$(printf '%s' "$CHUNK0_URL" | sed -n 's/.*@\([0-9a-f]\{7,40\}\)\/js\/\(main\|app\)\.bundle\.js.*/\1/p')
if [ -n "$MANIFEST_COMMIT" ] && [ "$PAGE_COMMIT" = "$MANIFEST_COMMIT" ]; then
  ok "main bundle commit 与 manifest 一致"
else
  bad "main bundle commit 与 manifest 不一致" "页面=${PAGE_COMMIT:-无} manifest=${MANIFEST_COMMIT:-无}"
fi
echo "    CDS_CHECK ${PASS}/${TOTAL}"
[ "$PASS" -eq "$TOTAL" ]
