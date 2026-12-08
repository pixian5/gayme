#!/usr/bin/env bash
# v3.4.94 发版前 19 组回归（本地/盒子通用）
# 运行前提：当前工作区是「相对构建」（ASSET_BASE='' 构建），否则 17 组旧浏览器用例会直接请求线上 CDN。
# 浏览器内核：默认用 /home/user/.cache/ms-playwright；盒子或其它机器可先导出 PLAYWRIGHT_BROWSERS_PATH。
set -u
# 本机全局 env 指向 /opt/vm/preinstall，但 1.64 需要的 chromium_headless_shell-1248 在用户缓存里；
# 只要用户缓存存在就优先使用，避免继承错路径导致 17 组浏览器用例全部 hookFailed。
if [ -d /home/user/.cache/ms-playwright ]; then
  export PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright
else
  export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/home/user/.cache/ms-playwright}"
fi

OUT_DIR="${TMPDIR:-/tmp}/gayme-regression-3.4.94"
mkdir -p "$OUT_DIR"

run() {
  local name="$1"; shift
  echo "=== $name ==="
  "$@" >"$OUT_DIR/$name.log" 2>&1
  local ec=$?
  echo "$name exit=$ec"
  tail -6 "$OUT_DIR/$name.log"
  return $ec
}

fail=0
run npm-test npm test || fail=1
run syntax npm run test:syntax || fail=1
run e2e npm run test:e2e || fail=1
run e2e-firefox npm run test:e2e:firefox || fail=1
run graph npm run test:graph || fail=1
run graph-firefox npm run test:graph:firefox || fail=1
run mobile npm run test:mobile || fail=1
run overflow npm run test:overflow || fail=1
run defects npm run test:defects || fail=1
run persistence npm run test:persistence || fail=1
run offline npm run test:offline || fail=1
run offline-sw npm run test:offline:sw || fail=1
run lazy-csp npm run test:lazy:csp || fail=1
# Firefox 版 lazy-csp 已入 CI firefox job；本地需要时单独跑 npm run test:lazy:csp:firefox。
run settings npm run test:settings || fail=1
run perf npm run test:perf || fail=1
run account npm run test:account || fail=1
run account-e2e npm run test:account:e2e || fail=1
run cloud npm run test:cloud || fail=1
run play npm run test:play || fail=1

echo "-----"
echo "19 组回归完成：失败组数 $fail；日志 $OUT_DIR"
echo "TOTAL_FAIL=$fail"
exit $fail
