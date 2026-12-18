/* SRI + CSP / 懒加载 / 玩法规程回归入口（v3.5.180 拆分）
   - 原 1,639 行单文件按区块拆成共享 harness + 4 个用例文件，共 22 条用例，顺序不变；
     · lazy-csp-load.e2e.mjs：17 路由 SRI/CSP + 玩法 chunk / 剧本包重试与看护（9 条）
     · lazy-csp-gap.e2e.mjs：玩法包未回来时的间隙点击 / 返回标题 / 读档 / 提示条（6 条）
     · lazy-csp-hedge.e2e.mjs：结果面板分支 next / 挂死换 URL 重来 / 慢提示对冲（4 条）
     · lazy-csp-gamekit.e2e.mjs：结算清理 / 焦点交还 / 重复 createShell 去重（3 条）
   - 运行方式不变：
       PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/lazy-csp.e2e.mjs
       BROWSER=firefox node tests/browser/lazy-csp.e2e.mjs
       node --test --test-name-pattern "<片段>" tests/browser/lazy-csp.e2e.mjs
   - 也可直接跑某个分区文件（例如 node tests/browser/lazy-csp-gamekit.e2e.mjs）。
*/
import "./lazy-csp-load.e2e.mjs";
import "./lazy-csp-gap.e2e.mjs";
import "./lazy-csp-hedge.e2e.mjs";
import "./lazy-csp-gamekit.e2e.mjs";
