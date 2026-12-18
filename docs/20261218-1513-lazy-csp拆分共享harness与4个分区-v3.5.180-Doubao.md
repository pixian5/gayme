# lazy-csp 拆成共享 harness + 4 个分区用例（v3.5.180，P2 #13）

> 时间：2026-12-18 15:13–15:20 CST ｜ 版本：3.5.180 ｜ 构建指纹：3.5.180-546ce9ee
> 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`

## 1. 为什么改

- `tests/browser/lazy-csp.e2e.mjs` 已 1,639 行、22 条用例，从 17 路由 SRI/CSP、chunk/剧本重试与看护、加载间隙点击/返回标题/读档、提示条、分支 next、挂死换 URL、对冲、结算清理、焦点交还到重复 `createShell` 去重全挤在一个文件里；改一条用例要翻整份文件，单条失败定位和按主题并行也困难（待办 P2 #13）。
- 按主题拆成共享 harness + 4 个分区用例文件 + 薄入口：
  - `tests/browser/lazy-csp-helpers.mjs`（193 行）：静态服务器、SRI/CSP 准备、CDN 路由回仓库、`launchBrowser`/`openApp`/`withApp` 收尾；导出 `ROUTES`、`engineName`、`withApp`。
  - `tests/browser/lazy-csp-load.e2e.mjs`（424 行，9 条）：17 条玩法路由 SRI+CSP 可懒加载、CSP 负例 ×2、玩法 chunk 503 重试/持续失败/挂住不返回、剧本包 503 重试/持续失败/挂住不返回。
  - `tests/browser/lazy-csp-gap.e2e.mjs`（338 行，6 条）：玩法包未回来时点对白不跳过节点、返回标题不在标题页开浮层、读档回同节点不叠层、迟到的加载提示不弹错界面、加载间隙「玩法准备中…」提示条出现与收起、挂住时返回标题/换节点提示条收走。
  - `tests/browser/lazy-csp-hedge.e2e.mjs`（364 行，4 条）：结果面板退出出口按本次匹配分支 next、挂死超时后同模块换 URL 重新加载、慢提示时刻并行发换 URL 对冲、过期对冲迟到成功放行当前占位。
  - `tests/browser/lazy-csp-gamekit.e2e.mjs`（343 行，3 条）：结算后收说明栏/跳过按钮并停计时器、退出后焦点交还新节点、同 `kind` 重复 `createShell` 先收旧层。
  - `tests/browser/lazy-csp.e2e.mjs`（17 行入口 runner）：按 load → gap → hedge → gamekit 顺序 `import` 四个分区文件，不再放用例本体；旧命令 `node tests/browser/lazy-csp.e2e.mjs`、`BROWSER=firefox node ...` 与 `node --test --test-name-pattern "<片段>" tests/browser/lazy-csp.e2e.mjs` 全部保持可用，也可直接单跑某个分区文件。
- 不改产品逻辑、不改玩法规则/剧本/判定/样式；因按规范“修改源码（含测试脚本）版本号 +0.0.1”，版本从 3.5.179 → **3.5.180**，`js/engine.js` 头注与 `GAME_CHANGELOG` 各补 3.5.180 说明，`GAME_VERSION` 随 bump 同步；bundle 重建后仅 `engine.bundle.js` 因头注/changelog 变化（134,632B / br 42,371B），post/sw/main/title 与之前行为一致。

## 2. 契约与测试同步

- `tests/consistency.test.mjs`：
  - 顶部新增 `LAZY_CSP_FILES` / `LAZY_CSP_SOURCE`，按入口顺序合并读 6 个 lazy-csp 文件；原先 18 处 `readFileSync(new URL("./browser/lazy-csp.e2e.mjs" ...))` 全部改为读合并源码，逐条用例文案与产品契约检查不改口径。
  - 跨内核启动参数门禁的 5 个入口名单中，`lazy-csp.e2e.mjs` 改为 `lazy-csp-helpers.mjs`（`browserLaunchOptions(engineName)` 与 close-guard 收尾搬到了 helper）。
  - 新增第 59 条契约：锁入口按 load/gap/hedge/gamekit 顺序 import、入口无 `test(` 本体、helper 导出 `withApp`/`ROUTES`/`engineName` 且走 `browserLaunchOptions(engineName)` + `closePageQuietly`、4 个文件合计 22 条用例且不复制 harness 定义、`DUPLICATE_SHELL ok` 与 `LAZY_STALE_HEDGE_GATE ok` 未在拆分中丢失。
- 曾尝试给 4 个分区各加 `npm run test:lazy:csp:*` 脚本，`npm test` 立刻被 `tests/static.test.mjs` 第 117 条「持续集成跑的是全部测试套件」判红（`npm run test:lazy:csp:load` 未列进 `.github/workflows/test.yml`）；若补进 CI 会与整包 `test:lazy:csp` 重复跑一遍，故撤回 4 个脚本，`package.json` 测试脚本保持原样，只在 runner 头注说明可直接单跑分区文件。

## 3. 验证结果

- `npm test`：**158/158**（consistency **59 条**：原 58 条 + 第 59 条拆分契约；story-graph 30 条），30.8s；首次加 npm 脚本时曾 157/158（见上），撤回脚本并重建后全绿。
- `lazy-csp` Chromium 全量（入口 runner，22 条）：**22/22、0 fail、171.5s**（`duration_ms` 171,472.94），日志 `/tmp/lazycsp-35180.log`；22 条输出顺序与原文件一致。
- 单条筛选回归：`node --test --test-name-pattern "重复 createShell 要先收掉旧层" tests/browser/lazy-csp.e2e.mjs` → **1/1**（5.2s，`/tmp/lazycsp-35180-single.log`）。
- 直接单跑分区文件：`node tests/browser/lazy-csp-gamekit.e2e.mjs` → **3/3**（31.6s，`/tmp/lazycsp-35180-subfile.log`）。
- `node tools/audit-story-graph.mjs --strict`：**637/637 可达、0 孤儿、979 条边 0 断链**。
- 构建：`python3 tools/bump_version.py 3.5.180` + 补 engine 头注/changelog 后再跑 `python3 tools/build_bundles.py` 自动重算指纹，最终 **`3.5.180-546ce9ee`**（38 个 js/css 文件；index.html 6 处、sw.js 内 `3.5.180-546ce9ee` 17 处）。

## 4. 提交、部署与线上冒烟

- 源码提交 **`70a2145`**（`v3.5.180 lazy-csp 拆成共享 harness 与 4 个分区用例`），已推 `origin` + `gitcode` 双远端 main（`70a2145974a71775bf2345692f4a2e53584ed426`），推送一次成功。
- Instabox 自动部署核对：
  - 15:14:00 CST `/VERSION` 仍是 `3.5.179`（期间 15:14:21、15:14:54 两次空响应，盒子抖动）；
  - 15:15:26 CST `/VERSION` 返回 `3.5.180`（该次 curl 写码超时单算 000，15:16:10 CST 以 200/`3.5.180` 确认）；
  - 15:16:51 CST `/api/health` → `{"ok":true,"service":"gayme-account","version":"3.5.180","time":"2026-12-18T07:16:51.621Z","database":"ok"}`；
  - 15:16:53 CST 首页 200 / 18,715B，`3.5.180-546ce9ee` **6 处**（本地 18,718B，差部署注入的 `gayme-account-api` meta `off`→空）；
  - 15:17:20 CST 线上 `js/engine.bundle.js` 200 / **134,632B** 与本地 `cmp` 一致（含 `3.5.180` 2 处、`GAME_CHANGELOG` 1 条）；
  - 15:17:22 CST 线上 `sw.js` 200 / 18,637B 与本地 `cmp` 一致；15:17:24 CST 线上 `js/post.bundle.js` 200 / 184,942B 与本地 `cmp` 一致。
- 线上 `fast` 冒烟（`/tmp/online-fast-35180.log`，默认 `PLAY_RETRIES=2`，15:17–15:19 CST）：**首跑通过、0 次重开**——**205 步 / 66.9s / 玩法 跳过 0 完成 0 兜底 2 快通 37 / 选项 12 回信 0 / 浮层节点 39 / chunk失败 0 重试 0 / 剧本加载 1 次（失败 0 超时 0，脚本超时 0）/ 标题加载 1 次（失败 0 超时 0）/ 控制台错误 0 / 等加载 2 拍（2 段：`d1_night_stars` 1 拍/0.2s，`d5_palette` 1 拍/0.2s）→ `shiyu_normal`**；快通兜底浮层 `echo-layer`、`dream-layer`；`# pass 1`。与 v3.5.179 `fast` 206 步/62.9s 的差异属运行间波动，落点一致。
- 本轮未跑线上全量 11 画像（版本仅头注/版本号变化，`fast` 冒烟已确认部署包可用；全量回归仍看 P0 待办）。

## 5. 文档同步

- 新增 `docs/20261218-1513-lazy-csp拆分共享harness与4个分区-v3.5.180-Doubao.md`、`docs/20261218-1513-当前开发进度-Doubao.md`、`docs/20261218-1513-下一步待实现-Doubao.md`；README 顶部当前版本行更新、旧当前改为上一版本 v3.5.179，【当前开发进度】追加 v3.5.180 段，【下一步待实现】当前块更新并保留旧块为上一状态；`docs/HANDOFF.md` 更新时间/版本/§1 顶部 bullet 更新；`文档索引.md` 追加 1513 三行；`经验/工程避坑经验.md` 追加「拆 e2e 别顺手加 npm test:* 脚本，CI 门禁会红（v3.5.180）」；外部 `/home/user/handoff/男.md` 与巡检日志回填部署/冒烟事实（见后续提交）。