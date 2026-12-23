#!/usr/bin/env bash
set -euo pipefail
# v3.5.211：托管 CI 已下线（改成只在本机/云电脑跑），这里是本地「全量测试」单入口。
# 注意：这里不调用 test:all 自己（会递归）；新增 test:* 脚本后要同步加进来，
# tests/static.test.mjs 的 v3.4.56 契约会逐条核对。
cd "$(dirname "$0")/.."

fail=0
run() {
  echo "== $*"
  if ! "$@"; then fail=$((fail+1)); fi
}
run npm test
run npm run test:soak-gate
run npm run test:syntax
run npm run test:e2e
run npm run test:e2e:firefox
run npm run test:graph
run npm run test:graph:firefox
run npm run test:mobile
run npm run test:play
run npm run test:trueend
run npm run test:overflow
run npm run test:defects
# v3.5.216：637 节点全量渲染巡逻（正向 2 档视口 + 负向自检），约 100s
run npm run test:render-sweep
# v3.5.315：正文末行门禁（CLIP/ORPHAN/BOX），两档各约 2 分钟
run npm run test:tail
run npm run test:persistence
run npm run test:offline
run npm run test:settings
run npm run test:perf
run npm run test:account
run npm run test:cloud:multiprocess
run npm run test:account:e2e
run npm run test:cloud
run npm run test:cloud:slots
run npm run test:cloud:large
run npm run test:cloud:timeout
run npm run test:offline:sw
run npm run test:lazy:csp
run npm run test:lazy:csp:firefox
run npm run test:title-prefetch
run npm run test:title-prefetch:firefox
run npm run test:pwa-install
run npm run test:a11y
run npm run test:perf-budget
run npm run test:afterword
run npm run test:senior
run npm run test:xiazhi
run npm run test:conditional
run npm run test:verify-release
run bash tools/test_box_cron_deploy.sh
run bash tools/test_nginx_patch.sh

if [ "$fail" -gt 0 ]; then echo "全量测试失败：$fail 项"; exit 1; fi
echo "全量测试全部通过"
