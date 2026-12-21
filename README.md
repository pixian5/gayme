# 樱时信笺 · Sakura Letters

> 一款以「写信 / 回信」为核心交互的 HTML5 视觉小说：校园群像 + 时间循环 + 多结局。
> 在樱海学园的樱花季里，帮助三位女主角走出各自的困境，并最终写下自己。

- 当前版本：**v3.5.186**（内部技术测试版；**线上 v3.5.185 自检首次全绿 + 取数容错提到 4 次**，2026-12-20 17:34）。构建指纹 `3.5.186-b0105b0a`；测试 **160/160**。
- 上一版本 **v3.5.185**（内部技术测试版；**发版自检区分「入口抖动」与「目录泄露」**，2026-12-20 16:37）。构建指纹 `3.5.185-0121c7f3`；测试 **160/160**。
- 上一版本 **v3.5.184**（内部技术测试版；**发版自检 404 检查时长收口 + 线上 v3.5.183 逐字节核对 5/5**，2026-12-20 15:50）。构建指纹 `3.5.184-48e0ab60`；测试 **160/160**。
- 上一版本 **v3.5.183**（内部技术测试版；**发版自检补「产物逐字节核对」+ 入口层 000 重试**，2026-12-20 14:35）。构建指纹 `3.5.183-07ab9cdf`；测试 **160/160**。
- 上一版本 **v3.5.182**（内部技术测试版；**索引契约扩到 `经验/`：补齐 3 篇漏收经验文件（16/16 收录）**，2026-12-20 11:26）。构建指纹 `3.5.182-defb1b02`；测试 **159/159**。
- 上一版本 v3.5.181（内部技术测试版；**`docs/` 文档必须进 [文档索引.md](文档索引.md)：补齐 10 篇历史漏收 + 第 60 条索引一致性契约**，2026-12-20 02:46）。构建指纹 `3.5.181-c58b7df1`；测试 **159/159**。上一版本 v3.5.180 见 [CHANGELOG 与 docs](文档索引.md)。
- 上一版本 v3.5.180（内部技术测试版；**`lazy-csp.e2e.mjs` 拆成共享 harness + 4 个分区用例文件**（`lazy-csp-helpers.mjs` 193 行 + load/gap/hedge/gamekit 共 22 条 + 17 行入口 runner，P2 #13），新增第 59 条契约；线上全量 11 画像 11/11、3,969 步、0 报错）。
- 上一版本 v3.5.179（内部技术测试版；**同一 kind 的玩法浮层还挂着时，重复 `createShell` 先收掉旧层再建新层（P2 #12）**——原来每次 `createShell` 直接建新层不查同 kind 旧层，上游重复调用或旧层异常未清理时会叠出两个同 id 的 `.game-layer`：旧层 60s 停留提醒 / 180s 自动跳过 / 读快通计时器仍在跑、说明栏还挂着、生命周期多登记一份。现 `createShell` 开头先查 ``document.getElementById(`${kind}-layer`)`` 且带 `.game-layer` 类：打一条 `console.warn` 并优先调用旧层挂载的幂等 cleanup（`stale.__gkCleanup()`：停计时器、移说明栏、移除 layer、注销生命周期），无属性则 `stale.remove()` 兜底，再建新层；`cleanup()` 定义后加 `layer.__gkCleanup = cleanup;`，旧层迟到 `finish()`/`cleanup()` 因 `cleaned` 守卫无效；正常路径上游不重复调用、行为不变。lazy-csp 新增第 22 条 `DUPLICATE_SHELL`（重复后仅剩 1 层、旧层 disconnected、activeCount=1、说明栏 1 个属新层、旧层迟到调用无效、新层 cleanup 全归零）+ consistency 第 58 条；反证关守卫重建单跑新用例报 `AssertionError expected 1 / actual 2`；`npm test` **157/157**（consistency **58 条**）、lazy-csp Chromium **22/22**（165.6s）、audit 637/637 + 979 边 0 断链；指纹 `3.5.179-7047c96c`，post br **44,595B** / raw **184,942B**（+41B/+258B），engine br **42,239B** / raw **134,170B**（+336B/+708B，仅头注+changelog）；玩法规则、剧本、判定与样式零改动；**已部署并核对**：`89473d9` 推 origin + gitcode 一次成功，13:15:10 CST `/VERSION=3.5.179`、13:15:18 CST health `version=3.5.179`/`database=ok`、13:15:19 CST 首页 200/18,715B `3.5.179-7047c96c` 6 处、线上 post 184,942B / engine 134,170B / sw 18,637B / gamekit.js 23,582B 与本地 `cmp` 一致；线上 `fast` 冒烟第 1 次 `page.goto` `net::ERR_TIMED_OUT` 自动重开 1 次后通过 206 步/62.9s/浮层 42/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`（等加载 1 拍 `d1_night_stars` 0.2s）；**线上全量 11 画像回归 11/11 通过**（2026-12-18 14:58 CST 验证轮：首轮 9/11 + `sunan` / `xiazhi_rev` 单画像补跑各 1/1，**3,820 步 / 0 控制台错误 / 0 报错**，落点与 v3.5.178 一致；全轮入口失败 9/20 次约 45%，`/VERSION` 探活 9 次仅 3 次 200、6 次 8–10s 超时，维持收窄到 Instabox 盒子 / 隧道入口层）。）
- 上一版本 v3.5.178（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-18 13:02，3,891 步 / 0 报错）；**构建脚本单跑自动重算资源指纹**——单独运行 `tools/build_bundles.py`（不改版本号、只重建）会把 `index.html` / `sw.js` 的 `?v=<版本>-<8位指纹>` 重置为裸版本号，发布后可能命中 immutable 旧缓存（v3.5.177 反证重建时已踩到，只能手工补跑 `bump_version.py` 恢复）；现 `tools/asset_fingerprint.py` 拆出 `apply_fingerprint()` 并新增 `--apply-only`（只重算指纹不重建），`tools/build_bundles.py` 结尾（`gen_sri.mjs` 与清理旧包之后）在未设置 `GAYME_SKIP_FINGERPRINT` 时自动调用它；`bump_version.py` 发起的构建带 `GAYME_SKIP_FINGERPRINT=1`，由 bump 结尾统一算一次，指纹口径与顺序不变；`tests/consistency.test.mjs` 新增第 57 条契约；探针：无改动直跑保持 `3.5.178-56f03748`、临时改 `css/style.css` 后直跑自动变 `3.5.178-77ea0dc0`、还原后回到 `56f03748`，复跑 `bump_version.py 3.5.178` 只 1 次构建 + 1 次指纹；`npm test` **156/156**（consistency 57 条）、lazy-csp Chromium **21/21**（163.97s）、audit 637/637 + 979 边 0 断链；`57a87f8` 推 origin + gitcode，11:27:17 CST `/VERSION=3.5.178`、health `version=3.5.178`/`database=ok`、首页 6 处指纹、线上 engine/sw 与本地逐字节一致；线上 `fast` 冒烟第 1 次 `page.goto` `ERR_TIMED_OUT` 自动重开 1 次后通过 202 步/60.1s/0 报错 → `shiyu_normal`；玩法规则、剧本、判定与样式零改动；指纹 `3.5.178-56f03748`。）
- 上一版本 v3.5.177（内部技术测试版；**玩法浮层退出后焦点交还新节点**——结果面板「继续」/未结算「跳过这个玩法」/Esc 关掉浮层时，原焦点按钮随 `cleanup()` 被移除、`activeElement` 落回 body，读屏听不到下一个节点正文、键盘焦点也丢了；现 `gamekit.exitNode` 跳完新节点后经宿主 `focusNodeContent` 补位（只在焦点确实悬空时接管，不抢顶栏等其它控件）：对白/信件/结局节点立即落到 `#dialog-text`（`tabindex=0`、`aria-live=polite`，打字机结束撤 `aria-busy` 后随焦点朗读，空格/回车照旧推进）；选项/下一场玩法层先等它们自己的 rAF 落焦点，仍悬空再在 `#choices`/`.game-layer`/`.mg-overlay` 找首个可见可操作元素兜底；lazy-csp 新增第 21 条 `FOCUS_RESTORE` 用例与 consistency 第 56 条契约，`npm test` 155/155、lazy-csp 21/21，反证去掉调用即报 `<BODY id="">`；指纹 `3.5.177-92490c7d`。）
- 上一版本 v3.5.176（内部技术测试版；**试玩全量验收按画像自动重开入口类失败**——线上 Instabox 盒子 / 隧道入口层间歇不可用时，11 画像一轮常有一半卡在 `page.goto` 60s 超时（07:16 验证轮首轮 4/11 + 7 个 `net::ERR_TIMED_OUT`），只能人工逐画像复跑。现 `tests/browser/playtest.e2e.mjs` 把 `page.goto` 与引擎就绪两步失败标 `e.navFailure`，原单次执行改名 `runOnce`、外层 `runOne` 只对 `navFailure` 整画像重开（默认最多 2 次，`PLAY_RETRIES` 可调、0 关闭），进页后的卡住 / 控制台报错 / 断言失败照旧立刻判红；每次重开打印 `[play] 重试 <画像>：第 N 次没打开页面（原因）→ 第 N+1/M 次尝试`，跑完汇总 `[play] 逐画像重试：…`；整条用例上限统一 m30（1800s）给重开留时间，页面内等待与断言不变。新增 consistency 第 55 条契约；`npm test` **154/154**（consistency 55 条、story-graph 30 条）、audit 637/637 + 979 边 0 断链；反证 `PLAY_BASE_URL=http://127.0.0.1:9/ PLAY_RETRIES=1 PERSONA=fast` 恰 2 次尝试后打印重试行与汇总并 `# fail 1`；本机 `fast` 整局 202 步/66.5s/浮层 39/chunk失败 0 重试 0/0 报错 → `shiyu_normal`（无重开时日志与旧版一致）；指纹 `3.5.176-e12a4ab5`，main br 2,422B、title br 3,829B、post br 44,517B（未变）、engine br 41,345B（+257B 仅头注/changelog）、story br 94,974B；产品玩法、剧本与判定零改动；已推双远端（`9c6890e`），09:03:10 CST `/VERSION=3.5.176`，09:03:14 CST health `version=3.5.176`/`database=ok`，09:05:20 CST 首页 `?v=3.5.176-e12a4ab5`，09:05:22 线上 `engine.bundle.js` 含 `3.5.176`，09:05:24 `post.bundle.js` 200（184,639B）；线上全量 11 画像（默认重开 2 次，634.0s）：10/11 单轮完成 0 报错，4 个画像被自动重开（`loop`/`shiyu_bad`/`sunan` 各 1 次后通过，`explore` 重开 2 次用尽仍入口超时并在汇总行如实报出））
- 上一版本 v3.5.175（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-18 07:16，3,985 步 / 0 报错）；**玩法结果面板补读屏语义**——v3.5.172 起玩法 `finish()` 结算后焦点落到「继续」按钮，但 `js/gamekit.js` 的 `showReading()` 结果面板只是无中文档语义的 div/button，读屏只念「继续 按钮」，刚结算出的标题与说明听不到。评估后不挂 `role="status"`/`aria-live`（动态插入的实时区初始内容常不播报，且会与焦点朗读重复），也不在已有 `role="dialog"` 的玩法层里嵌套 dialog；现给结果面板 `role="group"` + `aria-labelledby`（标题 id）+ `aria-describedby`（正文 id），标题/正文由递增 `readingSerial` 发唯一 id（类名与样式不变），「继续」按钮 `aria-describedby` 同时指向标题与正文 id，焦点落上即把本次结算文案一起念出。lazy-csp 第 20 条 `SETTLED_CLEANUP` 扩 `a11y` 快照 + 新增 10 条断言（构建前旧包首跑即 `role=''` not ok 反证），新增 consistency 第 54 条契约；`npm test` **153/153**（consistency 54 条、story-graph 30 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `fast` 整局（`/tmp/local-fast-35175.log`）205 步/65.0s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`（等加载 2 拍：`d1_night_stars` 1 拍/0.2s，`d5_palette` 1 拍/0.2s）；指纹 `3.5.175-7bb09635`，main br 2,422B、title br 3,829B、post br 44,517B（+52B）、engine br 41,088B（+175B 仅头注/changelog）、story br 94,974B；产品玩法、剧本与判定零改动；已推双远端（`d3d4aca`），05:12:15 CST 部署核对 `/VERSION=3.5.175`，05:13:15 CST health `version=3.5.175`/`database=ok`，首页 `?v=3.5.175-7bb09635`，线上 `post.bundle.js` 200 含 `setAttribute("role","group")`、`engine.bundle.js` 200 含 `3.5.175`；线上 `fast` 整局冒烟第 1 次通过：205 步/64.0s/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，等加载 3 拍（3 段：`d1_night_stars`、`d5_palette`、`d4_shadow` 各 1 拍/0.2s）；未跑线上全量 11 画像）
- 上一版本 v3.5.174（内部技术测试版；**试玩页面导航与引擎就绪等待上限收进 `PAGE_TIMEOUT`**——`playtest.e2e.mjs` 的 `page.goto` 60000 与引擎就绪 `waitForFunction` 30000 原来直接写在调用处，线上盒子抖动想单独调 goto 得翻调用处、也容易与 `TEST_TIMEOUT` 用例上限混改；现收进 `tests/browser/test-timeouts.mjs` 的 `PAGE_TIMEOUT = { goto: 60_000, engineReady: 30_000 }`，数值不变，`consistency` 第 50 条改走常量 + 新增第 53 条锁导出/导入/引用并禁止写回硬编码；`npm test` **152/152**（consistency 53 条）；本机 `fast` 整局 205 步/59.2s/0 报错；指纹 `3.5.174-5315b532`，engine br 40,913B（+126B，仅头注/changelog）；仅改测试脚本与头注/changelog，玩法与剧情零改动；已部署并核对（03:03:09 CST `/VERSION=3.5.174`、health `version=3.5.174`/`database=ok`、首页 `?v=3.5.174-5315b532`、post 03:04:45 CST 200、线上 engine bundle 含 `3.5.174`），线上用新 playtest 跑 `fast` 冒烟：第 1 次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，第 2 次通过——208 步/61.9s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，输出 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`）
- 上一版本 v3.5.173（内部技术测试版；**试玩等加载诊断按节点记拍数与真实耗时**——v3.5.172 线上验收遇盒子抖动时日志只报「等加载 792 拍」，看不出卡在哪个节点、几段等待、真实等了多久。现 `tests/browser/playtest.e2e.mjs` 的 `stats` 新增等加载账本 `loadingByNode` / `loadingOrder` / `loadingMsByNode` / `loadingRuns`，`closeLoadingRun()` 在换节点、pending 清空、结局、卡死、超时收尾时结算真实毫秒；`[play]` 行输出 `等加载 N 拍（M 段：node A 拍/Xs，…）`，等满 50s 预算落进卡死判定时打印「卡住时的等加载：node/waited/ticks/pending」。新增 consistency 第 52 条（并更新第 50 条适配 `closeLoadingRun`）。`npm test` **151/151**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步 / 59.3s / 浮层 85 / 0 报错；指纹 `3.5.173-a1a4d42f`，engine br 40,787B（+115B，仅头注与 changelog）；已部署并核对（01:06:49 CST `/VERSION=3.5.173`、health ok、首页 `?v=3.5.173-a1a4d42f`、post 200），线上 `fast` 冒烟通过（首次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，重试 205 步/63.7s/0 报错 → `shiyu_normal`），新格式线上可见 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`；玩法与剧情不变、产品玩法代码零改动）
- 上一版本 v3.5.172（内部技术测试版；**玩法结算后收走「跳过这个玩法」并停掉自动跳过计时器**——`js/gamekit.js` 的 `createShell.finish()` 结果面板出现后，原说明栏（含 `.gh-skip`「跳过这个玩法」）仍挂在 DOM 上，60 秒 `nudgeTimer`（高亮并提示去跳过）、180 秒 `autoSkipTimer`（「已自动跳过这个玩法」直接关结果面板跳走）与快通 `fastCancel` 都没停；读结果时会被误导甚至 3 分钟后被送走。现 `finish()` 立即 `clearTimeout(nudgeTimer)` / `clearTimeout(autoSkipTimer)` / `fastCancel?.()`，`helpBar?.remove(); helpBar = null`（`helpBar` 改 `let`），并在 `showReading` 后把焦点移到 `.${prefix}-reading-close`「继续」；入场 rAF 焦点加 `!resultSettled` 守卫避免同帧结算被抢回。Esc 仍按 v3.5.168 的 `exitNode()`（结算过按 `resultNext`）退出。新增 `__GAME_KIT_TIMEOUTS__ = { nudge, autoSkip }` 仅供 e2e 缩短 60s/180s。lazy-csp 第 16 条更新（结算后无说明栏/跳过）、新增第 20 条 `SETTLED_CLEANUP`（未结算 250ms 亮 `gh-nudge`、~700ms 自动跳过；结算后等 1.3s 结果仍在/无说明栏/焦点在继续，点继续按 `d2_evening` 分支）+ consistency 第 51 条；反证撤回 3.5.171 版 gamekit 第 20 条即 `not ok`。`npm test` **150/150**（consistency 51 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步 / 59.0s / 浮层 85 / 0 报错。指纹 `3.5.172-6c2176ba`；已部署并核对（15:27:09 CST `/VERSION=3.5.172`、health ok、首页 `?v=3.5.172-6c2176ba`、post 200 含 `__GAME_KIT_TIMEOUTS__`）；线上验收遇 Instabox 隧道/盒子抖动（`/VERSION` 偶发无响应、恢复后 2.8–4.1s），两轮全量各有 2 个画像 `ERR_TUNNEL_CONNECTION_FAILED`，第 2 轮跑通的 8 个画像全绿、定向复跑 `reverse`/`careful`/`sunan_web` **3/3 清白通过**，合并覆盖 **11/11 在 v3.5.172 上 0 报错到达结局**（3,881 步、全画像 chunk失败 0 重试 0）；玩法与剧情不变）
- 上一版本 v3.5.171（内部技术测试版；**过期对冲迟到成功要兑现当前闸门放行当前占位**——v3.5.170 首版的写法是每个占位各自建 `hedgePromise`，`hedgeModule` 成功时只喊自己那个占位的 `hedgeResolve`；当上一节点超时作废后发出的旧对冲在新节点占位（`d3_tarot`）就位之后才成功：旧占位早已 `settled` 不理，新占位还等着自己那轮 `loadModule` 的永挂 Promise —— 模块明明已 `loaded` + 注册、`pending=[]`，界面却被占位收着（`dialog hidden`）、浮层不开、节点卡住（v3.5.170 线上全量 `lazy` 实测 784 步/163.9s 卡 `d3_tarot`）。现 `js/games/lazy-loader.js` 的 `loadModule(name)` 每轮载入建共享闸门 `token.releaseGate`，返回 `Promise.race([Promise.all([ensureGamesCss(), importModule(name, token)]).then(() => true), gate])`；`hedgeModule` 成功时取**当前**令牌兑现闸门（放行所有等待这一轮载入的调用方）再换缓存项；占位 handler 回到直接 `loadModule(moduleName).then(...)`，不再自建对冲 Promise。另修 harness 误报：`tests/browser/playtest.e2e.mjs` 的等加载 50 秒预算改为按节点重置（`loadingSince` + `loadingNode`）——两个同模块玩法节点背靠背超时（`d2_dreamweave → d3_tarot`）时 `pending` 一刻不空，原预算被第一段 45 秒吃掉大半，第二段才等 5 秒就落进卡死判定（v3.5.170 线上全量 `sunan` 实测 573 步/113.5s「卡在 d3_tarot」为误报）。新增 lazy-csp 第 19 条（扣住旧占位发出的第一条对冲、新占位就位后放行 → 当前占位 50ms 内开出 `#collage-layer`、`failures` 仍 1、`hedged={total:2,succeeded:1,byModule:{direct:2}}`）+ consistency 第 49 条更新 + 第 50 条；反证撤 lazy-loader 回 3.5.170 首版第 19 条即 `not ok`。`npm test` **149/149**、lazy-csp **19/19**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步/54.9s/浮层 85/0 报错。指纹 `3.5.171-c9bf7185`；已部署并核对（10:57:13 CST），**线上全量 11 画像 11/11**（3,977 步 / 440.2s / 0 报错 / 0 没跑完；`lazy` 368 步/65.2s → `shiyu_normal`、`sunan` 369 步/60.0s → `sunian_bad`）；玩法与剧情不变）
- 上一版本 v3.5.170（内部技术测试版；**慢提示时并行发换 URL 的对冲请求，别干等 45 秒跳过整段玩法**——3.5.169 解决了挂一次连累整个模块，但当次那段玩法仍会丢（3.5.168 线上全量首次跑的 `sunan_web` 就是 `nature.js` 挂 >45s 被跳过）；线上只读探针显示 SW 接管页面约在导航后 4–6 秒（接管后预缓存 23 条完整、chunk 走缓存秒开），开局前几秒的玩法节点走直连网络，托管抖动直接打到玩家身上。现 `js/games/lazy-loader.js` 新增 `hedged` / `hedgeSeq` / `hedgeModule(name)`：慢提示（默认 8 秒）回调里若节点未换走、未对冲过、未加载，就并行发一条换 URL 的 `retry=N` 请求（序号 = 作废基数 + 重试档数 + 对冲序号，首个即 `retry=4`，不与 `retry=1/2` 撞键），占位等待改 `Promise.race([loadModule(moduleName), hedgePromise])`——对冲先回来就照常开层、看护收手、不记失败；对冲成功把缓存项换成已兑现并作废旧令牌；对冲失败静默，原请求与 45 秒看护链照旧。`__GAME_LAZY__.hedged` 记 `total/succeeded/byModule`。新增 lazy-csp 第 18 条（首条请求挂住 → 300ms 慢提示发对冲 → 700ms 左右开出 `#spectrum-layer`、`failures=0`、`hedged={total:1,succeeded:1}`）+ 第 17 条适配对冲（路由把对冲也挂住、只放行作废后的 `retry=1`）+ consistency 第 49 条；反证撤 lazy-loader 改动第 18 条即挂。`npm test` **148/148**、lazy-csp **18/18**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步/56.3s/浮层 85/0 报错。指纹 `3.5.170-16f6a4e9`；玩法与剧情不变；**10:18:13 CST 部署后线上全量 9/11：`lazy` 卡 `d3_tarot` 为过期对冲缺陷、`sunan` 卡 `d3_tarot` 为 harness 等加载预算误报，均于 v3.5.171 修复**）
- 上一版本 v3.5.169（内部技术测试版；**一个玩法包挂死一次，不再让整个模块报废一整局**——v3.5.168 线上全量首次跑时 `sunan_web` 的 `nature.js` 挂住 >45s，看护链按设计跳过 `constellation` 让玩家继续，但那条 `import` 既不 resolve 也不 reject，`loadPromises` 里永远留着它：之后再进同模块玩法节点（星图 / 风筝 / 萤火……）拿到的仍是这条永挂 Promise，只能再等 45 秒再被跳过；同 URL 再 `import()` 也只会并回模块表里那条挂住的旧请求。现 `js/games/lazy-loader.js` 超时跳过时作废这次载入（`invalidateHungModule`，且必须早于 `skipBrokenNode`）：旧重试循环令牌 `cancelled` 停手、摘掉 `loadPromises` 缓存项（`loadModule` 的 catch 加身份守卫只清自己那条）、`hungRetries[name]+1`，下次用 `retry=N` 换 URL 重发；`__GAME_LAZY__.hungRetries` 可查。正常首次载入 URL 与此前一致。新增 lazy-csp 第 17 条（`direct.js` 首条请求永不返回 → 跳过 `d3_spectrum` → 进 `d4_shiyu_collage` 应换 `retry=1` URL 重新载入并开出 `#collage-layer`，`failures` 仍 1）+ consistency 第 48 条；反证：撤 lazy-loader 改动即挂。`npm test` **147/147**、lazy-csp **17/17**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步/56.2s/浮层 85/0 报错。指纹 `3.5.169-c5585139`；已部署并核对（09:27 CST），**线上全量 11 画像 11/11**（3,869 步 / 507.8s / 0 报错 / 0 没跑完）；玩法与剧情不变）
- 上一版本 v3.5.168（内部技术测试版；**结果面板上按 Esc 会丢掉刚匹配到的分支 next**——`createShell` 的 `finish()` 把结果面板挂进浮层后，面板开着时 `cleaned` 仍是 false：layer 的 Esc keydown、还挂着的「跳过这个玩法」、180s 自动兜底定时器都能触发，原来一律 `jumpNext(nodeId, undefined)` 走节点默认 next，把 `matched.next` 的分支覆盖丢了（剧本里有 18 处分支 next 与节点默认 next 不同，玩法侧如 `d4_puzzle` / `d5_perfume` / `d7_echoloc` / `d15_flag` / `afterword_proofread` 的成功·失败分支）。现 `js/gamekit.js` 新增 `resultSettled` / `resultNext` 与统一出口 `exitNode()`（结算过按 `resultNext`，没结算按默认 next），五处出口（跳过 / 已读快通 / 自动兜底 / Esc / 结果面板「继续」）同一口径。新增 lazy-csp 第 16 条用例（Esc / 继续 / 结算后点跳过都落到匹配分支 `d2_evening`，未结算 Esc 仍走默认 `d1_night_home`）+ consistency 第 47 条；反证：撤 gamekit 改动新用例报实际 `d1_night_home`。`npm test` **146/146**、lazy-csp **16/16**、audit 637/637 + 979 边 0 断链、本机 `lazy` 372 步/54.5s/85 浮层/0 报错。指纹 `3.5.168-193726e3`；已部署并核对（08:24 CST），**线上全量复跑 11 画像 11/11**（4,005 步 / 456.7s / 0 报错 / 0 没跑完；第一次全量 `sunan_web` 偶遇 `nature.js` 挂住 >45s，产品按设计跳过并跑完，单跑复验通过）；玩法与剧情不变）
- 上一版本 v3.5.167（内部技术测试版；**玩法包慢时，加载间隙只剩空屏**——3.5.162 为了不让玩家把玩法节点点过去，占位期把对话框藏了；可玩法包没回来的那几秒（弱网 / 连接半死）屏幕上是纯空白：没有对白、没有浮层、没有任何文字，直到 8 秒慢提示才有「玩法资源正在加载…」一句，玩家分不清在等还是卡死。现 `js/games/lazy-loader.js` 占位超过 300ms 就往 `#game` 挂一条「玩法准备中…」提示条（`role=status`、`pointer-events:none`、不设 class 以免被 `hasActiveInteractionLayer` 当成互动层）：包回来 / 超时 / 失败收尾即收；返回标题、读档换节点、重开由 200ms 看门狗按 `nodeChangedSince` 收走。新增 lazy-csp 两条回归用例（出现与收起；挂住后换节点跟着收走）+ consistency 第 46 条；反证：撤修复新用例即挂。`npm test` **145/145**、lazy-csp **15/15**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步/61.1s/85 浮层/0 报错。指纹 `3.5.167-b9eda53c`；已部署并核对（07:30 CST），**线上全量 11 画像 11/11**（3,780 步 / 555.9s / 0 报错 / 0 没跑完）；玩法与剧情不变）
- 上一版本 v3.5.166（内部技术测试版；**返回标题或读档换节点后，8 秒加载提示还会弹在标题页上**——3.5.152 的 `slowTimer` 只看 `settled`，玩家进了玩法节点等不到包、返回标题（`currentNode=null`）或读档换到别的节点后，`WATCHDOG.slow` 到点照样弹「玩法资源正在加载，网络慢时会多等一会儿」（探针实测标题页 `inGame=false` 时仍收到）。现 `slowTimer` 也走 `nodeChangedSince(nodeId, entrySeq)`（`currentNode` + `nodeEnterSeq` 两道判定），节点已换走就闭嘴；`giveUpTimer` 原本已有同样守卫。新增 lazy-csp 回归用例「玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上」（反证：撤修复即报标题页收到该提示）+ consistency 第 45 条。`npm test` **144/144**、lazy-csp **13/13**、audit 637/637 + 979 边 0 断链、本机 `lazy` 367 步/60.0s/85 浮层/0 报错。指纹 `3.5.166-5c921538`；已部署并核对，**线上全量 11 画像 11/11**（3,801 步 / 552.3s / 0 报错）；玩法与剧情不变）
- 上一版本 v3.5.165（内部技术测试版；**玩法包没回来时读档到同一节点，会叠出两个浮层**——3.5.162/163 的 `nodeChangedSince` 只比 `state.currentNode`，读档 `restoring` 回同一节点时 `currentNode` 当然还是它：上一次占位以为「没换走」照常开层，新一次进入也开一次（实测 `d2_dreamweave` 上叠出两个 `dreamweave-layer`）。现 `js/engine.js` 的 `state` 新增 `nodeEnterSeq`，`gotoNode()` 每真进一次节点（含 restoring）+1；占位 handler 进入时记下 `entrySeq`，`nodeChangedSince(nodeId, entrySeq)` 先比 `currentNode` 再比 `nodeEnterSeq`，对不上同样算「已换走」（只记 `staleOpens`、不动界面）。新增 lazy-csp 回归用例「玩法包没回来时读档到同一节点不能叠出两个浮层」（反证：撤修复即报实际 `["dreamweave-layer","dreamweave-layer"]`）+ consistency 第 44 条。`npm test` **143/143**、lazy-csp **12/12**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步/58.1s/85 浮层/0 报错。指纹 `3.5.165-58f41fb0`；已部署并核对，**线上全量 11 画像 11/11**（3,877 步 / 503.8s / 0 报错）；玩法与剧情不变）
- 上一版本 v3.5.164（内部技术测试版；**试玩回归一条画像失败不再吞掉后面整批、也不吊住进程**——3.5.163 线上全量里 `careful` 在 `page.goto` 等 `load` 上偶发 30 秒超时 → `Promise.all` 立刻 reject → 抛错跳过 `browser.close()` → node 吊到外层 `timeout 1200` 才被杀，后面的 `sunan` / `sunan_web` / `xiazhi_rev` 根本没跑。现每批 `Promise.allSettled` 把失败收进 `batchFailures`、其余批次照跑；`browser.close()` 进 `finally`；结尾统一断言；`goto` 改等 `domcontentloaded`（60s）、引擎就绪等待 15s→30s。新增 consistency 第 43 条；反证：旧脚本连不上端口吊到 `timeout 45`（exit 124），新脚本 4.0s 收尾。`npm test` **142/142**、audit 637/637 + 979 边 0 断链；已部署并核对（`/VERSION=3.5.164`、health `database=ok`、首页 `?v=3.5.164-fbe65540`），**线上全量 11 画像 11/11**（3,789 步 / 564.3s / 0 报错 / 0 没跑完）。只改测试脚本，产品代码与剧情不变）
- 上一版本 v3.5.163（内部技术测试版；补 3.5.162 守卫的洞——**加载间隙返回标题时，迟到的玩法包会在标题页开浮层**。`backToTitle()` 把 `state.currentNode` 置为 null，而 3.5.162 的 `nodeChangedSince` 写成 `!!current && current !== nodeId`，把 null 当成「没变」，包回来后又照旧 nodeId 调 `GameKit.run`（实测标题页上出现 `dreamweave-layer`）。现只要引擎状态在就严格比对 `currentNode`；节点已换走时不再动对话框（新节点 / 标题页已自己设好显隐），三处守卫只记 `staleOpens` 后 return；`giveUpTimer` / `.catch` 也不再按旧节点 `skipBrokenNode`。新增 lazy-csp 回归用例「返回标题后包回来不能在标题页开浮层」（反证：撤修复即挂）+ consistency 第 42 条。`npm test` **141/141**、lazy-csp **11/11**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步/58.9s/85 浮层/0 报错。指纹 `3.5.163-6faa2d7e`；玩法与剧情不变）
- 上一版本 v3.5.162（内部技术测试版；**玩法包没回来时点对白会把玩法节点点过去**——通用玩法分发不隐藏对话框（隐藏本来是 `createShell` 干的），占位 handler 接管的那几秒对话框还停在上一节点的文字上，玩家再点一下就走 `advance()` → `gotoNode(node.next)`：实测 `d2_dreamweave` 一下点成 `d3_tarot`，包回来后又照旧 nodeId 开浮层，`dreamweave-layer` 叠在 `tarot-layer` 上。现占位期先藏对话框并挂 `pendingInteraction`（对话框点击 / 空格 / 回车 / auto 全停住），包回来时先把界面恢复原样再交给真实 handler；若节点已换走则放弃开层并记进 `__GAME_LAZY__.staleOpens`，超时/失败没能跳过时也把界面还给玩家。新增 lazy-csp 回归用例「玩法包没回来时点对白不会把玩法节点点过去」+ consistency 第 41 条。`npm test` **140/140**、lazy-csp **10/10**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步/58.3s/85 浮层/0 报错。指纹 `3.5.162-e1425318`；玩法与剧情不变；已部署：线上 `/VERSION=3.5.162`、health `version=3.5.162`/`database=ok`、首页 `?v=3.5.162-e1425318`；**线上全量 11 画像 11/11**（3,872 步 / 515.4s / 0 报错；`fast` 出现「等加载 3 拍」——3.5.161 的等待判定第一次在线上真被走到，没卡住））
- 上一版本 v3.5.161（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-16 04:23，3,988 步 / 425.3s / 0 报错）；卡在玩法节点先分清「在加载」还是「真卡死」——v3.5.160 线上全量回归 10/11，唯一失败的 `sunan` 卡在 `d3_rubbing`：26 秒、浮层 0、对白 0、控制台 0 错误，而同批 `sunan_web` 在同一节点正常开浮层 85 次、本地单跑 370 步/53.1s 也正常。玩法节点既不建浮层也不出对白（引擎通用分发直接 `GameKit.run`，不走打字机），**玩法包没回来的那几秒屏幕本来就是空的**，被「连续 11 步无进展」判成死循环。现 `__GAME_LAZY__.pending()` 暴露正在加载的模块，试玩 `pending` 非空即按「等加载」计（每次 +200ms，上限 50 秒——产品侧 45 秒会自己按 `next` 跳过），加载结束重新计数；卡住时另打两条取证行（`pending/loaded/failures/lazyLoader/GameKit 型数` 与 `node/keys/dialog/层/#game`），`[play]` 在有等待时追加 `等加载 N 拍`。consistency 第 40 条锁形态与上限。`npm test` **139/139**、audit 637/637 + 979 边 0 断链；本机 `sunan` 370 步/53.1s/85 浮层/0 报错，`sunan,sunan_web` 2/2。指纹 `3.5.161-52f65b60`；产品玩法逻辑、剧情、判定、节点数、UI 均未改；已部署：19:45 CST 线上 `/VERSION=3.5.161`、health `version=3.5.161`/`database=ok`、首页 `?v=3.5.161-52f65b60` 一致，线上 `sunan` **370 步 / 56.3s / 85 浮层 / 0 报错** → `sunian_bad`、`sunan_web` 371 步 / 58.1s → `sunian_normal`——上一轮失败的那条画像线上已通过；**随后全量 11 画像 11/11 通过**（2026-12-16 04:23，3,988 步 / 425.3s / 0 报错，`等加载` 0 次））
- 上一版本 v3.5.160（内部技术测试版；试玩回归失败要留证并收尾——线上 11 画像全量在第 4 批挂住：`constellation` 浮层截住 `day2_choice` 的选项点击，报错只有一句 locator 超时，看不出是哪一层；更糟的是失败后 `ctx.close()` 没执行、node 进程吊住不退出，只能手工 kill。现 `runOne` 拆成两层，外层只负责 `finally { closePageQuietly(page, ctx, null) }`（browser 是共用对象，只关上下文），内层 `playOne` 保持原逻辑；选项点击失败先 `dumpChoiceIntercept()` 取证——当前节点、`elementFromPoint` 命中元素、所有仍存在的 `.game-layer` 的 id/class/矩形——再抛出带选项与节点的错误。consistency 第 39 条锁这两件事。**那条浮层本身仍未定性**：本地与线上单跑都不复现（`careful` 408 步/168.6s、`explore` 408 步/177.0s 均通过），属负载下偶发，所以先把取证装上。`npm test` **138/138**、audit 637/637 + 979 边 0 断链；指纹 `3.5.160-76b77c84`；产品代码零改动，剧情、判定、节点数、UI 未改）
- 上一版本 v3.5.159（标题包指标进试玩日志——前五轮把加载链每段都补了「退避重试 + 8s/20s/45s 看护」，日志只跟进了 chunk / 剧本 / 标题壳脚本三段，**标题包是唯一不进 `[play]` 行的环节**；而它恰好是「挂了玩家连标题页都进不去」的那一包，整局试玩照跑、事后一句「这次开局顺不顺」都答不上来。现每画像结束读 `__BOOT_LOAD__`，`[play]` 新增 `| 标题加载 N 次（失败 F 超时 T）`，**只记录不判红**——正常局面恒 `1/0/0`，大于 1 才说明这一次开局真失败/超时过。consistency 第 38 条：必须读 `__BOOT_LOAD__`、必须报这两段，且 `assert` 里不得出现 `bootFailures`（防后续改成硬断言）。`npm test` **137/137**、audit 637/637 + 979 边 0 断链、本地 fast **204 步 / 60.9s / 0 报错**，新字段实测 `标题加载 1 次（失败 0 超时 0）`；指纹 `3.5.159-e27a7d9f`；产品代码零改动，剧情、判定、节点数、UI 未改；已随 push（`aac06cd`）由盒子 cron 自动部署，18:50 CST 线上 `/VERSION=3.5.159`、health `{"ok":true,"database":"ok"}`、首页指纹 `?v=3.5.159-e27a7d9f` 一致；线上 fast **205 步 / 57.5s / 0 报错**，新字段线上可见 `标题加载 1 次（失败 0 超时 0）`）
- 上一版本 v3.5.158（测试基建收尾护栏——上一轮用 Firefox 跑 title-prefetch 时，「503」用例断言失败 → `context.close()` 没执行 → 下一条「挂住」用例里那条永不 fulfill 的 `page.route` 一直悬着，Playwright 让 node 进程吊了 20 多分钟，一次 5 分钟的回归变成半小时。现新增 `tests/browser/close-guard.mjs`：`closePageQuietly()` 先 `unrouteAll({ behavior: "ignoreErrors" })` 摘掉路由且不等挂起的 handler，再给 `context.close()` / `browser.close()` 各加 5 秒死线（`timer.unref()` 不让计时器留住进程）；`title-prefetch` 九条用例统一改走 `withPage(fn)`，收尾全部搬进 `finally`，`lazy-csp` 的 `withApp` 同口径；consistency 第 37 条禁止用例自己 launch/close，并要求用例数等于包装数。护栏自证：模拟「断言抛错 + 永不 fulfill 的 route」**4.9 秒退出**。`npm test` **136/136**、audit 637/637 + 979 边 0 断链、title-prefetch 与 lazy-csp 双内核各 **9/9**（Firefox title 整套 31.2s）、本地 fast **206 步 / 60.9s / 0 报错**；指纹 `3.5.158-6c4ee9b5`；产品代码零改动，剧情、判定、节点数、UI 未改）
- 上一版本 v3.5.157（标题包补重试与看护——前四轮把加载链从下往上补完了（chunk → 剧本 → 标题壳三脚本），最顶上一包 `title.bundle.js` 反而最裸：一次 `onerror` 只弹「请刷新后重试」、不重试；请求挂住时连 `onerror` 都没有，点按钮后永远停在「正在展开信笺…」。现在 300/900ms 退避 + `retry=N`、`BOOT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`，`settled/timedOut` 守卫让迟到脚本不算成功，全失败清 `titlePromise` 让「点一次重试」真能重来；`__BOOT_LOAD__` 记 attempts/failures/timeouts。新增 title-prefetch 两条（偶发 503 / 挂住），双内核各 **9/9**；consistency 第 36 条。`npm test` **135/135**、audit 637/637 + 979 边 0 断链、本地 fast **201 步 / 64.8s / 0 报错**；指纹 `3.5.157-cd170265`（main br 1,946→2,422B，容错逻辑进主包）；剧情、判定、节点数、UI 未改；已随 push（`172fb45`）由盒子 cron 自动部署，12:55 CST 线上 `/VERSION=3.5.158`、health `{"ok":true,"database":"ok"}`、首页指纹 `?v=3.5.158-6c4ee9b5` 一致；线上 fast **207 步 / 62.2s / 0 报错**，`chunk失败 0 重试 0`、`剧本加载 1 次（失败 0 超时 0，脚本超时 0）`）
- 上一版本 v3.5.156（线上 11 画像全量验收 + 看护指标进日志——3.5.153/154/155 连续三轮改加载与容错，但每轮线上只验了 `fast`；`careful`/`explore` 单局近 180 秒、跨 400 步，是最可能和 45 秒看护撞车的两条。本轮在线上 **3.5.155** 跑全量：**11/11 到达结局、0 控制台错误、3,938 步、墙钟 476.9s**，十一个落点与 3.5.151 基线一致，`chunk失败 0 重试 0` 全画像为 0（`careful` 404 步/179.1s、`explore` 406 步/182.7s 均正常）。顺手把看不见的观测补上：试玩每个画像结束读 `__STORY_LOAD__`（attempts/failures/timeouts）与 `__SCRIPT_LOAD__.timeouts`，`[play]` 行报 `剧本加载 N 次（失败 F 超时 T，脚本超时 S）`，只记录不判红。`npm test` **134/134**、audit 637/637 + 979 边 0 断链、本地 fast 204 步/63.4s、lazy 370 步/56.2s（两者看护计数全 0）；指纹 `3.5.156-f952b3e9`；产品逻辑与剧情未改；已随 push 由盒子 cron 自动部署，09:03 CST 线上 `/VERSION=3.5.156`、health `database=ok`、首页指纹一致，线上 fast 205 步 / 65.3s / 0 报错，`剧本加载 1 次（失败 0 超时 0，脚本超时 0）` 已在线上跑出）
- 上一版本 v3.5.155（标题壳脚本补超时看护——v3.5.153 的重试只接得住 reject，`engine.bundle` 请求挂住时 `<script>` 既不 `onload` 也不 `onerror`：点击后标题页永远停在「正在展开信笺…」，不重试、不报错、按钮不回态，玩家只能刷新。现 `SCRIPT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒提示「游戏资源正在加载」，单次 20 秒、**整体 45 秒收手**；`settled/timedOut` 守卫让迟到脚本不算成功并摘掉，`__SCRIPT_LOAD__.timeouts` 计数，`__SCRIPT_TIMEOUTS__` 可覆盖；失败文案改为「请检查网络后点一次重试」（`ensureGame` 的 catch 已清 `gamePromise`，再点确实重发）。新增 title-prefetch「engine.bundle 挂住不返回」用例，双内核各 **7/7**；consistency 第 34 条。`npm test` **133/133**、audit 637/637 + 979 边 0 断链、本地 fast **205 步 / 61.3s / 0 报错**；指纹 `3.5.155-d4faa056`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，06:51 CST 线上 `/VERSION=3.5.155`、health `database=ok`、首页指纹一致，线上 fast 203 步 / 61.6s / 0 报错）
- 上一版本 v3.5.154（剧本包补超时看护——v3.5.153 的重试只接得住 reject，请求发出去就挂着时 `<script>` 既不 `onload` 也不 `onerror`，`loadStory()` 停在第一次 `await`：标题页点「开始新游戏」**什么都不发生**，没提示、没第二次尝试。现与玩法 chunk 同一口径 `STORY_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒先提示「剧本资源正在加载」，单次 20 秒、**整体 45 秒收手**（否则三次各等满会拖到一分多钟）；`settled` 守卫让超时后迟到的脚本不再算成功并摘掉，`__STORY_LOAD__.timeouts` 记次数，可用 `__STORY_TIMEOUTS__` 覆盖。新增 lazy-csp「剧本包挂住不返回」用例（route 永不 fulfill + 毫秒级看护），双内核各 **9/9**；consistency 第 33 条。`npm test` **132/132**、audit 637/637 + 979 边 0 断链、本地 fast **204 步 / 64.8s / 0 报错**；指纹 `3.5.154-bdefb7ea`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，04:52 CST 线上 `/VERSION=3.5.154`、health `database=ok`、首页指纹一致，线上 fast 205 步 / 64.1s / 0 报错，`__STORY_LOAD__={attempts:1,failures:0,timeouts:0}`）
- 上一版本 v3.5.153（内部技术测试版；开局脚本加载补退避重试——v3.5.150~152 把玩法 chunk 的重试/跳过/看护补齐了，但开局最要紧的两包还是裸加载：剧本包 95KB 一次 503 只弹「剧本加载失败，请检查网络后重试」、**不重试也不推进**，玩家只能自己再点；标题壳的 `engine/post/fflate` 更是一次 `onerror` 就 reject。现统一 **300/900ms 退避两次**、重试带 `retry=N` 绕开失败缓存条目；剧本全部失败后 **清掉 `storyLoadPromise`**——否则玩家再点拿到的还是同一个 rejected promise，「再点一次」永远失败；提示改成「请检查网络后**点一次继续**」。`__STORY_LOAD__` / `__SCRIPT_LOAD__` 暴露 attempts/failures，线上偶发失败可核对。新增 e2e 三条（剧本偶发 503、剧本持续 503 再点重来、engine.bundle 偶发 503），双内核全过；consistency 第 32 条。`npm test` **131/131**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **8/8**、title-prefetch 双内核各 **6/6**、本地 fast **204 步 / 60.8s / 0 报错**；指纹 `3.5.153-23e4bc06`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，02:54 CST 线上核对 `/VERSION=3.5.153`、health `database=ok`、首页指纹 `?v=3.5.153-23e4bc06` 一致；线上 `fast` 210 步 / 60.5s / chunk失败 0 重试 0 / 0 报错，`__STORY_LOAD__={attempts:1,failures:0}`、剧本包只请求 1 次（预取命中，无 retry 参数））
- 上一版本 v3.5.152（内部技术测试版；chunk 挂着不返回也要有出路——v3.5.150 的重试只能接住「请求失败」，遇到连接半死/代理吞包时 Promise 既不 resolve 也不 reject，占位 handler 什么都不做：浮层不开、无提示、节点不推进，玩家面对空屏。现加两个看护：**8 秒**提示「玩法资源正在加载」、**45 秒**仍无音讯按失败处理并走同一条 `jumpNext` 跳过，记 `timeout`；`settled` 守卫保证超时后迟到的模块不再开浮层。新增 lazy-csp「挂住不返回」用例（路由永不 fulfill + 毫秒级看护），consistency 第 31 条。`npm test` **130/130**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **6/6**；指纹 `3.5.152-4ccf8511`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.152`、health `database=ok`，线上 `lazy` 370 步 / 56.9s / chunk失败 0）
- 上一版本 v3.5.151（内部技术测试版；线上整局验收 + chunk 失败可观测——先用线上构建跑完整 11 画像：**11/11、0 控制台错误、3,731 步、545.7s**，落点与本地一致；但这局是否再撞上 503 说不清（上一轮是靠“卡住”倒推），于是把失败做成数据：每次最终失败记进 `__GAME_LAZY__.failures`（模块/节点/原因/是否跳过/重试次数），重试数记进 `retried`，playtest 每个画像日志加 `chunk失败 N 重试 M`，只记录不判红；consistency 第 30 条锁结构。`npm test` **129/129**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **5/5**；指纹 `3.5.151-5043a34f`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.151`、health `database=ok`，线上 `careful` **406 步 / 176.5s / chunk失败 0 重试 0**）
- 上一版本 v3.5.150（内部技术测试版；玩法 chunk 加载失败不再卡死——对线上构建跑整局时 `explore` 19 秒卡死在 `d3_spectrum`，查下去是线上静态托管**偶发 503**（`js/games/imagery.js` 一次 503、重试即 200、字节完整），而 lazy-loader 一次失败只 `flashHint`：浮层没打开、节点不推进、也没有重试，玩家只能刷新重来。现改为退避重试两次（`retry=N` 绕开失败缓存条目）、CSP 拦截不重试；彻底失败按节点 `next` 跳过这一小段并提示「已跳过这一小段」，`GameKit` 外露 `jumpNext` 与「跳过这个玩法」共用同一条推进；consistency 第 29 条防回退。`npm test` **128/128**、audit 637/637 + 979 边 0 断链；`test:lazy:csp` 与 Firefox 版各 **5/5**（含新增偶发 503、持续失败两条）；本地 fast **204 步 / 64.8s / 0 报错**；剧情、判定、节点数、UI 未改；指纹 `3.5.150-a351f785`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.150`、health `database=ok`，线上复跑 `explore` **408 步 / 175.1s / 0 报错 / sunian_good**）
- 上一版本 v3.5.149（内部技术测试版；跨内核试玩跑通与启动参数收口——`BROWSER=firefox npm run test:play` 这条早就写在用法注释里的入口其实跑不起来：playtest 没有 Firefox 可执行文件回退，还无条件把 Chromium 的 `--no-sandbox` 传给 Firefox；而这段回退顺序在 engine/graph/lazy-csp/title-prefetch 已各抄一份。现统一收进 `tests/browser/browser-paths.mjs` 的 `findFirefoxPath()` / `browserLaunchOptions()`，五处共用，consistency 第 28 条禁止再抄副本或自己传 Chromium 参数。**Firefox 全量 11 画像首次跑通：11/11、0 控制台错误、3,358 步、780.7s**（Chromium 463.9s，约 1.68×），整条用例上限对 Firefox 改用新增的 `m30`（780.7s 离 900s 只剩 119s）。`npm test` **127/127**、audit 637/637 + 979 边 0 断链；Firefox graph 637 节点 0 坏、lazy-csp 3/3、title-prefetch 5/5、engine 1/1；只改测试基建与版本说明，产品、剧情、判定、UI 未改；指纹 `3.5.149-5ed675eb`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.149`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.148（内部技术测试版；跨内核回归与图走查门禁硬化——Firefox `graph` / `lazy:csp` / `title-prefetch` 三套件全过：**637 节点 / 0 坏节点 / 12.4s**、**3/3**、**5/5**，串行 58.9s。跑 graph 时发现标题写死「441 节点」而实际已 637，且断言只要求 `ids.length > 400`，一次删掉 200 多个节点也能绿——标题去掉数字，新增 `MIN_NODES=637` 并把断言收紧为 `>= MIN_NODES`，consistency 第 27 条防止退回旧数字/旧阈值。Chromium graph 同步复验 **637 节点 / 0 坏 / 12.3s**。`npm test` **126/126**、audit 637/637 + 979 边 0 断链；只改测试/文档，产品、剧情、判定、UI 均未改；指纹 `3.5.148-904e84d1`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.148`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.147（内部技术测试版；结局浮层观察项核清——v3.5.146 全量回归里 `fast` 的「未自动收尾的浮层：echo-layer，dream-layer」容易被读成结局残留。把 `ffbd6e6`（v3.5.146）拉临时 worktree 补结局断言实测，旧版 `fast` 结局 `endingLayers=[]`，两层只是快通兜底时被 `skipMinigame` 收掉的记录，不是残留。因此撤回临时 `showEnding()` 清理，产品行为不变；日志改为「快通兜底浮层（已收尾）」，每画像新增结局无残留浮层断言，consistency 第 26 条锁住。`npm test` **125/125**、audit 637/637 + 979 边 0 断链；全量 11 画像 **11/11、0 报错、3,906 步、463.9s**；指纹 `3.5.147-c87cd8aa`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.147`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.146（内部技术测试版；持久化 e2e 推进等待事件化——`advance()` 原本每个节点固定等 260ms，95 个推进节点约 25s；改为点击跳过打字后等 `isTyping=false`、再点击推进后等 `currentNode` 真变化，保留两次真实 DOM 点击。`test:persistence` **54.9s→24.8s（8/8，−55%）**；新增 consistency 第 25 条禁止退回固定 sleep；`npm test` **124/124**；`audit --strict` 637/637 + 979 边 0 断链；剧本未改，诗雨 101/7,891、夏织 91/7,986、苏念 90/7,999；全量 11 画像 **11/11、0 报错、450.8s**；指纹 `3.5.146-f9426dd6`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.146`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.145（内部技术测试版；诗雨 BAD 结局补旧书摊与图书馆空桌——原链在最终选择后只剩 35 字概述，空课桌、没署名的稿纸、旧书摊这些前文物证都没再出现。新增 `sy_13_bad`（摊主记得她买走外婆集子时说过「以后还来」）与 `sy_13_bad_2`（靠窗空桌留着指甲划痕，稿纸最上面一页仍无署名），结局收在她带走的那本集子上；不加分支、不改判定。诗雨 99/7,656→**101/7,891**，全图 **637 节点 / 979 边**；`npm test` **123/123**、`audit --strict` 637/637 + 979 边 0 断链；`PERSONA=shiyu_bad` 整局 **373 步 / 58.8s / 0 报错**；指纹 `3.5.145-f26fc374`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.145`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.144（内部技术测试版；浏览器用例上限收口——41 处 `test()` 的 timeout 原本散在 19 个 e2e，从 60s 到 900s 共九档；抽到 `tests/browser/test-timeouts.mjs`，按分钟命名 `m1`–`m15`，26 个 e2e 统一引用。只改用例上限，页面内 `waitForFunction` / click 的毫秒等待未动，断言不因放大上限而变松。`consistency` 新增契约禁止再写死数字，`npm test` **122/122**；`audit --strict` 635/635 + 977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.144-f8a57008`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.144`、health `database=ok`、首页指纹 `?v=3.5.144-f8a57008`）
- 上一版本 v3.5.143（内部技术测试版；浏览器测试路径收口——26 个 e2e unified `tests/browser/browser-paths.mjs`，显式路径先验存在，否则按 `chromium-<数字>` 版本降序扫描，坏路径不采、缺失不伪造；PWA 安装性改持久化 user-data 上下文，匿名上下文的 `in-incognito` 不再淹断言，6/6。`npm test` **121/121**；不传 `CHROME_PATH` 跑通 20+ 套件；`audit --strict` 635/635 + 977 边 0 断链；剧本未改；指纹 `3.5.143-a064f7be`；已于 2026-12-14 03:12 CST 随 push 由盒子 cron 自动部署）
- 上一版本 v3.5.142（内部技术测试版；试玩补诗雨 BAD 画像——此前 `shiyu_bad` 只有 story-graph 静态可达断言，`lazy` 走 NORMAL、`reverse` 走 GOOD，没有人把「也许她真的该消失一次」真点下去。新增 `PERSONA=shiyu_bad`：走诗雨线、最终三选一取「消失」，整局真实点击覆盖 `sy_10_bad → sy4_bad_gate → sy_11_bad → shiyu_bad`，**372 步 / 54.0s / 跳过 85 / 选项 12 / 0 报错**；全量 11 画像 **11/11、0 报错、421s**。`npm test` **120/120**（新增第 114 条契约锁画像清单、选消失标记、两个必经节点与结局落点）；`audit --strict` 635/635、977 边 0 断链；剧本未改；指纹 `3.5.142-1359e17d`；已于 2026-12-14 01:06 CST 随 push 由盒子 cron 自动部署）
- 上一版本 v3.5.141（内部技术测试版；断链审计补三条非 next 命名结果边——`scentRecall.acknowledgedNext` / `skipNext`、`timecapsule.deliverAt`，扫描 974→**977** 条；`thresholds` / `interpretations` / `recipes` 的分支目标都叫 `next`，已被通用递归覆盖，无需单列。新增 story-graph 第 29 条契约，合成样本先红、真实扫描不得低于 977。`npm test` **119/119**、story-graph 29/29；`audit --strict` 635/635、977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.141-7def5ffa`；已于 2026-12-14 00:42 CST 随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.141`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.140（内部技术测试版；远端 Trae 文档/门禁回填，不改剧情与判定——修正「未部署」与实际 v3.5.139 已上线的偏差；测试计数 95→118、画像 5→10、节点 441→635 同步；`save-compat` 无 Chromium 显式跳过 4 条旧档用例；备用站版本核对写进发版流程。`npm test` 118 项：114 通过 + 4 跳过（无浏览器）、`audit --strict` 635/635 + 974 边 0 断链；指纹 `3.5.140-a808b081`；推送后由盒子 cron 拉取，随后被 3.5.141 覆盖上线）
- 上一版本 v3.5.139（内部技术测试版；锁真结局入口口径——v3.3.22 changelog 的「真结局线仅 loopCount≥3 可达」是历史路径，当前标题按钮与 `trueend` 动作都只认三线 GOOD，不读 `loopCount`；隐藏项 `minLoop:0` 只认合成樱花信。新增 story-graph 第 28 条契约，锁两段入口代码只认 `hasAllGoodEndings`、不出现 `loopCount`；旧 changelog 原文保留作历史。`npm test` **118/118**、story-graph 28/28、trueend 2/2；审计 635/635、974 条边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.139-3edb0b17`；**已部署** 2026-12-13 22:51 CST，线上 `/VERSION=3.5.139`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.119（内部技术测试版；夏织 BAD 结局链接回医院两访——`xz_13_bad` 原本直接进 `xz_ending_bad`，139 字的两次去医院/转院签字/旧钉鞋没人看得到；接回 `xz_13_bad → xz_13_bad_b → xz_ending_bad`，两访挪到第 31 日傍晚、结局同夜；文本压到 112 字，夏织 90→91 节点、7,890→7,989 字；另删 `xz4_1` 对第 5 日肌贴的悬空回指。`npm test` 101/101；指纹 `3.5.119-48d0d7c8`；未部署）
- 上一版本 v3.5.118（内部技术测试版；自由回信否定作用域从「关键词前 1–2 字」扩到「整个子句」并按否定词个数奇偶判定——标点/空白止步、最长回看 8 字，`但/可是/不过/而是/却/也/又/了/过` 截断；`并不是真的想离开` 不再判成想走，`我没说不想留下` 能落到留下，`走不了/走不动/走不开` 按后缀否定跳过；`不管/不仅/不但` 里的「不」不算否定；`senior_12.留下` 补「别走」「不要走」；先落 14 句边界表再改代码。`npm test` **100/100**、`test:senior` **5/5**（自由信 10 个写法）；指纹 `3.5.118-383e73ef`；未部署）
- 上一版本 v3.5.117（内部技术测试版；自由回信判定补两道口——① 双重否定「不是不想走」翻回肯定，`不是/并非/绝非/未尝` 四种前导，「要不是」条件句不翻；② 屏蔽词 `avoid`：关键词落在短语内部不算命中，「走廊」里的「走」不再把等待判成离开，只跳单次出现不排除分支；四处带单字「走」的分支配 `avoid: ["走廊"]`。`npm test` **99/99**、`test:senior` **5/5**（自由信 6 个写法）；指纹 `3.5.117-5111cf15`；未部署）
- 上一版本 v3.5.116（内部技术测试版；学姐线 e2e 补最后两条没点过的路径——不写信支 `senior_11c`（跳过 `senior_12` 自由信直达樱花祭，断言无 `senior_letter_free`、CG 与 `senior_shadow` 照常、`loopCount` 1→2）与四个普通分支 `senior_4b/4c/9a/9b`（各落一次确认汇回 `senior_5`/`senior_10`）；产品代码零改动。`npm test` **98/98**、`test:senior` **5/5**（91.3s）；构建指纹 `3.5.116-cc4c552b`；未部署）
- 上一版本 v3.5.75（内部技术测试版；fflate 拆懒加载：独立 `js/fflate.bundle.js`，title 在 boot 后 idle 预取；`save-codec` 保持同步 API，未就绪按原值回退并在 `sakura:fflate-ready` 后重读。title raw **20,276→10,590 B（−47.8%）**、br **7,939→3,385 B（−57.4%）**；fflate 块 10,601 B / br 4,762 B 按需加载；首屏 4 请求不变。`consistency`+`static` **41/41**（本轮按指令未跑全量）；构建指纹 `3.5.75-3a8a421f`）
- 上一版本 v3.5.74（内部技术测试版；fflate 树摇：只保留 `zlibSync`/`unzlibSync`/`strToU8`/`strFromU8`，32,665→10,888 B；title raw 42,378→20,276 B、br 14,460→7,939 B；`npm test` **95/95**）
- 上一版本 v3.5.73（内部技术测试版；移除外部推送通知：部署、备份、账号加固脚本只写日志，不再读取推送凭据或发起告警请求；三套 Shell 离线测试改为断言无外部 POST；`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**、`test:persistence` **8/8（48.6s）**；构建指纹 `3.5.73-3facb67e`；功能提交 `85149a8`；15:27 CST 自动部署完成，线上 `/VERSION=3.5.73`、health 3.5.73/database=ok、首页指纹 `3.5.73-3facb67e`；发版自检 **20/20**，INP 4× 最大 **56ms**，首样本 P95 **85ms**）
- 上一版本 v3.5.71（内部技术测试版；持久化测试环境修复：persistence e2e 自动回退可用 Chromium；刷新后先加载 post 等完整 Saves，再做关键词/槽位断言；`saveToSlot()` 仅在存档浮层打开时刷新槽位，`window.__game` 直写不再空引用。`test:persistence` **8/8**、`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**；构建指纹 `3.5.71-f0b489d8`；13:57 CST 自动部署 v3.5.71，线上 `/VERSION`、health、首页指纹均核对，浮层关闭直写槽位与浮层 9 槽位渲染均通过，错误 0）
- 上一版本 v3.5.70（内部技术测试版；压缩库去重：`fflate` 与 `save-codec` 只保留在 `title.bundle.js`，`post.bundle.js` 复用同一份 `window.SavesCodec`/`window.fflate`，不再重复下载、解析压缩库。post raw **216,745→182,250 B（-15.92%）**、gzip level 5 **67,236→53,672 B（-20.17%）**、Brotli **55,593→43,613 B（-21.55%）**；title 不变，首屏 4 请求不变。`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**；压缩设置专项 `textSpeed=43` 经 `ZL1:` 存储后 title 正确解压、post 引用未变、`Saves.save` 可用、错误 0。构建指纹 `3.5.70-6b79905b`；功能提交 `dcbcd74`；13:37 CST 自动部署完成，线上 `/VERSION=3.5.70`、health 3.5.70、post 182,250 B 且 `fflate` 命中 0，线上压缩设置专项 `codecSame=true`/`fflateSame=true`）
- 上一版本 v3.5.69（内部技术测试版；title bundle 完成 `Engine._titleReady` 后，`requestIdleCallback(timeout=800)` 插入 `rel=preload as=script crossorigin=anonymous fetchpriority=low`，只预取 `js/story.bundle.js`，不执行剧本、不切完整 CSS；story 预取与 `loadStory()`、`sw.js` PRECACHE 统一用构建指纹 `?v=`，点击复用同一 URL。线上 6×2 交替 A/B：`interactive+800ms` 点击的 click→story 中位 **863.4→420.1ms（-443.3ms，-51.34%）**，`interactive+2000ms` 为 **1053.8→76.3ms（-977.5ms，-92.76%）**；两档均 6/6 只 1 条 story 请求、预取臂 `initiatorType=link`；SW 二次访问 3/3 `transferSize=0`、click→story 57.7–61.0ms；正常流程 2/2 点击前后均 1 条 story 请求。弱网 4G/Fast 3G 各 6×2：titleReady 前 story 0B，**24/24 LCP 早于 story**；4G titleReady +140.5ms / LCP -24ms，Fast 3G titleReady -199.1ms / LCP -232ms（方向相反、CI 含 0）；两档总字节 281,510B、story 87,700B×1 均相同。`npm test` 95/95、`test:title-prefetch` 5/5、`test:title-prefetch:firefox` **5/5×3**、`test:e2e` 1/1、`test:e2e:firefox` **1/1×3**、`test:graph:firefox` **1/1×3**、`test:lazy:csp` **修复后 20/20**（原始 20 次 16 失败；测试过滤漏 `data-sakura-story-prefetch`，只改测试、不改产品代码）、`test:lazy:csp:firefox` **3/3×3**（Firefox 17 路由/CSP 回归，CI 已纳入）、`test:perf` 2/2、`test:perf-budget` PASS（interactive 435ms/heap 5MB）；构建指纹 `3.5.69-dca4eb81`；10:05 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.69`；功能提交 `65d18b0`）
- 弱网点击（v3.5.69，本地同代码，2026-12-08 11:12 CST）：主站 11:07 CST 进入 Instabox `machine_cooldown`（12:53 CST 恢复），改用本地 gzip 站 + CDP 4G/Fast3G，各 6×4；**48/48 点击早于 `Engine.ready`**、post/engine 48/48 已在点击前发出；`title+200` click→story 4G **730→220ms**、Fast3G **2130.2→803.6ms**；`interactive+800` 4G **707.1→25.5ms**、Fast3G **1754.2→318.9ms**；早期点击 on 臂 Engine 晚 **115.3/268.2ms**，净 story 仍更快；story 48/48 仅 1 条请求、0 错误
- 上一版本 v3.5.68（内部技术测试版；预取从 `titleReady` 提前到标题首帧：main 包 `markInteractive` 后双 rAF + idle preload `post.bundle`/`engine.bundle`，title 包只兜底；仍只下载不执行、不切完整 CSS；线上 6×2 交替 A/B：click→story 中位 **1021.4→899.2ms（-122.2ms，-11.96%）**，绝对 story-start 中位 **4039.1→3774.5ms（-264.6ms）**，`prefetch-game` 中位 **2048.0ms**、比 titleReady 早 **217.8ms**，post/engine 各 1 次请求；`npm test` 94/94、`test:title-prefetch` 3/3、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:perf` 2/2、`test:perf-budget` PASS（interactive 431ms/heap 5MB）；构建指纹 `3.5.68-589ca524`；09:18 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.68`；功能提交 `4f3d16f`）
- 上一版本 v3.5.67（内部技术测试版；标题可见后 idle 预取 `post.bundle`/`engine.bundle`，只下载不执行、不切完整 CSS；线上 A/B 3×2：点击→剧情中位 **1541.6→970.3ms（-571.3ms，-37.1%）**，post/engine 各 1 次请求；`npm test` 94/94、`test:title-prefetch` 2/2、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:perf` 2/2、`test:perf-budget` PASS（interactive 414ms/heap 4.8MB）；构建指纹 `3.5.67-26d9659c`；09:01 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.67`；功能提交 `5d54199`）
- 上一版本 v3.5.66（内部技术测试版；5 首 BGM 从 128kbps 压到 96kbps Vorbis，总 8.38MB→4.93MB（-41.22%），格式/路径/播放与切歌逻辑不变；BGM 地址带 `?v=` 绕过 immutable，页面缓存保留 BGM 查询串并清理旧音轨；`npm test` 93/93、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:account` 36/36、`test:cloud` 7/7、`test:defects` 13/14+1skip；构建指纹 `3.5.66-4cc61e6f`；07:54 CST 已部署；文档提交 `dc17fa8` 于 08:06 CST 自动重部署，版本不变，线上 `/VERSION=3.5.66`）
- 上一版本 v3.5.65（标题包 `preload` 使用 `fetchpriority="low"`：`titleReady` 中位数提前约 330ms、`bootHidden` 提前约 71ms；`npm test` 92/92、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:account` 36/36、`test:cloud` 7/7；构建指纹 `3.5.65-8e57375e`；07:33 CST 已部署）
- 上一版本 v3.5.64（标题包预加载默认 `auto` 优先级；同日被 v3.5.65 的 `low` 优先级取代）
- 上一版本 v3.5.63（前端按 429 `Retry-After` 退避：标准头优先、JSON 兜底，分作用域倒计时；e2e 2/2、`npm test` 91/91；06:38 CST 已部署）
- 上一版本 v3.5.62（429 响应补标准 `Retry-After`，与 JSON `retryAfter` 同值；05:57 CST 已部署）
- 上一版本 v3.5.61（reset 失败负例并入默认全量主流程：情形 25 验证坏 HEAD、`failed.sha`、兜底页与同一失败提交跳过自愈；只改测试，无玩法改动；`test-auto-rollback` 4/4、部署流程测试 254 条全过、`npm test` 91/91、`test:account` 36/36、`test:cloud` 7/7；构建指纹 `3.5.61-cad02197`；05:15 CST 已部署，线上 `/VERSION=3.5.61`）
- 上一版本 v3.5.60（自动回滚 `git reset --hard PREV` 失败负例快跑 4/4，部署流程 242 条；已部署）
- 上一版本 v3.5.59（部署兜底页：自动回滚也失败时切到自包含静态页，提供 GitHub Pages 完整镜像与重试主站入口；只改部署脚本；04:27 CST 已部署）
- 上一版本 v3.5.58（跨标签缓存失效补全：其它标签写设置/图鉴/旗标等云端记录键或清空本机时，本标签也失效 payload/指纹缓存，只失效、不标脏；专项 9/9 PASS，03:00 CST 已部署 InstaBox）
- 上一版本 v3.5.52（内部技术测试版；跨标签补传文案收尾：接收标签等锁重读发现已同步时，把残留「待上传」改为「另一标签已上传到云端」；21:12 CST 已部署，真实主站弱网 2/2 PASS）
- 上一版本 v3.5.51（内部技术测试版；跨标签自动补传：接收标签在源标签 5 秒防抖窗口后自动接手，源标签在防抖内关闭也能补传；仍尊重自动同步开关；19:59 CST 已部署，线上真实临时账号两次 PASS，弱网 2/2 PASS）
- 上一版本 v3.5.50（内部技术测试版；跨标签上传锁：Web Locks 账号级互斥 + localStorage 租约锁降级；两个标签同时上传 `PUT=1 / maxActive=1 / skipped=1`；19:15 CST 已部署，线上真实临时账号两路径各 1/1）
- 当前用途：仅限项目内部技术测试、稳定性验证与验收；不是对外版本，不提供公开下载或对外入口
- 技术形态：游戏本体纯前端；首屏产物由 `tools/build_bundles.py` 生成（critical CSS 内联 + 单 main bundle + 压缩 CSS，全部 minify），
  仓库内保留构建后的 `index.html` 与包，运行时无需构建；v3.5.8 收 changelog 的 +1 listener（改为 #overlay-body 捕获委托）；v3.5.7 修 CG 图鉴 observer 主泄漏；v3.5.6 起 core 字体标题 load 后 idle 预载；v3.5.0 起 CI 首样本门（runner 220ms）与 30 分钟长稳脚本入库；v3.5.10 起线上跑 3.5.10；v3.4.99 起浮层 UI/SW/小游戏与角色元数据拆到 post、标题场景/粒子移出首屏标记、全新 profile 首样本进 verify 硬门；v3.4.98 起关于页/CG 首批双 rAF 后渲染、标题/场景音频延后到首帧后、GPU 探测移出首屏、账号模块按需加载；v3.4.97 起剧本拆为 story 懒加载，首屏 JS 当前为同源 `js/main.bundle.js`（v3.4.85 曾评估/使用 jsDelivr，当前构建未启用；真实浏览器 10 个首屏资源无 jsDelivr 请求），完整 `style.min.css` 异步加载，HTML 与 `/api` 仍留 InstaBox；账号与云存档为**可选**的同源 Node/SQLite 服务，不启动也能离线玩
- 存档方式：localStorage（schema v3，9 个槽位，槽位 1 为快存槽；快捷键 S 快存）；可选整包云同步
- 自动进度：推进剧情即自动记录最后位置（防刷新 / 关页丢失），标题页「继续游戏」一键恢复
- 线上测试环境（内部测试入口；唯一部署目标 · InstaBox 盒子）：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
  （推 GitCode 后盒子的 root 计划任务每 3 分钟自动部署；`bash tools/deploy_box.sh` 可手动直推；
  **只在此部署与测试**）
- 历史静态镜像（已停更，仅技术存档）：
  https://xbzsb-sakura-letters.static.hf.space/index.html
- 旧 Pages 链接已 301 重定向到当前测试站（gh-pages 分支保留跳转页；`fallback/` 已于 2026-12-14 同步到 v3.5.141 完整游戏镜像，与主站同版本，不再只是冷却兜底页）

## 运行方式

直接用浏览器打开 `index.html`；或起本地静态服务器：

```bash
python3 -m http.server 4173   # 然后访问 http://127.0.0.1:4173
```

## 可选账号与云存档

账号系统是独立可选组件：不登录时游戏仍是纯本地、离线可玩；账号服务未启动或不可达时，设置页只显示「账号服务未连接」，本地存档、剧情、图鉴、离线缓存全部照常。

**能力**：注册 / 登录 / 一次性找回码重置密码 / 修改昵称与密码 / 登录设备列表与单设备退出 / 导出账号数据 / 注销账号；云存档按整包同步（9 个槽位 + 图鉴 + 关键词 + 收件箱 + 设置），用 `revision` 检测多设备冲突，冲突时必须手动选择「云端覆盖本机」或「本机覆盖云端」，不会静默覆盖。

**本地启动**：

```bash
# 首次：可选复制环境变量
cp server/.env.example server/.env

bash server/ctl.sh start      # 默认 127.0.0.1:8096，SQLite 落在 server/data/game.db
bash server/ctl.sh status     # 进程 + /api/health
bash server/ctl.sh backup     # 在线备份 SQLite（保留最近 30 份）
bash server/ctl.sh stop
```

启动后访问 `http://127.0.0.1:8096/`（同一进程同时提供游戏静态页和 `/api`，Cookie 同源）。

**账号功能由部署决定（v3.4.55 起）**：仓库里 `index.html` 的 `<meta name="gayme-account-api" content="off">`
默认是**关闭**——纯静态部署（静态镜像、测试环境）不向 `/api/` 发任何请求，设置页也不显示账号区块。
带账号服务的部署在部署期把它改成空串（同源打开）：

| 部署方式 | 怎么打开 |
| --- | --- |
| `server/index.mjs` 自带接口 | 不用管：提供首页时在内存里自动改写，磁盘文件不动 |
| InstaBox 盒子（nginx 静态 + `/api/` 反代） | 不用管：`tools/box_cron_deploy.sh` 同步站点后执行 `tools/patch_account_flag.py on`，开关没打开算部署失败 |
| 其它静态服务器 + 账号服务 | 部署时手动执行 `python3 tools/patch_account_flag.py on <站点根目录>` |

开关关闭时本地游玩完全不受影响。

**服务部署（内部测试）**：建议 nginx/Cloudflare 终止 TLS 后反代到本进程，且让游戏与 `/api/` 同源；设置
`GAYME_TRUST_PROXY=1` 与 `GAYME_COOKIE_SECURE=auto`（HTTPS 自动加 Secure Cookie）。账号服务只需要 Node ≥ 22
（使用内置 `node:sqlite`），不依赖 npm 包；数据库与日志都在 `server/data/`，迁移时整目录复制即可。

## 测试

```bash
npm test                    # Node 原生测试：剧情图可达性 / 时间线一致性 / 存档边界 / 静态契约 / 生命周期 / 服务端单元测试（125 项；无 Chromium 时 4 条旧档用例显式跳过）
npm run test:syntax         # 全部 JS 语法检查
npm run test:e2e            # 真实浏览器运行时回归（chromium；首次需 npx playwright install chromium）
npm run test:mobile         # 移动端触控回归（390×844 / hasTouch / isMobile，~5s）
npm run test:e2e:firefox    # 同上换 Firefox 内核（首次需 npx playwright install firefox + install-deps firefox）
npm run test:lazy:csp:firefox # 17 路由 SRI/CSP 换 Firefox（首次需 npx playwright install --with-deps firefox）
npm run test:title-prefetch:firefox # 首帧/剧情预取换 Firefox（同一套 5 条断言）
npm run test:account        # 账号 API 集成测试（36 项，临时 SQLite；含老库迁移、覆盖保护、历史版本、哈希不阻塞、地址取法、文件权限、孤儿审计清扫）
npm run test:account:e2e    # 账号 UI 浏览器 e2e（注册/上传/换设备恢复）
npm run test:cloud          # 云存档数据安全浏览器 e2e（7 项：空存档不覆盖云端、换账号不串号、历史版本、自动同步…）
npm run test:cloud:slots    # 云存档 9 槽全量（9 槽写入/上传/跨设备恢复/逐槽读回/单槽更新不影响其余 8 槽）
npm run test:cloud:large    # 云存档超大与请求体上限（6 MiB 精确边界 / 6 MiB+1 提示 / 约 9 MiB 请求体 413 / 本机配额回滚）
node qa-results/account-online-high-entropy-20261207/run-local.mjs  # 高熵 6 MiB：有本机数据时配额安全失败（本地 Node + 临时 SQLite）
SKIP_LOCAL_SEED=1 node qa-results/account-online-high-entropy-20261207/run-local.mjs  # 高熵 6 MiB：空设备恢复对照
npm run test:cloud:multiprocess # 云存档双进程原子性（两个 Node 进程共享 SQLite；第三个连接锁写事务，断言 1×200 + 1×409）
bash tools/test_box_cron_deploy.sh   # 盒子部署脚本的离线流程测试（25 个情形 0–24；不碰线上文件；需要 git / rsync / python3）
bash tools/test-auto-rollback.sh      # 自动回滚三负例回归（result / exit code / failed.sha；输出 ROLLBACK TEST n/3）
bash tools/test_cooldown_guard.sh      # 部署冷却守卫三例（409 跳过 / 正常部署 / 超时失败；输出 COOLDOWN GUARD 行）
bash tools/online-health.sh            # 线上健康巡检：/VERSION、/、主 JS、CSS、/api/health；输出 ONLINE HEALTH 行，任一 fail exit 1
bash tools/online-latency.sh           # 箱内拆延迟：5 项各 3 次，DNS/TCP/TLS/TTFB/total + localhost 对照；输出 ONLINE LATENCY 行
node tools/check_headers.mjs --warn-only  # 响应头门禁：HTML no-cache、静态 immutable、CSP/HSTS；平台缺失只告警
bash tools/test_heartbeat_stats.sh    # 心跳写入统计工具的离线测试（3 个情形；纯日志解析）
bash tools/test_nginx_patch.sh        # nginx 配置补丁工具的离线测试（9 个情形；不碰线上配置）
```

其余浏览器套件：`npm run test:settings`（界面设置与账号开关）、`test:perf`、`test:graph`、`test:defects`、
`test:persistence`、`test:overflow`、`test:offline`、`test:offline:sw`（4 条离线 + 3 条 SW 更新）、
`test:lazy:csp`（17 路由 + 2 条 CSP 负例）、`test:lazy:csp:firefox`（同套 Firefox 版）、
`test:title-prefetch`（首帧/剧情预取 5 条）、`test:title-prefetch:firefox`（同套 Firefox 版）、`test:play`。19 组一键：`bash tools/run_regression_19.sh`。
**完整回归前按清单全跑**（见 [技术测试计划](docs/20261129-1459-技术测试计划-Doubao.md)）。

**持续集成（v3.4.56 起）**：推到 GitHub 后流水线自动跑同一份清单（Node 22 与 24 各跑一遍账号相关套件，另加
Firefox 内核的引擎回归、17 路由 SRI/CSP 懒加载与标题预取），约 8 分钟。`package.json` 里每新增一个测试脚本都必须同时加进
`.github/workflows/test.yml`，否则静态契约会拦。部署不依赖流水线结果（盒子从 GitCode 拉取）。

改动完成门槛：`npm test` 全过 + `npm run test:syntax` + `npm run test:e2e` + 涉及账号时 `test:account`、
`test:account:e2e`、`test:cloud` + `git diff --check`。测试只在 InstaBox 盒子的测试目录跑（本机只改代码）。

## 远程仓库与云端测试

| 远程名 | 地址 | 作用 |
| --- | --- | --- |
| `gitcode` | gitcode.com/laotongtian/gayme | **部署主源**：盒子的 root 计划任务每 3 分钟从这里拉取并自动部署（2026-11-24 在盒子上实测确认）。**AtomGit（atomgit.com）与本仓库是同一份代码的两个域名，不是第三个远程——不要重复配置/核对** |
| `origin` | github.com/pixian5/gayme（代码托管） | 镜像；持续集成（GitHub Actions）在这里跑。gitee 远程已彻底移除 |

> **`origin` 永远是 GitHub，这是硬规约**（2026-11-01 定）。gitcode 不得占用 `origin` 这个名字。
> **部署主源是 `gitcode`**：盒子上的部署克隆 `/data/home/gayme-deploy` 只配了 GitCode 一个远端。
> 此前文档写的「GitHub 是部署主源」已过时——只推 GitHub 不会触发部署。
> 双远程 `main` 应指向同一提交，版本同步后用 `git ls-remote gitcode main` 与 `git ls-remote origin main` 核对。
> **atomgit.com/laotongtian/gayme 与 gitcode.com/laotongtian/gayme 是同一个仓库**（两个域名指向同一托管），
> 无需单独添加远程、也不要在同步核对里重复计数。
> **GitHub 推送踩坑**：`curl https://api.github.com` 能通不代表 `git push` 能过——本沙箱 git 走
> GnuTLS，上传大包会报 `GnuTLS recv error (-110)`，需
> `git config http.postBuffer 524288000`（必要时再加 `http.version HTTP/1.1`）。

GitHub 上的分支：`main`（开发主线）+ `gh-pages`（只放跳转页，旧 Pages 链接 301 到当前测试站）。
本地 `main` 跟踪 `origin/main`（= GitHub），所以裸 `git push` 只推 GitHub、**不会触发部署**。
同步部署时必须显式推部署主源：`git push gitcode main`（推完盒子计划任务 3 分钟内自动部署），再 `git push origin main` 同步镜像。

**部署重启门禁（2026-12-05 起）**：
- `tools/should-restart.sh` 按运行时 allowlist 判定：`server/`、`client/`、`js/`、`css/`、`assets/`、`audio/`、`fonts/`、`icons/` 与 `index.html`/`sw.js`/`manifest.webmanifest`/`VERSION` 等站点产物才 `restart`。
- `skip` 不代表「不用部署」，只代表「不用重启」；cron 仍会拉取并同步站点。
- `tools/` 与 `.github/` 改动不会再误报 `restart`，按非运行时变更 `skip`。
- cron 只做 `git fetch` + `reset --hard` + 按需重启，不构建、不测试。

盒子侧验证：`bash tools/box-log-check.sh <部署日志>`。
盒内探针：`bash tools/box-probe.sh`——INP 需真实浏览器、盒内不测，改用 TTFB（多次取中位）+ 静态资源 `content-encoding` + CDN 命中（`cf-cache-status`/`x-cache`）三项替代。
盒内探针门限：TTFB 中位 >1200ms 打印 `PROBE_WARN ttfb` 并 exit 1；`content-encoding` 非 gzip/br 打印 `PROBE_WARN encoding`；无告警打印 `PROBE OK`。
部署后自检：`tools/box_cron_deploy.sh` 在部署成功后自动执行 `bash tools/box-probe.sh`，把 `PROBE OK`/`PROBE_WARN` 原文写入部署日志；探针失败只告警，不阻止部署。
生效说明：3.5.18 起探针接入部署成功路径；首次由安装脚本自更新后的下一轮部署开始实际执行。

**12:12 之后待验（2026-12-05）结果**：
- 部署前 `14:01 CST`：`/VERSION` HTTP **200**、正文 **`3.5.14`**；`/api/health` HTTP **200**、`version=3.5.14`、`database=ok`、`ok=true`。
- 部署后 `14:03 CST`：`/VERSION` HTTP **200**、正文 **`3.5.15`**；`/api/health` HTTP **200**、`version=3.5.15`、`database=ok`、`ok=true`。
- 盒子 `06:03:03Z` 生成真实观测行：`2026-12-05 06:03:03 should-restart: restart (32b373e→40b1dee)`；`bash tools/box-log-check.sh` 判定：观测行有、最后判定 `restart`、短 SHA 合法。
- `06:03:04Z` 部署成功 `32b373e→40b1dee v3.5.15`；发版自检核心 **20/20**；INP/首样本/CDN 三项非核心因盒内无 `node` 未跑通（不阻断部署）。

云端（干净克隆）跑测试，一条链路可复现：

```bash
git clone https://github.com/pixian5/gayme.git && cd gayme
npm ci                              # 只装 playwright 包（不含浏览器内核）
npx playwright install chromium     # 首次约 150MB；只跑 npm test 可跳过这步
npx playwright install chromium-headless-shell  # e2e 用 headless shell，部分版本不随 chromium 安装
npx playwright install-deps chromium           # 精简镜像缺 libatk 等系统库时补装
npm test && npm run test:syntax     # Node 原生测试（79 项）+ 语法检查
npm run test:e2e                    # 运行时回归 ~8s
BROWSER=firefox npm run test:e2e    # Firefox 内核回归（需 npx playwright install firefox）
npm run test:mobile                 # 移动端触控回归 ~5s
npm run test:overflow               # 窄屏玩法溢出扫描 ~150s（390×844 扫全部 95 个玩法节点）
npm run test:defects                # 缺陷回归 11 项（线索/导入导出/XSS/音量/多标签/离线）~20s
npm run test:graph                  # 635 节点全图走查 ~28s
npm run test:play                   # 十画像真人试玩 ~863s（本机 2026-11-29 实测；careful/explore 各约 855s）
```

- 环境要求：Node ≥ 22（本机基线 v24.21）、npm ≥ 10；运行时无需构建，不需要 Python / 虚拟环境；只改首屏资源时跑 `python3 tools/build_bundles.py`（或 `tools/bump_version.py` 自动触发）
- pre-push 钩子（`.githooks/pre-push`，已装到 `.git/hooks`）只跑 `npm test` + `test:syntax` +
  `git diff --check`，**不下载浏览器**，云端可直接 push；需要 e2e 时设 `PREPUSH_E2E=1`
- 本地资源（5 首 Ogg、11 张 CG、字体子集）全部入库（226 个跟踪文件、仓库约 15MB），
  云端克隆即完整可跑，不依赖任何外部下载
- 2026-10-29 已用 GitHub 干净克隆实测：静态 46/46、e2e / graph / play 全过
  （详见 [docs/20261029-1318-GitHub云端测试基线-Doubao.md](docs/20261029-1318-GitHub云端测试基线-Doubao.md)）

## 历史静态镜像（Hugging Face，已停更）

- 状态：仅作历史技术存档，不作为测试入口
- Space：https://huggingface.co/spaces/xbzsb/sakura-letters （static SDK）
- 直连页面：https://xbzsb-sakura-letters.static.hf.space/index.html
- 同步：`HF_TOKEN=hf_xxx bash tools/deploy_hf.sh`（token 走环境变量，**不要写进仓库**）；
  脚本只同步运行文件（HTML / css / js / fonts / audio / assets / icons），
  Space 的 README 用 `tools/hf-space-readme.md`（带 `sdk: static` frontmatter）
- 坑：HF 拒绝裸二进制推送，webp / ogg / woff2 / png 必须走 Git LFS（落到 HF 的 Xet 存储），
  脚本会自动补 `.gitattributes` 规则；写死在首个提交里再改规则的话要 `git commit --amend`
  重写，否则旧 blob 仍在推送范围内被拒
- 直连域名是 `<user>-<space>.static.hf.space`（注意多一层 `.static`，
  `author-name.hf.space` 会 404）
- 详细记录 → [docs/20261029-1644-抱脸部署-Doubao.md](docs/20261029-1644-抱脸部署-Doubao.md)

## 【当前开发进度】
- **v3.5.215**（2026-12-21 17:00）：写作玩法打错字毫无反馈——`.mg-poem .err`（红字+抖动）样式存在但 `render()` 从不产出 err span，打错一个字界面毫无变化，像「输入框失灵」→ 正确前缀后那一个字标红加粗抖动，分数行写「第 4 字打错了」；输入框聚焦后滚进可视区中间（防手机软键盘顶出屏幕）。`npm test` 169/169。

- **v3.5.214**（2026-12-21 16:20）：迷你玩法「跑步·节奏」手机无法操作（只监听键盘方向键，箭头无 click/touch，3 个节点 combo 恒 0，只能跳过或等 10s 超时）→ 补左右两个大按钮（min-height 96px、该按一侧高亮、错按闪红归零），键盘照旧；连带修跳过键压标题、combo 折行、涂色横屏溢出 29px、「隐藏目标 2」撑出 62px 框、错按后 180ms 内不显示清零。`npm test` 168/168。

- v3.5.213（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 205 步 0 报错）：长段落底部只写「▼ 下翻」，玩家不知道 6 页要翻几次；同时提示条（bottom 12 / 14px）压住正文末行——320×480 有 7 个节点被压 18×5px、844×390 有 5 个；根因是正文上限四个视口都写死 42vh，比框内可用高度还高 4px。改为 `▼ 下翻 2/6`（`dialogPageInfo` 按 0.82 屏步长算总页/当前页）、正文上限改 `calc(52vh|56vh - 52px)`、提示条压扁下移进 padding 安全区。三视口「提示 ∩ 末行」0px²。契约 1 条 + defects e2e 1i 三档。npm test 167/167。详细见 [翻页提示压末行且不知还剩几页](docs/20261221-1500-翻页提示压末行且不知还剩几页-v3.5.213-Doubao.md)、[当前开发进度](docs/20261221-1500-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1500-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1500-发布3.5.213线上核对-v3.5.213-Doubao.md)。
- v3.5.212（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 206 步 0 报错）：窄屏三人同框（d4_noon_2 / true_7 / true_break_6 / afterword_three）每个立绘 60% 宽、站位 4%/31%/96%，右角色压住中间角色 176px，320×480 实测中间角色只剩一条头发；引擎写入 `data-count`，窄屏三人改 50% 宽 + 左右贴边 + 中间 27%，三人脸心间距 320 下 86/74、390 下 105/90。契约 1 条 + defects e2e 1h 两档。npm test 166/166。详细见 [三人同框中间角色被盖住脸](docs/20261221-1419-三人同框中间角色被盖住脸-v3.5.212-Doubao.md)、[当前开发进度](docs/20261221-1419-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1419-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1419-发布3.5.212线上核对-v3.5.212-Doubao.md)。
- v3.5.211（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 204 步 0 报错）：正文用手滑到底后底部仍写「▼ 下翻」，点下去却直接跳句；改为正文 scroll 事件同步提示（到底显示「▼」），并补 PageDown/↓ 前翻、PageUp/↑ 回翻（不推进节点）。另：上游已删除托管 CI 工作流，本轮补本地全量入口 `npm run test:all`（scripts/run-all-tests.sh，36 个 test* + 2 个 tools 脚本），static 契约改为核对本地入口。契约 1 条 + defects e2e 1g。npm test 165/165。详细见 [正文滑到底仍提示下翻](docs/20261221-1402-正文滑到底仍提示下翻-v3.5.211-Doubao.md)、[当前开发进度](docs/20261221-1402-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1402-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1402-发布3.5.211线上核对-v3.5.211-Doubao.md)。
- v3.5.210（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 205 步 0 报错）：320×480 正文上限 42vh，最长节点 417 字溢出 767px；打字时贴底跟随、打完停在文末，原来点一下就跳下一句，前面大段读不到。改为「先翻页再推进」：打字结束回文首，点击/空格/回车/自动播放先翻约 0.82 屏，翻到底才推进；溢出时提示「▼ 下翻」。实测该节点 166/332/498/664→767 五次翻页后才进下一句。契约 1 条 + defects e2e 1f 两档。npm test 164/164。详细见 [长对白只能看最后一段](docs/20261221-1312-长对白只能看最后一段-v3.5.210-Doubao.md)、[当前开发进度](docs/20261221-1312-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1312-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1312-发布3.5.210线上核对-v3.5.210-Doubao.md)。
- v3.5.209（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 206 步 0 报错）：320×480 心条是 160×80 竖卡，整块盖住右侧立绘的脸（x152–312 / y58–138）；窄屏/矮屏改成一排小徽章（247×25，隐藏进度条、名字 10px / 心形 9px），窄屏下移到日期条下方，窄屏立绘 88%→70%、横屏 88%→76%。三视口实测心条与立绘头部交集 0px²。契约 1 条 + defects e2e 1e 三档。npm test 163/163。详细见 [窄屏心条压脸](docs/20261221-1250-窄屏心条压住立绘的脸-v3.5.209-Doubao.md)、[当前开发进度](docs/20261221-1250-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1250-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1250-发布3.5.209线上核对-v3.5.209-Doubao.md)。
- v3.5.208（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 204 步 0 报错）：自动播放固定停 1200ms 就跳句——320×480 最长节点 417 字、正文溢出 767px，打字 12.8s 后只停 1.2s；改为基础延迟 + 字数×55ms（约 18 字/秒），417 字实测停留 24.1s，短句约 3.4s；设置项改名「自动模式基础延迟」。契约 1 条 + defects e2e 1d。npm test 162/162。详细见 [自动播放停留](docs/20261221-1213-自动播放不看句子长短-v3.5.208-Doubao.md)、[当前开发进度](docs/20261221-1213-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1213-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1222-发布3.5.208线上核对-v3.5.208-Doubao.md)。
- v3.5.207（2026-12-21 已发布，线上五产物 5/5、fast 冒烟 209 步 0 报错）：横屏 844×390 的 day2_choice 第 4 项「天台透气」bottom=425 被切一半（内容 441 > 屏高 390）；矮屏 gap 18→10、按钮内边距 14×26、提示语 18px，四项 bottom=371 全进屏且可点；24 个选项节点两档全量复扫 0 异常，defects e2e 增 1c。npm test 161/161。详细见 [横屏选项被切](docs/20261221-1147-横屏选项第四项被切-v3.5.207-Doubao.md)、[当前开发进度](docs/20261221-1147-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1147-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1156-发布3.5.207线上核对-v3.5.207-Doubao.md)。
- v3.5.206（2026-12-21 已发布，线上核对 5/5 一致、fast 冒烟 0 报错）：线索气泡「✕ 收起」只有 22px 高（12px 单行文字撑开），气泡还盖着半屏，手机上难点；改 `.clue-close` + 窄屏 40px 触点，并把 `showClueTip` 暴露给 e2e，320×480 / 390×844 实测 40px 且中心命中。npm test 161/161。详细见 [线索气泡收起触点](docs/20261221-1045-线索气泡收起触点只有22px高-v3.5.206-Doubao.md)、[当前开发进度](docs/20261221-1045-当前开发进度-Doubao.md)、[下一步待实现](docs/20261221-1045-下一步待实现-Doubao.md)、[发布与线上核对](docs/20261221-1122-发布3.5.206线上核对-v3.5.206-Doubao.md)。
- v3.5.205（2026-12-21 已发布，线上自检 23/0/3）：环境线索气泡夹紧在屏幕内（详细见 docs）。
- v3.5.204（2026-12-21 已发布，线上自检 25/0/1）：收件箱回信被面板遮挡点不到的问题修复，e2e 收尾挂死修复（详细见 docs）。
- v3.5.203（2026-12-21 已发布，线上自检 24/0/2）：梦境层场景圆改网格自适应，场景卡内滚，醒来/合上 40px（详细见 docs）。
- v3.5.202（2026-12-21 已发布，线上自检 23/0/3）：信件/自由回信面板改正常流排版，矮屏避让顶栏（详细见 docs）。
- v3.5.201（2026-12-21 已发布，线上自检 24/0/2）：矮屏/横屏看不到游戏标题——标题画面内容 601px 被 flex 居中顶成负坐标（320×480 top=-121、844×390 -220），改 `safe center` + 可纵向滚动，标题回 top=16、9 个按钮滚到底可点；e2e 新增标题页断言。npm test 161/161。
- v3.5.200（2026-12-21 已发布，线上自检 24/0/2）：手机长对白读不全——正文上限 30vh→42vh（被迫滚动节点 27→6）；横屏（844×390）对话框原无高度上限、正文压到心条下，新增矮屏规则（框 56vh / 正文 42vh / 18px）；打字机加「贴底自动跟随」。npm test 161/161。
- v3.5.199（2026-12-21 已发布，线上自检 22/0/4）：手机真实整局试玩暴露的可见缺陷——窄屏顶栏压住日期条（320px 重叠 44×25）、选项提示语绝对定位挡住第一个选项导致点不动、玩法浮层期间顶栏幽灵可点状；playtest 支持 `PLAY_VIEWPORT` 手机视口。npm test 161/161，三档 e2e 全绿。
- v3.5.198（2026-12-21 已发布，线上自检 23/0/3）：菜单浮层（存档/读档/设置/图鉴/关键词/CG/流程图/统计/历史）触控放大——关闭键 32×32→40×40、槽位与历史按钮 ≥40 高、设置滑杆 16→40 高；e2e 新增「菜单 ≥40×40 + 滚到底可点」。npm test 161/161。
- v3.5.197（2026-12-21）：横屏 844×390 暴露 27 个玩法浮层按钮在屏外，窄高屏规则由「枚举类名」改为按 `.game-layer` 一族统一处理；触控最小 40px 改用 `pointer:coarse` 判定，说明栏折叠键 26×16→40×40；844/320/390 三档共四项检查全 0，npm test 161/161。详见 `docs/20261221-1945-横屏浮层不可点与触控族规则-v3.5.197-Doubao.md`。
- v3.5.196（2026-12-21）：320×480 下 40 处触控目标小于 40px（锁盘方向键仅 32×24）与后日谈日期条被省略号截断；统一最小触点、锁盘放大到 44×34、日期条改两行；e2e 新增「触点过小/文本被裁」断言；320 与 390 四项全 0，npm test 161/161。详见 `docs/20261221-1910-窄屏触控目标与文本裁切修复-v3.5.196-Doubao.md`。
- v3.5.195（2026-12-21）：overflow e2e 增加纵向可点性契约；修后日谈四件套（proofread/wall/triage/timeline）与 scentmem/postcard 在 320×480 完全不可点（最高 1472px），改为层顶对齐+卡片自滚；320 与 390 全量玩法 0 缺陷，npm test 161/161。详见 `docs/20261221-1835-后日谈六浮层窄高屏不可点与可点性契约-v3.5.195-Doubao.md`。
- v3.5.194（2026-12-21）：320×480 下 19 个玩法浮层（touch/anatomy 类纵排布局）内容溢出且不可滚、底部按钮点不到，统一小高度顶对齐+可纵向滚动；复扫 0 缺陷，npm test 161/161。详见 `docs/20261221-1805-十九个玩法浮层窄高屏不可点修复-v3.5.194-Doubao.md`。
- 2026-12-21 17:55：v3.5.193 已上线（`/VERSION`=3.5.193、sw 缓存 `sakura-v3.5.193`），自检 24 通过 / 0 失败 / 2 known。详见 `docs/20261221-1755-发布3.5.193线上自检通过-v3.5.193-Doubao.md`。
- v3.5.193（2026-12-21）：修 320×480 窄高屏占卜浮层不可点（内容 752px 溢出视口、抽牌堆与「解读」按钮在屏外），小高度改顶对齐+可纵向滚动+压缩牌位；npm test 161/161。详见 `docs/20261221-1740-窄高屏占卜浮层不可点修复-v3.5.193-Doubao.md`。

**小屏布局体检：三档 0 横向溢出（2026-12-21 17:32，未改源码）**：320×480 / 360×640 / 390×844 下 `overflowX` 全 0，对话框宽度 259/296/325px 都在视口内；台词标点与「」配对扫描 0 命中。本轮不凑提交、不改代码。顺手记下：Playwright 测布局要走本地 `python3 -m http.server`，直接 goto 线上会撞入口 000。下一轮方向：多周目文本一致性、选项文案与判定不符、8 个玩法浮层内部溢出。

**已发布 v3.5.192 到线上（2026-12-21 17:12）**：`/VERSION` 已是 3.5.192（GitHub 推送 → 盒内 cron），线上自检 **23 通过 / 0 失败 / 3 known**，五产物逐字节一致（engine **138,988B**，+239B）。这是转向真实缺陷后的第一个线上版本，产品改动只有学姐线二周目那句断台词。

**v3.5.192 修一处二周目可见的断句（2026-12-21 17:05）**：学姐线 `route_senior_1.loopText` 第二行停在「这次，你没有去，半句台词没收尾、`」` 也没闭上——只有二周目读者能看到（一周目 `text` 是完整的）。补全为「…她们那边。」，并加第 61 条契约（剧本每行 `「」` 必须成对，负例实测能抓）。`npm test` **161/161**，指纹 `3.5.192-143ae97f`。同时更正上轮误判：echo/dream 快通兜底不是缺陷（v3.5.147 已核清）。

**线上 v3.5.191 冒烟体检（2026-12-21 16:55）**：移动端 390×844 触控 e2e 全绿；线上 `fast` 试玩 **204 步 / 61.3s / 0 chunk 失败 / 0 报错**（`fast → shiyu_normal`）。唯一异常信号：快通下 `echo-layer`、`dream-layer` 两个浮层不会自己收尾、要靠框架兜底关闭——已记为可见缺陷候选，下一轮对齐其余 40 个玩法的快进收尾。

**已发布 v3.5.191 到线上（2026-12-21 16:35）**：本机无 `instabox` CLI，改走「推 GitHub → 盒内 cron 拉取」通道，`/VERSION` 连查三次均为 3.5.191。线上自检首轮 19 通过 / 4 失败，复跑 **24 通过 / 0 失败 / 2 known**；首轮 4 红判定为入口 000 抖动——同轮 [4b] `sw.js` 逐字节一致（18,637B）可证。五产物 5/5 一致（engine **138,749B**）。发版完成，后续转向真实可见缺陷。

**v3.5.191 离线回归压到 56 秒（2026-12-20 23:55）**：`FAKE_DROP_FIRST_PATHS` 让断连只挑 `/VERSION` 与 engine（全路径断连每次都要等一轮超时），第 3 段响应头的 `sleep 4` 并入 `GAYME_HEADERS_SLEEP`（默认 4s 不变）；离线回归 78s→**56s**，12 条断言仍全绿。判定强度未降：尝试次数、`--max-time`、known/fail 分流都没动。`npm test` **160/160**，指纹 `3.5.191-a143f966`。

**v3.5.190 4b「200 但 0 字节」护栏进离线回归（2026-12-20 23:05）**：假站点加 `FAKE_EMPTY_ALWAYS`（空体永不恢复）与 `FAKE_DROP_FIRST`（每条路径首次断连）；断言 10→**12 条**：空体必判失败（退出码 1）、每条 000 必被重试吸收。`verify_release.sh` 重试间隔改为可配（`GAYME_RETRY_SLEEP`/`GAYME_VERIFY_SLEEP`，默认 3s/5s 不变），离线回归设 0，整轮 **181s→78s**。三个坑：空体只空一次会被 4b 的重试吸收（负例要持续异常）、`pkill -f` 会杀自己、耗时主因是脚本自身 sleep 不是超时。`npm test` **160/160**，指纹 `3.5.190-9f166873`。

**v3.5.189 假站点补抖动/离线两模式（2026-12-20 21:40）**：`FAKE_DROP_EVERY=N` 让假站点每 N 个请求直接断连（curl 得 000，复现线上入口丢连接），另加「端口无人监听」的离线模式；离线回归断言 6→**10 条**（约 3s）：健康 6 条、抖动下必须 0 失败、离线必须退出码 1。负例 `GAYME_FETCH_ATTEMPTS=1` 跑抖动得 5 条失败，证明断言能抓「重试被删」。`npm test` **160/160**，指纹 `3.5.189-a602a234`。

**v3.5.188 假站点 harness 入库，自检脚本可离线回归（2026-12-20 20:40）**：`tools/test-fixtures/fake_site.py` 只放行首页/VERSION/health/js/css/sw、源码与文档一律 404；`run_verify_offline.sh` 起站跑整轮自检并断言 6 条（退出码、0 失败、4b 五条、404、known 小节、K1 编号），`npm run test:verify-release` 约 2s，CI 已接一步。负例实测：改回旧标题即 FAIL + 退出码 1。踩坑两条：`/VERSION` 误列敏感导致第 1 段 404；仓库 index.html 账号开关是 `content="off"`、线上是空串（假站点按线上改写）。`npm test` **160/160**，指纹 `3.5.188-0609013f`。

**v3.5.187 自检汇总打印「已知告警明细」（2026-12-20 19:35）**：`tools/verify_release.sh` 汇总处新增 `K1/K2…` 逐条列出——known 的落点每轮都在换（v3.5.185 是 `/文档索引.md`、v3.5.186 是 `/.github/workflows/test.yml`），只打条数看不出「哪条在抖」。`tests/static.test.mjs` 的 v3.5.183 契约扩面（不加条），`npm test` **160/160**，指纹 `3.5.187-d8e7aab4`，剧情图 637 节点 / 0 孤儿 / 0 断链；玩法零改动。

**线上 v3.5.186 自检连续第二轮 0 失败（验证轮，2026-12-20 18:32）**：盒子 cron 已部署 v3.5.186，完整自检 **24 通过 / 0 失败 / 2 known**：1–4 段全绿、[4b] 五产物逐字节 **5/5 一致**（engine **137,051B**，比 3.5.185 的 136,650B 长 401B，来自头注与 changelog）、第 5 段 6/7（`/.github/workflows/test.yml` 记 known）。两条观察：①engine 大小随头注单调增长，版本号与字节同时对上，说明部署链确实换了产物；②known 落点每轮不同（上轮 `/文档索引.md`、本轮 `/.github/workflows/test.yml`），正是「入口随机丢约一半连接」的直接证据。本轮未改源码未升版，也未跑试玩画像（自检只覆盖静态产物与接口）。

**线上 v3.5.185 自检首次全绿，取数容错提到 4 次（v3.5.186，2026-12-20 17:34）**：盒子 cron 已部署 v3.5.185，用带 [4b] 段与 000 分流的脚本跑完整轮——1–4 段全绿、**[4b] 五产物逐字节 5/5 一致**（main 6,830B / engine 136,650B / post 184,942B / style 49,079B / sw 18,637B）、第 5 段 6/7（`/文档索引.md` 记 known），**汇总 24 通过 / 0 失败 / 2 known**，这是这套脚本第一次在抖动的盒子上跑出完整的绿。过程中量到根因：入口层**随机丢约一半连接**（连发 `/VERSION` 得 `200,200,000,000,000`，隔 20s、间隔 3s 再发仍是 `200,200,000,000,200`），既不是冷却也不是限速；3 次尝试 0.5³=12.5%，20 条请求下每轮必然留 1–2 条假失败——正是前几轮「失败 2 项」的来源。因此 `get` 改为默认 **4 次尝试**（`GAYME_FETCH_ATTEMPTS` 可覆盖）、单次超时 **12s**，整轮仍能在 5 分钟内完成。

**发版自检区分「入口抖动」与「目录泄露」（v3.5.185，2026-12-20 16:37）**：第 5 段 7 条敏感路径原来不论 000 还是 404 都按「404 通过、否则失败」判，v3.5.183 / v3.5.184 两轮固定留 2 条假失败（`/tests/static.test.mjs`、`/tools/box_cron_deploy.sh` 返回 000，手工 HEAD 复核均 404）。现在第 1 段记 `SITE_ONLINE`、第 5 段分流：**404 通过 / 站点在线 + 000 记 `WARN(known)` / 站点离线 + 000 判失败 / 其它状态码判泄露**。用本地假站点做了双向验证：站点在线 + 敏感路径断连 → 4 条 000 记 known、3 条 404 通过（汇总「已知告警」不计失败）；站点 `/VERSION` 返回 500 + 断连 → 同样 4 条 000 改判失败，确保整站故障不被当抖动放过。契约在同一条用例里扩面（不加条）：`npm test` **160/160**，指纹 `3.5.185-0121c7f3`。本轮未跑成真机核对（本地升到 3.5.185、线上仍 3.5.184，`/VERSION` 与 [4b] 必然不一致，属脚本正确行为），下一轮补。

**线上 v3.5.183 自检 + 404 检查时长收口（v3.5.184，2026-12-20 15:50）**：新 [4b] 段首次实战——线上五产物逐字节 **5/5 一致**（main 6,830B / engine **135,830B** / post 184,942B / style 49,079B / sw 18,637B；engine 比 v3.5.182 长的 391B 来自头注与 changelog 文本，版本号相同、字节已变，只有逐字节比对能确认）。1–4 段亦全绿（`/VERSION` 3.5.183、health ok / database ok / 版本一致、X-Frame-Options + CSP、首页 `?v=3.5.183`、账号同源、sw 缓存仓版本正确）。同时暴露：第 5 段 7 条敏感路径串行 + `head_code` 原「3 次 × 15s、间隔 4s」，入口一抖总时长冲破 300s，两次跑都被 `timeout` 截断；已把 `head_code` 收成「**2 次 × 8s、间隔 2s**」（只用于 404 检查，下载产物的 `get` 仍 3 × 15s），最坏耗时 ~315s → ~112s。改后整轮跑完：**通过 23 / 失败 2**，两条失败是 `/tests/static.test.mjs`、`/tools/box_cron_deploy.sh` 返回 000，**手工 HEAD 复核均 404**——入口层抖动，非泄露。

**发版自检补「产物逐字节核对」与入口层重试（v3.5.183，2026-12-20 14:35）**：`tools/verify_release.sh` 原来只核版本/health/响应头/缓存标记/敏感路径，**从不比对线上产物字节**——今早手工核对时踩过「路径拼错 + curl 000 不落盘 → `cmp -s` 报非 0、`wc -c` 空串被读成一致」的假绿。本轮新增 **[4b] 产物逐字节核对**：`js/main.bundle.js`、`js/engine.bundle.js`、`js/post.bundle.js`、`css/style.css`、`sw.js` 五条，要求「200 + 非空 + `cmp -s` 0」并打印两侧字节数，下载失败重试 3 次；同时给 `get`/`head_code`/`headers_of` 三个取数函数加「000/空 → 重试 3 次」。线上实测：改前 `/api/health` 000、4 条敏感路径 000 全判失败（入口抖动假失败）；改后版本/health/响应头/首页标记全过，**4b 五产物 5/5 一致**（6,830 / 135,439 / 184,942 / 49,079 / 18,637 B），敏感路径 6/7（`/文档索引.md` 重试 3 次仍 000）。`npm test` **160/160**（新增 1 条契约锁住逐字节核对与重试，防止以后被删）。

**`sunan` 浮层异常取样 2 次未复现（v3.5.182 观测项，2026-12-20 13:28）**：未定性清单里挂着「`sunan` 曾出现 2 浮层」（同批 `sunan_web` 在同节点 85 浮层属健康基线）。本轮线上补 2 次：第 1 次通过、0 报错；第 2 次 **`sunan → sunian_bad`，369 步 / 59.6s，浮层 85 节点**、跳过 85 / 兜底 0 / 快通 0、chunk 失败 0、等加载 0，与基线一致，**未复现**。另澄清 `constellation` 并非试玩画像名（画像仅 11 个），而是剧情星座玩法节点，无法定向取样——该条从「待取样」改为「**等触发**」，全量回归时若 `dumpChoiceIntercept` 落盘再据现场判。本轮未改源码未升版。

**线上 v3.5.182 部署核对 + `fast` 冒烟通过（验证轮，2026-12-20 12:34）**：v3.5.182（索引契约扩面，仅测试与文档）已由盒子 cron 自动部署。核对：`/VERSION`=`3.5.182`、`/api/health`=`ok:true / database ok / version 3.5.182`、首页 200 / 18,715 B / `v=3.5.182-defb1b02` **6 处**、`js/engine.bundle.js` 135,439 B / `js/post.bundle.js` 184,942 B / `sw.js` 18,637 B 三者与本地 **`cmp` 逐字节一致**。线上 `fast` 冒烟：**`fast → shiyu_normal`，202 步 / 63.5s，0 控制台错误**（1/1，72.6s 含浏览器启动），玩法兜底 2 / 快通 35、浮层 37、chunk 失败 0、等加载仅 2 拍（各 0.2s）。入口层抖动：`/VERSION` 首 000 后 200，`engine` 首 000，`post` 连 2 次 000 后 200，`sw` 首 200——均为建连失败，拿到 200 后内容全一致。本轮未改源码、未升版、未跑全量 11 画像（产物 diff 仅头注文本 + 版本号，`fast` 已覆盖主链路）。

**索引契约扩到 `经验/`，补收 3 篇漏收经验（v3.5.182，P2 文档治理，2026-12-20 11:26）**：v3.5.181 只把 `docs/` 顶层纳入索引契约，`文档索引.md` 的「## 经验」章节仍是手写表格。实测 `经验/` **16 篇**里索引只链 **13 篇**，漏收 `经验/内存泄漏与IntersectionObserver经验.md`、`经验/账号与云存档经验.md`、`经验/Fallback镜像发布经验.md`（经验链接 0 断链，仍只缺收录）。本轮补 3 行（类别 + 要点，取自各文件小节结论），并把第 60 条契约扩面：`经验/` 每个 `.md` 都要以真实链接进索引、索引里的经验链接不得断链。结果：经验收录 **13→16**、漏收 **3→0**，`docs/` 顶层仍 919/919；负例实测（临时新建 `经验/临时负例经验.md` 不登记 → 报「这些经验文件写了但没进 文档索引.md：」+`# fail 1`，删除后复绿）。`npm test` **159/159**（扩面不加条），指纹 `3.5.182-defb1b02`（engine br 42,682）；仅测试与文档，未部署未跑 e2e。

**docs 索引补齐 10 篇漏收 + 新增索引一致性契约（v3.5.181，P2 文档治理，2026-12-20 02:46）**：`文档索引.md` 顶层规约二写着「写了文档必须同步更新本索引」，但一直没检查。全量体检 `docs/` 顶层 **919 篇**，发现 **10 篇从未被索引收录**（`20261206-1532-409首访与复访验证-v3.5.56-Doubao.md`；2026-12-11 21:16 / 22:03 / 22:20 / 23:03 四轮的 `当前开发进度` 与 `下一步待实现` 共 8 篇；`部署待办-3.5.10到3.5.14.md`）。本轮在索引里新增「## 补收（2026-12-20 补齐历史漏收文档）」补录这 10 篇（逐条写版本/指纹/结论，不用「见正文」）；同时给 `tests/consistency.test.mjs` 加第 **60** 条契约：`docs/` 顶层每个 `.md` 都要以 `docs/<文件名>` 形式的真实链接出现在索引里（解码 URL 编码、容忍锚点），且索引与 README 的 `docs/*.md` 链接必须能在磁盘找到。体检结果：未收录 **10 → 0**、断链 **0 → 0**（索引 916 条 / README 691 条链接）；负例实测——临时写一篇不登记 → 契约报「这些文档写了但没进 文档索引.md」且 `# fail 1`，删除后复绿。`npm test` **159/159**（consistency 60 条、story-graph 30 条，19.8s），指纹 `3.5.181-c58b7df1`；仅测试与文档，玩法/剧本/判定/样式零改动。

**lazy-csp 拆成共享 harness + 4 个分区用例（v3.5.180，P2 #13，2026-12-18 15:13）**：原 1,639 行 / 22 条用例单文件拆为 `lazy-csp-helpers.mjs`（193 行）+ `lazy-csp-load.e2e.mjs`（9 条）/ `lazy-csp-gap.e2e.mjs`（6 条）/ `lazy-csp-hedge.e2e.mjs`（4 条）/ `lazy-csp-gamekit.e2e.mjs`（3 条）+ 17 行入口 runner；旧命令 `node tests/browser/lazy-csp.e2e.mjs`、Firefox 入口与 `--test-name-pattern` 单跑方式不变，也可直接单跑分区文件；`tests/consistency.test.mjs` 新增 `LAZY_CSP_FILES`/`LAZY_CSP_SOURCE` 合并读 6 文件（原 18 处单文件读取全改）+ 第 59 条拆分契约，跨内核门禁改读 `lazy-csp-helpers.mjs`；曾加 4 个 `test:lazy:csp:*` npm 脚本被 `tests/static.test.mjs` 第 117 条 CI 全量清单判红，撤回脚本（补进 CI 会重复跑全量），`package.json` 测试脚本保持原样。验证：`npm test` **158/158**（consistency **59 条**、story-graph 30 条，30.8s）、`lazy-csp` Chromium **22/22**（171.5s，0 fail）、`--test-name-pattern` 单条筛选 **1/1**（5.2s）、直接跑 `lazy-csp-gamekit.e2e.mjs` **3/3**（31.6s）、`audit --strict` 637/637 + 979 边 0 断链；版本 3.5.179 → **3.5.180**，`js/engine.js` 头注 + `GAME_CHANGELOG` 首条补 v3.5.180，`GAME_VERSION` 同步，bump 后补头注再重建，指纹 **`3.5.180-546ce9ee`**（engine.bundle 134,632B / br 42,371B；仅测试脚本、头注与版本号，玩法规则、剧本、判定与样式零改动）；源码提交 **`70a2145`** 推 origin + gitcode；Instabox 15:15:26 CST `/VERSION` 返回 3.5.180（15:16:10 以 200 确认）、15:16:51 CST health `version=3.5.180`/`database=ok`、15:16:53 CST 首页 200/18,715B 指纹 6 处、15:17:20 CST engine 134,632B、15:17:22 CST sw 18,637B、15:17:24 CST post 184,942B 与本地 `cmp` 一致；线上 `fast` 冒烟首跑通过 0 重开：**205 步 / 66.9s / 兜底 2 快通 37 / 选项 12 回信 0 / 浮层节点 39 / chunk失败 0 重试 0 / 剧本 1（0/0）/ 标题 1（0/0）/ 0 报错 / 等加载 2 拍（`d1_night_stars`、`d5_palette` 各 0.2s）→ `shiyu_normal`**。

**线上 v3.5.180 全量 11 画像回归 11/11（验证轮，2026-12-18 16:02）**：v3.5.180（P2 #13 lazy-csp 拆分）上线后只跑过 `fast` 冒烟，本轮线上全量 + 单画像补跑：**11/11 到达结局、0 控制台错误、3,969 步**（首轮 10/11，`fast`/`lazy` 各重开 1 次通过、`xiazhi` 3 次 `page.goto ERR_TIMED_OUT` 用尽；补跑 `xiazhi` 首跑即过 361 步/56.2s → `xiazhi_good`），11 个落点与 v3.5.179 一致；浮层节点 885、玩法 跳过 677 / 完成 90 / 兜底 82 / 快通 36、等加载仅 `fast` 1 拍 0.2s；含补跑 16 次导航尝试失败 5 次（31.3%，全部 `ERR_TIMED_OUT`），维持收窄到 Instabox 盒子 / 隧道入口层；v3.5.180 未改玩法规则/剧本/判定/样式。

**同一 kind 的玩法浮层重复创建先收掉旧层（v3.5.179，2026-12-18 13:13）**：`js/gamekit.js` 的 `createShell(options)` 原来直接 `document.createElement("div")` 新建 `.game-layer`，不查同 `kind` 是否已挂着；上游重复调用或旧层异常未清理时会叠出两个同 id 浮层，旧层 60s 停留提醒 / 180s 自动跳过 / 快通计时器仍在跑、说明栏还挂着、生命周期多算一份。现 `createShell` 开头（建新层之前）查 ``document.getElementById(`${kind}-layer`)`` 且带 `.game-layer` 类：`console.warn` 一条并优先调用旧层挂载的幂等 `stale.__gkCleanup()`（停计时器、移说明栏、移除 layer、注销生命周期），无该属性则 `stale.remove()` 兜底；`cleanup()` 定义后加 `layer.__gkCleanup = cleanup;`；旧层迟到 `finish()` 被 `cleaned` 守卫挡掉、迟到 `cleanup()` 不误删新层。`js/engine.js` 头注 + `GAME_CHANGELOG` 首条 v3.5.179；`tests/consistency.test.mjs` 第 58 条契约；`tests/browser/lazy-csp.e2e.mjs` 第 22 条 `DUPLICATE_SHELL`（单跑 1/1 5.17s；反证关守卫 `expected 1 / actual 2`）。验证：`npm test` **157/157**（consistency 58 条、story-graph 30 条）、`lazy-csp` Chromium **22/22**（165.6s）、audit 637/637 + 979 边 0 断链；指纹 `3.5.179-7047c96c`（index 6 处、sw 19 处）；post br 44,595B / raw 184,942B（+41B / +258B）、engine br 42,239B / raw 134,170B（+336B / +708B，仅头注+changelog）；main br 2,422B、title br 3,829B、story br 94,974B、fflate br 4,762B；玩法规则、剧本、判定与样式零改动。**已部署并核对**（`89473d9` 推双远端；13:15:10 CST `/VERSION=3.5.179`、13:15:18 CST health `version=3.5.179`/`database=ok`、13:15:19 CST 首页 `3.5.179-7047c96c` 6 处、post/engine/sw/gamekit 与本地一致），线上 `fast` 冒烟重开 1 次后通过 206 步/62.9s/0 报错 → `shiyu_normal`；未跑线上全量。详见 [同 kind 玩法浮层重复创建先收掉旧层](docs/20261218-1313-重复创建同种玩法浮层先收掉旧层-v3.5.179-Doubao.md)、[当前开发进度](docs/20261218-1313-当前开发进度-Doubao.md)、[下一步待实现](docs/20261218-1313-下一步待实现-Doubao.md)。

**线上 v3.5.179 全量 11 画像回归 11/11（验证轮，2026-12-18 14:59）**：v3.5.179 `createShell` 同 kind 去重上线后只跑过 `fast` 冒烟，本轮线上全量 + 单画像补跑：**11/11 到达结局、0 控制台错误、3,820 步**，11 个落点与 v3.5.178 基线一致（`fast` 202/64.6/兜底 2 快通 39/浮层 41；`xiazhi` 325/110.7/84；`reverse` 341/109.6/85；`lazy` 328/112.1/85；`loop` 353/112.5/84（学姐线已进入）；`shiyu_bad` 372/58.2/85；`careful` 401/206.3/完成 45 兜底 40/85；`explore` 407/208.8/完成 45 兜底 40/85 → `sunian_good`；`sunan_web` 365/60.4/85 → `sunian_normal`；`sunan`（补跑）367/60.8/85 → `sunian_bad`；`xiazhi_rev`（补跑）359/60.6/84）。全画像 `chunk失败 0 重试 0`、`剧本加载 1 次（0/0）`、`标题加载 1 次（0/0）`、`选项 12 回信 0`；等加载仅 `fast` 2 拍（`d1_night_stars`/`d2_dreamweave` 各 0.2s），其余 10 画像 0 拍。首轮（`/tmp/online-11-35179.log`，约 604.2s）**9/11**：`sunan`、`xiazhi_rev` 各 3 次 `page.goto` 失败用尽重开，`sunan_web` 重开 2 次后通过；补跑 `sunan` 重开 1 次过 367/60.8s、`xiazhi_rev` 首跑过 359/60.6s。全轮入口失败 9 次 / 20 次导航尝试（约 45%，6 超时 + 3 隧道），同期 `/VERSION` 探活 9 次仅 3 次 200 / 6 次 8–10s 超时，14:58:43 核对 `/VERSION=3.5.179`——维持收窄到 Instabox 盒子 / 隧道入口层；`sunan` 85 浮层、`constellation` 截选项均未复现；`PLAY_RETRIES` 默认 2 救回 `sunan_web` 1 个，另 2 个补跑即过，暂不改默认。版本保持 3.5.179（未改源码、未升版）。

**线上 v3.5.178 全量 11 画像回归 11/11（验证轮，2026-12-18 13:02）**：v3.5.177 焦点交还 / v3.5.178 构建指纹上线后只跑过 `fast` 冒烟，本轮线上全量 + 单画像补跑：**11/11 到达结局、0 控制台错误、3,891 步**，11 个落点与 v3.5.175 基线一致（`fast` 204/62.9 → `shiyu_normal`；`lazy` 348/75.7；`loop` 361/88.7（学姐线已进入）；`xiazhi` 342/88.7；`reverse` 370/83.1；`shiyu_bad` 371/60.7；`careful` 402/198.7（完成 45 兜底 40）；`explore` 404/201.7 → `sunian_good`（完成 45 兜底 40）；`sunan_web` 364/70.7 → `sunian_normal`；`sunan` 370/60.3 → `sunian_bad`；`xiazhi_rev` 355/65.8）。全画像 `chunk失败 0 重试 0`、`剧本加载 1 次（0/0）`、`标题加载 1 次（0/0）`、`选项 12 回信 0`；等加载仅 `fast` 3 拍（`d1_night_stars`、`d5_palette`、`d4_shadow` 各 0.2s），其余 10 画像 0 拍。首轮（`/tmp/online-11-35178.log`，642.0s）10/11：`shiyu_bad` 连续 3 次 `page.goto` `ERR_TIMED_OUT` 用尽重开（`[play] shiyu_bad 画像没跑完`），自动重开 8 次（`lazy` 2、`loop` 1、`xiazhi` 1、`shiyu_bad` 2、`sunan` 2）救回 `lazy`/`loop`/`xiazhi`/`sunan`；单画像补跑 `PERSONA=shiyu_bad`（`/tmp/online-shiyubad-35178.log`，97.1s）首跑仍 `ERR_TIMED_OUT`、重开 1 次后通过 371 步/60.7s → `shiyu_bad`。入口失败 9 次 / 21 次导航尝试（约 43%），同期 `/VERSION` 探活 6 次 4 次 200（1.10–1.29s）/ 2 次 6s 超时，单局耗时较 3.5.175 基线偏慢（`careful` 198.7 vs 168.3s、`explore` 201.7 vs 175.0s）——维持收窄到 Instabox 盒子/隧道入口层；`sunan` 85 浮层、`constellation` 截选项均未复现；`PLAY_RETRIES` 默认 2 评估数据点：救回 4 个画像、`shiyu_bad` 用尽后补跑第 2 次过，暂不改默认。版本保持 3.5.178（未改源码、未升版）。

**构建脚本单跑自动重算资源指纹（v3.5.178，2026-12-18 11:18）**：单独运行 `tools/build_bundles.py` 会把 `index.html` / `sw.js` 的 `?v=<版本>-<8位指纹>` 重置为裸版本号，发布后可能命中 immutable 旧缓存（v3.5.177 反证重建已踩过两次，只能手工补跑 `bump_version.py` 恢复）。现 `tools/asset_fingerprint.py` 拆出 `apply_fingerprint()` 并新增 `--apply-only`，`tools/build_bundles.py` 补 `import sys` 并在结尾（`gen_sri.mjs` 与清理旧包之后）默认自动调用 `asset_fingerprint.py --apply-only`（不设 `GAYME_SKIP_FINGERPRINT` 时）；`bump_version.py` 发起的构建带 `GAYME_SKIP_FINGERPRINT=1`，由 bump 结尾统一算一次，指纹口径与顺序不变；`js/engine.js` 头注 + `GAME_CHANGELOG` 首条新增 v3.5.178（仅头注/changelog，engine br 41,720→41,903B，+183B），`tests/consistency.test.mjs` 新增第 57 条契约（自动指纹调用与顺序、`--apply-only`/`GAYME_SKIP_FINGERPRINT`、`import sys`、bump 不跳过重建、index 带指纹）。`npm test` **156/156**（consistency **57 条**、story-graph 30 条）、lazy-csp Chromium **21/21**（163.97s）、audit 637/637 + 979 边 0 断链；探针（`/tmp/build-35178-probe.log`）：无改动直跑保持 `3.5.178-56f03748`（不再退回裸版本）、临时改 `css/style.css` 后直跑自动变 `3.5.178-77ea0dc0`、还原后回到 `56f03748`、复跑 bump 只 1 次构建 + 1 次指纹。指纹 `3.5.178-56f03748`；`57a87f8` 推 origin + gitcode；11:27:17 CST `/VERSION=3.5.178`、11:28:01 CST health `version=3.5.178`/`database=ok`、11:28:24 CST 首页 200/18,715B 指纹 6 处、线上 engine 133,462B 与 sw 18,637B 均与本地逐字节一致；线上 `fast` 冒烟第 1 次 `page.goto` `ERR_TIMED_OUT` 自动重开 1 次后通过 202 步/60.1s/0 报错/浮层 42/等加载 1 拍（`d1_night_stars` 0.2s）→ `shiyu_normal`。P2 #14 完成；玩法规则、剧本、判定与样式零改动。

**玩法浮层退出后焦点交还新节点（v3.5.177，2026-12-18 10:57）**：结果面板「继续」/未结算「跳过这个玩法」/Esc 关掉玩法浮层时，原焦点按钮随 `cleanup()` 一起被移除，`document.activeElement` 落回 body，读屏听不到下一节点正文、键盘焦点也丢了；`js/gamekit.js` 的 `exitNode()` 跳完新节点后调用宿主 `focusNodeContent`（`js/engine.js` 新增，只在焦点确实悬空时补位）：对话框可见（对白/信件/结局）立即落到 `#dialog-text`（`tabindex=0`、`aria-live=polite`，随打字机朗读、空格/回车照旧推进），选项/玩法层先等 `showChoices`/`createShell` 自己的 rAF，仍悬空再在 `#choices`/`.game-layer`/`.mg-overlay` 找首个可见可操作元素兜底。lazy-csp 第 21 条 3 轮用例（继续→对白落 `#dialog-text` 且空格推进；继续→选项落首个 `.choice-btn`；跳过→`#dialog-text`）与 consistency 第 56 条契约；`npm test` **155/155**、lazy-csp Chromium **21/21**（162.4s）、audit 637/637 + 979 边 0 断链；反证去掉 `host.focusNodeContent?.();` 重建后新用例失败（实际 `<BODY id="">`）。指纹 `3.5.177-92490c7d`（post br 44,554B、engine br 41,720B）；`986a0ee` 推 origin + gitcode，11:09:14 CST `/VERSION=3.5.177`、health ok、首页 6 处指纹、线上 post/engine 含新代码；线上 `fast` 冒烟第 1 次通过 207 步/67.3s/0 报错 → `shiyu_normal`（等加载 3 拍）。

**试玩全量验收按画像自动重开入口类失败（v3.5.176，2026-12-18 09:02）**：07:16 验证轮线上全量 11 画像首轮只过 4/11、7 个卡在 `page.goto` 60s 超时（Instabox 盒子 / 隧道入口层间歇不可用），只能人工逐画像复跑（P2 #18）。现 `tests/browser/playtest.e2e.mjs`：`page.goto` 与引擎就绪 `waitForFunction` 两步包进 `try/catch` 并在失败时标 `e.navFailure = true`；原单次执行改名 `runOnce`，新增 `runOne` 重试外壳——只对 `navFailure` 整画像重开，默认最多 2 次（`PLAY_RETRIES` 可调，0 关闭），进页后的卡住 / 控制台报错 / 断言失败不是 `navFailure`、照旧立刻判红；每次重开打印 `[play] 重试 <画像>：第 N 次没打开页面（原因）→ 第 N+1/M 次尝试`，跑完汇总 `[play] 逐画像重试：…`；整条用例上限统一 `m30`（1800s），页面内等待与断言不变。新增 consistency 第 55 条契约（锁默认 2、只两步标 `navFailure`、重试条件与日志 / 汇总行、产品类失败不得标 `navFailure`）；`js/engine.js` 头注 + `GAME_CHANGELOG` 首条 v3.5.176。测试：`npm test` **154/154**（consistency 55 条、story-graph 30 条）、audit 637/637 + 979 边 0 断链；反证 `PLAY_BASE_URL=http://127.0.0.1:9/ PLAY_RETRIES=1 PERSONA=fast` → 恰 2 次尝试、打印重试行与汇总、`# fail 1`；本机 `fast` 整局 202 步/66.5s/浮层 39/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`（等加载 2 拍：`d1_night_stars`、`d4_dial` 各 1 拍/0.2s；未触发重开时不打印重试行与汇总行）。指纹 `3.5.176-e12a4ab5`，main br 2,422B、title br 3,829B、post br 44,517B（未变，gamekit 未动）、engine br 41,345B（+257B 仅头注/changelog）、story br 94,974B；产品玩法与剧本零改动。**已部署并核对**（`9c6890e` 推双远端；09:03:10 CST `/VERSION=3.5.176`、09:03:14 CST health `version=3.5.176`/`database=ok`、09:05:20 CST 首页 `?v=3.5.176-e12a4ab5`（6 处）、09:05:22 CST 线上 `engine.bundle.js` 含 `3.5.176`、09:05:24 CST `post.bundle.js` 200/184,639B；期间首页 / engine / post 多次 15–20s 超时再现盒子抖动）。线上全量 11 画像（`/tmp/online-11-35176.log`，默认 `PLAY_RETRIES=2`，634.0s）：**10/11 单轮完成、0 控制台错误**（fast 202/65.2s、lazy 322/112.9s、xiazhi 322/116.9s、reverse 336/120.4s、loop 341/102.7s、shiyu_bad 371/63.0s、careful 402/189.8s、xiazhi_rev 342/94.1s、sunan_web 350/95.6s、sunan 340/87.3s，落点与基线一致，全画像 `chunk失败 0 重试 0`）；**自动重开 4 个画像共 5 次**：`loop`/`shiyu_bad`/`sunan` 各第 1 次 `ERR_TIMED_OUT` 后第 2 次通过，`explore` 第 1 次 `ERR_TUNNEL_CONNECTION_FAILED`、第 2–3 次 `ERR_TIMED_OUT`（重开 2 次用尽）→ 汇总 `[play] 逐画像重试：loop 重开 1 次，shiyu_bad 重开 1 次，explore 重开 2 次，sunan 重开 1 次` + `[play] explore 画像没跑完` + `# fail 1`；`explore` 另行补跑（`PERSONA=explore`，262.0s：第 1、2 次 `ERR_TIMED_OUT`、第 3/3 次通过——402 步/193.9s/完成 44 兜底 41/浮层 85/chunk失败 0 重试 0/0 报错 → `sunian_good`，`[play] 逐画像重试：explore 重开 2 次`、`# pass 1`）；合并两轮 **v3.5.176 线上 11/11 到达结局、0 控制台错误、3,730 步**，重开共触发 7 次、救回 4 个画像。本轮盒子偏慢（`lazy`/`xiazhi`/`reverse` 单局 113–120s，基线 52–59s），页内加载全为 1 次成功 0 超时。详见 [试玩全量验收按画像自动重开入口类失败](docs/20261218-0902-试玩全量验收按画像自动重开入口类失败-v3.5.176-Doubao.md)、[当前开发进度](docs/20261218-0902-当前开发进度-Doubao.md)、[下一步待实现](docs/20261218-0902-下一步待实现-Doubao.md)。

**线上 v3.5.175 全量 11 画像回归 11/11（验证轮，2026-12-18 07:16）**：对应 P0 #2。线上全量试玩 + 逐画像复跑：**11/11 到达结局、0 控制台错误、3,985 步**，11 个落点与 3.5.161 基线一致；全画像 `chunk失败 0 重试 0`、`剧本加载 1 次（0/0）`、`标题加载 1 次（0/0）`；**等加载只有 `fast` 1 拍（`d5_palette` 1 拍 / 0.2s），其余 10 画像 0 拍**。首轮 4/11 + 7 个 `page.goto` `net::ERR_TIMED_OUT`，逐画像复跑补齐 7/7（复跑又遇 4 次 goto 超时后第 2 次过）；同期 curl 探活 13 次里 6 次 10–12s 无响应而 200 时仅 1.15–1.75s——P0 #3 根因方向收窄到 **Instabox 盒子 / 隧道入口层间歇不可用**，不是页面内 chunk 加载链或 SW 预竞争。未改源码、未升版；详见 [docs/20261218-0716-线上全量11画像回归-v3.5.175-Doubao.md](docs/20261218-0716-线上全量11画像回归-v3.5.175-Doubao.md)。

**玩法结果面板补读屏语义（v3.5.175，2026-12-18 05:07）**：v3.5.172 起玩法结算后焦点落在结果面板「继续」按钮，但 `js/gamekit.js` 的 `showReading()` 生成的只是无中文档语义的 div/button，读屏只念「继续 按钮」听不到本次结算的标题与说明。评估结论：不挂 `role="status"`/`aria-live`（整块动态插入的实时区初始内容常不播报，还会与焦点朗读重复），不在外层已是 `role="dialog"` 的玩法层里再嵌套 dialog；改给结果面板 `role="group"` + `aria-labelledby`（标题唯一 id）+ `aria-describedby`（正文唯一 id），「继续」按钮 `aria-describedby` 同时指向标题与正文——焦点落上按钮即可把结果文案念出（`readingSerial` 递增发 id，类名与 CSS 不变）。lazy-csp 第 20 条 `SETTLED_CLEANUP` 扩 `a11y` 快照并新增 10 条断言（外层层仍 dialog、面板 group、id 唯一且互指、按钮描述指向两 id、标题/正文为本次结算内容、面板内恰好 2 个 id），构建前旧 `post.bundle.js` 首跑第 20 条即 `not ok`（`role=''`）完成反证；新增 consistency 第 54 条契约（锁结构并禁止 `role="dialog"` 与实时状态语义）；`js/engine.js` 头注 + `GAME_CHANGELOG` 首条 v3.5.175。`npm test` **153/153**（consistency 54 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `fast` 整局 205 步/65.0s/浮层 42/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`。指纹 `3.5.175-7bb09635`，post br 44,517B（+52B）、engine br 41,088B（+175B 仅头注/changelog）；产品玩法与剧本零改动；**已部署并核对**（`d3d4aca` 推双远端；05:12:15 CST `/VERSION=3.5.175`、05:13:15 CST health `version=3.5.175`/`database=ok`、首页 `?v=3.5.175-7bb09635`、线上 `post.bundle.js` 200 含 `setAttribute("role","group")`、`engine.bundle.js` 200 含 `3.5.175`），线上 `fast` 整局冒烟第 1 次通过：205 步/64.0s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，等加载 3 拍（3 段：`d1_night_stars` 1 拍/0.2s，`d5_palette` 1 拍/0.2s，`d4_shadow` 1 拍/0.2s）；未跑线上全量 11 画像。详见 [玩法结果面板补读屏语义](docs/20261218-0507-玩法结果面板补读屏语义-v3.5.175-Doubao.md)、[当前开发进度](docs/20261218-0507-当前开发进度-Doubao.md)、[下一步待实现](docs/20261218-0507-下一步待实现-Doubao.md)。

**试玩页面导航与引擎就绪等待上限收进 `PAGE_TIMEOUT`（v3.5.174，2026-12-18 02:59）**：`tests/browser/playtest.e2e.mjs` 的 `page.goto` 60000 与引擎就绪 `waitForFunction` 30000 直接写在调用处，线上盒子抖动要调 goto 上限时得翻调用处，也容易和 `TEST_TIMEOUT` 用例上限混改。现 `tests/browser/test-timeouts.mjs` 新增 `PAGE_TIMEOUT = { goto: 60_000, engineReady: 30_000 }`（数值不变），playtest 改走常量；`consistency` 第 50 条适配 + 新增第 53 条锁导出/导入/引用并禁止写回硬编码；`npm test` **152/152**（consistency 53 条、story-graph 30 条）；本机 `fast` 整局 205 步/59.2s/快通 39 兜底 2/浮层 41/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`；audit 637/637 + 979 边 0 断链；指纹 `3.5.174-5315b532`，main br 2,422B、title br 3,829B、post br 44,465B、engine br 40,913B（+126B 仅头注/changelog）；**03:03:09 CST 已部署**并核对 `/VERSION=3.5.174`、health `version=3.5.174`/`database=ok`（03:03:14 CST）、首页 `?v=3.5.174-5315b532`、post 200（03:04:45 CST，前几次遇盒子偶发空响应）、线上 engine bundle 含 `3.5.174`；线上跑新 playtest 的 `fast` 冒烟：第 1 次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，第 2 次通过 208 步/61.9s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，并输出 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`；本轮产品玩法零改动，未跑全量 11 画像。详见 [试玩导航与引擎就绪等待上限收进常量](docs/20261218-0259-试玩导航与引擎就绪等待上限收进常量-v3.5.174-Doubao.md)、[当前开发进度](docs/20261218-0259-当前开发进度-Doubao.md)、[下一步待实现](docs/20261218-0259-下一步待实现-Doubao.md)。
**试玩等加载诊断按节点记拍数与真实耗时（v3.5.173，2026-12-18 01:02）**：v3.5.172 线上验收遇 Instabox 盒子/隧道抖动时 `[play]` 只有「等加载 792 拍」总数，看不出节点、段数、真实耗时。现 `tests/browser/playtest.e2e.mjs` 的 `runPersona` 新增 `loadingByNode` / `loadingOrder` / `loadingMsByNode` / `loadingRuns` / `loadingSince` / `loadingNode`；`closeLoadingRun()` 在换节点等待前、pending 清空、结局、卡死、超时收尾时把 `Date.now() - loadingSince` 累加到节点并记段数；等满 50s 预算落进卡死判定时记 `stats.stuckLoading={node,waitedMs,ticks,pending}`。`formatLoadingBreakdown(r)` 输出 `（M 段：node A 拍/Xs，…）` 接在 `[play]` 行 `等加载 N 拍` 后；`report` 增打「卡住时的等加载：node=… waited=…ms ticks=… pending=[…]」。测试：`node --check` 通过；真实函数源码验证 `（2 段：d3_tarot 225 拍/45.0s，d4_shiyu_collage 4 拍/0.8s）`、空对象为 `""`；本机 `lazy` 368 步 / 59.3s / 浮层 85 / chunk失败 0 重试 0 / 0 报错（无等待不追加段）。consistency 第 52 条 + 第 50 条适配。`npm test` **151/151**、audit 637/637 + 979 边 0 断链。指纹 `3.5.173-a1a4d42f`，engine br 40,787B（+115B，仅头注/changelog）。已部署并核对（01:06:49 CST `/VERSION=3.5.173`、health `version=3.5.173`/`database=ok`、首页 `?v=3.5.173-a1a4d42f`、post 200、线上 engine bundle 含 `3.5.173`）；线上冒烟 `fast`：第 1 次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，重试通过——205 步 / 63.7s / 快通 40 兜底 2 / 浮层 42 / chunk失败 0 重试 0 / 0 报错 → `shiyu_normal`；新诊断线上首秀输出 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`；本轮产品玩法代码零改动，未跑全量 11 画像。详见 [诊断升级](docs/20261218-0102-试玩等加载诊断按节点记拍数与耗时-v3.5.173-Doubao.md)、[当前开发进度](docs/20261218-0102-当前开发进度-Doubao.md)、[下一步待实现](docs/20261218-0102-下一步待实现-Doubao.md)。
**玩法结算后收走「跳过这个玩法」并停掉自动跳过计时器（v3.5.172，2026-12-16 15:22）**：`createShell.finish()` 把结果面板 append 进 layer 后，说明栏（含 `.gh-skip`「跳过这个玩法」）仍留在 DOM 上，60 秒 `nudgeTimer` 仍会加 `gh-nudge` 提示去跳过，180 秒 `autoSkipTimer` 还会以「已自动跳过这个玩法，继续剧情」直接关掉结果面板跳走（v3.5.168 后按 `resultNext`），快通 `fastCancel` 也在 300ms 后触发 `exitNode()`；结果面板出现后焦点也不在「继续」上。现 `js/gamekit.js` 的 `finish()` 立即清掉 `nudgeTimer` / `autoSkipTimer`、调 `fastCancel?.()`、`helpBar?.remove(); helpBar = null`（声明改 `let`），`showReading` 后 `layer.querySelector(`.${prefix}-reading-close`)?.focus?.({ preventScroll: true })`；入场 rAF 加 `if (!cleaned && !resultSettled)` 防同帧结算抢焦点。Esc 仍走 `exitNode()` 按 `resultNext`。新增 `window.__GAME_KIT_TIMEOUTS__ = { nudge, autoSkip }` 仅 e2e 用。测试：lazy-csp 第 16 条改为断言结算后无说明栏/无跳过（Esc、继续仍 → `d2_evening`；未结算 Esc → `d1_night_home`），新增第 20 条 `SETTLED_CLEANUP`（`nudge:250, autoSkip:700`：未结算 250ms 亮 `gh-nudge`、~700ms 自动跳过到默认 next；结算后等 1300ms 结果面板仍在、仅 1 浮层、节点不动、无 `gh-nudge`、焦点 `.cs-reading-close`，点继续 → `d2_evening`）；反证撤回 3.5.171 版 gamekit 第 20 条 `not ok`。consistency 第 51 条。`npm test` **150/150**、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步 / 59.0s / 浮层 85 / 0 报错。指纹 `3.5.172-6c2176ba`，post br 44,465B（+7B）、engine br 40,672B（+187B）。已部署并核对（15:27:09 CST `/VERSION=3.5.172`、`/api/health` `version=3.5.172`/`database=ok`、首页 `?v=3.5.172-6c2176ba`、post 200 含 `__GAME_KIT_TIMEOUTS__`）。线上验收恰逢 Instabox 盒子/隧道抖动（响应 2.8–4.1s、偶发无响应）：第 1 轮 `fast`/`sunan_web` `ERR_TUNNEL_CONNECTION_FAILED`；第 2 轮 `reverse`/`careful` 同样隧道失败，跑通的 8 个画像（fast/lazy/xiazhi/loop/shiyu_bad/explore/xiazhi_rev/sunan）全部 0 报错 0 chunk 失败到结局（`sunan_web` 被抖动打中 3 次 chunk 超时）；盒子恢复后定向复跑 `reverse`/`careful`/`sunan_web` **3/3 清白通过**（372 步/64.6s、405 步/184.8s、367 步/62.3s，0 报错、chunk失败 0 重试 0）。合并覆盖 **11/11 在 v3.5.172 上清白到达结局（3,881 步 / 0 控制台错误 / 全画像 chunk失败 0 重试 0）**；无单次全量 11/11 归因于同窗口盒子抖动，落点与基线一致。详见 [缺陷与修复](docs/20261216-1522-玩法结算后要收走跳过按钮并停掉自动跳过计时器-v3.5.172-Doubao.md)、[当前开发进度](docs/20261216-1522-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-1522-下一步待实现-Doubao.md)。
**过期对冲迟到成功要兑现当前闸门放行当前占位（v3.5.171，2026-12-16 10:54）**：v3.5.170（慢提示时并行发换 URL 对冲请求）于 10:18:13 CST 部署后线上全量 11 画像 **9/11**——`lazy` 与 `sunan` 双双卡在 `d3_tarot`，实为两件事：① 真缺陷（`lazy`，784 步/163.9s，`chunk失败 3` 为 `nature`/`direct`/`perception` 各超时一次，`loaded=[nature,direct,perception]`、`pending=[]`、`层=[]`、`dialog hidden`）：首版每个占位各自建 `hedgePromise`，`hedgeModule` 成功时只喊自己那个占位的 `hedgeResolve`；上一节点超时作废后发出的旧对冲在新节点 `d3_tarot` 的占位就位后才成功时，旧占位已 `settled` 不理，新占位仍等自己那轮 `loadModule` 的永挂 Promise，模块明明已 `loaded` + 注册却没人放行；② harness 误报（`sunan`，573 步/113.5s，`pending=[perception]`、`loaded=[]`、`等加载 480 拍`）：`d2_dreamweave → d3_tarot` 同模块背靠背，`pending` 一刻没空过，`loadingSince` 只在 pending 变空时清零，50 秒预算被第一段 45 秒吃掉大半，第二段才等 5 秒就落进卡死判定。改法：`js/games/lazy-loader.js` 的 `loadModule(name)` 每轮建共享闸门 `token.releaseGate`，返回 `Promise.race([Promise.all([ensureGamesCss(), importModule(name, token)]).then(() => true), gate])`；`hedgeModule` 成功时取当前令牌 `cancelled` + `releaseGate(true)` 再 `loadPromises.set(name, Promise.resolve(true))`；占位 handler 删掉 `hedgeResolve`/`hedgePromise`/`Promise.race`，直接 `loadModule(moduleName).then(...)`，`slowTimer` 里只调一次 `hedgeModule(moduleName)`。`tests/browser/playtest.e2e.mjs` 等加载预算按节点重置：`if (!stats.loadingSince || stats.loadingNode !== s.node) { stats.loadingSince = Date.now(); stats.loadingNode = s.node; }`，`else` 清 `loadingNode`。新增 lazy-csp 第 19 条（route 扣住旧占位发出的第一条对冲、`retry=1` 与不带 retry 的永挂，等 `d4_shiyu_collage` 新占位就位并 700ms 后放行旧对冲 → 当前占位 50–52ms 内开出 `#collage-layer`、节点不变、`failures` 仍 1、`hedged={total:2,succeeded:1,byModule:{direct:2}}`、`pending=[]`、`pendingInteraction=false`）+ consistency 第 49 条更新（锁 `releaseGate` 闸门与 `doesNotMatch /hedgeResolve|hedgePromise/`）+ 第 50 条（锁 `loadingNode` 与 `releaseGate`）；反证撤 lazy-loader 回 3.5.170 首版第 19 条即 `not ok`（`layer` false）。`npm test` 149/149、lazy-csp 19/19、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步 / 54.9s / 浮层 85 / 0 报错。指纹 `3.5.171-c9bf7185`，engine br 40,485B（+253B）。已部署并核对（10:57:13 CST `/VERSION=3.5.171`、`/api/health` `version=3.5.171`/`database=ok`、首页 `?v=3.5.171-c9bf7185`、线上 `lazy-loader.js` 含 `releaseGate`），**线上全量 11/11：3,977 步 / 440.2s（7 分 20 秒） / 0 报错 / 0 没跑完**；全画像 `chunk失败 0 重试 0`、控制台错误 0、`fast` 等加载 1 拍 ≈0.2s；重点复验 `lazy` 368 步/65.2s/浮层 85 → `shiyu_normal`、`sunan` 369 步/60.0s/浮层 85 → `sunian_bad`；`careful` 410/171.5s（完成 45 兜底 40）、`explore` 412/178.3s（完成 45 兜底 40），十一个落点与基线一致。详见 [缺陷与修复](docs/20261216-1054-过期对冲迟到成功要兑现当前闸门放行当前占位-v3.5.171-Doubao.md)、[当前开发进度](docs/20261216-1054-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-1054-下一步待实现-Doubao.md)。

**慢提示时并行发换 URL 的对冲请求，别干等 45 秒跳过整段玩法（v3.5.170，2026-12-16 09:51）**：3.5.169 解决了挂一次连累整个模块，但当次那段玩法仍会丢——v3.5.168 线上全量首次跑的 `sunan_web` 就是 `nature.js` 挂 >45s 被跳过。对线上做了只读探针（新上下文 3 次）：SW 注册在 `load` 后空闲发起、`clients.claim` 接管页面在导航后约 **4–6 秒**，接管后预缓存仓 23 条完整（含 `nature.js?v=指纹`）、chunk 走缓存秒开；也就是说开局前几秒的玩法节点走直连网络，盒子托管偶发慢 / 挂直接打到玩家身上（根因在托管侧）。现 `js/games/lazy-loader.js` 新增 `hedged = { total, succeeded, byModule }`、`hedgeSeq` 与 `hedgeModule(name)`：调用 `importModuleOnce(name, seq)`，`seq = (hungRetries[name] || 0) + RETRY_DELAYS.length + 1 + hedgeSeq`（首个对冲即 `retry=4`，不与正常重试 `retry=1/2` 撞键——同 URL 会并回模块表里那条挂住的旧请求）；对冲成功记数、作废旧令牌并 `loadPromises.set(name, Promise.resolve(true))`；失败 `.catch(() => false)` 不报错不记失败。占位 handler 的 `slowTimer` 在原有 `flashHint` 后（节点未换走才走到这一步）若未对冲过且未加载则发一次 `hedgeModule`，成功 `hedgeResolve(true)`；等待改 `Promise.race([loadModule(moduleName), hedgePromise])`，谁先回来走谁的成功路径（恢复界面 → `GameKit.run` 开真实浮层，看护收手、`failures` 不记）。两条都回来时模块可能执行两次：各模块顶层只做 `register(...)`，同实现覆盖注册表可接受。`__GAME_LAZY__.hedged` 可查。新增 lazy-csp 第 18 条（`direct.js` 不带 retry 的请求永不返回、带 retry 的延迟 300ms 放行，`slow:300, giveUp:5000` → 进 `d3_spectrum` 约 660–714ms 开出 `#spectrum-layer`、节点仍在 `d3_spectrum`、`failures=0`、`hedged={total:1,succeeded:1,byModule:{direct:1}}`、`pending=[]`）+ 第 17 条适配对冲（路由把对冲请求也挂住、只放行作废后重新载入的 `retry=1`）+ consistency 第 49 条；反证撤 lazy-loader 改动第 18 条即 `not ok`。`npm test` 148/148、lazy-csp 18/18、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步 / 56.3s / 浮层 85 / 0 报错。指纹 `3.5.170-16f6a4e9`，engine br 40,232B（+328B）。线上待部署后回填。详见 [缺陷与修复](docs/20261216-0951-慢提示时并行发换URL的对冲请求别干等45秒跳过整段玩法-v3.5.170-Doubao.md)、[当前开发进度](docs/20261216-0951-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0951-下一步待实现-Doubao.md)。

**玩法包挂死超时后，同模块的后续玩法节点换 URL 重新加载（v3.5.169，2026-12-16 09:21）**：顺着 v3.5.168 线上首次全量那次 `sunan_web` 的 `nature.js` 挂住 >45s 回读代码——超时跳过只修了当次节点。挂住的 import 既不 resolve 也不 reject，`loadPromises` 里永远留着它；之后再进同模块玩法节点（`nature` 有星图 / 风筝 / 萤火 / 星座等 13 个玩法）拿回的仍是这条永挂 Promise，只能再空等 45 秒再被跳过——一个 chunk 挂一次，这个模块在这一局里整块报废。且同 URL 再 `import()` 只会并回模块表里那条挂住的旧请求，光清缓存不换 URL 救不回来。现 `js/games/lazy-loader.js` 新增 `hungRetries` / `loadTokens` 与 `invalidateHungModule(name)`：giveUp 时（`clearWatchdogs()` 之后、**`skipBrokenNode` 之前**——跳过会同步进下一节点，下一节点可能又是同模块玩法）令牌 `cancelled = true` 让旧重试循环停手、摘掉未加载的 `loadPromises` 项、`hungRetries[name]+1`；`importModuleOnce(name, base + attempt)` 序号 >0 才加 `retry=N`，下次载入换 URL 重发（正常首次 URL 与此前一致，SW 预缓存键不变）；`loadModule` 的 catch 加 `loadPromises.get(name) === p` 身份守卫，旧请求很晚 reject 不误删新一轮；`__GAME_LAZY__.hungRetries` 暴露作废次数。顺带复核 `direct.js` 绕过 `createShell` 的 15 处 `gotoNode`：无「结算后走默认 next」同类写法，不动。新增 lazy-csp 第 17 条（`direct.js` 首条请求永不返回 → `d3_spectrum` 超时跳到 `common_day3_morning`、`failures=1`、`hungRetries={direct:1}` → 进 `d4_shiyu_collage` 应换 `retry=1` URL 重载并开出 `#collage-layer`，节点不再被跳、`failures` 仍 1）+ consistency 第 48 条；反证撤 lazy-loader 改动即报 `layerSeen` false。`npm test` 147/147、lazy-csp 17/17、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步 / 56.2s / 浮层 85 / 0 报错。指纹 `3.5.169-c5585139`，包体 engine br 39,904B（+252B）。已部署并核对（09:27 CST `/VERSION=3.5.169`、`/api/health` `version=3.5.169`/`database=ok`、首页 `?v=3.5.169-c5585139`），**线上全量 11/11：3,869 步 / 507.8s（8 分 28 秒） / 0 报错 / 0 没跑完**，全画像 `chunk失败 0 重试 0`，`fast` 等加载 3 拍 ≈0.6s；`careful` 405 步/184.4s（完成 44 兜底 41）、`explore` 408 步/190.2s（完成 46 兜底 39）与其他画像落点均与 3.5.168 基线一致。详见 [缺陷与修复](docs/20261216-0921-玩法包挂死超时后同模块后续节点要换URL重新加载-v3.5.169-Doubao.md)、[当前开发进度](docs/20261216-0921-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0921-下一步待实现-Doubao.md)。

**结果面板上按 Esc 会丢掉刚匹配到的分支 next（v3.5.168，2026-12-16 08:22）**：`createShell.finish()` 的结果面板是 append 进 layer 的，面板开着时 `cleaned` 仍为 false——layer 的 Esc keydown、`helpBar` 的「跳过这个玩法」、180s 自动兜底定时器都能触发，原来一律 `jumpNext(nodeId, undefined)` → 节点默认 next，把 `matched.next` 的分支覆盖（剧本 18 处：`d4_puzzle→d4_puzzle_named`、`d5_perfume`、`d7_echoloc→d8_old_photo`、`d15_flag`、`afterword_proofread` 等）丢掉。现 `js/gamekit.js` 新增 `resultSettled` / `resultNext`，`finish()` 记下 `matched.next`，五处出口（跳过 / 快通 / 自动兜底 / Esc / 结果面板「继续」）统一走 `exitNode()`：结算过按 `resultNext`、没结算按默认 next。新增 lazy-csp 第 16 条（借 `d1_night_stars` 星图把 `letter_only` 分支 next 改成 `d2_evening`：Esc / 继续 / 结算后点跳过都 → `d2_evening`，未结算 Esc → 默认 `d1_night_home`）+ consistency 第 47 条；反证撤 gamekit 改动即报「实际 d1_night_home」。`npm test` 146/146、lazy-csp 16/16、audit 637/637 + 979 边 0 断链、本机 `lazy` 372 步 / 54.5s / 85 浮层 / 0 报错。已部署并核对（08:24 CST `/VERSION=3.5.168`、首页 `?v=3.5.168-193726e3`），**线上全量复跑 11/11：4,005 步 / 456.7s / 0 报错**（首次全量 `sunan_web` 遇 `nature.js` 挂住 >45s，产品按设计跳过，单跑复验通过）。详见 [缺陷与修复](docs/20261216-0822-结果面板上按Esc会丢掉刚匹配到的分支next-v3.5.168-Doubao.md)、[当前开发进度](docs/20261216-0822-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0822-下一步待实现-Doubao.md)。

**玩法包慢时加载间隙只剩空屏，挂出「玩法准备中…」提示条（v3.5.167，2026-12-16 07:26）**：v3.5.162 占位期藏了对话框后，包没回来的几秒屏幕上没有对白也没有浮层（弱网 / 连接半死时能持续数秒），直到 8 秒慢提示才有一句「玩法资源正在加载…」。现 `js/games/lazy-loader.js` 占位超过 300ms 挂出提示条 `div#lazy-wait-tip`「玩法准备中…」（`role=status`、`pointer-events:none`、不设 class、id 不以 `-layer` 结尾——不能算互动层）；包回来 / 超时 / 失败走 `clearWatchdogs()` 收起，返回标题 / 读档换节点 / 重开由 200ms 看门狗按 `nodeChangedSince(owner)` 收走；`__GAME_LAZY__.waitTip` 暴露配置（delay 可用 `__GAME_LAZY_TIMEOUTS__.waitTip` 覆盖）。新增 lazy-csp 第 14、15 条用例（150ms 不闪 → 300ms 出现 → 包回来收起；挂住后返回标题 / 读档都收走）+ consistency 第 46 条；反证：撤掉 lazy-loader 改动新用例 `not ok`。`npm test` 145/145、lazy-csp 15/15、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步 / 61.1s / 85 浮层 / 0 报错。已部署并核对（07:30 CST `/VERSION=3.5.167`、首页 `?v=3.5.167-b9eda53c`），**线上全量 11/11：3,780 步 / 555.9s / 0 报错**。详见 [缺陷与修复](docs/20261216-0726-玩法包慢时加载间隙只剩空屏挂出玩法准备中提示条-v3.5.167-Doubao.md)、[当前开发进度](docs/20261216-0726-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0726-下一步待实现-Doubao.md)。

**返回标题或读档换节点后，迟到的加载提示不该弹在别的界面上（v3.5.166，2026-12-16 06:57）**：顺着「空白期」把看护计时器也捋一遍——`slowTimer`（8 秒慢提示）只判 `settled`，没判节点是否还是当初那个：进玩法节点后等不到包，返回标题或读档换到别的节点，8 秒一到标题页 / 新节点上照样弹出「玩法资源正在加载…」（探针实测 `inGame=false, node=null` 时仍收到）。现 `slowTimer` 也走 `nodeChangedSince(nodeId, entrySeq)`，节点已换走就闭嘴。新增回归用例（覆盖标题与读档两条路径；反证：撤修复即挂）+ 第 45 条契约。`npm test` 144/144、lazy-csp 13/13、本机 `lazy` 367 步/60.0s；已上线（`/VERSION=3.5.166`、首页 `?v=3.5.166-5c921538`），**线上全量 11/11：3,801 步 / 552.3s / 0 报错**。另探过快进模式（`skipMode` 已读）下进未加载玩法节点：包回来走 300ms 快通自动收尾正常。详见 [缺陷与修复](docs/20261216-0657-返回标题或读档换节点后迟到的加载提示不该弹在别的界面上-v3.5.166-Doubao.md)、[当前开发进度](docs/20261216-0657-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0657-下一步待实现-Doubao.md)。

**玩法包没回来时读档到同一节点会叠出两个浮层（v3.5.165，2026-12-16 06:24）**：顺着「空白期」边界再捋一条——加载间隙在玩法节点存档并立刻读档回同一节点（`restoring`）：`nodeChangedSince` 只比 `currentNode`，旧占位以为「没换走」照常开层，新一次进入也开一次，实测 `d2_dreamweave` 上 `["dreamweave-layer","dreamweave-layer"]`。现 `engine.js` 每真进一次节点就把 `state.nodeEnterSeq` +1（含 restoring），占位进入记 `entrySeq`，`nodeChangedSince(nodeId, entrySeq)` 对不上就算已换走（只记 `staleOpens`）。新增回归用例（反证：撤修复即挂）+ 第 44 条契约。`npm test` 143/143、lazy-csp 12/12、本机 `lazy` 371 步/58.1s；已上线（`/VERSION=3.5.165`、首页 `?v=3.5.165-58f41fb0`），**线上全量 11/11：3,877 步 / 503.8s / 0 报错**。详见 [缺陷与修复](docs/20261216-0624-玩法包没回来时读档到同一节点会叠出两个浮层-v3.5.165-Doubao.md)、[当前开发进度](docs/20261216-0624-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0624-下一步待实现-Doubao.md)。

**试玩回归一条失败不吞后续批次也不吊住进程（v3.5.164，2026-12-16 05:44）**：3.5.163 线上全量在 `careful` 的 `page.goto` 30s 超时上翻车——`Promise.all` 一损俱损立刻 reject，抛错跳过 `browser.close()`，node 吊到 `timeout 1200`（EXIT=124），第 5 批三条画像根本没跑。现每批 `Promise.allSettled` 收集 `batchFailures`、其余批次照跑，`browser.close()` 进 `finally`，结尾逐条打印再统一断言；`goto` 改 `waitUntil:"domcontentloaded"` 60s、引擎就绪等待 15s→30s；新增第 43 条契约。反证：旧脚本 45s 吊死（exit 124），新脚本 4.0s 收尾并报出两条「画像没跑完」。`npm test` 142/142、audit 637/637 + 979 边；已上线（`/VERSION=3.5.164`、首页 `?v=3.5.164-fbe65540`），**线上全量 11/11：3,789 步 / 564.3s / 0 报错**（`fast` 等加载 2 拍）。详见 [缺陷与修复](docs/20261216-0544-试玩回归一条失败不吞后续批次也不吊住进程-v3.5.164-Doubao.md)、[当前开发进度](docs/20261216-0544-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0544-下一步待实现-Doubao.md)。

**返回标题时迟到的玩法包会在标题页开浮层（v3.5.163，2026-12-16 05:19）**：v3.5.162 的守卫 `!!current && current !== nodeId` 把 `backToTitle()` 后的 `currentNode=null` 当成「没变」，复现：加载间隙返回标题 → 包回来 → 标题页上出现 `dreamweave-layer`。现改严格比对 `state.currentNode !== nodeId`，stale 分支不再碰对话框、只记 `staleOpens`。新增回归用例（反证：撤修复即挂）与第 42 条契约。`npm test` 141/141、lazy-csp 11/11、本机 `lazy` 368 步/58.9s。详见 [缺陷与修复](docs/20261216-0519-返回标题时迟到的玩法包会在标题页开浮层-v3.5.163-Doubao.md)、[当前开发进度](docs/20261216-0519-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0519-下一步待实现-Doubao.md)。

**玩法包没回来时点对白会跳过玩法节点（v3.5.162，2026-12-16 04:52）**：顺着 3.5.161 的「空白期」再追一步——那几秒玩家能做什么？延迟 `perception.js` 2.5s 复现：从 `d2_evening` 点进 `d2_dreamweave` 后，对话框仍停在上一节点文字上，再点一下就跳到 `d3_tarot`（玩法被静默跳过）；包回来又照旧 nodeId 开层，两层浮层叠在一起。改法在 `lazy-loader.js`：占位期藏对话框 + `pendingInteraction=true`；放开时恢复原样；节点已换走则放弃开层并记 `staleOpens`。新增 `lazy-csp.e2e.mjs` 回归用例（做了反证：撤掉修复用例会挂）与第 41 条契约。`npm test` 140/140、lazy-csp 10/10、本机 `lazy` 369 步/58.3s。详见 [缺陷与修复](docs/20261216-0452-玩法包没回来时点对白会跳过玩法节点-v3.5.162-Doubao.md)、[当前开发进度](docs/20261216-0452-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0452-下一步待实现-Doubao.md)。

**线上 3.5.161 全量 11 画像回归 11/11（验证轮，2026-12-16 04:23）**：3.5.160 线上全量是 10/11（`sunan` 卡 `d3_rubbing`），3.5.161 把「玩法包还没回来时的空白期」从死循环里分了出来。上线后原样重跑全量：**11/11 到达结局、0 控制台错误、3,988 步、墙钟 425.3s（7 分 05 秒）**；`sunan` **370 步 / 55.4s / 跳过 85 / 浮层 85** → `sunian_bad`，`careful` 407/168.2s、`explore` 411/175.1s 正常，十一个落点与基线一致。全画像 `chunk失败 0 重试 0`、`剧本加载 1 次（0/0）`、`标题加载 1 次（0/0）`；本轮**无「等加载」记录、无卡住取证行**——上轮的失败没有复现，因此「那次为何只有 2 个浮层」仍未定性（等待判定是兜底不是根因修复）。本轮未改源码，版本保持 3.5.161。详见 [线上 11/11](docs/20261216-0423-线上3.5.161全量11画像回归11比11-v3.5.161-Doubao.md)、[当前开发进度](docs/20261216-0423-当前开发进度-Doubao.md)、[下一步待实现](docs/20261216-0423-下一步待实现-Doubao.md)。

**卡住要先分清在加载还是真卡死（v3.5.161，2026-12-15 19:42）**：v3.5.160 线上全量回归 **10/11**，唯一失败的 `sunan` 卡在 `d3_rubbing`——146 步 / 26.0s、`浮层节点 2`、`卡住时的浮层：` 为空、控制台 0 错误；同批 `sunan_web` 同一节点 **85 个浮层**、本地单跑 370 步/53.1s 也正常。差别只在「那一刻玩法包还没回来」：玩法节点既不建浮层也不出对白，屏幕本来就是空的，被判成「连续 11 步无进展」。现 `__GAME_LAZY__.pending()` 暴露在途模块，试玩 `pending` 非空按等待计（上限 50 秒，产品侧 45 秒会自己跳过），卡住时补 `卡住时的加载：pending/loaded/failures/lazyLoader/GameKit` 与 `卡住时的界面：node/keys/dialog/层/#game` 两条取证行。consistency 第 **40** 条。**这不是修好了一个 bug，而是先停止把一个「等待」当「死循环」**；那次为什么只有 2 个浮层仍未定性，下一轮复现时取证会直接给答案。详见 [加载与卡死](docs/20261215-1942-卡住要先分清在加载还是真卡死-v3.5.161-Doubao.md)、[当前开发进度](docs/20261215-1942-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-1942-下一步待实现-Doubao.md)。

> 交接入口：[docs/HANDOFF.md](docs/HANDOFF.md)（当前版本、未完成项、已否决方案、关键路径、环境依赖、验证命令）

**试玩回归失败要留证并收尾（v3.5.160，2026-12-15 19:23）**：线上 11 画像全量在第 4 批挂住——`constellation`（第 1 日夜空连线）浮层还挂在 DOM 里，盖住第 2 日选项，点击 8 秒全被挡；报错只有 locator 日志，查不出是哪一层；更麻烦的是失败后 `ctx.close()` 没执行，`browser.close()` 也没到，node 进程吊住只能手工 kill（与 v3.5.158 同一课：**收尾写在断言之后，失败必漏**）。现 `runOne` 拆成外层 `finally { closePageQuietly(page, ctx, null) }`（browser 全画像共用，只关上下文）、内层 `playOne` 保留整局逻辑；选项点击失败先跑 `dumpChoiceIntercept()`——节点、`elementFromPoint` 命中元素、仍存在的 `.game-layer` 列表——再抛出「选项点击被拦截 text=… node=… layers=[…]」。consistency 第 **39** 条锁住。**浮层本身仍未定性**：本地与线上单跑都不复现，属负载下偶发，所以这一轮先把取证装上；`createShell` 的 60s 高亮跳过 / 180s 自动收尾仍在，玩家侧不会永久卡死。详见 [留证与收尾](docs/20261215-1923-试玩回归失败要留证并收尾-v3.5.160-Doubao.md)、[当前开发进度](docs/20261215-1923-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-1923-下一步待实现-Doubao.md)。

**标题包指标进试玩日志（v3.5.159，2026-12-15 18:48）**：五轮容错把加载链每段都补上了重试与看护（chunk → 剧本 → 标题壳脚本 → 标题包），日志只跟进了前三段。**标题包是唯一不进 `[play]` 行的加载环节**——它挂了玩家连标题页都进不去，可整局试玩从标题页开始跑，只要没彻底挂死就能跑完，事后看不出这一局重试过几次。现每画像多读一组 `__BOOT_LOAD__` 的 `attempts/failures/timeouts`，`[play]` 追加 `| 标题加载 N 次（失败 F 超时 T）`，只记录不判红（正常恒 `1/0/0`）。计数器本身由 `title-prefetch` 保证：503 用例断言 `attempts` 等于去重后的 retry 数且 `failures >= 1`，挂住用例断言 `timeouts >= 1`。consistency 第 **38** 条同时反向约束：`assert` 里不得出现 `bootFailures`。`npm test` **137/137**、audit 637/637 + 979 边、本地 fast 204 步/60.9s。详见 [标题包指标](docs/20261215-1848-标题包指标进试玩日志-v3.5.159-Doubao.md)、[当前开发进度](docs/20261215-1848-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-1848-下一步待实现-Doubao.md)。

**测试基建收尾护栏（v3.5.158，2026-12-15 12:45）**：上一轮暴露的不是产品问题，而是测试自身——Firefox 下「503」用例断言失败 → `context.close()` 没执行 → 下一条「挂住」用例的 route 永不 fulfill、一直悬着 → node 进程吊 20 多分钟，只能外裹 `timeout` 加单跑定位。**失败可以修，进程不肯退出才致命**。新增 `tests/browser/close-guard.mjs`：`closePageQuietly()` 先 `unrouteAll({ behavior: "ignoreErrors" })`（摘路由、不等挂起的 handler，默认 `wait` 等于白做），再给 `context.close()` / `browser.close()` 各加 5 秒死线，死线只用于收尾、不参与断言。`title-prefetch` 九条用例改走 `withPage(fn)`，`lazy-csp` 的 `withApp` 同口径（`app` 提到 try 外，失败时也能摘路由）。consistency 第 **37** 条：禁止用例自己 launch/close、用例数必须等于 `withPage` 包装数。自证：模拟失败 + 挂住 route，**4.9s 退出**。`npm test` **136/136**、audit 637/637 + 979 边、title-prefetch 双内核 **9/9**（Firefox 31.2s）、lazy-csp 双内核 **9/9**、本地 fast 206 步/60.9s。产品代码零改动。详见 [收尾护栏](docs/20261215-1245-测试基建收尾护栏-v3.5.158-Doubao.md)、[当前开发进度](docs/20261215-1245-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-1245-下一步待实现-Doubao.md)。

**标题包补重试与看护（v3.5.157，2026-12-15 11:18）**：加载链从下往上补了四轮（玩法 chunk → 剧本包 → 标题壳三脚本），最顶上一包 `title.bundle.js` 反而最裸——一次 `onerror` 只 `flash("请刷新后重试")`、不重试；请求挂住时连 `onerror` 都没有，点按钮后永远停在「正在展开信笺…」。这一包只有 3.8KB br，却是标题 UI 的全部（设置/存档入口/按钮动作），挂了游戏等于打不开。现在 `BOOT_RETRY_DELAYS=[300,900]` + `retry=N`、`BOOT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒提示「标题资源正在加载」、单次 20 秒、整体 45 秒收手；`settled/timedOut` 守卫让迟到脚本不算成功，全失败后清 `titlePromise`（否则「点一次重试」是假入口），失败文案分「超时」与「加载失败」两种；`__BOOT_LOAD__` 记 attempts/failures/timeouts，`__BOOT_TIMEOUTS__` 可覆盖。新增 title-prefetch 两条：偶发 503（断言标题按钮可用）与挂住（先有反馈再落超时、再点继续增长），双内核各 **9/9**。**Firefox 差异**：503 后它会自己把同一 URL 再打一次（不带 retry），序列是 `["0","0","1"]`，断言要比去重后的 retry 数而不是写死序列。`npm test` **135/135**、audit 637/637 + 979 边 0 断链、本地 fast **201 步 / 64.8s / 0 报错**；main br 1,946→2,422B（纯容错开销）。详见 [标题包看护](docs/20261215-1118-标题包补重试与看护-v3.5.157-Doubao.md)、[当前开发进度](docs/20261215-1118-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-1118-下一步待实现-Doubao.md)。

**线上 11 画像全量验收与看护指标进日志（v3.5.156，2026-12-15 09:01）**：前三轮都在改加载与容错，却每轮只验线上 `fast`——`careful`/`explore` 单局近 180 秒、跨 400 步，是最可能与 45 秒看护、退避重试撞车的两条，只验 fast 等于没验。本轮先补验收：线上 3.5.155 构建跑全量 **11/11 到达结局、0 控制台错误、3,938 步、墙钟 476.9s**（批内并行，故墙钟远小于各画像秒数之和），十一个落点与 3.5.151 基线一致、`chunk失败 0 重试 0` 全画像为 0，`careful` 404 步/179.1s、`explore` 406 步/182.7s 均正常，说明三轮容错改动在长局里没有制造额外请求或超时。验收之后补观测：`__STORY_LOAD__.timeouts` / `__SCRIPT_LOAD__.timeouts` 之前只活在页面里，常规试玩不读——「线上触发过没有」还是只能靠「感觉没卡」，这正是 v3.5.150 修 chunk 时踩过的坑。现在 playtest 整局结束一并读这四个字段，`[play]` 行尾部报 `剧本加载 N 次（失败 F 超时 T，脚本超时 S）`，只记录不判红。consistency 第 35 条锁日志字段。`npm test` **134/134**、audit 637/637 + 979 边 0 断链、本地 fast 204 步/63.4s、lazy 370 步/56.2s；产品逻辑与剧情未改。详见 [11 画像验收](docs/20261215-0901-线上11画像全量验收与看护指标进日志-v3.5.156-Doubao.md)、[当前开发进度](docs/20261215-0901-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-0901-下一步待实现-Doubao.md)。

**标题壳脚本补超时看护（v3.5.155，2026-12-15 06:48）**：上一轮给剧本包补了看护，但更早一层还有同一个洞——`injectScript()` 只认 `onload`/`onerror`，`engine.bundle` 请求挂住时两个都不来，点「开始新游戏」后 `flashHint("正在展开信笺…")` 1.8 秒消失，然后**永远没有下文**：不重试、不报错、按钮不回态，玩家能做的最理性动作是刷新。这与剧本包挂住是同一件事，只是连提示都没有。现在 `SCRIPT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒 `flashHint`「游戏资源正在加载」，单次 20 秒、整体 45 秒收手（每次取 `min(attempt, remaining)`）；`settled`/`timedOut` 守卫让**迟到脚本不再算成功**并从 DOM 摘掉，`__SCRIPT_LOAD__.timeouts` 单独计数，`__SCRIPT_TIMEOUTS__` 可覆盖三档；失败文案改成「请检查网络后**点一次重试**」——`ensureGame()` 的 catch 里本来就清空了 `gamePromise`，再点确实会重新发起，旧文案没说这条路。新增 title-prefetch「engine.bundle 挂住不返回」用例（route 永不 fulfill、`?prefetch=off` 排除 preload 同地址干扰、断言先有反馈再落失败、`timeouts≥1`、`attempts≥2`、再点继续增长），双内核各 **7/7**。consistency 第 34 条锁看护，第 33 条签名断言同步改为四参。`npm test` **133/133**、audit 637/637 + 979 边 0 断链、本地 fast **205 步 / 61.3s / 0 报错**；剧情、判定、节点数、UI 未改。详见 [标题壳脚本看护](docs/20261215-0648-标题壳脚本补超时看护-v3.5.155-Doubao.md)、[当前开发进度](docs/20261215-0648-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-0648-下一步待实现-Doubao.md)。

**剧本包补超时看护（v3.5.154，2026-12-15 04:48）**：上一轮的重试只接得住 reject。如果请求发出去就挂着（连接半死、代理吞包），`<script>` 既不 `onload` 也不 `onerror`，`loadStory()` 停在第一次 `await`——标题页点「开始新游戏」什么都没有：没提示、没第二次尝试、按钮也不回态。这与 v3.5.150~152 在玩法 chunk 上修掉的「第四种什么都不发生」是同一件事，只是搬到了开局。现在 `STORY_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒先 `flashHint`「剧本资源正在加载」，单次最多 20 秒、**整体预算 45 秒**（每次取 `min(attempt, remaining)`，避免三次各等满叠到一分多钟）；超时按失败处理，`settled` 守卫让**迟到的脚本不再被认作成功**并从 DOM 摘掉，仍走 300/900ms 重试，失败后照旧清 `storyLoadPromise`。`__STORY_LOAD__.timeouts` 单独计数，`window.__STORY_TIMEOUTS__` 可覆盖三档（测试压到毫秒级）。新增 lazy-csp「剧本包挂住不返回」用例：route 永不 fulfill、断言错误消息含「加载超时」、`timeouts≥1`、整轮 `<6000ms` 收手、页面确有提示、至少 2 次请求、再点 `attempts` 继续增长；双内核各 **9/9**。consistency 第 33 条锁看护，第 32 条签名断言同步改为 `(attempt, timeoutMs)`。`npm test` **132/132**、audit 637/637 + 979 边 0 断链、本地 fast **204 步 / 64.8s / 0 报错**；剧情、判定、节点数、UI 未改。详见 [剧本包看护](docs/20261215-0448-剧本包补超时看护-v3.5.154-Doubao.md)、[当前开发进度](docs/20261215-0448-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-0448-下一步待实现-Doubao.md)。

**开局脚本加载补退避重试（v3.5.153，2026-12-15 02:52）**：v3.5.150~152 三轮把玩法 chunk 的容错补齐了（退避重试、失败跳过、挂住看护），但开局最要紧的两包还是裸加载：`js/story.bundle.js`（95KB，整局所有对话与判定）由 `loadStory()` 一次性注入，一次 503 只弹「剧本加载失败，请检查网络后重试」，**不重试也不推进**，玩家得自己再点、而提示没说「再点」；标题壳 `injectScript()` 更直接，`engine/post/fflate` 任一脚本一次 `onerror` 就 reject。现在统一 **300/900ms 退避两次**、重试带 `retry=N` 绕开失败缓存条目（首次 attempt=0 不加参数，SW 缓存键不变）。关键一处：剧本全部失败后必须 **`storyLoadPromise = null`** 再 throw——否则玩家再点按钮拿到的还是同一个 rejected promise，「再点一次」永远失败；`storyFailed()` 文案改成「请检查网络后**点一次继续**」，把按钮说清楚。`__STORY_LOAD__` / `__SCRIPT_LOAD__` 暴露 `attempts/failures`，线上偶发失败终于能核对。新增 e2e 三条：剧本包偶发 503（`retry` 序列 `["0","1","2"]`、`failures=2`、节点 637）、剧本包持续 503（一轮 3 次收手、再点重来共 6 次）、`engine.bundle` 偶发 503；consistency 第 32 条锁住两处重试不被改回裸加载。测试上踩了两坑：CDN 外链放行要 `route.fallback()` 而不是 `continue()`（continue 会真去打不存在的 jsdelivr 地址）；同一地址会被 `<link rel=preload>` 与 `<script>` 各请求一次，统计重试序列必须按 `resourceType() === "script"` 过滤或用 `?prefetch=off`。`npm test` **131/131**、audit 637/637 + 979 边 0 断链、`test:lazy:csp` 双内核各 **8/8**、`title-prefetch` 双内核各 **6/6**；本地 fast **204 步 / 60.8s / 0 报错**；剧情、判定、节点数、UI 未改。详见 [开局脚本重试](docs/20261215-0252-开局脚本加载补退避重试-v3.5.153-Doubao.md)、[当前开发进度](docs/20261215-0252-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-0252-下一步待实现-Doubao.md)。

**chunk 挂着不返回也要有出路（v3.5.152，2026-12-15 00:50）**：重试只能处理“请求失败”（reject 才有 catch 可接）。静态托管还有另一种形态——请求发出去就挂着（连接半死、代理吞包），Promise 不落地，占位 handler 停在 `.then` 上什么也不做：浮层不开、没提示、节点不推进，与 v3.5.150 修掉的死点表现相同，只是原因不同。现在进玩法时挂两个看护：**8 秒**提示「玩法资源正在加载，网络慢时会多等一会儿」，**45 秒**仍无音讯按失败处理、`skipBrokenNode` 走同一条跳过并记 `failures`（`timeout:true`、`waitedMs`）。`settled` 守卫让运行/超时只发生一次——**超时之后迟到的模块不再开浮层**（玩家已在下一节点）。三类故障现在都有确定行为：失败→重试后放弃、拦截→不重试直接说明、挂住→超时跳过。`npm test` **130/130**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **6/6**；本地 fast 205 步 / 63.2s / chunk失败 0。详见 [挂着不返回](docs/20261215-0050-chunk挂着不返回也要有出路-v3.5.152-Doubao.md)、[当前开发进度](docs/20261215-0050-当前开发进度-Doubao.md)、[下一步待实现](docs/20261215-0050-下一步待实现-Doubao.md)。
**线上整局验收与 chunk 失败可观测（v3.5.151，2026-12-14 22:59）**：用线上构建跑完整 11 画像——**11/11、0 控制台错误、3,731 步、545.7s**，九个落点与本地一致（`fast/lazy/loop/careful → shiyu_normal`、`reverse → shiyu_good`、`shiyu_bad → shiyu_bad`、`xiazhi/xiazhi_rev → xiazhi_good`、`explore → sunian_good`、`sunan_web → sunian_normal`、`sunan → sunian_bad`，`loop` 进学姐线）；上轮卡死的 `explore` 这次 406 步 / 206.0s 正常。但这局到底有没有再撞 503 无法确认，因此把失败做成可读数据：`__GAME_LAZY__.failures` 记每次最终失败（模块/节点/原因/是否跳过/重试次数）、`retried` 记重试总数与分模块次数；playtest 日志每画像输出 `chunk失败 N 重试 M`，有失败打明细，只记录不判红；lazy-csp 持续 503 用例补记录断言，consistency 第 30 条锁结构。`npm test` **129/129**、audit 637/637 + 979 边 0 断链、懒加载双内核各 5/5。详见 [线上验收与可观测](docs/20261214-2259-线上整局验收与chunk失败可观测-v3.5.151-Doubao.md)、[当前开发进度](docs/20261214-2259-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-2259-下一步待实现-Doubao.md)。
**玩法 chunk 加载失败不再卡死（v3.5.150，2026-12-14 19:00）**：拿线上的构建跑整局，`explore` 19 秒就卡在 `d3_spectrum`（本地同一画像 337.8s 正常）。定位到线上静态托管**偶发 503**——八个 chunk 逐个 curl 时 `js/games/imagery.js` 返回一次 503，紧接着三次全部 200、权重完整。而 `lazy-loader` 的占位 handler 一次失败只 `flashHint` 一句：浮层没打开、节点不推进，跳过按钮又只存在于浮层里，玩家彻底无路可走。修复：退避重试两次（`RETRY_DELAYS=[300,900]`，重试带 `retry=N` 绕开浏览器/SW 里失败的缓存条目）、CSP 拦截立即放弃不重试；仍失败则按节点 `next`（再退 `fallback.next`）走 `GameKit.jumpNext` 跳过这一小段，提示「玩法资源加载失败，已跳过这一小段」。`npm test` **128/128**、audit 637/637 + 979 边 0 断链；`test:lazy:csp` 与 `test:lazy:csp:firefox` 各 **5/5**（含偶发 503 重试成功、持续 503 落到 `common_day3_morning` 两条）；本地 fast 204 步 / 64.8s / 0 报错。详见 [chunk 失败不卡死](docs/20261214-1900-玩法chunk加载失败不再卡死-v3.5.150-Doubao.md)、[当前开发进度](docs/20261214-1900-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-1900-下一步待实现-Doubao.md)。
**跨内核试玩跑通与启动参数收口（v3.5.149，2026-12-14 17:03）**：`BROWSER=firefox npm run test:play` 写在用法注释里，实际跑不起来——playtest 没有 Firefox 可执行文件回退（本机 Firefox 在 `~/.cache/ms-playwright`，Playwright 按锁的 revision 找不到），还把 Chromium 的 `--no-sandbox`/`--disable-dev-shm-usage` 传给了 Firefox；这段回退顺序在 engine/graph/lazy-csp/title-prefetch 里已各抄一份。现在解析与启动参数只有一处（`browser-paths.mjs` 的 `findFirefoxPath()` / `browserLaunchOptions()`），五处共用；consistency 第 28 条禁止再抄副本、禁止跨内核入口自己传 Chromium 参数。**Firefox 全量 11 画像 11/11、0 报错、3,358 步、780.7s**；Chromium 463.9s，约 1.68×，主要慢在演出时序；整条用例上限 Firefox 改用 `m30`。`npm test` **127/127**、audit 637/637 + 979 边 0 断链；Firefox graph 637 节点 0 坏、lazy-csp 3/3、title-prefetch 5/5、engine 1/1；Chromium graph 637/0 坏、fast 201 步/61.4s。详见 [启动参数收口](docs/20261214-1703-跨内核试玩跑通与启动参数收口-v3.5.149-Doubao.md)、[当前开发进度](docs/20261214-1703-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-1703-下一步待实现-Doubao.md)。
**跨内核回归与图走查门禁硬化（v3.5.148，2026-12-14 14:57）**：Firefox `graph` / `lazy:csp` / `title-prefetch` 三个轻量套件全部通过：graph **637 节点 / 0 坏节点 / 12.4s**、lazy-csp **3/3**、title-prefetch **5/5**，串行 58.9s。跑 graph 时发现标题写死「441 节点」、实际剧本已 637，断言又只要求 `ids.length > 400`，一次删掉 200 多个节点仍能通过。标题去掉数字，新增 `MIN_NODES=637` 锁定当前下限，失败消息提示删剧情须先改基线；`playtest` 头注释与 `tools/hf-space-readme.md` 同步 637；consistency 新增第 27 条，防止标题回退「441」、断言退回 `>400`。Chromium graph 同样 **637 节点 / 0 坏**。`npm test` **126/126**、audit 637/637 + 979 边 0 断链；只改测试/文档，未改产品与剧情。详见 [门禁硬化](docs/20261214-1457-跨内核回归与图走查门禁硬化-v3.5.148-Doubao.md)、[当前开发进度](docs/20261214-1457-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-1457-下一步待实现-Doubao.md)。
**结局浮层观察项核清（v3.5.147，2026-12-14 13:08）**：全量回归里 `fast` 的 echo/dream 日志标签是「未自动收尾的浮层」，上一轮据此写成残留问题。先把旧版 `ffbd6e6` 拉临时 worktree 补结局断言，单跑 `fast` 实测 **204 步 / 62.8s / endingLayers=[]**——旧版结局根本没有残留，两层只是快通兜底时 `skipMinigame` 已收掉的记录。因此撤回临时 `showEnding()` 清理，产品代码行为不变；日志改为「快通兜底浮层（已收尾）」，每个画像结束后断言结局无残留浮层，consistency 第 26 条锁断言与日志语义。`npm test` **125/125**、audit 637/637 + 979 边 0 断链；fast 单跑 204 步 / 61.1s；全量 11 画像 **11/11、0 报错、3,906 步、463.9s**。详见 [观察项核清](docs/20261214-1308-结局浮层观察项核清-v3.5.147-Doubao.md)、[当前开发进度](docs/20261214-1308-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-1308-下一步待实现-Doubao.md)。
**全量 11 画像回归（v3.5.146，2026-12-14 11:12）**：v3.5.144/145 都只单跑 `shiyu_bad`，本轮补一次整局真实点击回归。11 条画像 **11/11 到达结局、0 控制台错误、3,923 步、450.8s**；`fast` 快通 37 次，`loop` 进入学姐线，`reverse`/`sunan`/`sunan_web`/`xiazhi_rev` 的 else 支与诗雨 BAD 新两拍都真实走过。观察项：`fast` 结束时 `echo-layer`、`dream-layer` 未自动收尾，被结局屏 `z-index:50` 盖住，不影响可见，下一轮补 `showEnding()` 清理。未改源码，版本仍 3.5.146。详见 [全量回归](docs/20261214-1112-全量11画像回归-v3.5.146-Doubao.md)、[当前开发进度](docs/20261214-1112-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-1112-下一步待实现-Doubao.md)。
**持久化推进等待事件化（v3.5.146，2026-12-14 09:25）**：`test:persistence` 的 `advance()` 每个节点固定「点击→100ms→点击→260ms 盲等」，8 个用例合计 95 个节点，光等待约 25s，实测 54.9s；而且机器慢时 260ms 不够、机器快时白等。改成第一次点击跳过打字后等 `isTyping=false`，第二次点击推进后等 `currentNode` 真变化，仍保留两次真实 DOM 点击；两个 1–2s 上限只作失败兜底。`test:persistence` **8/8、24.8s（−55%）**；新增 consistency 第 25 条禁止退回固定 sleep；`npm test` **124/124**、audit 637/637 + 979 边 0 断链；剧本未改。详见 [推进等待事件化](docs/20261214-0925-持久化推进等待事件化-v3.5.146-Doubao.md)、[当前开发进度](docs/20261214-0925-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0925-下一步待实现-Doubao.md)。
**诗雨 BAD 结局补旧书摊与空桌（v3.5.145，2026-12-14 06:54）**：BAD 链此前是 `sy_11_bad` 空课桌 → `sy_12_bad` 抽屉稿纸 → `sy_ending_bad` 三十五字总结；最终选择之后没有一处实地痕迹，情绪靠「听说」撑着，比夏织 BAD（医院两访 + 柜顶钉鞋）和苏念 BAD（画筒 + 换柜）都薄。补两拍：校门口旧书摊摊主记得她，说她买走外婆集子时给过五块、讲过「以后还来」；图书馆靠窗桌空着，桌角留着她写不出东西时用指甲划的痕，抽屉里那页仍没有署名。结局保留「北方 / 法律系」，收在她带走的那本集子上。不加分支、不改落点；诗雨 **+2 节点 / +235 字 = 101 / 7,891**，仍 8,000 内；全图 **637 节点 / 979 边**；新增第 30 条契约，`npm test` **123/123**，`PERSONA=shiyu_bad` 整局 **373 步 / 58.8s / 0 报错**。详见 [BAD 结局补拍](docs/20261214-0654-诗雨BAD结局补旧书摊与空桌-v3.5.145-Doubao.md)、[当前开发进度](docs/20261214-0654-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0654-下一步待实现-Doubao.md)。
**浏览器用例上限收口（v3.5.144，2026-12-14 04:50）**：41 处 `test()` 的 timeout 原先散在 19 个 e2e（60s ×5、90s ×5、120s ×18、150s ×1、180s ×4、240s ×5、300s ×2、600s ×1、900s ×1），改一次全局上限要逐个找，还容易把「用例上限」和「单个 `waitForFunction` 等待」混着改。新增 `tests/browser/test-timeouts.mjs` 九档常量（m1–m15），41 处全部替换；页面内等待一个没动。`consistency` 新契约扫描 26 个 e2e，禁止 `test(..., { timeout: 数字 })` 再出现；`npm test` **122/122**。不传 `CHROME_PATH` 验证 play 1/1、xiazhi 3/3、account 2/2、senior 5/5 全过；audit 635/635 + 977 边 0 断链；剧本未改。详见 [浏览器用例上限收口](docs/20261214-0450-浏览器用例上限收口-v3.5.144-Doubao.md)、[当前开发进度](docs/20261214-0450-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0450-下一步待实现-Doubao.md)。

**浏览器测试路径收口（v3.5.143，2026-12-14 03:08）**：本机 `playwright` 1.64 期望的 revision 与预装 `chromium-1169` 不一致，`chromium.launch()` 直接报 `Executable not found`；此前 26 个 e2e 各写一份硬编码或只读 `CHROME_PATH`。新增 `tests/browser/browser-paths.mjs`（显式路径先验存在 → 扫描 `chromium-<数字>` 按版本降序 → 系统 Chrome → 空串），26 个 e2e 全部接入，硬编码归零。顺带修 PWA 安装性：普通 `newContext()` 是匿名上下文，旧 Chromium 稳定返回 `in-incognito`，该用例改持久化 user-data 目录，6/6。`npm test` **121/121**；不传 `CHROME_PATH` 复跑 play/engine/graph/xiazhi/conditional/trueend/afterword/senior/persistence/cloud/offline/settings/a11y/pwa-install 等 20+ 套件全绿；`test:e2e:firefox` 1/1 确认未把 Chromium 路径注入 Firefox。详见 [浏览器测试路径收口](docs/20261214-0308-浏览器测试路径收口-v3.5.143-Doubao.md)、[当前开发进度](docs/20261214-0308-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0308-下一步待实现-Doubao.md)。

**试玩补诗雨 BAD 画像（v3.5.142，2026-12-14 00:52）**：诗雨 BAD 链此前只有 `story-graph` 静态可达断言，`lazy`（NORMAL）与 `reverse`（GOOD）都没有把「也许她真的该消失一次」点下去；两个签名落点（代签被追责 / 自签瞒住家里）、第 12–17 日没去追的那几天、第 18 日雨天缺席，从未被整局真实点击覆盖。新增 `PERSONA=shiyu_bad`（走诗雨线、最终三选一取消失、玩法全跳过），断言必须经过 `sy_10_bad` 与 `sy_11_bad`、落点 `shiyu_bad`；consistency 第 114 条锁画像清单、`syBad` 标记、两个必经节点与结局落点。画像单跑 **372 步 / 54.0s / 0 报错**，全量 11 画像 **11/11、0 报错、421s**；`npm test` **120/120**；audit 635/635 + 977 边 0 断链；剧本未改。详见 [试玩补诗雨 BAD 画像](docs/20261214-0052-试玩补诗雨BAD画像-v3.5.142-Doubao.md)、[当前开发进度](docs/20261214-0052-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0052-下一步待实现-Doubao.md)。

**断链审计补三条结果边（v3.5.141，2026-12-14 00:36 开工 / 00:45 收口）**：先扫 `thresholds` / `interpretations` / `recipes`，数组分支目标都叫 `next`，已被 `danglingEdges` 通用递归覆盖，不需要单列。真正的盲区是三条不叫 next 的直接节点值边：`d4_scent_recall.scentRecall.acknowledgedNext`、`skipNext` 与 `d4_timecapsule.timecapsule.deliverAt`；旧白名单只查 next/then/else + moodJump/scoreJump，拼错会被静默丢掉，目标节点若还有别的入口，孤儿审计也不会红。本轮把三个键补进默认白名单，审计输出同步；新增 story-graph 第 29 条契约：合成样本 `skipNext` / `deliverAt` 断链必须先红，真实扫描边数不得低于 977。`npm test` 119/119、story-graph 29/29、audit 635/635 + 977 边 0 断链。**版本说明**：远端 Trae 提交 `90146c2` 已占用 3.5.140（文档/门禁回填），本地先合并（`95f7d8c`）再把审计轮顺延为 3.5.141。详见 [断链审计补边](docs/20261214-0036-断链审计补三条结果边-v3.5.141-Doubao.md)、[当前开发进度](docs/20261214-0036-当前开发进度-Doubao.md)、[下一步待实现](docs/20261214-0036-下一步待实现-Doubao.md)。

**上一状态（真结局入口口径 v3.5.139，2026-12-13 22:49）**：v3.3.22 的 `GAME_CHANGELOG` 写「真结局线仅 loopCount≥3 可达」，这是当时的路径；现在标题页 `updateTrueEndAccess()` 只看 `hasAllGoodEndings()`（诗雨/夏织/苏念三线 GOOD），`handleTitleAction("trueend")` 只校验同一个函数，`true_choice` 隐藏项是 `minLoop:0`、只认合成樱花信；真结局还会把 `loopCount` 清零，按旧描述回加 ≥3 会永久锁死隐藏项。本轮不改玩法，只新增 story-graph 第 28 条契约锁两段入口代码不读 `loopCount`，并在 HANDOFF 增加「minLoop / 真结局入口口径」说明；旧 changelog 保留为历史。`npm test` 118/118、story-graph 28/28、test:trueend 2/2、audit 635/635 + 974 边 0 断链。详见 [真结局入口口径](docs/20261213-2249-真结局入口口径-v3.5.139-Doubao.md)、[当前开发进度](docs/20261213-2249-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-2249-下一步待实现-Doubao.md)。

**上一状态（苏念 web 支补截止 v3.5.138，2026-12-13 20:53）**：第 6 日选「先别交」时，省展截止是当天下午五点半；第 8 日天台 `sn3_open_0_web` 原只写「报名表还在桌上」，玩家不懂她为什么还在问「交原件」和「系办几点下班」——像她还有资格交、只是没决定。补四个字（顿号 + 截止了），把「先别交」的后果落到台面上：她仍去系办，但变成「知道自己错过了，还是想把规矩问明白」。不改 `next`、不新增节点；苏念 7,995→7,999 字，仍 90 节点。新增 story-graph 第 27 条契约。`npm test` 117/117、story-graph 27/27、audit 635/635 + 974 边 0 断链、conditional 2/2、十画像 1/1。详见 [web 支补截止](docs/20261213-2053-苏念web支补截止-v3.5.138-Doubao.md)、[当前开发进度](docs/20261213-2053-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-2053-下一步待实现-Doubao.md)。

**上一状态（苏念第 11 日松手/按住物证 v3.5.137，2026-12-13 19:56）**：`sn4_2` 在第 11 日樱花祭早上、最终三选一之前，原句「画筒立在墙角，里面是那张紫——不管前面怎么走，她今天都把它带来了」把 `sn_loose` 两支抹平：松手支第 8 日把画留在画架上、之后一直画到天黑，画不可能凭空进筒；按住支第 8 日封筒后没再打开，原句也没给这个物证。改为「松手那回她今早卷进去；按住那回，那天起就没再打开」，整句仍 89 字，不新增节点、不改 `next`、不改 `sn4_gate_a` 判定；松手支接 `sn_10_good` 抽画，按住支接 `sn4_hold_end` 开筒。新增 story-graph 第 26 条契约。`npm test` 116/116、story-graph 26/26、audit 635/635 + 974 边 0 断链、conditional 2/2、十画像 1/1。详见 [松手/按住物证](docs/20261213-1956-苏念第11日松手按住物证-v3.5.137-Doubao.md)、[当前开发进度](docs/20261213-1956-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-1956-下一步待实现-Doubao.md)。

**上一状态（苏念提交回响 v3.5.136，2026-12-13 17:51）**：`sn_track` 第 2 章第 6 日就定下「交 / 不交省展」，却直到第 4 章 `sn4_open_0` 才被读取——选「先别交」的玩家，第 8 日天台仍听到同一段「复审要交作品原件」，像她从没做过这个选择。在 `sn3_open_0` 与 `sn3_open_0b` 之间插纯判定门 `sn3_open_0_track`：`expo` 给「回执折成小方块，躺在她的铁盒里。」（16 字），`else` 给「报名表还在桌上。」（8 字），两支都接回原反应。同章把公告栏海报句 33 字压成「上了楼。」（4 字，−29），新增两句 24 字，净 −5，苏念 87→90 节点 / 8,000→7,995 字；全图 632→635 节点、970→974 条边。条件门 21→22，`story-graph` 与 `conditional.e2e` 同步到 44 条分支。`npm test` 115/115、conditional 2/2、audit 635/635 + 974 边 0 断链、十画像 1/1（快通 41、0 报错、376s）。详见 [苏念提交回响](docs/20261213-1751-苏念提交回响-v3.5.136-Doubao.md)、[当前开发进度](docs/20261213-1751-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-1751-下一步待实现-Doubao.md)。

**上一状态（修 GOOD 路径好感漏洞 v3.5.135，2026-12-13 14:42）**：v3.5.134 把关键选择的「各节点最大值」补到 10，但没算选择与结局路径的互斥——诗雨 GOOD 不能选「我替你交」（+2，走 NORMAL），只能选「你自己签」，而它原来只有 +1，于是 GOOD 结局最多 9 / 10，正确选择反而被扣分。把「你自己签」补到 +2，与「我替你交」同分；不改 `next`、`set`、台词与判定。第 113 条契约按推荐路径的选项下标逐项求和，断言三线各 10，并锁住诗雨两个 C 选项同为 2。`npm test` 114/114、consistency 22/22、audit 632/632 + 970 边 0 断链、xiazhi 3/3、十画像 1/1。详见 [修 GOOD 路径好感漏洞](docs/20261213-1442-修GOOD路径好感漏洞-v3.5.135-Doubao.md)、[当前开发进度](docs/20261213-1442-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-1442-下一步待实现-Doubao.md)。

**好感经济补满 10 分（v3.5.134，2026-12-13 12:48）**：v3.5.132 的结局屏写着「心动 N / 10」，但实际最优路线只有诗雨 7、夏织 3、苏念 2——夏织 GOOD 结局写 3 / 10，像在说玩家一路都选错了。只调三线关键选择的好感值（不新增节点、不改台词、不改判定）：诗雨 A +3 / B +2 / C +2 / GOOD +3，夏织 A +3 / B +2 / C +2 / GOOD +3，苏念 A +3 / B +3 / C +4，每条线最大正好 10。结局屏与心跳条加 `Math.min` 截断，旧存档溢出显示 10 / 10。第 112 条契约加载真实 `SCRIPT` 求和并锁两处截断。`npm test` 113/113、consistency 21/21、audit 632/632 + 970 边 0 断链、xiazhi 3/3、十画像 1/1。详见 [好感经济](docs/20261213-1248-好感经济补满10分-v3.5.134-Doubao.md)、[当前开发进度](docs/20261213-1248-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-1248-下一步待实现-Doubao.md)。

**死 flag 清理 + set 键读取守卫（v3.5.133，2026-12-13 10:49）**：剧本 19 个 `set` 键里 9 个写进去后从没被读取——诗雨秘密/外婆、夏织家庭/膝旧伤（写两处）、苏念卡稿/亡兄、父母复婚、循环字条/落款。删掉 8 个 `set` 块；这些信息在正文、`memory`、`perspective` 里都有，台词与路线不变。consistency 第 111 条用花括号配对抽全部 `set` 块，要求每个键总出现次数大于写入次数；先验红（9 个死键）再转绿。`npm test` 112/112、audit 632/632 + 970 边 0 断链、xiazhi 3/3。详见 [死 flag 清理](docs/20261213-1049-死flag清理与set键守卫-v3.5.133-Doubao.md)、[当前开发进度](docs/20261213-1049-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-1049-下一步待实现-Doubao.md)。

**结局屏补心动小结（v3.5.132，2026-12-13 09:14）**：`affection` 一直在心跳条上，结局屏却没有收尾。`showEnding()` 按 `ending.id` 前缀（`shiyu_`/`xiazhi_`/`sunian_`）取对应女主的值，在正文与循环提示之间显示 `♥ 夏织 · 心动 N / 10`，颜色沿用心跳条三色；`true_end`/`afterword`/`senior_shadow` 隐藏。只读数值、不改任何结局判定。测试补三处：夏织三结局必须显示、后日谈与真结局必须隐藏。详见 [结局屏心动小结](docs/20261213-0914-结局屏心动小结-v3.5.132-Doubao.md)、[当前开发进度](docs/20261213-0914-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-0914-下一步待实现-Doubao.md)。

**上一状态（断链审计扩到结果映射 v3.5.131，2026-12-13 06:48）**：`danglingEdges` 原先只扫 `next`/`then`/`else`，漏了 `moodJump`/`scoreJump` 这种「结果 → 节点」直接映射——值本身就是节点 id，拼错同样会被 `edgesOf` 静默吞掉，玩法结算后掉进空节点而审计仍 0 孤儿。现在这两个键的每个字符串值都算一条边：扫描 **954 → 970 条，断链 0**。测试合成样本扩成四类断链（顶层 next、选项 next、moodJump、scoreJump），先验红再扫真实剧本（边数 >900）。详见 [断链审计扩展](docs/20261213-0648-断链审计扩到结果映射-v3.5.131-Doubao.md)、[当前开发进度](docs/20261213-0648-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-0648-下一步待实现-Doubao.md)。

**上一状态（断链审计与试玩批次隔离 v3.5.130，2026-12-13 05:02）**：`edgesOf` 只把「目标存在」的字符串算边，所以拼错的 `next` 会被静默丢掉——源节点仍可达、审计仍报 0 孤儿，运行时却推不动，和 v3.5.121 的空对话卡死同类。新增 `danglingEdges`，只扫结构上确定是边的 `next`/`then`/`else`（选项、信件、玩法结果表的同名键都算），实测 **954 条边、0 断链**；`audit --strict` 有断链即 exit 1；测试先用合成剧本验证探测器会红，再扫真实剧本。另修试玩编排：五条并行在有负载的机器上会饿死 `fast` 的 80ms 快通定时器（实测兜底 85、fastAuto 0、断言红），改为 `fast` 单独一批 + 4/2/3 三批，十画像全过、快通 40、约 7.3 分钟。详见 [断链审计](docs/20261213-0502-断链审计与试玩批次隔离-v3.5.130-Doubao.md)、[当前开发进度](docs/20261213-0502-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-0502-下一步待实现-Doubao.md)。

**上一状态（applyAdd 运行时守卫 v3.5.129，2026-12-13 03:16）**：静态契约只能扫剧本，旧存档与外部脚本仍可能把字符串塞进 `add`。`applyAdd` 现在逐项校验：增量必须是有限数字，非数字跳过并 `console.warn`（同一路径只告一次）；旧值不是数字时按 0 起算——旧存档里的 `"0good"` 再遇到 `add: { bogus: 3 }` 会变成 `3`，不再拼成 `"0good3"`。`engine.e2e` 新增 6.5 节，注入两个假节点验证「字符串跳过 + 告警 + 合法累加 + 坏值修复」；`consistency` 第 110 条锁三处实现。验证：`npm test` **110/110**、`test:e2e` **1/1**、十画像 5+5 全过（快通 41、0 报错、约 4.2 分钟）。详见 [运行时守卫](docs/20261213-0316-applyAdd运行时守卫-v3.5.129-Doubao.md)、[当前开发进度](docs/20261213-0316-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-0316-下一步待实现-Doubao.md)。

**上一状态（add 类型守卫与空 add 清理 v3.5.128，2026-12-13 01:42）**：v3.5.127 的根因是 `add` 写字符串（`undefined + "good"` 拼成 `"0good"`），只删两处不够——剧本里还有 226 个 `add` 块。删掉诗雨 / 夏织 BAD 选项残留的两处空 `add: {}`；新增 `consistency` 第 109 条，用花括号配对（正则 `[^}]*` 会被 `affection: { ... }` 的嵌套括号截断）抽出全部 `add` 块，断言无字符串值、无空块，抽不到 100 块也直接红。守卫先故意保留空 add 跑红、删掉后转绿，确认不是空集全绿。验证：`npm test` **109/109**、十画像 5+5 分批全过（快通 39、0 报错、约 4.2 分钟），落点与字数不变。详见 [add 类型守卫](docs/20261213-0142-add类型守卫与空add清理-v3.5.128-Doubao.md)、[当前开发进度](docs/20261213-0142-当前开发进度-Doubao.md)、[下一步待实现](docs/20261213-0142-下一步待实现-Doubao.md)。

**上一状态（删除死变量 flag_sy_route / flag_xz_route v3.5.127，2026-12-12 21:01）**：诗雨与夏织的最终三选一除了主变量，还往存档里写 `flag_sy_route` / `flag_xz_route`——`add` 写字符串（`undefined + "good"` 会拼成 `"0good"`），且全库没有读取方：诗雨结局由选项 `next` 决定，夏织由 `set: xz_final` 决定。删掉 6 处写入（`affection`、`xz_final`、`next` 全部保留），老存档残留键不读不报错。`tests/consistency.test.mjs` 第 108 条锁死两个键名不得回来，同时断言 `xz_final: "good"` 还在。验证：`npm test` **108/108**、十画像 5+5 分批全过（快通 38、0 报错、约 4.3 分钟），三线字数与落点不变。详见 [删除死变量](docs/20261212-2101-删除死变量flag-v3.5.127-Doubao.md)、[当前开发进度](docs/20261212-2101-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-2101-下一步待实现-Doubao.md)。

**上一状态（发版前七步验证与部署通道纠错 v3.5.126，2026-12-12 20:54）**：把发版前自检全跑一遍，全绿——`npm test` **107/107**、`audit --strict` **632/632/0**、`test:graph` 441 节点 **1/1**、`test:xiazhi` 3/3、`test:conditional` 2/2、`test:play` 十画像 **1/1**（快通 38、0 报错、约 4.5 分钟）、`test:trueend` 2/2、`test:afterword` 2/2。核对部署时发现文档仍指向 **`tools/deploy.sh`，而该脚本 2026-11-07 已废弃**（SSH 直连的 AWS 实例已回收、盒子无公网入站）；现役通道是 push GitHub 后盒子 cron 每 3 分钟自动拉取，或手动 `bash tools/deploy_box.sh`（先备份数据库）。README / HANDOFF / 外部交接已改。本轮只改文档，版本仍 `3.5.126`。详见 [验证与纠错](docs/20261212-2054-发版前七步验证与部署通道纠错-v3.5.126-Doubao.md)。

**上一状态（夏织第 5 日旧草稿并链与孤儿清零 v3.5.126，2026-12-12 21:37）**：`audit --strict` 一直报 8 个孤儿 / 315 字，全是夏织第 5 日旧草稿。逐条核对后只保留**不可替代的一组**——`xz_6b` 的磨穿钉鞋与 `xz_6d` 的「它要是先退役，我就得光脚跑」并进 `xz_6`（48→137 字），给 BAD 结局「把那双钉鞋放到最上层」补前身；肌贴（第 6 日 `xz2_3b`／市赛 `xz4_1` 已有）、11.8 来历与照片（`xz_9_pre` 已讲）、旧钉鞋问答共 6 个节点删除。孤儿不计入可达字数，删它们腾不出预算，所以同线收束三处 −92 字（`xz_11_good` 冰袋铺陈、`xz_11_good_3` 收尾回望、`xz2_2` 诊室静场），夏织 7,989→**7,986 字**。**全图 640→632 节点、632 可达 / 0 孤儿**，`KNOWN_ORPHANS` 清空，第 22 条从「不可达只能是这 8 个」改成「**不可达必须为 0**」，并锁住钉鞋 / 光脚跑两句与 8 个旧 id 不许回来。验证：`audit --strict` 632/632/0、`npm test` **107/107**、`story-graph` 23/23、`PERSONA=xiazhi` 整局 **360 步 / 55.5s / 0 报错** → `xiazhi_good`、`test:xiazhi` 3/3；story br −362B，指纹 `3.5.126-d1c5bbdd`。详见 [旧草稿并链与孤儿清零](docs/20261212-2137-夏织第5日旧草稿并链与孤儿清零-v3.5.126-Doubao.md)、[当前开发进度](docs/20261212-2137-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-2137-下一步待实现-Doubao.md)。
**上一状态（试玩补夏织逆选画像 v3.5.125，2026-12-12 16:46）**：`xiazhi` 画像走 treat/me/run，夏织另外三条 else 支还空着。新增 `xiazhi_rev`：三处两选项取后一项（练完这组 train / 表给你自己签 her / 先报替补 bench），最终三选一取「我陪你到终点线」GOOD。一次整局走 `xz_mg_gate`（train → 普通小游戏，不是 treat 替跑）、`xz2_open`（train → 第二天早上她已经在跑）、`xz3_if`（her → 她自己签）、`xz4_if`（bench → 市赛替补区）、`xz11_care`（train → 固定单车六天），落 `xiazhi_good`：**362 步 / 59.3s / 跳过 84 / 12 选择 / 0 报错**。覆盖标记 `xzTrain`/`xzHer`/`xzBench` + 五个必经节点断言（`xz_minigame`、`xz2_1_train`、`xz3_3_her`、`xz4_2_bench`、`xz_11_good_train`）——只断言结局 id 不够，`xiazhi_good` 从 treat/me/run 也能进。十画像 5+5 分批全过：十条全到结局、快通 34、0 报错、约 6 分钟。**三条线 then/else 覆盖至此清零**。详见 [夏织逆选画像](docs/20261212-1646-夏织逆选画像与三线覆盖清零-v3.5.125-Doubao.md)、[当前开发进度](docs/20261212-1646-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-1646-下一步待实现-Doubao.md)。

**上一状态（试玩补苏念双画像 v3.5.124，2026-12-12 15:07）**：诗雨的 else 支补完后，苏念还是一条只走 then 的线——默认 read / expo / loose。新增两条画像：`sunan` 三个两选项全取后一项（只看画 leave / 不交材料 web / 先按住 hold），最终三选一取「挂上去」，落 `sunian_bad`（**371 步 / 53.5s / 跳过 85 / 0 报错**）；`sunan_web` 同前两项、C 取「松手」，走 `sn4_gate_b` 的 web 支 → `sn4_wall` 挂墙 → `sunian_normal`（**369 步 / 53.8s / 0 报错**）。四条标记 `snLeave`/`snWeb`/`snHold`/`snLoose` 写成断言，另记录整局节点集合，`sunan_web` 必须经过 `sn4_wall`（只断言结局 id 会被「先拍下来」蒙混）。九画像 5+4 分批全过：九条全到结局、快通 41、0 报错、约 4.5 分钟。详见 [苏念 else 支双画像](docs/20261212-1507-苏念else支双画像覆盖-v3.5.124-Doubao.md)、[当前开发进度](docs/20261212-1507-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-1507-下一步待实现-Doubao.md)。

**上一状态（试玩补逆选画像 v3.5.123，2026-12-12 10:49）**：上轮补了夏织 treat 支，诗雨的另一条分支还空着——默认画像在三个中段选择里都取第一项（翻稿纸 read / 写给她看 write / 代签 me），于是 `sy2_if`、`sy3_1_gate`、`sy3_2_gate`、`sy3_3_gate`、`sy4_gate` 五个门的 else 支从 v3.5.78 写到 v3.5.121 修好，从没被真人点过。新增 `reverse` 画像：走诗雨线，**两选项的中段选择一律取后一项**（wait / study / her），**三选项的最终选择取第一项 GOOD**，玩法全跳过；一次整局把五个 else 支全走一遍，落点 `shiyu_good`，**375 步 / 55.1s / 跳过 85 / 选择 12 / 0 控制台错误**。`shiyuLine` / `syWait` / `syStudy` / `syHer` 四个标记写成断言，结局必须是 `shiyu_good`；`consistency` 第 105 条契约锁源码，删画像直接红。

七画像（5+2 分批）全跑通过：lazy/careful/fast/loop → `shiyu_normal`、explore → `sunian_good`、xiazhi → `xiazhi_good`、reverse → `shiyu_good`；快通自动收尾 35、0 报错、约 4.5 分钟。详见 [试玩补逆选画像](docs/20261212-1049-试玩补逆选画像与诗雨else支-v3.5.123-Doubao.md)、[当前开发进度](docs/20261212-1049-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-1049-下一步待实现-Doubao.md)。

**上一状态（试玩补夏织画像 v3.5.122，2026-12-12 09:23）**：上轮修完条件门才发现，五画像（lazy/careful/explore/fast/loop）**没有一条走夏织线**——默认都落诗雨，explore 优先苏念。夏织第 5 日「先停下，去医务室」（`xz_care=treat`）正好走 else 支，从 v3.5.78 写出来到 v3.5.121 修好，**从没被任何真人画像点过一次**；夏织 e2e 又是直接跳到最后一章，绕开第 5–20 日。本轮补 `PERSONA=xiazhi`：优先进夏织线、优先走 treat、其余按默认第一项（代签 / 跑第一棒 / GOOD），玩法全跳过；整局真实点击到 `xiazhi_good`，**360 步 / 54.9s / 跳过 84 / 选择 12 / 控制台错误 0**。并写入 `stats.xiazhiLine`/`stats.xiazhiTreat` 两个覆盖断言，删掉画像会直接红；`consistency` 新增第 104 条契约锁源码。

并行策略同时改了：六条 context 同跑时 CPU 抢不过来，引擎 80ms 的快通自动收尾定时器大量错过，`fast` 画像 `fastAuto` 从 39 掉到 0、兜底 85 次，测试因此红；改为**最多 5 条一批、批次间串行**后恢复（fast 快通 37、六画像全过，约 5 分钟）。详见 [试玩补夏织画像](docs/20261212-0923-试玩补夏织画像与treat支覆盖-v3.5.122-Doubao.md)、[当前开发进度](docs/20261212-0923-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-0923-下一步待实现-Doubao.md)。

**上一状态（条件门 else 支修复 v3.5.121，2026-12-12 06:57）**：一个游戏级 bug。`js/engine.js` 的条件节点只读 `node.else`，而剧本 21 个门（`grep -c "if: {"` 与 `grep -c "else: \""` 都是 21）把 `else` 写在 `node.if` 里面：条件不成立时 `node.else` 恒为 `undefined`，`else if` 跳过、直接 `return`，currentNode 停在门节点、界面保留上一节点文字，`advance()` 又没有 `next` 可跟——**玩家一走到另一条分支就卡死**，且不报任何错。影响面覆盖三条线：夏织第 5 日选「先治脚」卡在 `xz_mg_gate`、第 6 日 `xz2_open`、市赛 `xz4_if`、`xz4_out` 掉 NORMAL；诗雨 6 个门、苏念 5 个门同样。v3.5.78 引入条件门起活到 v3.5.120，跨 43 个版本；线上是 `3.5.73`（早于 v3.5.78），**从未上线**。

为什么没被测出来：静态可达性审计把 `then`/`else` 都算边，图里两条边都在；`graph.e2e` 逐节点 `gotoNode(id)` 后只查「有没有视觉反馈」，门解析失败时**上一节点的对话框还挂着**，被当成有视觉而通过；五画像试玩只在随机选择没踩到 false 支时能跑到结局。是新写的夏织线 e2e 第一次点 GOOD 时暴露（`xz4_1 → xz4_if` 后 25 步不动）。

修复：从 `cond.then`/`cond.else` 读取，保留节点级 `then`/`else` 回退；两条都缺时 `console.warn`。新增 `tests/browser/conditional.e2e.mjs`（**21 门 × 2 支 = 42 条分支**逐条真实 `gotoNode`，落点与剧本语义手算一致；缺 else 门必须告警）与 `tests/browser/xiazhi.e2e.mjs`（GOOD/NORMAL/BAD 三条结局链点到结局屏，BAD 断言 `xz_13_bad_b`/第 31 日/转院句）；`story-graph` 第 23 条锁 21 个门的分支键、目标存在、引擎源码读法。`npm test` **103/103**、`test:conditional` **2/2**、`test:xiazhi` **3/3**、`test:graph` 441 节点通过、`test:play` 五画像全到结局且 0 控制台错误。详见 [条件门else支失效修复](docs/20261212-0657-条件门else支失效修复-v3.5.121-Doubao.md)、[当前开发进度](docs/20261212-0657-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-0657-下一步待实现-Doubao.md)。

**上一状态（孤儿审计纠错与守卫 v3.5.120，2026-12-12 04:43）**：本轮没有改玩法代码，只把「哪些节点玩家永远看不到」这件事做成可重复的检查。前两轮的孤儿名单都是手写 walker 算出来的，两次都漏边：第一版只认 `next`/`if`/`choice`，`letter_1` 成了终点，common 第 3–5 日到三个入口整段被判孤儿（527 节点）；第二版只认 key 名 `next`/`then`/`else`，漏了 `moodJump`、`scoreJump`、`thresholds`/`interpretations`/`recipes` 这类「结果 → 节点」映射，于是 13 个玩法结果态节点（`d4_shiyu_poem_good/spare`、`d4_xiazhi_sync/lost`、`d4_sunian_shot_good/bad`、`d4_temp_warm/cool`、`d2_library_encourage/calm`、`sn_5b_release/calm`、`letter_2_pre`）又被判成孤儿，还据此推出「引擎不按结果分流、要做功能轮」——其实 `d15_flag`/`d4_puzzle`/`d5_perfume` 的 `thresholds`、`sn_5b` 的 `moodJump` 一直在生效，`d8_old_photo` 也由结果表可达，那条结论作废。

新口径只有一条：**任意层级里，只要字符串值正好等于某个节点 id，就是一条边**（`tools/story-graph-lib.mjs`）。用入口 `prologue_1`/`true_end_entry`/`afterword_entry` 跑：**640 节点、632 可达、8 个真孤儿（315 字）**，正好是夏织第 5 日两拍（`xz_4b` 肌贴、`xz_4c`–`xz_4e` 11.8 来历、`xz_6b`–`xz_6e` 旧钉鞋）。`tools/audit-story-graph.mjs --strict` 可直接当发版前自检；`story-graph` 第 22 条把「不可达只能是这 8 个、合计 315 字」写成契约，并先断言三个线入口可达——审计器再漏边会先在这一步失败。`npm test` **102/102**；指纹 `3.5.120-a5aeb565`；未部署。

**上一状态（夏织 BAD 结局链接回医院两访 v3.5.119，2026-12-12 02:46）**：本轮先修 walker——旧版只认 `next`/`if`/`choice`，漏了 `letter.options[].next`，一度把 527 个节点误报成孤儿；补上边枚举后夏织线剩 8 个真孤儿，其中 `xz_13_bad_b`（139 字）不在「待接线」清单里，而是被主链跳过：`xz_13_bad`（第 28 日消息）的 `next` 直接写成 `xz_ending_bad`，两次去医院、转院签字、旧钉鞋、最后那条消息整段没人看得到，结局收尾「把那双钉鞋放到最上层」因此没有前身。接回 `xz_13_bad → xz_13_bad_b → xz_ending_bad`，同时把两访挪到**第 31 日傍晚**、结局同夜（原来的 28 日晨消息 / 28 日傍晚探视两次是同一天跑两趟医院）。夏织线只剩 110 字余量，文本 139→112 字：「护士说她办了转院，家属签字的是她爸」压成「转院了，签字的是她爸」，「换手机时第一件事就是把它导过去」删掉；另删 `xz4_1`「缠得比第 5 日那天整齐」——第 5 日正文里没有肌贴，这句在回指玩家没见过的场景。夏织 90→**91** 节点、7,890→**7,989** 字，GOOD8/NORMAL8/BAD8 落点不变；诗雨 99/7,656、苏念 87/8,000 未动。`story-graph` 新增第 21 条契约（链序、第 31 日、转院/旧钉鞋/结局回指、不再回指第 5 日），`npm test` **101/101**；运行时一次性脚本（不在仓库）验证 28 日上午 → 31 日傍晚医院段 → 结局，`pageerror` 0。详见 [夏织BAD结局断链修复](docs/20261212-0246-夏织BAD结局断链修复-v3.5.119-Doubao.md)、[当前开发进度](docs/20261212-0246-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-0246-下一步待实现-Doubao.md)。

**上一状态（否定词作用域扩到整个子句 v3.5.118，2026-12-12 00:59）**：v3.5.117 的否定护栏只看关键词前 **1–2 字**，隔一个字就漏。本轮先写 14 句边界表（句子 / 真实语义 / 应落分支 / 旧行为实测）再改代码，把判定换成「同一子句内否定词个数奇偶」：标点与空白止步、最长回看 8 字，`但/可是/不过/而是/却/也/又/了/过` 截断作用域；`并非/绝非` 单计一次，`不管/不仅/不但/不同/不少` 里的「不」不算否定，关键词紧跟 `不了/不动/不开/不下去` 按后缀否定跳过。效果：`不想现在就走`（「不」距「走」5 字）不再判成想走，`并不是真的想离开` 落默认，`我没说不想留下`（两个否定词跨 5 字）落到留下，`走不了` 不再和「留」平票。`senior_12.留下` 顺带补「别走」「不要走」两个正面落点。`story-graph` 第 19 条换奇偶断言、新增第 20 条（20/20）；`test:senior` 自由信 6→**10** 例；`npm test` **100/100**、`test:senior` 5/5、`test:trueend` 2/2、`test:afterword` 2/2、`test:defects` 1/1；三线字数不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）；post br +253B、engine br +240B。详见 [否定词作用域边界表](docs/20261212-0059-否定词作用域边界表-v3.5.118-Doubao.md)、[当前开发进度](docs/20261212-0059-当前开发进度-Doubao.md)、[下一步待实现](docs/20261212-0059-下一步待实现-Doubao.md)。

**上一状态（自由回信双重否定与屏蔽词 avoid v3.5.117，2026-12-11 23:03）**：两处真实误判。① `senior_12` 自由支的关键词含单字「走」，玩家写「这些年，我一直站在这条走廊上等你」时，`走` 命中、`你` 让「看见」也命中，1:1 平票按配置顺序落到「自由」——学姐回「你让我走。可我走不了」，而玩家写的是等待。②「我不是不想走，只是还没准备好」里的「走」被「不想」吃掉，全句零命中落默认支，可语义是肯定。改法都在唯一入口 `Saves.rankReplies`（7 封自由信 + 3 封收件箱同时生效）：`avoid` 屏蔽词把关键词落在短语内部的**那一次**出现跳过（不排除整支，「想走但还在走廊上」仍能命中）；双重否定看否定词前 2 字是否「不是 / 并非 / 绝非 / 未尝」，并给「要不是」条件句留例外。配置只加在四条带单字「走」的分支（`d2_noon.brave` / `true_break_4.勇敢` / `senior_12.自由` / `afterword_reply.release`）。`story-graph` 新增第 19 条契约；`test:senior` 自由信 4→**6** 例（走廊 → 看见、双重否定 → 自由）；`npm test` **99/99**、`test:senior` **5/5**；三线字数不变。详见 [双重否定与屏蔽词](docs/20261211-2303-自由回信双重否定与屏蔽词-v3.5.117-Doubao.md)、[当前开发进度](docs/20261211-2303-当前开发进度-Doubao.md)、[下一步待实现](docs/20261211-2303-下一步待实现-Doubao.md)。

**上一状态（学姐线不写信支与四个普通分支 e2e v3.5.116，2026-12-11 22:20）**：v3.5.115 之后学姐线只剩两处没被真实点击过。① 最后一夜「什么都不做，陪你坐到天亮」走 `senior_11c`，跳过 `senior_12` 自由信直接进 `senior_14 → senior_ending`；断言 `Saves.getLetter("senior_letter_free")` 为空（若 `next` 被误写成 `senior_12`，玩家会凭空多出一封没写过的信）、`cg_senior_shadow` 与 `senior_shadow` 照常落地、`loopCount` 1→2 且不解锁 `true_end`。② `senior_4b`（陪她坐）/ `senior_4c`（来看看你）/ `senior_9a`（画窗）/ `senior_9b`（画路）四条普通分支各起独立 context 直接落一次，断言特征句与 `next` 都汇回 `senior_5` / `senior_10`——它们没有独立结局，价值全在汇流不能断。学姐线 e2e 由 3 条增至 **5 条**；`npm test` **98/98**、`test:senior` **5/5**（5.0s + 38.2s + 5.5s + 29.1s + 12.6s），升版前后各跑一次均过；三线字数不变；只改测试。详见 [学姐线不写信支与四分支 e2e](docs/20261211-2220-学姐线不写信支与四分支e2e-v3.5.116-Doubao.md)、[当前开发进度](docs/20261211-2220-当前开发进度-Doubao.md)、[下一步待实现](docs/20261211-2220-下一步待实现-Doubao.md)。

**上一状态（学姐线运行时 e2e v3.5.115，2026-12-11 22:03）**：后日谈补完后，学姐线（`senior_*`）是最后一条只有 story-graph 静态可达断言、没有任何真实 DOM 交互的内容链（24 节点）。新增 `npm run test:senior`（`tests/browser/senior.e2e.mjs`）并进 CI：① 入口契约——`d5_route_check` 的隐藏项要求 `loopCount≥1` 且已解锁 `true_unbroken`，缺一条不出现；模拟 `true_end` 清零 `loopCount` 后，即使 `true_unbroken` 仍在结局表里也必须消失（这就是打完真结局回第 5 日看不到旧校舍灯的原因）。② 全链路——真实点击隐藏项进旧校舍，三轮选择（替她走完 / 留白 / 去合成那封信）→ 自由信「看见」→ `cg_senior_shadow` 与 `senior_shadow` 结局屏，并核对 SIDE ENDING 收尾时 `loopCount` 1→2、不解锁 `true_end`。③ 自由信三条 `matchings`（留下 / 自由 / 看见）+ `defaultReply` 各走一遍（含空输入拦截）。验证：`npm test` **98/98**、`test:senior` **3/3**（3.3s + 38.6s + 12.6s），升版前后各跑一次均过；未改判定逻辑。详见 [学姐线运行时 e2e](docs/20261211-2203-学姐线运行时e2e-v3.5.115-Doubao.md)、[当前开发进度](docs/20261211-2203-当前开发进度-Doubao.md)、[下一步待实现](docs/20261211-2203-下一步待实现-Doubao.md)。

**上一状态（后日谈全链路 e2e v3.5.114，2026-12-11 21:16）**：后日谈此前只有 story-graph 的静态可达断言——入口按钮、5 个玩法、2 封自由信、`afterword` 结局都没被真实 DOM 碰过。新增 `npm run test:afterword`（`tests/browser/afterword.e2e.mjs`）：① 未解锁 `true_end` 时入口隐藏、直接调动作只提示；解锁后回标题按钮出现，真实点击进入；按正确配置点完明信片 / 时间线 / 分拣 / 留言墙 / 校对，两封自由信各回一句，走到「樱海以后」结局屏，并核对 4 份玩法记录与 `cg_festival` 真的写入。② 两封自由信的三条 `matchings` + `defaultReply` 各走一遍（含空输入与 200 字上限）。**走查撞出一处内容缺口**：`afterword_postcard` / `afterword_timeline` 走通用分发，玩法层直接盖住对话框，两段叙事引导从未显示；改为与 `triage` 一致，先读完节点文本再开玩法，测试在玩法出现前断言引导文字已渲染。验证：`npm test` **98/98**、`test:afterword` **2/2**（69.8s + 22.5s）、`test:trueend` **2/2**。详见 [后日谈全链路 e2e](docs/20261211-2116-后日谈全链路e2e-v3.5.114-Doubao.md)、[当前开发进度](docs/20261211-2116-当前开发进度-Doubao.md)、[下一步待实现](docs/20261211-2116-下一步待实现-Doubao.md)。

**上一状态（收件箱自由回复统一排序与否定词护栏 v3.5.113，2026-12-11 20:06）**：v3.5.112 只修了 `showLetter`，收件箱三封自由回复（`d2_noon` / `sy_5` / `xz_6`）仍走 `ui/panels.js` 的「第一个命中谁就赢」——同一句话写进信件和收件箱会落到不同分支。本轮把判定抽成 `Saves.rankReplies`，engine 与 panels 共用；并加否定词护栏：「不能跑了，先治伤」过去同时命中 yes_run 的「能/跑」与 rest_first 的「伤/治」，2:2 平票落到「陪她跑」，现在「不能跑」不再计数、落到「歇养」。关键词收口 5 组（`xz_6` 补不能跑 / 没戏，`sy_5` 去掉泛词「下去」并补写不下去 / 写不动 / 睡一觉，`d2_noon` 补别走，后日谈写作支补写下去，回信角去掉泛词「可以」并补「慢慢」）。验证：`npm test` **98/98**（story-graph 第 18 条）、`test:defects` **14/15 + 1 环境跳过**（新增两条真实回复）、`test:trueend` **2/2**；三线字数不变。详见 [收件箱回信统一排序与否定词](docs/20261211-2006-收件箱回信统一排序与否定词-v3.5.113-Doubao.md)。

**上一状态（真结局全程回信与命中数修正 v3.5.112，2026-12-11 19:18）**：上一条 e2e 只验到 `true_break_loop`，破环之后 `true_break_4` 那封玩家亲手写的信一直没被自动化碰过。本轮把 `true_end_entry → true_break_ending` 整段补上（四条回信分支各走一遍、空输入拦截、200 字上限、`true_end` 后 `loopCount` 归零）。走查当场撞出一处真错：`true_break_4` 的 `matchings` 按配置顺序取第一个命中，勇敢的关键词里有单字「走」，玩家写「这些年，我一直在这条走廊上等你」会被判成「勇敢」，回信第一句却是「你写的第一个字是敢」——回信在替玩家复述他没写的话。改成按命中关键词个数排序、同分才按配置顺序（写「我想写下那年春天」，勇敢 1 / 想念 2，走想念）；`true_break_5a` 改「我把你的信读成了这个字」、`true_break_5c` 改「你的信里有想念」，不再假定具体字。`story-graph` 加第 17 条契约（排序式、两句文案、四条回信都接回 `true_end`）；`npm test` 97/97、`test:trueend` 2/2（全程 94.7s）。三线字数不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）。另把学姐线入口口径写进文档：破环后需任意普通结局才满足 `minLoop`，且必须曾解锁过 `true_unbroken`，否则不打开是设计。详见 [真结局全程回信与命中数修正](docs/20261211-1918-真结局全程回信与命中数修正-v3.5.112-Doubao.md)。

**上一状态（真结局「樱花信」解锁链修正 v3.5.111，2026-12-11 18:00）**：三线内容进区间后，第一次转回功能——真结局是三线全通后的唯一出口，而钥匙有三处裂缝。① `loopChoice` 的判定写成 `state.loopCount >= (extra.minLoop || 1)`，`0 || 1` 等于 1，`minLoop: 0` 被吞掉，改用 `??`（`showChoices` / `showLetter` 各一处）；② `true_choice` 的隐藏项要求 `loopCount≥1`，可 `showEnding()` 在 `true_end` 时把 `loopCount` 清零——打完真结局再进真结局，樱花信明明合过却永远看不到那一项，改为只看 `requires_compose`；③ 选项只在节点渲染时生成一次，玩家现场在 `true_choice` 合成樱花信，关掉浮层还是老三样，只能退出重进——现在面板合成成功广播 `gayme:compose`，`closeOverlay` 重绘当前选择。标题页按钮仍只校验三线 GOOD（不合成走设计好的 LOOP 结局「未 破 环」，不是漏判）。新增 `tests/browser/true-end.e2e.mjs`（`npm run test:trueend`）：loopCount=0 → 3 个选项 → 真实点击合成三步 → 关浮层 4 个选项 → 进入 `true_break_loop`；`story-graph` 16/16。详见 [docs/20261211-1800-真结局樱花信解锁链修正-v3.5.111-Doubao.md](docs/20261211-1800-真结局樱花信解锁链修正-v3.5.111-Doubao.md)。

**上一状态（夏织第 5 日小游戏 treat 支修正 v3.5.110，2026-12-11 16:58）**：三线里最后一处「角色当场违背自己刚拿到的诊断」。A 选择「先停下，去医务室」后，`xz_a_treat_2` 里校医一节一节按过她的踝骨、说「再跑就是拿韧带赌」，她左脚还泡在冰桶里；可两节点之后的 `xz_minigame` 第一句仍是「先陪我冲一组」。现在 `xz_9` 的 next 先过一道 `xz_mg_gate`（读 `xz_care`）：train 支原样进小游戏，treat 支进 `xz_minigame_treat`——她在校门口把我手里那块秒表收走（整个下午一次都没按下去），回跑道边让「我」跑一组、她坐在看台最下面一级按表：「不用跑快。就跑一组，让我听听落地。……我的脚现在发不出那个声。」跑完 `xz_after_minigame_treat`：「第三步塌了」「节奏还在——不在我脚上，在我耳朵里」，末尾「明天六点半」接回第 6 日医务室。train 支一字未动；夏织 87→90 节点、7,644→7,890 字；GOOD8/NORMAL8/BAD8 落点不变。详见 [docs/20261211-1658-夏织第5日小游戏treat支修正-v3.5.110-Doubao.md](docs/20261211-1658-夏织第5日小游戏treat支修正-v3.5.110-Doubao.md)。

**上一状态（夏织 NORMAL 静养夜 v3.5.109，2026-12-11 15:57）**：三线里最后一段「整段时间只有一句话」——`xz_11_normal`（第 21 日老陈又给两周）到 `xz_12_normal`（第 35 日全国赛第三）中间十四天，原本只有一句「那两周她真的没偷偷加练」。新增 `xz_11_normal_2`（第 28 日傍晚 · 跑道边）：让短跑运动员守住「不跑」，最难的场景不是卧室而是站在跑道边看别人跑——队里跑六组四百，她坐在看台最下面一级，钉鞋放脚边、鞋带抽出来重新穿、穿完没系；老陈把秒表递给她，她一组一组掐，报数很平（六十八、六十九、六十八、七十），最后一组抬头看了一眼跑道才按下去；学妹喊「来一圈」，她说「两周」，学妹说「就一圈」，她说「一圈也是跑」；人散了她才站起来，康复单背面自己抄的训练计划今天那格空着，她用指甲划了一道；走出去她说「我今天差点就下去了」，我问怎么知道，她说「你鞋带穿了四遍」，她低头看鞋：「……三遍」。夏织 **86→87 节点、7,303→7,644 字（+341）**，GOOD8/NORMAL8/BAD8 落点不变、0 死链 0 倒退；`story-graph` 15/15；指纹 `3.5.109-fea1196d`；诗雨 99/7,656、苏念 87/8,000 未动。详见 [夏织NORMAL静养夜](docs/20261211-1559-夏织NORMAL静养夜-v3.5.109-Doubao.md)。

**上一状态（诗雨 GOOD 尾声开箱 v3.5.108，2026-12-11 14:59）**：诗雨线字数虽已进区间，但最后一下落在三个单句上——`sy_13_good` 只有「把样书塞进我手里」两句，紧接着就是她妈说「再写一本」。新增 `sy_13_good_2`（第 35 日傍晚）：书比想象中沉、纸发涩、封面笔名是哑光油墨要斜过去对着光才看得见；她翻到目录第三行，拇指压上去压了一会儿才拿开，纸面留下一小块潮，「我以为印出来会不一样。跟走廊上那张一样」；从第一页翻到尾，每翻一页拇指在页眉那三个字上点一下，版权页停两秒——整本没有一处印着她的真名，「挺好。这本书里没有我」，顿了顿，「有我写的东西」；目录页右下角折一下又展平「留个记号」，她妈在校门口隔一段路等着没过来，她把书塞进书包最里层、拉链一直拉到底（第 1 章她总拉到一半又拉开）。`sy_15_good` 补一句「说这句话的时候她没有翻书」。诗雨 **98→99 节点、7,216→7,656 字（+440）**，GOOD4/NORMAL12/BAD8 落点不变、0 死链 0 倒退；`story-graph` 15/15；指纹 `3.5.108-4dcae742`；夏织 86/7,303、苏念 87/8,000 未动。详见 [诗雨GOOD尾声开箱](docs/20261211-1459-诗雨GOOD尾声开箱-v3.5.108-Doubao.md)。

**上一状态（苏念第 3 章补她走回来的那一路 v3.5.107，2026-12-11 12:57）**：v3.5.106 补完试卷戏，`sn3_open_1`（系办问画框规矩）到 `sn3_open`（回画室翻画布）之间仍是一段空白——她带着「拆框等于重画」这条判决回去，情绪没有落脚处。新增 `sn3_open_1b`：通知单折了四折，背面那行小字正压在折缝上，她用大拇指指甲顺着字蹭，蹭到「逾期算放弃」的「弃」，纸面起了毛；一层大厅玻璃门反光，她停下来看一眼里面那个人（抱着折过四折的纸、头发被穿堂风吹得一边高一边低），抬手压了压没压住，就算了；楼梯口垃圾桶前把通知单举到桶口上方，手没松，又拿回来展平折好；公告栏上省展往年的海报还在，合影边角卷起来，她没看。走到三楼拐角忽然说「他十年没进过这栋楼了」——「我哥。毕业以后就没上来过」，正好接住下一节点背板那行「哥，我今年画不出来了」。第 3 章 1,382→1,580 字；苏念 86→87 节点、7,673→8,000 字（**正好压在 8,000 上沿，下一轮加字须先同线减**）；24 组落点不变、0 死链 0 倒退；`story-graph` 15/15；指纹 `3.5.107-ee5e8ccd`。见 [苏念第 3 章走回来那一路](docs/20261211-1257-苏念第3章走回来那一路-v3.5.107-Doubao.md)。上一状态：苏念第 3 章补一场试卷戏（v3.5.106，见下段）。

**上一状态（苏念第 3 章补一场试卷戏 v3.5.106，2026-12-11 10:58）**：第 3 章是三线里最薄的一章，且有两处硬伤——C 选择 prompt 写「画框在她手里」，可上一节点她刚把画扶正、正面朝我；hold 支又把整幅画连框塞进画筒，而画筒装的是卷起的画布。补一场「试卷」同时解决：她把画从画架取下来扣在长桌上，用一字螺丝刀起内框背面的钉枪钉，只起左边一整条边六颗（一颗比一颗短，排成一行）；捏住松开的布角往里卷，卷到一半卷不动——右边那排钉子还咬着，布被拽出一道斜的褶，「不是卷不起来，是那边我还不敢起」；画筒盖子对回螺纹拧，吃到一半卡住，拧回来搁在桌上没再拧。之后两支有了分岔的实物基础：loose 蹲下去把六颗钉子按回原孔、用螺丝刀柄一颗一颗敲紧，画布重新绷平只剩浅印，再刮开那一道；hold 把剩下的钉子起完，画布从框上脱下来软了一下、两手托住，正面朝里卷紧装筒，空内框立在墙角四个角各剩一枚钉子。第 3 章 927→1,382 字；苏念 85→86 节点、7,111→7,673 字；24 组落点不变、0 死链 0 倒退；`story-graph` 15/15；指纹 `3.5.106-dc38e59f`。见 [苏念第 3 章试卷戏](docs/20261211-1058-苏念第3章试卷戏-v3.5.106-Doubao.md)。上一状态：苏念三结局尾段补厚（v3.5.105，见下段）。

**上一状态（苏念三结局尾段补厚 v3.5.105，2026-12-11 09:00）**：骨架要求「结局分支 ≥600 字」，三线里只有苏念三条都不够——NORMAL 527 字（第 14 日早上两个节点、一条留言一句「原来不是我一个人」就进结局）、BAD 615 字但第 12 日一天里写完省展没下文与休学、GOOD 672 字却把 11→35 日压成一句「每天画到深夜」。本轮按「一个动作 + 一件物证」补：NORMAL 把第一条留言写成现场（凌晨两点到，她截图、删掉、又截一遍——第 2 章 web 支的旧动作；「我也是」打三遍都删了，最后发「贴出来吧。第一张贴出来最难」），中午把留言抄进速写本第一页、蹭开一道浅紫；小站用户名试了三个都被占用，最后填一串字母数字，「用了名字，就等于承认这是我画的」（空白展签到这里才有说法）；BAD 补第 12 日下午收东西（颜料干成壳一片一片铲、那管没用过的钛白放进我手里「给你，我用不上了」——她哥箱里是半管干裂的、同一个牌子；走时只带走一个画筒）、第 13 日交钥匙（登记本院系栏空着，说不写了就写名字；钥匙圈上摘到美术室那把停一下，用袖口擦钥匙齿）；GOOD 在第 22 日加一场，她用砂纸把背板那行「哥，我今年画不出来了」磨掉，在原来的位置写「我今年画出来了」——「擦只会把它抹开，磨掉一层，它就只在底下」。另修两处连续性：BAD 第 11 日她把画从画筒里抽出来才翻面（原写「把画布翻过来」，可画已在筒里）；第 12 日 C-7 不是空墙——第 10 日已挂旧作占位，改成「只剩那张旧作，路过的人以为那就是全部」。苏念 83→85 节点、6,325→7,111 字；三条分支 717／613／615 字全部过 600；24 组落点不变、0 死链 0 倒退；`story-graph` 15/15。三线首次全部进入 7,000–8,000 区间（诗雨 7,216／夏织 7,303／苏念 7,111）。见 [苏念三结局尾段补厚](docs/20261211-0900-苏念三结局尾段补厚-v3.5.105-Doubao.md)。上一状态：诗雨第 4 章三线中段补拍（v3.5.104，见下段）。

**上一状态（诗雨第 4 章三线中段补拍 v3.5.104，2026-12-11 06:58）**：三线里最大的字数缺口——GOOD 第 15/20/28 日、NORMAL 第 19/22/25 日、BAD 第 12/13/15/17 日原本都是单拍 30–100 字的蒙太奇。本轮按「一个动作 + 一件物证」重写：GOOD 补出 20 日（她妈把校刊目录折两折，夹进冰箱便签本「缴电费」和「外婆的忌日」中间，只说「写得还行」；当晚诗雨翻那本便签，把目录那页往「外婆的忌日」挪一格——「第一次有一样东西，不是欠谁的」）、24 日（走廊样张的笔名被同桌认出，课桌里多一张没署名的纸条「第三段很好」）、28 日（旧书摊摊主认出自己，说「下回这书我标五十」，又用五张一块买下那一页）、32 日（付印前最后一张校样，她填笔名，「真名留着，等我出书的时候再印」）；NORMAL 补 23 日（复印志愿表，涂改带那块在复印件上成了一块白，她多印一张夹进目录）；BAD 补 16 日（他还是去了旧书摊，摊主说「等人的话，别站风口」，他一个字也没看进去）。顺手修三处口径：诗雨是高二学生、没有「转专业」（`sy3_1_study`／`sy3_3_study` 改回「志愿表」）；外婆第 2 日已写明「去年走了」，便签本上「外婆的药」改为「外婆的忌日」；旧书摊那五块钱原来对不上账，按第 8 日「标价五块、放了十年」重写。诗雨 93→98 节点、5,890→7,216 字（+1,326），进入 7,000–8,000 区间；落点 GOOD4/NORMAL12/BAD8 不变、0 死链 0 倒退；夏织 86/7,303、苏念 83/6,325 未动；`story-graph` 15/15。见 [诗雨第 4 章三线中段补拍](docs/20261211-0658-诗雨第4章三线中段补拍-v3.5.104-Doubao.md)。上一状态：诗雨 B 选择的死支修掉、并补上两处后果（v3.5.102，见下段）。

**内容盘点（2026-12-09 18:13，仅盘点未改代码）**：三线基础正文仅 606/642/695 字、各 1 个选择点、3 个结局；13 个已写节点不可达（219 字）；`ending_true` 技术链路可达，但合成配方提示藏在学姐线、破环后 `loopCount` 归零导致重玩时隐藏选项消失。缺口与优先级见 [内容盘点](docs/20261209-1813-内容盘点-三线缺口-Doubao.md)。扩写骨架（每线 4 章 × 8 场景、7,900–8,300 字、3 中段选择 + 1 最终选择）见 [三线章节骨架](docs/20261209-1857-三线章节骨架与字数预算-Doubao.md)。诗雨 B 选择的死支修掉、并补上两处后果（v3.5.102）：`sy_draft` 全库从来没有写入方——两个选项只加好感，`sy2_if` 永远走 else，`sy2_5a` 是死节点，选「写给她看」和「先把表填了」看到的是同一段。补 `set`（write/study）后把这一选择推进到第 3 章两处：第 9 日中午 write「写到两千七了」、稿纸用长尾夹夹齐；study 那星期没写过整块时间，字都写在等的时候（志愿表复印件背面、缴费单背面、拆开的信封），碎纸排桌上数三遍三个数，「两千七，大概」。第 10 日签名 write 纸袋里一叠誊清的稿、只有签名栏空；study 两张纸并排摊窗台——拼起来誊清的稿、只差第一栏的转专业表，「一张我签不下去，一张我填不下去」。诗雨 88→93 节点、5,536→5,890 字。见 [诗雨 B 选择死支修正](docs/20261211-0458-诗雨B选择死支修正-v3.5.102-Doubao.md)。上一状态：苏念线补上第 1 个中段选择已完（v3.5.101）：三条线的选择点清点下来，只有夏织是 A/B/C 加最终三选一，诗雨上一版补了 A，苏念第 5 日美术室还全程只能旁听——她撕了四十七张草稿，纸团就摊在我脚边，谁都没碰。新增 `sn_choice_a`（蹲下去展开一个 / 绕过去只看画，写 `sn_drafts`）：read 支三个纸团都是同一个人走到画框边上、后面一只手拽着衣角，第四个只有那只手，背面铅笔写着「别走」擦过没擦净，她抽走纸「别摊平，摊平就回不去了」；leave 支我说「画都撕了，看纸团做什么」，她自己说「差的那一点，在这儿」，抬手按了按胸口偏左。三处回响：第 5 日收尾她问「它该出来吗」（read 我知道那只手在拽着谁／leave 我只见过正面这一面）、第 6 日说明栏擦掉的两个字（read 我认得出「别走」／leave 只看清两个字很小）、第 35 日 GOOD 交件（末句「画里拽着衣角的那只手，是我的。我松开了」／「这一次，没有人拉她」）。苏念线 69→83 节点、5,428→6,325 字。见 [苏念线补 A 选择](docs/20261211-0258-苏念线补A选择-v3.5.101-Doubao.md)。上一状态：诗雨线补上第 1 个中段选择（v3.5.100）：三条线里只有夏织是 3 中段 + 1 最终，诗雨第 1 章读者只能旁听，那叠稿纸摊在两人中间谁都没碰。新增 `sy_choice_a`（第 5 日 伸手翻到第一页 / 把手收回来等她递，写 `sy_read`）：read 支她按在纸上「后面没有」「你是第一个翻到这儿的人」；wait 支「上一个说等的人，没等到」，稿纸放进书包又拿出来放回桌上。两处回响：第 9 日誊第二稿（read 不再挡那一段／wait 仍用手挡住）、第 15 日校刊样张（「第 5 日那叠稿纸，后面没有。现在有了」／样张推过来又收回再推过来）。顺带修夏织口径：`xz_4`「教练上周辞退我了」不成立（第 2 日教练还在带她、第 3 日还叮嘱别告诉教练、第 4 日还在张罗社团展），改「昨天」。诗雨线 79→88 节点、4,878→5,536 字。见 [诗雨第 1 章补 A 选择](docs/20261211-0059-诗雨第1章补A选择-v3.5.100-Doubao.md)。上一状态：夏织线训练期补两个现场（v3.5.99）：市赛到全国赛的十四天原本只有一句「接下来两个星期」的概述。新增第 30 日旧起跑器（前踏板一脚半、后踏板往后半寸、粉笔划线、蹬三次「背线从头到腰是一条」）与第 33 日交棒（学妹总回头、掉棒两次、把她的手按在腰侧「我数三步」、十次掉一次「留着，比赛前再练一次」）。顺带修两处口径：`xz3_4_train` 的「三周」改为从受伤那天算（否则超过全国赛）；全国赛报两项——一百米与接力第一棒，决赛八个跑道，十一个对手改七个。夏织线 84→86 节点、6,851→7,293 字。见 [训练期两个现场](docs/20261210-1730-夏织线训练期补两个现场-v3.5.99-Doubao.md)。上一状态：夏织线第 5 日选择补上代价（v3.5.98）：`xz_care` 此前只在第 2 章入口响一次，之后第 3、4 章两支一字不差——带旧伤跑到市赛和先治脚成绩相同。新增三道闸门：15 日复查 `train` 支积液没消、两周改三周；21 日市赛 `train` 支交棒第三、队里第四、脚肿得更快、「我知道它没长好」；GOOD 训练期 `train` 支先骑一周固定单车、试跑 13.2/12.6/12.2、量脚踝围度。顺带修「一个月后」的时间口径——21→35 日只有十四天，三线统一改为两个星期 / 一个星期 / 三个多星期。夏织线 78→84 节点、6,277→6,851 字。见 [第 5 日选择的代价](docs/20261210-1630-夏织线第5日选择补代价与时间口径修正-v3.5.98-Doubao.md)。上一状态：诗雨线第 1 章补出三个动作（v3.5.97）：原章九个节点全在图书馆全是台词，「我妈翻了我书包」只有一句转述；新增她提着书包一件件往外掏再重新排「排一遍，就当没被翻过」、冰箱上只贴满分那篇「考八十五那次我自己撕了，晚上回家它又贴回去了——用透明胶，贴得比原来还平」、合上稿纸在桌沿磕两下磕齐「上一个说『你想写就写』的人，是我外婆」。诗雨线 76→79 节点、4,589→4,877 字。见 [第 1 章三个动作](docs/20261210-1530-诗雨第1章补三个动作-v3.5.97-Doubao.md)。上一状态：诗雨线 BAD 支补上「签名是谁的」（v3.5.96）：此前 `sy_submit` 只有 `sy4_gate` 一处读取，BAD 路径完全不知道签名是谁的，第 4 章标题写着「签名是谁的」而 BAD 支是空的；新增 12 日晨闸门分两支——代签支她妈在走廊堵住「我」「表上那个名字，是你写的」不是问句、「你替她签了名，怎么不替她上去」；自签支她在楼道口打电话「念了。挺好的」，挂了靠墙站很久。诗雨线 73→76 节点、4,366→4,589 字。见 [BAD 支签名落点](docs/20261210-1430-诗雨BAD支补签名落点-v3.5.96-Doubao.md)。上一状态：苏念线 7 日深夜到 8 日天台的因果衔接（v3.5.95）：7 日深夜她把那张入选通知拍给「我」——名字被黑笔涂了三层，对着灯看底下还有笔画，「涂了三年，我以为涂掉就没了」，问明天还去不去画室只回「不知道」；8 日天台她翻出照片对着太阳看，起身问「系办几点下班」——把「你说得倒轻」到中午去问规矩之间的态度转变坐实。苏念线 67→69 节点、5,175→5,424 字。见 [7 夜到 8 晨的因果](docs/20261210-1330-苏念7日深夜到8日天台的因果衔接-v3.5.95-Doubao.md)。上一状态：苏念线第 3 章两条支线各补一拍夜里（v3.5.94）：松手支夜里画室还亮着一盏、第二天指甲缝里沾着紫洗不掉「那道刮开的，我想顺着它往下走」；按住支夜里发来画筒影子「它现在倒着」、第二天画室里没有那个画筒了；同时把第 2 章「初审要等三天」改为「这个礼拜出结果」，与 9 日晨公示对齐。苏念线 65→67 节点、4,962→5,175 字。见 [两支线夜拍](docs/20261210-1230-苏念第3章两支线夜拍与初审天数修正-v3.5.94-Doubao.md)。上一状态：苏念线第 3 章补一拍并修交件期限矛盾（v3.5.93）：新增 8 日中午系办（复审只认原件、画框超规格要拆了重装），她回画室用卷尺量框、宽出两公分——「拆了框就得重新绷，重新绷等于重画」，给下午翻画布一个物理理由；同时把第 9 日公示那行「一周之内」改为「装框尺寸按须知，交件日期另行通知」，与第 8 日通知单和 GOOD 第 35 日交件对齐。苏念线 64→65 节点、4,803→4,962 字。见 [第 3 章系办与量框](docs/20261210-1125-苏念第3章系办量框与交件期限修正-v3.5.93-Doubao.md)。上一状态：苏念线第 4 章展场加厚（v3.5.92）：补 9 日下午量墙（隔壁四张集体作品粉樱花、男生「别挂那种看不懂的」）、10 日上午集体作品上墙钉子敲歪、10 日傍晚空白展签（作品名写「紫」划掉、写「无题」又划掉）；GOOD 回收——挂完她借黑笔在展签两栏写下「紫」和「苏念」，整条线第一次由她自己署名。苏念线 61→64 节点、4,402→4,803 字。见 [第 4 章展场](docs/20261210-0857-苏念第4章展场隔壁那四张粉樱花-v3.5.92-Doubao.md)。上一状态：苏念线第 3、4 章补拍（v3.5.91）：第 8 日早晨天台上她说出通知单背面那行小字（复审须交作品原件、交件日期另行通知），问「交原件算是让它出去吗」；第 9 日按 B 选择分岔出省展初审结果（`sn_track`=expo 名字在公示第十四行 / web「名单上没有我的名字」「我本来也没交」）；顺带回收三处旧账——GOOD 交件时说明栏一百字写到第八十七个（第一次写满，此前只有「未完成」）、NORMAL 与 BAD 的省展表述改为两支都成立（表不见了只剩压痕 / C-7 那面墙空到撤展）。苏念线 57→61 节点、3,883→4,402 字。见 [第 3、4 章补拍](docs/20261210-0757-苏念第3-4章初审与交原件-v3.5.91-Doubao.md)。上一状态：苏念线第 2 章加厚（v3.5.90）：补第 6 日早晨的省展通知单（上星期就发到系里她没打开、截止今天五点半、须本人签字）、她妈电话后她去水池一支一支洗笔并说出哥哥大三也报过省展、入选通知塑封在厨房墙上熏黄三年、说明栏「未完成」旁边写了又擦的两个字；第 7 日两支汇合到材料间——她哥的木画箱（「苏行 高三」、磨秃的猪鬃笔、名字被黑笔涂掉的入选通知），夜里她说名字是她十四岁涂的。苏念线 53→57 节点、3,196→3,883 字。见 [第 2 章加厚](docs/20261210-0657-苏念第2章她哥的木画箱-v3.5.90-Doubao.md)。上一状态：苏念线重构（v3.5.89）：最终三选一从两人第一次见面的那个下午推到第 11 日樱花祭 C-7 展墙，中间补出第 1 章收尾、第 2 章省展材料与家里那句「你哥那时候也这么说」（B 选择 `sn_track`）、第 3 章画布背面三年三行「哥，我今年画不出来了」（C 选择 `sn_loose`）、第 4 章展场；GOOD 需「松手 + 交了省展材料 + 挂上去」三件事同时成立，NORMAL 落到网展，BAD 是按住或收起来。苏念线 29→53 节点、798→3,196 字；12 条分支组合全部落点正确、0 处日期倒退。见 [四章重构](docs/20261210-0600-苏念线四章重构-v3.5.89-Doubao.md)、[诗雨 NORMAL 中段](docs/20261210-0457-诗雨NORMAL中段法律系那一栏-v3.5.87-Doubao.md)、[诗雨第 4 章收尾](docs/20261210-0257-诗雨第4章收尾与未署名-v3.5.85-Doubao.md)。夏织线维持 69 节点 / 5,424 字（[三结局扩写](docs/20261209-2257-夏织三结局扩写-v3.5.81-Doubao.md)）。

**v3.5.73 移除外部推送（2026-12-08 15:19 CST 完成）**：删除 `tools/box_cron_deploy.sh`、`tools/box_backup.sh`、`tools/box_account_harden.sh` 的推送地址读取、`notify()` 与全部调用；`alert_once()` 只写 `$STATE_DIR/alert-<键>` 去重标记，故障仍写原有日志。三套 Shell 离线测试改为断言无 `-X POST`。回归：`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**、`test:persistence` **8/8（48.6s）**。版本 `3.5.73`、指纹 `3.5.73-3facb67e`、功能提交 `85149a8`；15:27 CST 自动部署完成，线上 `/VERSION=3.5.73`、health 3.5.73/database=ok、首页指纹 `3.5.73-3facb67e`；发版自检 **20/20**，INP 4× 最大 **56ms**，首样本 P95 **85ms**，已知告警 `assetBase` 为空。盒子安装副本已核对无推送代码，`/root/.sakura-bark` 已删除。详见 [移除外部推送](docs/20261208-1519-移除外部推送-v3.5.73-Doubao.md)、[当前进度](docs/20261208-1519-当前开发进度-Doubao.md)、[下一步](docs/20261208-1519-下一步待实现-Doubao.md)。

**上一状态（v3.5.72 持久化超时，2026-12-08 14:17 CST 完成）**：`tests/browser/persistence.e2e.mjs` 补 `{ timeout: 120_000 }`，不再依赖 Node 默认无上限。实测用例 **48.6s**，120s 留约 2.47 倍余量，并与 `engine`/`account` 的 120s 对齐。回归：`test:persistence` **8/8（48.6s）**、`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**。版本 `3.5.72`、指纹 `3.5.72-adc8690a`；engine Brotli 30,607 B（较 v3.5.71 +10 B，来自版本文案），post/title/main 不变。功能提交 `0476c38`；推送后 14:22 CST 自动部署完成，线上 `/VERSION=3.5.72`、health 3.5.72/database=ok、首页指纹 `3.5.72-adc8690a`。详见 [持久化超时](docs/20261208-1417-持久化超时-v3.5.72-Doubao.md)、[当前进度](docs/20261208-1417-当前开发进度-Doubao.md)、[下一步](docs/20261208-1417-下一步待实现-Doubao.md)。

**上一状态（v3.5.71 持久化环境修复，2026-12-08 13:54 CST 完成）**：`npm run test:persistence` 直接跑时，shell 的 `PLAYWRIGHT_BROWSERS_PATH` 指向 `/opt/vm/preinstall/ms-playwright`，只有完整 Chromium 1169，没有 Playwright 1.64 需要的 `chromium_headless_shell-1248`；测试在浏览器启动阶段失败。本轮在 `tests/browser/persistence.e2e.mjs` 新增内核解析：显式 `GAYME_CHROMIUM`/`CHROME_PATH` → Playwright 期望路径 → 同 revision 的用户缓存/盒子缓存 → 完整 Chromium 兜底。修完启动后暴露两个真实问题：`window.__game.saveToSlot()` 在浮层关闭时无条件刷新槽位，`overlayBody` 空引用；刷新后测试只等标题门面 `Saves` 就调用 `isKeywordUnlocked`，而完整 API 在 post。现在 `saveToSlot()` 只在浮层实际打开时刷新，持久化测试刷新后先 `Engine.ensureLoaded()` 再等 `Saves.isKeywordUnlocked`/`Saves.load`。结果：`test:persistence` **8/8**（48.5s）、`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**。版本 `3.5.71`、指纹 `3.5.71-f0b489d8`；13:57 CST 自动部署完成，线上 `/VERSION=3.5.71`、health 3.5.71、首页指纹 `3.5.71-f0b489d8`；线上 390×844 开局后浮层关闭直写槽位成功、浮层 9 槽位正常渲染，错误 0。超时定义见 [超时口径](docs/20261208-1407-超时口径-v3.5.71-Doubao.md)。详见 [持久化环境修复](docs/20261208-1354-持久化环境修复-v3.5.71-Doubao.md)、[当前进度](docs/20261208-1354-当前开发进度-Doubao.md)、[下一步](docs/20261208-1354-下一步待实现-Doubao.md)。

**上一状态（v3.5.70 压缩库去重，2026-12-08 13:32 CST 完成）**：`fflate` 与 `save-codec` 原先同时打进 `title.bundle.js` 和 `post.bundle.js`，同一页面会下载、解析两份。本轮从 `POST_VENDOR` 移除两项，title 继续唯一持有；post 在 title 之后由 `ensureGame()` 加载，`js/saves.js` 直接复用 title 挂出的 `window.SavesCodec`/`window.fflate`。post raw **216,745→182,250 B（-34,495 B，-15.92%）**、gzip level 5 **67,236→53,672 B（-13,564 B，-20.17%）**、Brotli **55,593→43,613 B（-11,980 B，-21.55%）**；title 42,378 B / 14,460 B 不变，首屏 4 请求不变。新增清单契约：post 再出现 `js/fflate.js` 或 `js/save-codec.js` 直接失败。回归 `npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**；压缩设置专项：`textSpeed=43` 用 `ZL1:` 压缩存储，title 解压正确，post 加载后 `SavesCodec`/`fflate` 引用未变、`Saves.save` 可用、page/console error 0。`test:persistence` 因环境缺 Playwright `chromium_headless_shell-1248` 未跑通，失败在浏览器启动阶段，已用完整 Chromium 替代验证。版本 `3.5.70`、指纹 `3.5.70-6b79905b`、功能提交 `dcbcd74`；13:37 CST 自动部署完成，线上 `/VERSION=3.5.70`、health `ok=true/version=3.5.70/database=ok`，post 线上 182,250 B 且 `fflate` 命中 0，压缩设置专项 `textSpeed=43`/`codecSame=true`/`fflateSame=true`/错误 0。详见 [压缩库去重](docs/20261208-1332-压缩库去重-v3.5.70-Doubao.md)、[当前进度](docs/20261208-1332-当前开发进度-Doubao.md)、[下一步](docs/20261208-1332-下一步待实现-Doubao.md)。

**v3.5.69 首包体积（2026-12-08 12:44 CST，只读）**：首屏 4 个文本请求（HTML + main + title + 异步 CSS）原始 **102,463 B**，gzip body **33,694 B（32.9%）**，Brotli body **28,736 B（28.1%）**；浏览器 transfer（gzip / Brotli）分别为 34,894 B / 29,936 B。`gayme:interactive` 后同一窗口又发起 post/engine/story/字体等 7 个请求，gzip transfer 254,384 B，窗口总计 289,278 B，不阻塞首屏；不能把两者相加冒充“首屏阻塞量”。线上 `/` 当时仍 `409 machine_cooldown`（Retry-After 620，约 12:53:47 CST 恢复），本轮为同一 HEAD `88aec63` 的本地 gzip level 5 / br q11 测量。详见 [首包体积](docs/20261208-1244-首包体积-v3.5.69-Doubao.md)、[证据](qa-results/first-packet-20261208/README.md)。

**v3.5.69 剧情包预取（2026-12-08 10:12 CST 完成，10:05 CST 部署）**：v3.5.68 实测点击后 878ms 里约 763ms 是 story 传输，其中 TTFB 690ms，瓶颈是“点击后才发请求”而不是 87KB 下载。本轮在 `js/engine-title.js` 新增 `scheduleStoryPrefetch()`：title bundle 注册 `window.Engine`（`_titleReady=true`）后，用 `requestIdleCallback(timeout=800)` 插入 `link rel="preload" as="script" crossorigin="anonymous" fetchpriority="low"`，只预取 `js/story.bundle.js` 字节，**不调用 `ensureGame()`/`activateAsyncCss()`/`injectScript()`、不插 script、不解析 SCRIPT、不切完整 CSS**。页面隐藏、`saveData`、`slow-2g/2g`、`prefers-reduced-data` 跳过；`window.__SAKURA_GAME_LOADING__`、`Engine.ready`、已有 story script/preload 时让路；`?storyprefetch=off` 可关闭。关键修正是 URL 统一：预取、`loadStory()` 兜底、`sw.js` PRECACHE 全部用 `window.__SAKURA_BUILD_VERSION`（构建指纹），预取时写入 `__SAKURA_STORY_URL`，点击复用同一缓存键；`loadStory()` 成功/失败后清理 preload 壳，`perf-mark.js` 增加 `story-prefetch` 计时。线上 6×2 交替（`interactive+800ms` 点击）：click→story 中位 **863.4→420.1ms（-443.3ms，-51.34%）**，6/6 只 1 条 story 请求、预取臂 `initiatorType=link`；`interactive+2000ms` 点击：**1053.8→76.3ms（-977.5ms，-92.76%）**，预取 6/6 已完成；SW 二次访问 3/3 `caches.match=true`、`transferSize=0`、click→story **61.0/57.7/60.2ms**。正常流程（不压制自动预热）2/2 点击前后均 1 条 story 请求。回归 `npm test` **95/95**、`test:title-prefetch` **5/5**（新增默认预取、`?storyprefetch=off`）、`test:e2e` **1/1**（内部 7/7）、`test:lazy:csp` **首跑 1 条失败、复跑 3/3**（后定位为测试过滤误判，11:41 修复后 **20/20**）、`test:perf` **2/2**、`test:perf-budget` **PASS**（interactive 435ms/5MB）。版本 `3.5.69`、指纹 `3.5.69-dca4eb81`、功能提交 `65d18b0`；10:05 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.69`、health `ok=true/version=3.5.69/database=ok`。11:41 CST 补记：`test:lazy:csp` 偶发失败定位为**测试过滤误判**——原始测试 20 次 16 失败，失败时多出的是运行时 `story.bundle.js` preload（`data-sakura-story-prefetch`），旧 dataset 白名单漏了 `sakuraStoryPrefetch`；改为统一排除 `data-sakura-*` / `data-account-ui` 后 **20/20**，`npm test` 95/95、`test:title-prefetch` 5/5、`test:syntax` 1/1。只改测试，不改产品代码，版本/部署不变。详见 [偶发失败](docs/20261208-1141-偶发失败-lazy-csp-Doubao.md)、[本次证据](qa-results/lazy-csp-flake-20261208/README.md)、[剧情预取](docs/20261208-1012-剧情预取-v3.5.69-Doubao.md)、[当前进度](docs/20261208-1012-当前开发进度-Doubao.md)、[下一步](docs/20261208-1012-下一步待实现-Doubao.md)、[原证据](qa-results/story-transfer-20261208/README.md)。

**v3.5.69 弱网首屏复核（2026-12-08 10:33 CST，只读）**：P0 问题为“标题页多下载 87.7KB story 是否拖慢弱网首屏”。线上 `?storyprefetch=off` vs 默认，4G（4Mbps/20ms）与 Fast 3G（1.6Mbps/150ms）各 **6×2**，冷缓存、禁 SW、390×844。结果：**titleReady 前 story 字节 0B**，两档 titleReady 前请求量 132,711B/132,364B 两臂相同；完整窗口总字节均 281,510B、story 均 87,700B×1；**24/24 次 LCP 早于 titleReady，0/24 次 story 早于 titleReady/LCP**。4G titleReady 中位 **+140.5ms**、LCP **-24.0ms**；Fast 3G titleReady **-199.1ms**、LCP **-232.0ms**；两档 95% bootstrap 中位差区间均含 0，4G on 还含一次 8.3s 网络尖刺。story 请求在 titleReady 后 **1.3/1.5ms** 才发出，结构上不可能拖慢 titleReady/LCP；title 预取只是把自动预热也会下的同一份 story 提前约 **935ms**，首访总字节没有增加。**结论：不调 `requestIdleCallback` timeout、不改代码；on 臂 12/12 在 post/engine 在途时开始 story，点击/`Engine.ready` 竞争已在 11:12 补测。** 详见 [弱网首屏](docs/20261208-1033-弱网首屏测量-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-network-20261208/README.md)、[summary](qa-results/story-prefetch-weak-network-20261208/summary.json)。

**v3.5.69 弱网点击竞争（2026-12-08 11:12 CST，本地同代码）**：主站 11:07 CST 进入 `409 machine_cooldown`（12:53:47 CST 恢复），本轮用本地 `static-gzip-server.mjs` + CDP 4G/Fast 3G，story gzip 86,557B（线上 87,700B），各 6×4。**48/48 次点击都早于 `Engine.ready`**；post/engine 48/48 已在点击前发出。`titleReady+200ms` 点击：4G click→story **730.0→220.0ms**、Fast 3G **2130.2→803.6ms**；on 臂 Engine 比 off 晚 **115.3/268.2ms**，但净 story 仍分别省 **510.0/1326.6ms**。`interactive+800ms` 点击：4G story 6/6 已完成，**707.1→25.5ms**；Fast 3G 6/6 仍在途，**1754.2→318.9ms**（Engine 185.1ms + story 余量 133.8ms）。story 网络请求 **48/48 仅 1 条**，on=`link`/off=`script`，page/console error 0；自然对照 8/8 同向。**结论：无功能回归、预取净收益明确；早期点击确会与 Engine 抢带宽，但不建议在未线上复测前改策略。** 详见 [弱网点击](docs/20261208-1112-弱网点击竞争-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-click-20261208/README.md)、[summary](qa-results/story-prefetch-weak-click-20261208/summary.json)。

**上一状态（v3.5.68 首帧预取 post/engine，2026-12-08 09:22 CST 完成，09:18 CST 部署）**：v3.5.67 的预取在 `engine-title.js`，最早只能等 `titleReady`（约 2.1–2.3s）。本轮把预取逻辑移到 main 包的 `boot-title.js`，在标题页第一帧 `markInteractive()` 的 rAF 里 `revealTitle()` → `warmTitle()` → `schedulePrefetchGame(true)`；双 rAF 确认画出一帧后，`requestIdleCallback(timeout=300)` 插入 `post.bundle` / `engine.bundle` 两个 `rel="preload"`，仍 `crossorigin="anonymous"`、`fetchpriority="low"`，`data-sakura-prefetch-trigger="first-frame"`。预取只下载，不调用 `ensureGame()`/`activateAsyncCss()`/`injectScript()`；`engine-title.js` 只保留 `__sakuraSchedulePrefetchGame`/`__sakuraCancelPrefetchGame` 薄封装。正式 `ensureGame()` 开始时设 `window.__SAKURA_GAME_LOADING__=true`，尚未执行的预取让路；在途 preload 保留，加载成功后清理。`?prefetch=title` 回到 titleReady 触发，`?prefetch=off` 关闭，默认 first-frame。线上 6×2 交替（点击锚点 `interactive+800ms`）：click→story 首帧 **988/908.1/887.9/852.1/890.4/6103.8ms，中位 899.2ms**；titleReady 触发 **939.4/1056.9/27001.1/824.4/985.8/1081.2ms，中位 1021.4ms**；差 **122.2ms（-11.96%）**，剔除 >3s 尖刺后 **95.4ms**；绝对 story-start 中位 **3774.5 vs 4039.1ms（-264.6ms）**；`prefetch-game` 中位 **2048.0 vs 2342.1ms**，相对 titleReady 提前量 **+217.8 vs -13.8ms**。两臂 6/6 次 post/engine 均 `link`、各 1 条，transfer 67,536B/36,222B，无错误，`engineReadyAtReady=false`。回归 `npm test` **94/94**、`test:title-prefetch` **3/3**（首帧复用/在途点击/`titleReady` 前启动）、`test:e2e` **1/1**、`test:lazy:csp` **3/3**、`test:perf` **2/2**、4G 预算 **PASS**（431ms/5MB）。版本 `3.5.68`、指纹 `3.5.68-589ca524`、功能提交 `4f3d16f`；09:18 CST 盒内部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.68`、health `ok=true/version=3.5.68/database=ok`。详见 [首帧预取](docs/20261208-0922-首帧预取-v3.5.68-Doubao.md)、[当前进度](docs/20261208-0922-当前开发进度-Doubao.md)、[下一步](docs/20261208-0922-下一步待实现-Doubao.md)、[证据](qa-results/first-frame-prefetch-20261208/README.md)。

**v3.5.67 标题可见后预取 post/engine（2026-12-08 09:05 CST 完成，09:01 CST 部署）**：v3.5.66 拆分显示点击→剧情还有约 1.67s；本轮在标题页可见、title bundle 执行完后，用 `requestIdleCallback`（timeout 1200ms）idle 预取 `post.bundle`（67KB）与 `engine.bundle`（36KB）。预取只生成 `<link rel="preload" as="script" crossorigin="anonymous" fetchpriority="low" data-sakura-prefetch="post|engine">`，**不执行脚本、不调用 `activateAsyncCss()`、不插 `<script>`**；预取阶段 `Engine.ready=false`、`__SAKURA_POST_READY__=false`、完整 CSS 仍 `media=print`。跳过 saveData、`slow-2g/2g`、`prefers-reduced-data`、页面隐藏。点击时 `ensureGame()` 照常插 script；预取链接不提前 remove，加载成功后再清理，避免丢掉在途 preload。关键坑：`rel=prefetch` 会进独立预取缓存，预取完成后再插 script 仍会二次下载（实测 post=2），改用 `rel=preload` 后 post/engine 各 **1 次**；预取在途立即点击也能合并为 1 次。线上 A/B（3×2，`CLICK_DELAY_MS=800`，cap 在 `loadEventEnd+700ms` 前，避免撞自动预热）：click→story **1065.5/970.3/791.1ms → 中位 970.3ms**；关闭预取 **1660.6/1469.8/1541.6ms → 中位 1541.6ms**；中位差 **571.3ms（-37.06%）**。三组 on/off 的 `engineReadyBeforeClick` 均为 false。回归 `npm test` **94/94**（新增静态契约）、`test:title-prefetch` **2/2**（预取完成/在途点击均 1 次）、`test:e2e` **1/1**、`test:lazy:csp` **3/3**、`test:perf` **2/2**、4G 预算 **PASS**（interactive 414ms、heap 4.8MB）。版本 `3.5.67`、指纹 `3.5.67-26d9659c`、功能提交 `5d54199`；09:01 CST 盒内部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.67`、health `ok=true/version=3.5.67/database=ok`。详见 [可见后预取](docs/20261208-0905-可见后预取-v3.5.67-Doubao.md)、[当前进度](docs/20261208-0905-当前开发进度-Doubao.md)、[下一步](docs/20261208-0905-下一步待实现-Doubao.md)、[证据](qa-results/title-prefetch-20261208/README.md)。

**v3.5.66 BGM 压缩（2026-12-08 07:55 CST 完成，07:54 CST 部署）**：5 首 BGM 从 128kbps 重编码为 Ogg Vorbis `-q:a 2`（约 96kbps、44.1kHz 立体声），总 **8,378,120→4,925,021 B（-41.22%）**；格式、扩展名、路径、播放与切歌逻辑不变。编码取舍：q1/80k 可到约 4.20MB（-49.9%），Opus 48k 约 4.25MB，但前者音质风险更高、后者要改 codec/扩展名并增加 Safari/iOS 兼容风险，本轮按 96kbps 保守落地。`js/engine.js` 的 `BGM_TRACKS` 改为 `audio/bgm/*.ogg?v=${GAME_VERSION}`，绕过 nginx 一年 `immutable`；`js/media-cache.js` 对 BGM 保留查询串，新增 `bgmVersion()`/`pruneBgm()`，`warm()` 拉新音轨前删除旧无版本/旧版本键；CG/立绘缓存键规则不变，页面媒体仓仍 `sakura-media-page-v2`。响度 I 变化 ≤0.1 LU，真峰值最高 `active` 2.1→3.9 dBFS（默认 BGM 音量 0.4 下约 -4.1 dBFS），波形相关性 0.9879–0.9947、SNR 16.20–19.76 dB；**未做人工试听/ABX**。回归 `npm test` **93/93**（新增 BGM 体积预算 + 版本化缓存契约）、`test:e2e` **1/1**、`test:lazy:csp` **3/3**、4G 预算 **PASS**（interactive 420ms、heap 5.4MB）、`test:account` **36/36**、`test:cloud` **7/7**、`test:defects` **13/14 + 1 skip**；BGM 专项 `warm 5/5`、旧键清理、5 首 `decodeAudioData` + 实际播放 PASS；线上浏览器 5 首 200、字节一致、全部解码 PASS。版本 `3.5.66`、指纹 `3.5.66-4cc61e6f`、功能提交 `6ee1ff8`；07:54:24 CST 部署 `result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.66`、`daily.ogg?v=3.5.66` 1,065,004B 且缓存头一致。详见 [BGM 压缩](docs/20261208-0755-BGM压缩-v3.5.66-Doubao.md)、[当前进度](docs/20261208-0755-当前开发进度-Doubao.md)、[下一步](docs/20261208-0755-下一步待实现-Doubao.md)、[证据](qa-results/bgm-compress-20261208/README.md)。

**v3.5.65 标题预加载降为 low 优先级（2026-12-08 07:35 CST 完成，07:33 CST 部署）**：v3.5.64 已把 `title.bundle.js` 的 16KB 传输提前到首屏 preload，但默认 `auto` 会与 main/CSS 争带宽。v3.5.65 改为 `fetchpriority="low"`，`crossorigin="anonymous"` 与动态脚本一致，查询参数带当前构建指纹；标题包仍由 main 在 boot 后动态插入执行，不改玩法、接口和主包优先级。A/B（线上同条件，5×2，`before` 只删 title preload）：title 开始 **1516.1→1032.2ms**、title 结束 **1941.2→1611.4ms**、`Engine._titleReady` **1958.3→1628.8ms（提前 329.5ms）**、bootHidden **1529.7→1458.7ms（提前 71ms）**、点开后的 `titleReady−bootHidden` **417.5→195.0ms**；两边 title 资源均 **1 条**，无重复下载。`interactive` mark 在标题壳可见时就写入，早于 title 脚本执行，不能拿它判断真正可点。同时移除 `index.html` 指向 jsDelivr 的死 `preconnect`/`dns-prefetch`；`firstScreenRequests` 由 3 改 4（HTML+main+异步 CSS+title），实际首屏资源仍 10 个。回归 `npm test` **92/92**、`test:e2e` **1/1**、`test:lazy:csp` **3/3**、4G 预算 **PASS**（interactive 420ms、heap 4.8MB）、`test:account` **36/36**、`test:cloud` **7/7**。版本 `3.5.65`、指纹 `3.5.65-8e57375e`；功能提交 `456294e`、文档收尾 `852b903`，07:33:23 CST 部署 `result=OK`、`SELFCHECK 5/5`（07:39 CST 文档提交自动重部署，版本不变），线上 `/VERSION=3.5.65`、health 3.5.65/database ok、盒内 HEAD 跟随 GitHub main（功能提交 `456294e`；文档提交随后自动部署，版本不变）。详见 [标题预加载](docs/20261208-0735-标题预加载-v3.5.65-Doubao.md)、[当前进度](docs/20261208-0735-当前开发进度-Doubao.md)、[下一步](docs/20261208-0735-下一步待实现-Doubao.md)、[证据](qa-results/title-preload-20261208/README.md)。

**v3.5.63 前端按 Retry-After 退避（2026-12-08 06:39 CST 完成，06:38 CST 部署）**：v3.5.62 已让账号服务在 429 写标准 `Retry-After`，但前端仍只读 JSON、失败后可立即再点。`js/account.js` 现在优先读标准头，缺失时回退 JSON `error.data.retryAfter`，结果挂到 `err.retryAfter`；上限 `RETRY_MAX_SECONDS=900`，完全没有退避信息时保守 60 秒。退避按作用域分开：`login`、`login:<username>`、`register`、`recover`、`account`、`upload`，登录锁定不连坐注册、上传限流不误伤资料操作。退避期内显示动态倒计时并禁用对应按钮，到期清空恢复；登录用户名变化会重新计算锁定状态。`setBusy()` 不再重绘访客登录/注册/找回表单，避免发请求前清空输入。自动上传优先用 `e.retryAfter`，`scheduleAutoUpload()` / `autoUpload()` 都检查退避，存档变化触发的 5 秒防抖不会继续撞 429。e2e 第二项用 `Retry-After: 3` + JSON `99` 断言标准头优先、按钮禁用、输入保留、倒计时正常，再用只有 JSON `retryAfter: 2` 的响应验证兜底；输出 `FRONTEND_BACKOFF | header=3 | jsonFallback=2 | buttonDisabled=true | countdown=ok | inputsKept=true`。回归 `npm test` 91/91、`test:account` 36/36、`test:syntax` 1/1、`test:account:e2e` 2/2、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.63`、指纹 `3.5.63-15e15631`；提交 `af45427`，06:38:53 CST 部署，`result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.63`、health 3.5.63、盒内 HEAD `af45427`。详见 [前端退避](docs/20261208-0639-前端退避-v3.5.63-Doubao.md)、[当前开发进度](docs/20261208-0639-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0639-下一步待实现-Doubao.md)、[证据](qa-results/frontend-retry-backoff-20261208/README.md)。

**v3.5.62 429 标准退避头（2026-12-08 05:54 CST 完成，05:57 CST 部署）**：限流与登录锁定原先只在 JSON 里给 `retryAfter`，nginx、CDN、监控和通用 HTTP 客户端读不到标准退避时间。`server/api.mjs` 统一错误出口现在仅对 429 读取 `error.data.retryAfter`，写入正整数秒 `Retry-After`，JSON 体保持原样；非 429 不加。`server/test_api.mjs` 第 21 项（5 次失败锁定）与第 28 项（按账号上传限流）都断言 `Retry-After` 存在、在 1–900 秒内且与 JSON 同值。本地第 6 次错误密码返回 `429 locked_out / Retry-After: 900 / retryAfter=900`。回归 `test:account` 36/36、`npm test` 91/91、`test:syntax` 1/1、`test:account:e2e` 1/1、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.62`、指纹 `3.5.62-90fa7e5d`；提交 `1dd32db`，05:57 CST 部署，线上 `/VERSION=3.5.62`、health 3.5.62、首页 200，盒内 `result=OK`、`SELFCHECK 5/5`；线上随机不存在账号 5 次 401 后第 6 次 `429 locked_out / Retry-After: 899`，未创建账号。详见 [补 429 退避头](docs/20261208-0554-补429退避头-v3.5.62-Doubao.md)、[当前开发进度](docs/20261208-0554-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0554-下一步待实现-Doubao.md)、[证据](qa-results/retry-after-header-20261208/README.md)。

**v3.5.61 reset 失败负例并入主流程（2026-12-08 05:12 CST 完成）**：v3.5.60 的 reset 失败负例只在 `ROLLBACK_ONLY=1` / `test-auto-rollback.sh` 快跑路径，默认全量 242 条不覆盖。v3.5.61 在默认流程末尾加“情形 25”：C19 正常回滚到 `3.5.32` 后创建 `3.5.35` 坏提交，假 git 只拒绝 `git reset --hard 3.5.32`，让 `3.5.35` 主 JS 404 触发自动回滚；断言坏 HEAD、`failed.sha`、兜底页，以及同一失败提交再跑退出 0、跳过自愈、兜底页仍在。全量默认断言从 242 增至 **254 通过 / 0 失败**；`test-auto-rollback` 仍 **4/4**；`npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.61`、指纹 `3.5.61-cad02197`；05:15 CST 已部署，线上 `/VERSION=3.5.61`、health 3.5.61、首页无兜底标记，盒内 `result=OK`、`SELFCHECK 5/5`。详见 [reset 失败负例并入主流程](docs/20261208-0512-reset失败负例并入主流程-v3.5.61-Doubao.md)、[当前开发进度](docs/20261208-0512-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0512-下一步待实现-Doubao.md)、[证据](qa-results/rollback-reset-fail-main-20261208/README.md)。

**v3.5.60 回滚 reset 失败负例（2026-12-08 04:44 CST 完成）**：v3.5.59 的 `test-auto-rollback` 仍只有 3/3，`git reset --hard PREV` 失败与 `FAILED_SHA == HEAD` 自愈保护主要靠代码审查。v3.5.60 在部署测试里加假 git 包装器：只拒绝回滚目标 `PREV`，部署前的 `git reset --hard CUR` 仍成功；新增负例 4/4，断言 HEAD 留在坏提交、`failed.sha` 记录坏提交、站点仍坏版本、`index.html` 写兜底页，并再跑一轮验证“同一失败提交直接退出、保留兜底页、不自愈覆盖”。`test-auto-rollback` **4/4**（`resetfail`：`FAIL`、`fallback=yes`、`head=坏提交`）；部署流程测试 **242 通过 / 0 失败**；`npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.60`、指纹 `3.5.60-ab73d1ac`；04:48 CST 已部署，线上 `/VERSION=3.5.60`、health 3.5.60、首页无兜底标记，盒内 `result=OK`、`SELFCHECK 5/5`。详见 [回滚 reset 失败负例](docs/20261208-0444-回滚reset失败负例-v3.5.60-Doubao.md)、[当前开发进度](docs/20261208-0444-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0444-下一步待实现-Doubao.md)、[证据](qa-results/rollback-reset-fail-20261208/README.md)。

**v3.5.59 部署兜底页（2026-12-08 04:15 CST 完成，04:27 CST 部署）**：自动回滚在 `git reset` 失败、回滚后同步仍不一致、回滚后 selfcheck 仍失败三条线都以 `FAIL` 收尾，坏站点可能继续留在线。v3.5.59 新增 `serve_emergency_page()`：向线上 `index.html` 写一个约 3 KB 的自包含静态页，不引用主站 JS/CSS/接口，提供 GitHub Pages 完整镜像与「重试主站」两个入口；只改 `index.html`、不改 `VERSION`，`failed.sha` 继续挡住同一坏提交。另加自愈保护：`FAILED_SHA == HEAD` 时跳过自愈同步；没有新提交就直接退出保留兜底页，有新提交则跳过自愈直接尝试部署，避免把兜底页覆盖回坏提交。`test-auto-rollback` **3/3**（`newonly fallback=no`、`always/timeout fallback=yes`）；部署流程测试**全部通过**（含 timeout、主 JS 始终 404、健康回滚后仍不完整三条兜底断言）；`npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.59`、指纹 `3.5.59-49b5dfd7`；04:27 CST 盒内 cron 自动部署，线上 `/VERSION=3.5.59`、health 3.5.59、首页正常、`SELFCHECK 5/5`、`result=OK`。详见 [部署兜底页](docs/20261208-0415-部署兜底-v3.5.59-Doubao.md)、[当前开发进度](docs/20261208-0415-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0415-下一步待实现-Doubao.md)。

**v3.5.58 跨标签缓存失效（2026-12-08 02:58 CST 完成）**：v3.5.57 只在同一标签监听 `sakura:local-changed`；A 标签改设置、图鉴、旗标或 `Saves.clearAll()` 时，B 标签仍可能拿旧 payload 上传。v3.5.58 新增 `Saves.isCloudRecordKey()`（按 `GAME_STORAGE_KEYS` 精确判定），账号模块的 `storage` 监听识别其它标签写入/删除云端记录键后立即 `invalidateLocalCache()`；非存档键只失效、不进入 dirty 重算，避免改设置被误标成待上传存档。专项 **9/9 PASS**：A 改 `textSpeed=43` 后 B `invalidations 0→1`、`dirtyGen 0→0`，B 重传 `payloadMiss 1→2`、云端 rev3 `textSpeed=43`；A 清空后 B `invalidations 1→6`。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7、`test:cloud:large` 1/1。版本 `3.5.58`、指纹 `3.5.58-9f601cdf`；03:00 CST 已部署，线上同脚本 9/9 PASS。详见 [跨标签缓存失效](docs/20261208-0258-跨标签缓存失效-v3.5.58-Doubao.md)、[失效口径](docs/20261208-0305-跨标签缓存失效口径-v3.5.58-Doubao.md)、[当前开发进度](docs/20261208-0258-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0258-下一步待实现-Doubao.md)、[专项证据](qa-results/cache-cross-tab-invalidate-20261208/README.md)。

**v3.5.57 本机云端包缓存（2026-12-08 00:40 CST 完成，00:37 CST 部署）**：6 MiB 测试已证明 SHA-256 只有 38–58ms，一次上传里多次 `Saves.exportData()` / `localFingerprint()` 才是剩余开销。v3.5.57 按本机数据代缓存基础 payload 与 FNV 指纹；每次返回新的顶层对象和 `exportedAt`，`records` 只读共享，不污染 `reconcileCloudAhead()` 的对齐。失效覆盖 `sakura:saved`、新增的 `sakura:local-changed`（设置/图鉴/结局/信件等非存档键，只失效不标脏）、跨标签 `dirty=1`/清空、`doLogout(clearLocal)`、设置页 `onLocalCleared()`、标题页占位 `setFlag()`。6 MiB 五场景扩展为 **14/14**：新增 `cache-hit`、设置只失效不标脏、清空继续失效；本地与线上均 PASS，`PUT=2`、`errors=[]`、注销 200。hash-noop 本地 **1528→852ms（-44%）**、线上 **1986→1419ms（-29%）**；baseline/incremental 的 PUT 有 100ms 级波动，不能全归缓存。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7。版本 `3.5.57`、指纹 `3.5.57-843f9690`；提交 `3986c26`，00:37 CST 部署，`/VERSION=3.5.57`、health 正常、自检 5/5。详见 [本机包缓存](docs/20261208-0040-本机包缓存-v3.5.57-Doubao.md)、[当前开发进度](docs/20261208-0040-当前开发进度-Doubao.md)、[下一步待实现](docs/20261208-0040-下一步待实现-Doubao.md)、[证据](qa-results/account-large-conservative-20261208/README.md)。
**v3.5.57 租约锁专项报告（2026-12-08 02:09 CST）**：租约基础 **14/14**、续租 **9/9**、标签崩溃 **11/11**，共 **34/34 PASS**；崩溃后租约保留、B 立即手动上传 **45,146ms** 超时、TTL 到期后 **413ms** 接管，`PUT=1`、rev1→rev2；40s 心跳在 46s 上传中续期 40,021ms。报告同时指出：默认 30s 上传超时下心跳不可达；默认 45s 锁等待小于 120s TTL，崩溃后第一次手动上传会失败一次，需再等约 70s。详见 [租约锁专项报告](docs/20261208-0209-租约锁专项报告-v3.5.57-Doubao.md)。

**v3.5.56 锁后校验保守模式（2026-12-07 23:56 CST 完成，23:56 CST 部署）**：v3.5.54 在锁后 `GET /api/saves` 失败时直接按本机锚点继续 PUT，网络抖动时仍可能拿旧 revision 撞 409；本机没有锚点但云端已有存档时也可能直接覆盖。v3.5.56 改保守：`reconcileCloudAhead()` GET 失败或哈希失败返回 `unverified`，本次不 PUT、保留 dirty；本机无锚点但云端有存档时也先比对，内容不同进入冲突。手动提示「云端状态未确认，本次未上传；本地存档不受影响」，自动同步记录 `cloud_unverified` 并 10 秒后重排。新增 `conservative-unverified.mjs`：本地与线上均 `putsBefore=1 / putsAfterBlocked=1 / dirty=true / cloudRev=1 / 重试 puts=2 / rev=2`，GET 失败时没有第二次 PUT。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；连续 20 次 e2e **20/20 PASS**。版本 `3.5.56`、指纹 `3.5.56-69aad9cf`；提交 `57b9e89`，23:56 CST 部署，`/VERSION=3.5.56`、health 正常；线上注入 400ms PASS。详见 [锁后校验保守模式](docs/20261207-2356-锁后校验保守模式-v3.5.56-Doubao.md)、[当前开发进度](docs/20261207-2356-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-2356-下一步待实现-Doubao.md)、[保守校验证据](qa-results/account-lock-injection-20261207/conservative-unverified/result.json)。

**6 MiB 大包保守校验补记（2026-12-08 00:12 CST，产品版本仍 v3.5.56）**：精确 6,291,456 B、9 槽/1800 条。本地与线上均 **11/11 PASS**：baseline `PUT=1/rev1`；hash-noop `PUT=0/rev1`；incremental `PUT=1/rev2`；unverified `PUT=0`、533–623ms 返回；conflict `PUT=0/rev2`。6 MiB SHA-256 仅 **38–58ms**，整步 1.0–2.0s 的主要开销是多次整包 `exportData()/localFingerprint()` 与重绘；正常上传 PUT 仍是大头（线上 1.8–2.6s）。未改产品源码。详见 [6 MiB 大包保守校验](docs/20261208-0012-6MiB大包保守校验-v3.5.56-Doubao.md)、[证据](qa-results/account-large-conservative-20261208/README.md)。

**上一状态（v3.5.55 自动路径冲突重绘，2026-12-07 23:15 CST 完成，23:14 CST 部署）**：v3.5.54 的 `reconcileCloudAhead()` 在自动上传路径返回 `synced` / `conflict` 时只 `setMessage()`，只更新提示节点，冲突按钮「用本机覆盖云端」和被暂停的自动同步开关不出现。v3.5.55 在两条早退分支补 `render()`；新增 `qa-results/account-lock-injection-20261207/auto-conflict-render.mjs`：页面内直接 PUT 不同内容 rev2，再用 `Saves.save()` 触发自动同步，结果 `serverRevision=2 / autoPaused=true / dirty=true / forceButtonVisible=true / errors=[] / deleteStatus=200`。注入本地 400ms `puts=1 / revA=revB=2`；线上真实主站 160/400ms 2/2 PASS。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；连续 20 次 e2e **20/20 PASS**，每轮 `puts=1/maxActive=1/skipped=1` x2、`AUTO_CATCHUP puts=1/rev4/dirty=false`。版本 `3.5.55`、指纹 `3.5.55-90f01b30`；提交 `94ce97a`，23:14 CST 部署，`/VERSION=3.5.55`、health 正常。详见 [自动路径冲突重绘](docs/20261207-2315-自动路径冲突重绘-v3.5.55-Doubao.md)、[当前开发进度](docs/20261207-2315-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-2315-下一步待实现-Doubao.md)、[自动冲突证据](qa-results/account-lock-injection-20261207/auto-conflict-render/result.json)。

**上一状态（v3.5.54 跨标签锁后云端领先自愈，2026-12-07 22:55 CST 完成，22:59 CST 部署）**：故障注入证明 `UPLOAD_LOCK_SETTLE_MS=50` 只能覆盖约 ≤50ms 的 localStorage 传播：v3.5.53 注入 80ms/160ms 时后拿锁标签仍读到 rev1，发第二次 PUT 撞 409。v3.5.54 在 `js/account.js` 新增 `reconcileCloudAhead(gen)`：手动 `doUpload()` 与自动 `autoUpload()` 拿锁后，若本机已有同步锚点且云端 revision 更高，先 `GET /api/saves` 拉云端元信息；把待传 payload 的 `exportedAt` 对齐云端那份后比对 `sha256`，一致则按已同步收尾、不再 PUT，不一致则进入冲突选择、不静默覆盖。正常路径只多一次 GET。注入结果：40/80/160/400/1000ms 全部 `puts=1 / maxActive=1 / revA=revB=2 / dirtyA=dirtyB=false / conflict=false`，v3.5.53 基线 80/160ms 均 `puts=2` + 409。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；最终构建连续 20 次 e2e **20/20 PASS**，每轮两路径 `puts=1 / maxActive=1 / skipped=1`、`AUTO_CATCHUP puts=1/rev4/dirty=false`。版本 `3.5.54`、指纹 `3.5.54-3d66b621`；提交 `be1cb45`，22:59 CST 部署，`/VERSION=3.5.54`、`/api/health` 的 `ok=true/version=3.5.54/database=ok`；线上真实临时账号注入 160/400/1000ms 3/3 PASS，均 `puts=1/revA=revB=2/dirty=false/conflict=false`，账号已注销。详见 [锁后云端领先自愈](docs/20261207-2255-跨标签锁后云端领先自愈-v3.5.54-Doubao.md)、[当前开发进度](docs/20261207-2255-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-2255-下一步待实现-Doubao.md)、[注入证据](qa-results/account-lock-injection-20261207/README.md)。

**上一状态（v3.5.53 跨标签上传锁稳定性，2026-12-07 22:18 CST 完成，22:28 CST 部署）**：`test:account:e2e` 首跑偶发 `Timeout 15000ms`，根因不是锁失效，而是后拿锁标签读到 `localStorage` 旧 `localMeta.revision`，用旧 `baseRevision` 又发一次 PUT 撞 409，测试等到冲突文案后超时。原版 24 次复现 1 次；诊断版 3 次抓到冲突现场；锁探针 PUT1/PUT2 均 `baseRevision=1`、B 409。修复：`js/account.js` 新增 `UPLOAD_LOCK_SETTLE_MS=50`，Web Locks 与 localStorage 降级锁拿到锁后先等 50ms 再重读共享状态；`doUpload()` 跳过重复上传时补一次 `refreshCloud()`，面板 revision 与另一标签一致。测试改 20s + `polling:50`、同时看 `state.message` 与面板文本、超时输出诊断、断言两标签 revision 相同。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；最终构建连续 20 次 e2e **20/20 PASS**，每轮 `puts=1 / maxActive=1 / skipped=1`（两路径）、`AUTO_CATCHUP | puts=1 | revision=4 | dirty=false`、两标签 revision 均 2。版本 `3.5.53`、指纹 `3.5.53-7429605c`；源码提交 `454bee7`，22:28 CST 部署，`/VERSION=3.5.53`、`/api/health` 的 `ok=true/version=3.5.53/database=ok`；22:29 CST 线上真实临时账号 `e2e_lock_653730893` 验收 1/1：Web Locks 与降级锁各 `puts=1/maxActive=1`、`revA=revB`（2/2、3/3），补传 `puts=1/rev3→4/dirty=false`，注销后 `user=null`、errors=[]。详见 [跨标签上传锁稳定性](docs/20261207-2218-跨标签上传锁稳定性-v3.5.53-Doubao.md)、[当前开发进度](docs/20261207-2218-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-2218-下一步待实现-Doubao.md)、[稳定性证据](qa-results/account-e2e-stability-20261207/README.md)。

**v3.5.52 跨标签补传文案收尾（2026-12-07 21:12 CST 部署）**：`settleCatchUpMessage()` 只在面板提示含「待上传」时改写为「另一标签已上传到云端」，不额外弹 toast；`autoUpload()` 入口、等锁重读、`uploadUncertain` 已核对三条早退路径和 `storage` 监听都调用同一 helper。真实主站弱网 2/2 PASS：场景 1 补传 `PUT=1 / rev1→2 / PUT 16,120ms`；场景 2 源标签 `PUT 30,840ms`，接收标签等锁跳过，合计 `PUT=1 / rev2→3 / receiverAutoError=null / dirty=false`，最终文案「另一标签已上传到云端」。回归 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；版本 `3.5.52`、指纹 `3.5.52-3baa86f7`；提交 `d7dc2cc`，21:12 CST 部署，`/VERSION=3.5.52`、`/api/health` 的 `ok=true/version=3.5.52/database=ok`。详见 [修弱网补传文案](docs/20261207-2114-修弱网补传文案-v3.5.52-Doubao.md)、[当前开发进度](docs/20261207-2114-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-2114-下一步待实现-Doubao.md)、[弱网证据](qa-results/weaknet-message-fix-20261207/README.md)。

**v3.5.51 跨标签自动补传（2026-12-07 19:55 CST，19:59 CST 部署）**：`AUTO_CATCHUP | puts=1 | revision=4 | dirty=false`（本地 e2e 1/1；线上真实临时账号两次 PASS，rev 3→4）。`js/account.js` 新增 `AUTO_CATCHUP_DELAY_MS=8000` 和 `state.catchUpPending`：另一个标签写 `gayme_cloud_dirty=1` 后，接收标签标脏并排一次补传；源标签自己会在 5 秒防抖后上传，接收标签多等 3 秒收尾，源标签在防抖内被关闭时由接收标签接手。`autoUpload()` 成功后按补传标记显示「已自动补传另一标签的存档」；源标签正常传完、`dirty` 被清掉时撤销补传语义并提示「另一标签已上传到云端」；`doUpload()` 和 `clearDirty()` 清标记，手动上传优先。补传仍尊重「自动同步」开关，关闭、归属冲突、自动同步暂停时不自动上传。e2e 新增第三段：`ctx2/page2` 作为源标签，`tabC` 作为接收标签，DOM 开启自动同步，源标签 `autoPaused=true` 后写入 dirty，等 `tabC` 收到后立即关闭 `page2`，断言只发 1 次 PUT、revision 前进、dirty 清空、提示匹配。版本 `3.5.51`、指纹 `3.5.51-7fe64fc5`；源码提交 `d98967c`，19:59 CST 部署，`/VERSION=3.5.51`、`/api/health` 的 `ok=true/version=3.5.51/database=ok`；20:00–20:01 CST 线上真实临时账号两次 PASS：Web Locks 与降级锁各 `PUT=1/maxActive=1`，补传 `puts=1/rev3→4/dirty=false`，注销后 `user=null`，pageerror/console error 0。20:48 CST 弱网验收 PASS：真实主站、CDP 600ms/100kbps/24kbps、45KB 包；源标签防抖内关闭时接收标签补传 `PUT=1/rev1→2/PUT 16,126ms`，提示「已自动补传另一标签的存档」；源标签保持打开上传 `30,842ms`，接收标签等锁后跳过，合计 `PUT=1/rev2→3`、`receiverAutoError=null`、`dirty=false`；注销 `user=null`、pageerror/console error 0。回归 `npm test 91/91`、`test:syntax 1/1`、`test:account 36/36`、`test:account:e2e 1/1`、`test:cloud 7/7`、`test:cloud:timeout 1/1`、`test:cloud:slots 1/1`、`test:cloud:large 1/1`。详见 [跨标签自动补传](docs/20261207-1955-跨标签自动补传-v3.5.51-Doubao.md)、[弱网自动补传验收](docs/20261207-2049-弱网自动补传验收-v3.5.51-Doubao.md)、[当前开发进度](docs/20261207-1955-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1955-下一步待实现-Doubao.md)、[证据](qa-results/multitab-auto-catchup-20261207/README.md)、[弱网证据](qa-results/weaknet-auto-catchup-20261207/README.md)。

**上一状态（v3.5.50 跨标签上传锁，2026-12-07 19:15 CST 部署）**：`MULTI_TAB_LOCK | puts=1 | maxActive=1 | skipped=1`（Web Locks 与 localStorage 降级各一轮；线上真实临时账号同样两轮 1/1）。`js/account.js` 新增账号级上传锁：优先 Web Locks（`gayme_cloud_upload:<username>`，exclusive，等待上限 `max(15s, uploadTimeout+15s)`），老浏览器退化为 localStorage 租约锁（`gayme_cloud_upload_lock:<name>`，owner + 120s TTL、20ms 二次确认、40s 心跳续租、finally 释放）；手动 `doUpload()` 与自动 `autoUpload()` 都包进锁。拿到锁后重读 `localMeta` / `uploadUncertain` / 自动同步偏好，并用 `hasUnsyncedLocal()` 重算 dirty；另一个标签已上传则提示「本机存档已是最新，无需重复上传」并跳过。`currentBaseRevision()` 取云端与本机锚点的较大 revision，避免另一标签上传后仍拿旧修订号撞 409。回归中修掉一个锁内重读 bug：注册后第一次上传的 dirty 是“没有同步锚点”推导出来的，不能只用 `loadDirty()` 覆盖，否则自动同步不发 PUT；修复后 `test:cloud` 从 3/7 恢复 7/7。版本 `3.5.50`、指纹 `3.5.50-dfd99319`；提交 `99ed908`，19:15 CST 自动部署，`/VERSION=3.5.50`、`/api/health` 的 `ok=true/version=3.5.50/database=ok`；19:17 CST 线上真实临时账号 `e2e_lock_642235195` 通过 Web Locks + 降级锁各 `PUT=1/maxActive=1/skipped=1`，注销后 `user=null`，pageerror/console error 0；回归 `npm test 91/91`、`test:syntax 1/1`、`test:account:e2e 1/1`、`test:cloud 7/7`、`test:cloud:timeout 1/1`、`test:cloud:slots 1/1`、`test:cloud:large 1/1`。详见 [跨标签上传锁](docs/20261207-1903-跨标签上传锁-v3.5.50-Doubao.md)、[当前开发进度](docs/20261207-1903-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1903-下一步待实现-Doubao.md)、[证据](qa-results/multitab-upload-lock-20261207/README.md)。

**上一状态（v3.5.49 多标签待同步，2026-12-07 18:24 CST 部署）**：`MULTI TAB | 1/1 | dirty=true | dirtyGen+ | 待同步 | cloud restore dirty=false`。账号模块新增 `storage` 监听：另一个标签导入备份或普通存档写入 `gayme_cloud_dirty=1` 后，本标签补 `dirty=true`、`dirtyGen` 前进、提示「本机存档已变化，待上传到云端」，面板已挂载时立即重绘；账号归属、自动同步偏好、待核对键、`gayme_cloud_meta:*` 变化时重新载入本地锚点并用 `hasUnsyncedLocal()` 重算 dirty。接收标签不重复排自动上传，避免两个标签并发 PUT、一个成功另一个 409。e2e 在同一浏览器上下文开第二标签：第一标签真实导入后，第二标签 `dirty=true`、`dirtyGen` 前进、面板「待同步」；第二设备云恢复仍 `dirty=false`。版本 `3.5.49`、指纹 `3.5.49-1ec98087`；回归 `npm test 91/91`、`test:syntax 1/1`、`test:cloud:timeout 1/1`、`test:cloud:slots 1/1`、`test:cloud:large 1/1`、`test:account:e2e 1/1`；18:24 CST 已部署，线上 `/VERSION=3.5.49`、`/api/health` 正常、`js/account.js` 含 storage 监听；18:34 CST 线上真实临时账号多标签验收 1/1（A 导入 `dirty=true`/`dirtyGen=2`，B `dirty=true`/`dirtyGen=1`/面板「待同步」；第二设备恢复 `dirty=false`；注销 200、旧会话 `user=null`、控制台错误 0；账号已清理）。详见 [多标签待同步](docs/20261207-1821-多标签待同步-v3.5.49-Doubao.md)、[当前开发进度](docs/20261207-1821-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1821-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**v3.5.48 本地备份导入标脏（2026-12-07 18:06 CST）**：`IMPORT DIRTY | 1/1 | dirty=true | gayme_cloud_dirty=1 | dirtyGen+ | 待同步 | cloud restore dirty=false | npm 91/91`。根因是 `Saves.importData()` 导入期间设 `_importing=true`，`_write()` 不广播 `sakura:saved`，导入成功后也没有补发；账号模块监听不到，`dirty=false`、不写 `gayme_cloud_dirty`、不排自动同步。修复：`importData()` 在迁移/加载/`importHandler` 全部成功后补发一次 `sakura:saved`，detail 为 `{ key: STORAGE_KEY, imported: true }`；账号监听仍用 `state.suppressSync` 跳过云端恢复，收到 `imported` 且面板已挂载时主动重绘并提示「备份已导入，待上传到云端」。账号 e2e 用真实 `#cfg-import-file` 导入修改过槽位 `nodeId` 的备份，断言 `dirty=true`、`gayme_cloud_dirty=1`、`dirtyGen` 前进、面板「待同步」，并反向断言第二设备云恢复后 `dirty=false`。版本 `3.5.48`、指纹 `3.5.48-57e33fde`；回归 `npm test 91/91`、`test:syntax 1/1`、`test:cloud:timeout 1/1`、`test:cloud:slots 1/1`、`test:cloud:large 1/1`、`test:account:e2e 1/1`；已推送 `a69620e` 并部署（18:12 CST，`/VERSION=3.5.48`、`/api/health` 正常）；线上真实账号导入待验（v3.5.49 线上验收已覆盖同一导入标脏路径）。详见 [修本地导入标脏](docs/20261207-1806-修本地导入标脏-v3.5.48-Doubao.md)、[当前开发进度](docs/20261207-1806-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1806-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**v3.5.46 长断网自动核对（2026-12-07 15:36 CST）**：`OFFLINE RECONCILE | cases 9/9 ×2 | 6MiB 9 slots/1800 | offline no-rev | retry rev2 | timeout sha256 rev3 | long-offline rev4 no second PUT | second-device offline keep 2 | online restore 9 | deleted=true | errors 0`。`js/account.js` 新增 `state.uploadUncertain`：上传超时且核对 GET 也失败时只记 payload `sha256 + baseRevision + dirtyGen`；恢复网络重试前先 `GET /api/saves` 比对，一致直接按成功收尾，不一致才进入冲突，仍连不上则保留待核对、本次不 PUT。用 `dirtyGen` 判断本机是否又变化，避开 `exportedAt` 每次打包都变。6 MiB 长断网：服务端已 rev4、客户端待核对；恢复后重试 rev 保持 4、未再 PUT、无冲突；本机 9 槽。断网 rev1 不动、重试 rev2、超时核对 rev3、第二设备离线旧档 2 槽不变、联网恢复 9 槽、注销 401；`pageErrors=0`、`consoleErrors=0`、`unexpectedHttp=0`。回归 `npm test 91/91`、`test:syntax 1/1`、`test:cloud:timeout 1/1`（新增第 3 段长断网自动核对）。版本 `3.5.46`、指纹 `3.5.46-7dd3a3a6`；主站仍 `machine_cooldown`（至 16:46 CST），本轮为本地同代码证据，待冷却后部署。详见 [长断网自动核对](docs/20261207-1536-长断网自动核对-v3.5.46-Doubao.md)、[当前开发进度](docs/20261207-1536-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1536-下一步待实现-Doubao.md)、[证据](qa-results/cloud-offline-reconcile-20261207/README.md)。

**上一状态（v3.5.45 6 MiB 断网/长断网，2026-12-07 15:16 CST）**：`OFFLINE LARGE | cases 10/10 ×2 | 6MiB 9 slots/1800 | offline no-rev | retry rev2 | timeout sha256 rev3 | long-offline conflict rev4 | force rev5 | second-device offline keep 2 | online restore 9 | deleted=true | errors 0`。用本地同代码 `server/index.mjs` + 临时 SQLite + Chromium 1169，390×844，手动上传精确 6291456 B 高熵包（9 槽 × 200 条）。6 MiB 离线上传：提示“账号服务连接失败，本地存档不受影响”、state rev 保持 1、本机 9 槽不丢；恢复网络重试 rev2、`bytes=6291456`、sha256 一致。服务端已提交但响应拖过 5s 测试超时：`GET /api/saves` + payload sha256 核对成功，rev3，提示“已上传到云端（超时后确认）”。服务端已 rev4、客户端核对时仍断网：恢复后直接重试进入 409 冲突，rev 仍 4，本机 9 槽保持；显式“用本机覆盖云端”后 rev5。第二设备断网恢复失败时本机 2 个旧槽逐字节不变，联网后恢复 9 槽。注销后 `/api/saves=401`，`deleted=true`；`pageErrors=0`、`consoleErrors=0`、`unexpectedHttp=0`。边界：CDP 模拟断网，不是真机运营商；主站仍 `machine_cooldown`（至 16:46 CST），本轮不是线上证据；产品源码未改，版本仍 `3.5.45`。**一个可选优化**：长断网后重试同一份内容会进冲突选择，可在恢复网络后先拉 `GET /api/saves` 比对 sha256，一致则自动按成功收尾；需总输g 拍板。详见 [断网验收](docs/20261207-1516-6MiB断网与长断网验收-Doubao.md)、[当前开发进度](docs/20261207-1516-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1516-下一步待实现-Doubao.md)、[证据](qa-results/cloud-offline-large-20261207/README.md)。

**上一状态（v3.5.45 高熵 6 MiB 恢复，2026-12-07 14:44 CST，14:58 按配额关闭）**：`HIGH ENTROPY | local-with-data 7/7 | empty-device 5/5 | compressed ~5.13M chars (ratio 0.816) | quota msg y=739.7 | localStorage digest unchanged | deleted=true | errors 0`。用 93 个可打印 ASCII 字符随机生成 9 槽 × 200 条历史、精确 6291456 B，压缩后约 5.13M 字符（ratio 0.816，`ZL1:`）。第二设备已有 2 槽旧档 + 3000 条自动进度（1,569,453 B 摘要口径）时，恢复触发 `QuotaExceededError`，提示“本机存储空间不足，无法恢复云端存档；本机存档未改变”；本机 2 槽不变、每个 localStorage 键长度+SHA-256 前后一致、云端 rev1 不变；提示在 390×844 `y=739.7`、高 58 可见。空设备对照则恢复成功 0 槽 → 9 槽/1800 条，账号面板 9/9、云端 6.00 MB；说明高熵包单包 5.13M 字符 < 5 MiB 单键上限，**失败前提是已有本机数据**。总输g 已拍板**按配额**：只要求配额不足时安全失败、旧档不丢、提示正确，不要求任何 6 MiB 包必然失败，不引入 IndexedDB/分片，本项验收通过。本轮为本地同代码证据（`server/index.mjs` + 临时 SQLite + Chromium 1169）：主站 14:05 后进入 Instabox `machine_cooldown`（至 16:46 CST），线上临时账号 `rnd25228122` 待冷却后注销；产品源码未改，版本仍 `3.5.45`。详见 [高熵恢复配额失败验收](docs/20261207-1444-高熵恢复配额失败验收-Doubao.md)、[验收口径拍板](docs/20261207-1458-高熵验收口径拍板-Doubao.md)、[当前开发进度](docs/20261207-1458-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1458-下一步待实现-Doubao.md)、[证据](qa-results/account-online-high-entropy-20261207/README.md)。

**上一状态（v3.5.45 6 MiB 第二设备恢复，2026-12-07 14:05 CST）**：`RESTORE LARGE | cases 5/5 | 6MiB 9 slots/1800 | localStorage 29193B | ZL1 | 4MiB 9 slots/1800 | deleted=true | errors 0`。先实测 Chromium localStorage 单 origin 配额：4 MiB 可写，5/5.5/6 MiB 全部 `QuotaExceededError`；裸存储下 6 MiB 恢复必然失败（本机 0 槽仍是 0 槽，旧提示却写成“存档格式异常，无法上传”）。v3.5.45 新增 `js/save-codec.js` + `js/fflate.js`：超过 1 MiB 的存档字符串用 fflate zlib level 6 压缩，写 `ZL1:` 前缀，读取/导出/导入/标题页/账号进度透明解码；`Saves.lastImportError` 保留失败原因，恢复失败区分配额不足与格式损坏，文案都声明“本机存档未改变”。线上真实临时账号 5/5 PASS：6 MiB 上传 `rev1`、`bytes=6291456`、sha256 `d2306f8e…013b`；第二设备恢复 9 槽/1800 条、`localStorageBytes=29193`、`storedPrefix=ZL1:`、`storedLength=19045`、`exportBytes≈6288794`；4 MiB 对照 `rev2` 恢复 9 槽/1800 条、localStorage 25,871 B；注销后 `/api/saves=401`、`deleted=true`；`pageErrors/consoleErrors/httpErrors=0`。回归 `npm test 91/91`（新增 3 例 codec + 1 例配额回滚）、`test:syntax 1/1`、`test:cloud:slots 1/1`、`test:cloud:large 1/1`、`test:cloud:timeout 1/1`、`test:account:e2e 1/1`、`test:defects 1/1`；`test:persistence` 仍因缺 `chromium_headless_shell-1248` 未跑通。版本 `3.5.45`、指纹 `3.5.45-1b03897b`；提交 `822cecb`，主站 14:00 CST 左右自动部署，`/VERSION=3.5.45`、health `3.5.45/database=ok`。详见 [大包恢复与压缩存储](docs/20261207-1405-大包恢复与压缩存储-v3.5.45-Doubao.md)、[当前开发进度](docs/20261207-1405-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1405-下一步待实现-Doubao.md)、[证据](qa-results/account-online-large-restore-20261207/README.md)。

**v3.5.44 线上 9 槽 6 MiB 大包补测（2026-12-07 13:26 CST）**：`ONLINE LARGE | cases 4/4 | PUT 200/413 | exact 6291456B | rev1 | 9 slots/1800 history | 6MiB+1 rejected | deleted=true | errors 0`。在主站真实账号服务新建一次性账号，390×844 走完注册 → 上传 9 槽 × 200 条历史（1800 条）精确 **6291456 bytes** 的大包，耗时 **2645ms**，云端 `rev1`、`bytes=6291456`、`progress.slots=9`；`GET /api/saves/data` 读回 9 槽、每槽 200 条，`sha256=950d29…488d`。再传 **6291457 bytes** 返回 **PUT 413**，提示“存档超过云端大小上限，无法上传”在首屏 `y=497-534 / 视口 844`，云端 `rev1/6291456 bytes/sha256` 均未变；注销后 `/api/saves=401`，`deleted=true`；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`。本轮只补 QA/证据/文档，产品源码未改，版本仍 `3.5.44`。详见 [线上大包闭环](docs/20261207-1326-线上大包闭环-v3.5.44-Doubao.md)、[当前开发进度](docs/20261207-1326-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1326-下一步待实现-Doubao.md)、[证据](qa-results/account-online-large-20261207/README.md)。

**v3.5.44 上传超时核对（2026-12-07 13:16 CST）**：`TIMEOUT | cases 3/3 | commit 8074030 | lost-response rev2 reconciled | no-commit rev2 | retry rev3 | msg 524-561 | errors 0`。`js/account.js` 现在区分 `timeout` 与 `network`：超时后拉 `GET /api/saves`，用 payload `sha256` 核对云端是否已写入。服务端已提交但响应丢失 → 按成功收尾，提示“已上传到云端（超时后确认）”；未写入 → 提示“上传超时，云端状态未确认；本地存档不受影响”，恢复网络可直接重试，不再误报网络失败后撞 revision 冲突。测试用 1.2s 短超时跑两条路径：响应丢失 1274ms、rev2、哈希一致、`conflict=false`；请求未达服务端 1258ms、rev2 不动、本机 1 槽不丢、提示 `y=524-561 / 视口 844`；重试 rev3，PUT 200/200，`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`。回归 `npm test 87/87`、`test:syntax 1/1`、`test:account 36/36`、`test:cloud 7/7`、`test:account:e2e 1/1`、`test:cloud:multiprocess PASS`、`test:cloud:timeout 1/1`。版本 `3.5.44`、指纹 `3.5.44-dd67122f`；提交 `8074030`，主站 13:18 CST 自动部署，备用站 `gh-pages c07fa17`、`verify-fallback 5/5`。详见 [上传超时核对](docs/20261207-1316-上传超时核对-v3.5.44-Doubao.md)、[当前开发进度](docs/20261207-1316-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1316-下一步待实现-Doubao.md)、[证据](qa-results/cloud-timeout-20261207/README.md)。

**v3.5.43 线上正式账号闭环（2026-12-07 13:02 CST）**：`ONLINE LOOP | cases 5/5 | rev1 → offline no-rev → rev2 | msg y=524-561 | deleted=true | pageErrors 0`。在主站真实账号服务新建一次性账号 `loop19695430`，390×844 走完注册 → 首次上传 rev1 → 断网推进到 `prologue_19` 后上传失败（提示“账号服务连接失败，本地存档不受影响”，`y=524-561 / 视口 844`，云端 rev 保持 1，本机槽不丢）→ 恢复网络重试 rev2 → 注销账号并清云端。注销后 `/api/saves/data=401`，该账号再登录返回 `401 invalid_credentials`；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`、`deleted=true`。本轮只跑线上验收脚本/证据/文档，产品源码未改，版本仍 `3.5.43`。详见 [线上正式账号闭环](docs/20261207-1305-线上正式账号闭环-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1305-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1305-下一步待实现-Doubao.md)、[证据](qa-results/account-online-loop-20261207/README.md)。

**v3.5.43 提示上移（2026-12-07 12:55 CST）**：`MESSAGE MOVE | old y=1639.78 → new y=524-561 | viewport 844 | account e2e 1/1 | weaknet 4/4 | npm 87/87`。`js/account.js` 已登录面板的 `.acct-message` 从账号卡片最底部（注销区之后）移到「云存档」四个操作按钮之后、历史版本列表之前；删除末尾重复提示节点，补 `role="status"` / `aria-live="polite"`。`tests/browser/account.e2e.mjs` 改 390×844 手机视口，对提示 `boundingBox()` 做“完整落在首屏内”断言；旧版 `80b4095` 稳定失败（`y=1639.78`、高 37），v3.5.43 通过（`y=524-561`）。弱网脚本去掉提示自动滚动，离线上传失败用例新增首屏断言，4/4 PASS，`pageErrors=0`、`consoleErrors=0`、`responseErrors=0`。回归 `npm test 87/87`、`test:syntax 1/1`、`test:account 36/36`、`test:cloud 7/7`、`test:cloud:multiprocess PASS`、`test:account:e2e 1/1`。版本 `3.5.43`，指纹 `3.5.43-37879adb`；提交 `efc07a2`，12:54 CST 自动部署，线上 `/VERSION=3.5.43`、`/api/health version=3.5.43/database=ok`；备用站 `8a166ef`，`verify-fallback 5/5`。详见 [提示上移](docs/20261207-1255-提示上移到云存档操作区-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1255-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1255-下一步待实现-Doubao.md)、[证据](qa-results/account-message-move-20261207/README.md)。

**v3.5.42 修并发（2026-12-07 12:33 CST）**：`CONCURRENCY FIX | atomic CAS | old 200/200 → new 1×200 + 1×409 | account 36/36 | cloud 7/7 | concurrent 6/6 | npm 87/87`。根因：`saveByUser()` 在 `replaceSave()` 的 `BEGIN IMMEDIATE` 之前，单 Node 进程靠事件循环串行才安全；两个进程共享 SQLite 时会同时读 revN、都写 revN+1。改为 `server/db.mjs` 的 `replaceSaveAtomic()`：在同一个 `BEGIN IMMEDIATE` 内重读当前行、比对 `baseRevision`、重跑 `empty_overwrite`/`progress_shrink` 覆盖保护、归档真正的旧版、写入 `currentRevision+1`、裁剪历史。`force` 只豁免修订号冲突，不豁免两道覆盖保护。新增 `tests/server/cloud-multiprocess.test.mjs`：第三个 SQLite 连接先锁写事务，让两个 Node 进程的请求同时卡在 `BEGIN IMMEDIATE`；旧版 `259184f` 实测 `200/200` 丢更新，新版 `1×200 + 1×409`、最终 rev2、历史仅 rev1、409 方 rev2 重试 rev3；Node 22/24 均 PASS。该测试已接入 `npm run test:cloud:multiprocess` 与 CI。回归 `test:account 36/36`、`test:cloud 7/7`、`test:account:e2e 1/1`、单进程并发验收 6/6、`npm test 87/87`、`test:syntax 1/1`。版本 `3.5.42`，指纹 `3.5.42-02cdc074`；提交 `53e2199`（修复）、`8879d2b`（补指纹），12:30/12:33 自动部署，线上 `/VERSION=3.5.42`、`/api/health` 返回 `version=3.5.42`、`database=ok`；备用站 `55921c3`/`7bb7914`，`verify-fallback 5/5`。详见 [修并发](docs/20261207-1233-修并发原子修订号-v3.5.42-Doubao.md)、[当前开发进度](docs/20261207-1233-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1233-下一步待实现-Doubao.md)、[证据](qa-results/cloud-multiprocess-20261207/README.md)。

**v3.5.41 并发验收（2026-12-07 11:09 CST）**：`CONCURRENCY | cases 6/6 | api 1×200 + 5×409 | read 20/20 | ui 1 win 1 conflict | force rev5 | auto rev6 | pageErrors 0`。6 个客户端同一 `baseRevision=1` 同时 PUT：1 个 200、5 个 409 `save_conflict`，云端只到 rev2，胜者 `并发-0`，历史仅 rev1；1 个 PUT 与 20 个 GET 并发，20/20 读到完整 rev2/rev3，无半包/串槽；两台真实浏览器同时手动上传 1 成功 1 冲突，冲突方显式“用本机覆盖云端”后 rev4→rev5；两台设备自动同步同时触发只推进 rev6，另一台 `autoPaused=true` 并显示冲突选择。回归 `npm test` 87/87、`test:syntax` 1/1；产品源码未改，版本仍 `3.5.41`。风险：并发安全依赖单 Node 进程，`saveByUser()` 在 `BEGIN IMMEDIATE` 之前，多 worker/多容器共享 SQLite 可能同写 revN+1，需拍板是否改事务内比对。详见 [并发验收](docs/20261207-1109-并发验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1109-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1109-下一步待实现-Doubao.md)、[证据](qa-results/cloud-concurrent-20261207/README.md)。

**v3.5.41 空槽验收（2026-12-07 10:54 CST）**：`EMPTY SLOT | cases 11/11 | holes 4/9 rev1 | restore 4/9 | delete rev2 3/9 | all-empty rev3 0/9 | pageErrors 0`。9 槽中保留 4 个空槽：空槽存档/读档/导入/删除只影响目标槽；云端 rev1 仍为 9 个位置，空槽 2/4/5/6/8 保持 `null`、`progress.slots=4`；第二设备恢复 4/9；删除槽 1 后 rev2，第二设备恢复 3/9；全部手动槽清空但自动进度仍在时 rev3、`progress.slots=0`、`hasAutosave=true`，第二设备恢复 0/9；空槽 5 导入后仅槽 5 填入。回归 `npm test` 87/87、`test:syntax` 1/1；产品源码未改，版本仍 `3.5.41`。需拍板：全手动槽删光但自动进度仍在时，上传会清空云端手动槽、不触发 `empty_overwrite`。详见 [空槽验收](docs/20261207-1054-空槽验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1054-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1054-下一步待实现-Doubao.md)、[证据](qa-results/cloud-empty-slot-20261207/README.md)。

**v3.5.41 弱网验收（2026-12-07 10:31 CST）**：`WEAKNET | main 4G/background/offline 6/6 | cloud 4/4 | slow 2557ms | offline no-rev | retry rev3 | pageErrors 0`。主站 `v3.5.41` 复跑 4G 冷启动、自动存档、后台 5 分钟、4G reload 续玩、离线冷启动：6/6 PASS；首屏 5895ms、到 `prologue_1` 12114ms、后台真实等 300000ms、离线 SW 缓存 `sakura-v3.5.41`。云存档单槽在 600ms/100kbps/24kbps 下 4/4：5.8KB 上传 rev2 耗时 2557ms；离线上传失败提示“账号服务连接失败，本地存档不受影响”、rev 保持 2；恢复网络重试 rev3。弱网脚本去掉 `3.4.79` 硬编码并显式传 `CHROME_PATH`；回归 `npm test` 87/87、`test:syntax` 1/1；产品源码未改，版本仍 `3.5.41`。详见 [弱网验收](docs/20261207-1031-弱网验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1031-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1031-下一步待实现-Doubao.md)、[主站弱网证据](qa-results/network-background-20261207-1023/report.md)、[云存档弱网证据](qa-results/cloud-weaknet-20261207/README.md)。

**v3.5.41 备用站 3.5.41（2026-12-07 10:09 CST）**：`FALLBACK LIVE | gh-pages 6888dea→eb77c60 | files 217 | bytes 22128544 | verify 5/5 | local play y | live play y`。备用站只增量同步 7 个文件：`VERSION`、`index.html`、`sw.js`、`js/account.js`、`js/engine.js`、`js/engine.bundle.js`、`js/build-manifest.json`；根跳转页、`_headers`、`.nojekyll` 未动。`tools/verify-fallback.sh --wait 6` 经历 Pages 过渡后 5/5 PASS；本地镜像与线上备用站均从标题开局到 `prologue_2`、出现“我，沈屿……”，`pageErrors=[]`、`consoleErrors=[]`、`failedRequests=[]`；线上 `VERSION=3.5.41`、`js/account.js` 含 `request_too_large`。详见 [备用站 3.5.41 上线验证](docs/20261207-1009-FALLBACK-3.5.41上线验证-Doubao.md)、[当前开发进度](docs/20261207-1009-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1009-下一步待实现-Doubao.md)、[证据](qa-results/fallback-3.5.41-20261207/README.md)。

**v3.5.41 补超大存档文案（2026-12-07 09:45 CST）**：`LARGE SAVE UI | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | uiBodyText true | health 200 | localQuota false | recovery rev3 | pageErrors 0`。`js/account.js` 的 `ERR_TEXT` 新增 `request_too_large: "上传内容过大，无法上传"`；此前 9 MiB 请求体会回落到“账号服务连接失败”。同时在 `test:cloud:large` 增加真实上传按钮的 UI 断言：补文案前等待 60 秒超时、补后 1/1 PASS（16,773.337722 ms）。回归 `npm test` 87/87、`test:syntax` 1/1、`test:cloud` 7/7、`test:account` 36/36、`test:account:e2e` 1/1（本机需带 `CHROME_PATH`）。产品版本升 `3.5.41`，构建指纹 `3.5.41-a68351fe`；提交 `1d69f58`，09:51 CST 自动部署，线上 `/VERSION=3.5.41`、`/api/health` 返回 `version=3.5.41`、`js/account.js` 已含 `request_too_large: "上传内容过大，无法上传"`。详见 [补超大存档文案](docs/20261207-0945-补超大存档文案-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-0945-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0945-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-3.5.41-20261207/README.md)。

**v3.5.40 超大存档测试（2026-12-07 09:26 CST）**：`LARGE SAVE | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | health 200 | localQuota false | recovery rev3 | pageErrors 0`。新增 `npm run test:cloud:large`，用真实 Node 账号服务 + 临时 SQLite + Chromium：9 槽 × 200 条长历史（1800 条）精确 6 MiB 可上传，云端 `rev2`、`bytes=6291456`；6 MiB+1 返回 `413 saves_too_large`，面板显示“存档超过云端大小上限，无法上传”，云端保持 `rev2`；约 9 MiB 请求体返回 `413 request_too_large`，`/api/health` 仍 `200`、`database=ok`；模拟本机 `QuotaExceededError` 时 `Saves.save=false`、9 槽未被破坏；最后用小存档恢复为 `rev3`。`npm test` 87/87、`test:syntax` 1/1；CI 已加入超大存档步骤。产品源码未改，版本仍 `3.5.40`。详见 [超大存档测试](docs/20261207-0926-超大存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0926-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0926-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-20261207/README.md)。

**v3.5.40 云存档 9 槽测试（2026-12-07 09:10 CST）**：`NINE SLOTS | slots 9 | upload rev1 | restore 9/9 | load 9/9 | single-slot rev2 | pageErrors 0`。新增 `npm run test:cloud:slots`，用真实 Node 账号服务 + 临时 SQLite + Chromium：本机写入 9 槽并上传 rev1，第二浏览器上下文恢复 9/9，逐槽 `loadFromSlot` 9/9 回到各自节点；只改第 5 槽后上传 rev2，其余 8 槽不变，原设备取回 rev2 同样只更新第 5 槽。存档/读档面板均渲染 9 行。`npm test` 87/87、`test:syntax` 1/1；CI 已加入 9 槽步骤。产品源码未改，版本仍 `3.5.40`。详见 [9 槽云存档测试](docs/20261207-0910-9槽云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0910-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0910-下一步待实现-Doubao.md)、[证据](qa-results/cloud-nine-slots-20261207/README.md)。

**v3.5.40 云存档测试（2026-12-07 08:58 CST）**：`CLOUD SAVE | test:cloud 7/7 | account 36/36 | health 200/3.5.40/db ok | unauth 401 | account flag on | no production data`。`npm run test:cloud` 用真实 Node 账号服务 + 临时 SQLite + Chromium，7 项全部通过（耗时 163,429 ms）：新设备只勾自动同步不清空云端、共用设备换账号不串档、清空本地不覆盖云端、退出登录可清本机、历史版本可恢复、限流有提示、默认上传间隔 60 秒。`npm run test:account` 36/36，覆盖云存档 rev1/409 冲突/force rev2/空覆盖与进度回退保护/注销清档/限流分账号。线上只读：`/api/health` 200/3.5.40/database ok、`/api/saves` 未登录 401、首页账号开关已打开；本轮未创建线上账号或写线上云存档。产品源码未改，版本仍 `3.5.40`。详见 [云存档测试](docs/20261207-0858-云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0858-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0858-下一步待实现-Doubao.md)、[证据](qa-results/cloud-save-20261207/README.md)。

**v3.5.40 备用站实跑（2026-12-07 08:47 CST）**：`FALLBACK RUN | verify 5/5 | version 3.5.40 | sw controller refresh2 | save/load pass | true_unbroken 11 | pageerror 0 | http>=400 0`。线上 `https://pixian5.github.io/gayme/fallback/` 首轮 `verify 5/5`（base 指纹 / VERSION / SW 302+409+cache / JS / 图片）；只预置三线 GOOD、不预置 `true_end`、不合成“樱花信”，`true_choice` 仅 3 个普通项，选择第一项后 11 节点到 `true_unbroken`（“未 破 环”），结局后 `true_end=false`、`afterword=false`，返回标题“樱海后日谈”未出现。备用站 SW 首访后第 1 次刷新已写 `sakura-v3.5.40` 缓存但 `controller=false`，第 2 次刷新接管；在 `prologue_2` 写槽位 0，刷新后读档回到同节点，`pageErrors=[]`、`consoleErrors=[]`。三线 GOOD 仍是夹具预置；产品源码未改，版本仍 `3.5.40`。详见 [备用站实跑](docs/20261207-0847-备用站实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0847-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0847-下一步待实现-Doubao.md)、[证据](qa-results/fallback-run-20261207/README.md)。

**v3.5.40 本地构建验证（2026-12-07 08:29 CST）**：`LOCAL BUILD | version 3.5.40 | fingerprint 3.5.40-995b69b9 | tracked-diff 0 | normal true_unbroken 11 | pageerror 0 | http>=400 0`。用隔离 `git worktree` 从 `5c4d42e` 执行 `build_bundles.py` + `bump_version.py 3.5.40`，构建后对 HEAD 的 `git diff` 为空，产物与入库 v3.5.40 逐字节一致；本地静态服务实跑普通分支，11 节点到 `true_unbroken`（“未 破 环”），`true_choice` 仅 3 个普通项、无“樱花信”。回归 `npm test` 87/87、`test:syntax` 1/1、`test:e2e` 7/7。三线 GOOD 仍是夹具预置；产品源码未改，版本仍 `3.5.40`。详见 [本地构建验证](docs/20261207-0829-本地构建验证-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0829-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0829-下一步待实现-Doubao.md)、[证据](qa-results/local-build-20261207/README.md)。

**v3.5.40 普通分支实跑（2026-12-07 08:20 CST）**：`TRUE_UNBROKEN | id true_unbroken | type LOOP ENDING | title 未 破 环 | nodes 11 | pageerror 0 | http>=400 0`。在线上主站只预置三线 GOOD（`shiyu_good`/`xiazhi_good`/`sunian_good`），不预置 `true_end`、不合成“樱花信”，从标题“★ 真结局 ★”进入 `true_end_entry`，在 `true_choice` 实际选择普通项“一个敢走进别人人生的人。”，走 `true_6 → true_7 → true_8 → true_9 → true_ending` 到 `true_unbroken`（“未 破 环”）。`true_choice` 只有 3 个普通选项、无隐藏“樱花信”；返回标题后 `true_end=false`、`afterword=false`，“樱海后日谈”未误开。三线 GOOD 仍是测试夹具预置，不是自然三线通关。产品源码未改，版本仍 `3.5.40`。详见 [普通分支实跑](docs/20261207-0820-普通分支实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0820-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0820-下一步待实现-Doubao.md)、[证据](qa-results/normal-branch-20261207/README.md)。

**v3.5.40 后日谈实跑（2026-12-07 08:10 CST）**：`AFTERWORD | id afterword | title 樱海以后 | nodes 26 | games 5/5 | pageerror 0 | http>=400 0`。在线上主站预置 `true_end` 解锁后，从标题“樱海后日谈”入口实际走到 `afterword_ending`；明信片、时间线、回信分拣、留言墙、校刊校对 5 个玩法全部完成交互，2 封自由信实际填写并“寄出”，结局页可见“后日谈结束 · 故事交还给今天”。**`true_end` 是存档夹具预置，不是本轮自然真结局通关**；不能据此宣称真结局/后日谈的自然解锁路径已覆盖。产品源码未改，版本仍 `3.5.40`；回归 `npm test` 87/87、`test:syntax` 1/1。详见 [后日谈实跑](docs/20261207-0810-后日谈实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0810-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0810-下一步待实现-Doubao.md)、[证据](qa-results/afterword-20261207/README.md)。

**v3.5.40 真结局实跑（2026-12-07 08:00 CST）**：`TRUE END | id true_end | title 樱 花 信 · 破 环 | nodes 15 | pageerror 0 | http>=400 0`。在线上主站用同一 profile 预置 `shiyu_good`、`xiazhi_good`、`sunian_good` 与 `祭信`/`未寄信`/`樱花信`，刷新后标题页出现“★ 真结局 ★”；真实点击进入 `true_end_entry`，在 `true_choice` 选中隐藏合成项，在 `true_break_4` 填写自由信并“寄出”，走完 15 个节点到 `true_break_ending`，结局 id 为 `true_end`、类型 `TRUE ENDING`。**这是测试夹具预置前置条件，不是从零自然三线通关**；不能据此宣称三个 GOOD 可自然同档，也不能把 `true_unbroken` 混作真结局。产品源码未改，版本仍 `3.5.40`；回归 `npm test` 87/87、`test:syntax` 1/1。详见 [真结局实跑](docs/20261207-0800-真结局实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0800-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0800-下一步待实现-Doubao.md)、[证据](qa-results/true-end-20261207/README.md)。

**v3.5.40 整局试玩（2026-12-07 07:19 CST）**：`FULL PLAY | local 5/5 PASS | main lazy PASS | main careful PASS | endings shiyu_good/sunian_good | console errors 0`。本地五画像 `lazy/careful/explore/fast/loop` 全部到结局，快通自动收尾 32 次、学姐线入口已进入；主站 `lazy` 299 步 / 49.1s、`careful` 338 步 / 166.3s 均到 `shiyu_good`，其中 `careful` 实际完成 45 个玩法、兜底 40 个，控制台错误 0。修复了 `playtest.e2e.mjs` 在 `newGame()` 异步加载完成前开快进、导致 `skipMode` 被重置的测试竞态，并新增 `PLAY_BASE_URL` 支持主站/fallback 单画像整局。`npm test` 87/87、`test:syntax` 1/1；只改测试脚本，产品版本仍 `3.5.40`。详见 [五画像整局与主站通关](docs/20261207-0719-五画像整局与主站通关-Doubao.md)、[当前开发进度](docs/20261207-0719-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0719-下一步待实现-Doubao.md)、[证据](qa-results/full-play-20261207/README.md)。

**v3.5.40 冷却恢复（2026-12-07 06:42 CST）**：`COOLDOWN RECOVERY | until 06:34:16 | main 200/3.5.40 | health 5/5 | fallback 5/5 | core 20/20 | FIRST local 184.8 FAIL / main 125.2 PASS`。到点后 `/VERSION` 三次 `200/3.5.40`，`/api/health` 为 `ok=true / database=ok / version=3.5.40`，`online-health 5/5 / fail 0`，fallback `PASS 5/5`；主站浏览器标题正常、可开局并推进到第二句“我，沈屿……”，SW 已接管 `sakura-v3.5.40`，`pageErrors=[]`。默认本地 8098 的 FIRST 为 `184.8ms > 180ms`、整体 exit 1；同一自检把首样本切到主站后为 `125.2ms` PASS、整体 exit 0，单独主站 3 次 P95 `141.1ms`，线上首屏通过。真实线上 409 的 SW 302 仍待下一次冷却的持久化 profile。详见 [冷却后主站恢复实测](docs/20261207-0642-冷却后主站恢复实测-Doubao.md)、[冷却恢复清单](docs/20261207-0529-冷却恢复清单-Doubao.md)、[证据](qa-results/cooldown-recovery-20261207/README.md)。

**v3.5.40（2026-12-07 04:44 CST 完成，409 自动 302 + fallback 3.5.40 上线）**：`SW 409 AUTO | 302 y | fallback 3.5.40 y | play y | 503 fallback-unavailable y | harddown y | fallback verify 5/5`。`sw.js` 导航 409 先 `fallbackDocument()` HEAD 探活：可达则 302 跳 `https://pixian5.github.io/gayme/fallback/`，fallback 返回 200 并可实际开局、推进到第二句；不可达才回退 503 冷却页。硬断 302 未回归，链长 302→200、`redirectCount=1`、无循环。fallback 已重建：`gh-pages 51733c1→6888dea`、217 文件 / 22,128,050 bytes、`VERSION=3.5.40`，`tools/verify-fallback.sh` 改为读取当前版本/指纹后 `PASS 5/5`，409 自动 302 实测落到 `v3.5.40 · Demo` 并开局。`npm test` 87/87、`test:syntax` 1/1、`test:offline:sw` 7/7。版本 3.5.40，指纹 `3.5.40-995b69b9`；提交 `6c971ee`、工具修复 `a6e1225`；04:09 线上 `/VERSION=3.5.40`，04:48 复核主站进入真实 409 冷却、fallback 仍 `200/VERSION=3.5.40`。详见 [FALLBACK 3.5.40 上线验证](docs/20261207-0444-FALLBACK-3.5.40上线验证-Doubao.md)、[SW 409 自动 302](docs/20261207-0405-SW-409自动302-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0405-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0405-下一步待实现-Doubao.md)、[冷却恢复清单](docs/20261207-0529-冷却恢复清单-Doubao.md)、[三端复测流程](docs/20261207-0549-三端复测流程-Doubao.md)、[证据](qa-results/sw-409-auto-3.5.40-20261207/result.json)。

**v3.5.39（2026-12-07 01:16 CST 完成，fallback 镜像上线）**：`FALLBACK LIVE | gh-pages 624542e→51733c1 | files 217 | bytes 22074007 | verify 0/5→5/5 | main 9a8c328`。`fallback/` 已推 GitHub Pages，`VERSION=3.5.39`、指纹 `3.5.39-dec9119c`、SW 302 与预取门均在；`tools/verify-fallback.sh --wait 12` 首轮识别旧页/404，15 秒后 PASS。三远端 main 与 gh-pages 已同步。详见 [上线验证](docs/20261207-0116-FALLBACK-3.5.39上线验证-Doubao.md)、[当前开发进度](docs/20261207-0116-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0116-下一步待实现-Doubao.md)。

**v3.5.39 验证（2026-12-07 03:37 CST，SW 409 / 硬断 302 复测）**：`SW 302 PASS | 409 503 manual | redirects 1 | play 2/2`。主站硬断时 SW 返回 302（`fromServiceWorker=true`，`Location` 指向 fallback），fallback 随后 200，导航链只有 302→200，无循环；409 不自动 302，返回 503 冷却页，点“打开备用页”可进入 fallback。两条路径都实际开局并推进到第二句对白；`pageErrors=[]`。本轮未改源码，版本仍 3.5.39。详见 [复测](docs/20261207-0337-SW-409与硬断302复测-Doubao.md)、[当前开发进度](docs/20261207-0337-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0337-下一步待实现-Doubao.md)、[证据](qa-results/sw-302-409-20261207/result.json)。

**v3.5.38（2026-12-06 19:43 CST 完成，MIRROR C SW 302 防环）**：`MIRROR C SW | line 179 | mode 302 | loop-guard y | local-ok y | cycles 3/0`。`fallbackDocument()` 改为 302 跳独立兜底页，先 HEAD 探活；兜底页不可达仍回退缓存 index。`isCooldownPage()` 让 COOLDOWN_PAGE 自身直通网络防环。本地真实 Pages 3 轮、同源模拟 3 轮、`test:offline:sw` 7/7、`test:syntax` 1/1；版本 3.5.38，指纹 `3.5.38-7875cc59`；未部署、未推 gh-pages。详见 [MIRROR C SW](docs/20261206-1943-MIRROR-C-SW-302防环-v3.5.38-Doubao.md)、[当前开发进度](docs/20261206-1943-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1943-下一步待实现-Doubao.md)。

**v3.5.37（2026-12-06 16:11 CST 完成，兜底页自恢复）**：`RECOVER AUTO | probe y | auto-jump y | quiet-fail y | path /home/user/gayme-v3470/qa-results/recover-auto-20261206`。`fallback/index.html` 每 60 秒 GET 主站 `/VERSION`，只有 200 且正文为 `x.y.z` 才 `location.replace` 回主站；503、socket 中断、CORS 失败、200 脏正文全部静默重试，「重新打开」保留。`/VERSION` 增加 ACAO `*`（只暴露公开版本号），`tools/patch_nginx.py` 与 `nginx-sakura.conf` 同步；盒子 cron 不跑该补丁，已手动执行并 reload。本地四场景：503 停留、abort 停留、恢复自动跳、坏正文不跳，均 `pageerror=0`/`dialog=0`；线上 Pages 兜底页实测自动跳到主站，`/VERSION=3.5.37`、ACAO 存在。`npm test` 87/87、`test:syntax` 1/1。构建指纹 `3.5.37-4f4d8860`；代码提交 `1d1900d`，`gh-pages` 提交 `624542e`。专项报告：[兜底页自恢复](docs/20261206-1611-兜底页自恢复-v3.5.37-Doubao.md)、[当前开发进度](docs/20261206-1611-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1611-下一步待实现-Doubao.md)、[可用性汇总](docs/availability-rollup-2026-12-06.md)、[证据](qa-results/recover-auto-20261206/result.txt)。

**v3.5.36（2026-12-06 15:44 CST 完成，主站硬断导航回落）**：`OFFLINE UX | harddown text | online-ok y | nav-fallback y | path /home/user/gayme-v3470/qa-results/offline-ux-20261206`。`sw.js` 导航 catch 改为先 `fallbackDocument()`：主站连接被拒/中止时返回独立兜底页正文（200，`no-store`），不再显示缓存游戏标题页；兜底页也取不到时才回退 `cachedIndex()`，真离线仍可玩。409 分支与缓存策略未改。本地三态：在线 200 真实标题页、409 503 站点兜底页、硬断 200 兜底页（重试按钮在）；断后恢复 200 真实页、真离线 200 缓存游戏。`npm test` 87/87、`test:syntax` 1/1。产品版本升 3.5.36，构建指纹 `3.5.36-bccc579b`；推送后盒子 cron 自动部署，线上 `/VERSION=3.5.36`、SW active，未手动执行 deploy。专项报告：[主站硬断导航回落](docs/20261206-1544-硬断导航回落-v3.5.36-Doubao.md)、[当前开发进度](docs/20261206-1544-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1544-下一步待实现-Doubao.md)、[证据](qa-results/offline-ux-20261206/result.txt)。

**v3.5.55（2026-12-06 15:16 CST 完成，409 冷却兜底页）**：`FALLBACK PAGE | page-ok y | 409-ux text | url https://pixian5.github.io/gayme/fallback/ | path /home/user/gayme-v3470/fallback/index.html`。`sw.js` 导航分支新增 409 `machine_cooldown` 处理：读取 `Retry-After`，返回“信笺暂时合上了 / 服务暂时休息，最多几小时回来”的站点兜底页，附预计恢复时间、重新打开与打开备用页；不再原样透传平台错误页。独立静态页 `fallback/index.html` 已部署 GitHub Pages（`gh-pages` 提交 `b09f898`），纯 HTML/CSS/JS、无 API、无外部资源；线上 200，390×844 只请求文档本身。改前本地 409 模拟为平台页原样透传；改后文案通过断言。`npm test` 87/87、`test:syntax` 1/1。边界：首访没有 SW 仍会看到平台 409，若平台返回空白仍可能空白；真实线上 409 尚未复现。产品版本升 3.5.35；推送后线上 `/VERSION=3.5.35`，线上 `sw.js` 已含 409 分支且 SW active。专项报告：[409 冷却兜底页](docs/20261206-1516-409冷却兜底页-v3.5.55-Doubao.md)、[当前开发进度](docs/20261206-1516-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1516-下一步待实现-Doubao.md)、[证据](qa-results/fallback-page-20261206/README.md)。

**v3.5.53（2026-12-06 13:35 CST 完成，GitHub cron 真实延迟与外部 cron 选型）**：`CRON REALITY | runs 3 | delay-p50 403m | delay-p90 927m | delay-max 927m | over5m 100% | pick uptimerobot | path docs/external-cron-setup.md`。GitHub 最近 30 天只有 3 条 schedule run（`soak`，计划 18:10Z），实际 23:58Z/00:52Z/09:37Z，延迟 **348.6/402.6/927.3 分钟**，3/3 超 5 分钟；`uptime-probe` 的 `*/5` 在 05:00–05:16Z 三个窗口 0 条 schedule。对比 cron-job.org（1m、邮件/webhook、无自动重试）、Cloudflare Worker Cron（1m、5 trigger/账户、需自己写告警）、UptimeRobot（5m、50 monitors、自动 3 次重试、邮件、无信用卡），选 UptimeRobot；配置见 [external-cron-setup](docs/external-cron-setup.md)。它仍不能阻止 409，只能在到期后叫醒。产品版本保持 3.5.34（只加测量/选型/配置文档）。专项报告：[GitHub cron 延迟与外部 cron](docs/20261206-1335-GitHub-cron延迟与外部cron-v3.5.53-Doubao.md)、[当前开发进度](docs/20261206-1335-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1335-下一步待实现-Doubao.md)、[证据](qa-results/github-cron-20261206/README.md)。

**v3.5.52（2026-12-06 13:02 CST 完成，外部 5 分钟探针）**：`EXT PROBE | runs 2 | codes 200,200 | alert n | wake external-5m-poll`。新增 `.github/workflows/uptime-probe.yml`：GitHub 托管 runner（盒外）每 5 分钟 GET 公网 `/VERSION`，记录 `code / result / ttfb / total / size`；`200=ok`、`409=cooldown`、其他（含 000/超时）=`error`。历史不每 5 分钟 commit，改为恢复上一轮 `uptime-probe` artifact、追加本轮、再上传，保留 90 天。连续 2 次非 200 时 `::error` + `exit 1`，workflow 标红；409 期间 schedule 不停，到期后的请求即唤醒。手动两轮验证：`47611035400` 200 / TTFB 250ms，`47611060511` 200 / TTFB 235ms，第二轮 `RESTORE run 47611035400 rows 1`，最终 tsv 2 行。第一版漏 `gh run download -R`，无 checkout 时静默 `RESTORE none`，已修（`ccee933`）。限制：创建后 20 分钟未出现 `event=schedule`，旧 `soak` 计划实际晚 5h48m–15h27m，GitHub cron 不能当 5 分钟 SLA；也不能阻止 max-run 冷却、邮件依赖通知设置。产品版本保持 3.5.34（只加 workflow/证据/文档）。专项报告：[外部 5 分钟探针](docs/20261206-1302-外部5分钟探针-v3.5.52-Doubao.md)、[当前开发进度](docs/20261206-1302-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1302-下一步待实现-Doubao.md)、[证据快照](qa-results/uptime-probe-20261206/README.md)。

**v3.5.54（2026-12-06 14:35 CST 完成，盒内定时器与唤醒审计）**：`WAKE LOOP | cron-kind systemd-timer | exists y | fires-per-hr 12 | wakes-409 n | path /etc/systemd/system/gayme-wake-check.timer`。安装前盒内没有任何 gayme 自定义 systemd timer，站点探针全在 root cron；`box_cron_deploy.sh` 不安装 crontab。最近冷却 watchdog 空窗 145m35s（最后 2026-12-05 23:58:01Z、首条 2026-12-06 02:23:36Z），`cooldownUntil 02:13:48Z` 后 9m48s 才恢复，确认是整机暂停，不是 409 判失败退出、也不是 timer 没 enable。已安装 5 分钟 `gayme-wake-check.timer`（`Persistent=true`，日志 `logs/wake.log`，200/409 都 exit 0）；部署覆盖执行位导致的 203/EXEC 已改为 `/bin/bash` 启动并补 100755。它仅作恢复后诊断，不能自唤醒 409。产品版本保持 `3.5.34`（仅运维脚本/文档）。专项报告：[盒内定时器与唤醒审计](docs/20261206-1435-盒内定时器与唤醒审计-v3.5.54-Doubao.md)、[当前开发进度](docs/20261206-1435-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1435-下一步待实现-Doubao.md)、[证据快照](qa-results/wake-loop-20261206/README.md)。

**v3.5.51 文档编号（2026-12-06 12:36 CST 完成，保活失效审计；产品版本仍 3.5.34）**：`KEEPALIVE AUDIT | mech 3 | gap-before-cooldown 1 | cause same-box | fix external-5m-monitor+offbox-static`。站点级定时探针只有 3 个：`sakura-deploy` 每 3 分钟（本机 runtime；公网 `/VERSION` 每 30 分钟）、`edge-watch` 每 10 分钟、`edge-baseline` 每小时；全部在盒内。另有 1 分钟 `box_service_watchdog`（只管两个代理服务）、5 分钟 `box_ip_sync`（只管 DNS），都不是站点保活；另一个项目的每分钟 external-probe 打 `127.0.0.1:28964`，与本站无关。最后一条站点检查距盒内停机 **1–3 分钟**（最短 1 分钟），不是间隔太长，也不是没保活。4 次 409 是 `same-box`：盒子一停，探针、cron、exec 一起停；1 分钟 watchdog 的最后一条与停机点几乎重合。用 watchdog 校准的实际停机：11-30 **209m54s**、12-02 **61m17s**、12-03 **128m41s**、12-06 **145m35s**；首个 409 是观测时间，不是起点。冷却到期不会自动醒：11-30 到期后晚 83 分钟才有盒内活动，12-06 晚约 10 分钟，12-03 晚约 8 分钟；只有 12-02 在到期后 2 秒被外部 connect 唤醒。风险不是 5xx/源站/代码，而是免费盒 `machine_cooldown` + 没有外部探针/唤醒器；`cooldownUntil=2026-12-06T02:13:48Z` 仍保存在机器信息里，账户 `tier=free`。产品版本保持 3.5.34（只加审计/证据/文档）。专项报告：[保活失效审计](docs/20261206-1236-保活失效审计-v3.5.51-Doubao.md)、[当前开发进度](docs/20261206-1236-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1236-下一步待实现-Doubao.md)、[证据快照](qa-results/keepalive-audit-20261206/README.md)。

**v3.5.50（2026-12-06 12:00 CST 完成，线上可用性 7 天审计）**：拉取盒内 `logs/edge-ttfb.tsv`、`selfcheck-history.tsv`、`probe-history.tsv`，快照到 `qa-results/uptime-audit-20261206/`。`edge-ttfb` 27 样本、fail 0、total P95 **612ms**（TTFB P95 307ms、max 1,023ms）；selfcheck 34/34、probe 41/41 全 OK；当前 `online-health` 5/5、p95 1,496ms。`UPTIME AUDIT | days 7 | samples 27 | fail 0 | p95 612 | incidents 4`——但 7 天窗口实际只有 **20.6h** 日志，最长无采样 **2h48m**（12-06 07:36–10:24 CST）正好覆盖 409 冷却，不能把 fail 0 当 7 天 100% 可用。4 次 InstaBox 409 冷却：11-30 168m、12-02 60m、12-03 ≥91m（起点未记）、12-06 ~179m；另有 1 次 60s HTML 单请求超时，不计全站。结论：按 >60s 中断口径**不达标**；主因是免费盒 409 同时停站点和盒内监控，不是 5xx/源站。产品版本保持 3.5.34（只加审计/证据/文档）。专项报告：[线上可用性 7 天审计](docs/20261206-1200-线上可用性7天审计-v3.5.50-Doubao.md)、[当前开发进度](docs/20261206-1200-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1200-下一步待实现-Doubao.md)。

**v3.5.49（2026-12-06 11:47 CST 完成，LCP 残差 567ms 拆解）**：新增 `tools/test-lcp-residual.mjs`，在 390×844、`serviceWorkers: block` 下记录 navigation、main JS/CSS/字体资源、LCP 元素、FCP/LCP、boot 消失、long task、CLS；并把 `tools/test-inline-tradeoff.mjs` 补上 LCP 元素采集。基线 567ms 拆账：main JS 下载 **340.3ms（60.0%）**、JS 解析/执行 **48.8ms（8.6%）**、HTML 8.6ms（1.5%）、boot/绘制 **169.5ms（29.9%）**；CSS **0**（异步且不在关键路径，阻断对照只差 27ms 噪声）、字体 **0**（LCP 后 3.7s 才请求）、图片 **0**（LCP 是 `#title-screen` 全屏 CSS 渐变，不是图片/文字）。340ms 内联对照 external LCP 388→inline 36ms，省 **352ms**（上一批 392/32，省 360ms）；`RESIDUAL | lcp 2064 | edge 1497 | js 389 | css 0 | font 0 | floor 1712 | save 352`。唯一大项是内联 main JS（CSP 需 hash/`unsafe-inline`，与 v3.5.43 keep 冲突，需重新拍板）；floor 1712 是保守值，不含未证实的 boot 提前显现/边缘 103。产品版本保持 3.5.34（只加测量工具/文档）。专项报告：[LCP 残差 567 拆解](docs/20261206-1147-LCP残差567拆解-v3.5.49-Doubao.md)、[当前开发进度](docs/20261206-1147-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1147-下一步待实现-Doubao.md)。

**v3.5.48（2026-12-06 11:32 CST 完成，HRR 根因与代价）**：新增 `tools/hrr-probe.sh`，用默认 trace + 强制 P-256 trace 对比首包 key_share 与服务端 selected group。默认 ClientHello 的 `key_share` 只有 X25519，`supported_groups` 虽含 P-256 但首包没带；服务端 HRR 选 P-256，第二次 ClientHello 补 P-256 后才继续。Chrome 首包同样只有 hybrid（14906/4588）+ X25519，没有 P-256。代价：默认 2 个 ClientHello/2-RTT、TLS **415.9ms**；强制 P-256 后 1 个 ClientHello/1-RTT、TLS **200.7ms**，差 **215.2ms**，约等于 1 个 RTT（多轮 TCP 196.4–211.6ms）。ticket 66,165s、same-ip 9/9，但 `save` 0–21.8ms，复用仍走 HRR。`HRR FIX | missing-group P-256 | rtt before/after 2/1 | tls before/after 415.9/200.7 | controllable n`——实验室可强制 P-256 降到 1-RTT，但站点不能改浏览器首包或边缘组策略，首访 HRR 约 215ms 不可省。产品版本保持 3.5.34（只加诊断工具/文档）。专项报告：[HRR 根因与代价](docs/20261206-1132-HRR根因与代价-v3.5.48-Doubao.md)、[当前开发进度](docs/20261206-1132-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1132-下一步待实现-Doubao.md)。

**v3.5.47（2026-12-06 10:50 CST 完成，连接复用实测）**：新增 `tools/test-conn-reuse.mjs`，线上 390×844、headless Chromium、`serviceWorkers: block` 对比冷连接与同 context 二次导航，并测 preconnect 四种写法 + dns-prefetch。结果：`CONN REUSE | cold-ttfb 1369 | warm-ttfb 337 | tls-reuse y | preconnect 0 | save 1032`；cold connect 8→852ms（TLS 约 589ms），warm connect 1→1ms、TTFB 337/342ms，复用省 **1032ms**。preconnect 四变体均未让目标导航复用连接（最大 -44ms，按 0 记）；现有 `index.html` 的 preconnect 保留但不计入首屏收益。TLS 7 样本：`resumption y`、`same-ip 7/7`、`save 0.0ms`，`hrr y`、`full_tls 406.9ms`、`p256 206.3ms`、ticket 55,796s——有 ticket，但 HRR 2-RTT 让复用没有时间收益。结论：980ms 建连对复访可省、首访不可省，preconnect 不能把首访建连省掉；产品版本保持 3.5.34（只加实测工具/文档）。专项报告：[连接复用实测](docs/20261206-1050-连接复用实测-v3.5.47-Doubao.md)、[当前开发进度](docs/20261206-1050-当前开发进度-Doubao.md)、[下一步待实现](docs/20261206-1050-下一步待实现-Doubao.md)。

**v3.5.46（2026-12-06 10:37 CST 完成，真实线上 Boot）**：线上恢复 200 后，用新增 `tools/test-real-boot.mjs` 无注入、390×844、`serviceWorkers: block` 跑 3 次。`REAL BOOT | ttfb 1497 | html 9 | js 340 | lcp 2064 | source edge`；LCP 1,880/2,192/2,064ms，中位 **2,064ms**——2.4s 量级是真的，不是注入假象。TTFB 中位 1,496.8ms：connect 980ms（TCP 196 + TLS 775）+ 边缘首字节等待 516ms + HTML 正文 8.6ms；箱内源站 TTFB 0.33–0.57ms（中位 0.38ms），edge−origin ≈1,496ms。main JS 3,749B / 340ms，`js-exec` 48.8ms，`engine-start` 4,163–4,456ms（晚于 boot 2,030ms）。结论：主因是边缘 TTFB + 每请求 JS 等待，不是 CPU/引擎/源站/人为等待；`setTimeout` 审计仍为 0。v3.5.45 的 2300ms 注入不能当线上网络，但“2.4s 是假象”也不成立——假的是归因。产品版本保持 3.5.34（只加实测工具/文档）。专项报告：[真实线上 Boot](docs/20261206-1037-真实线上Boot-v3.5.46-Doubao.md)。

**v3.5.45（2026-12-06 09:51 CST 完成，boot 2.4 秒分解）**：新增 `tools/test-boot-decomp.mjs`，390×844 下用 `JS_DELAY=0` 与 `JS_DELAY=2300` 各 3 次，记录 HTML `responseEnd`、main JS resource `duration`、`gayme:main-start`、`gayme:first-screen-js`、FCP、LCP 与 boot `is-done`。快路径中位：html 11.0 / js-dl 5.7 / js-exec 29.8 / boot 消失 109.6 / FCP 96 / LCP 140；慢路径：html 12.3 / js-dl 2309.1 / js-exec 44.6 / boot 消失 2391.9 / FCP 92 / LCP 2412。`BOOT DECOMP | html 12 | js-dl 2309 | js-exec 45 | first-frame 2412 | artificial 0`。差值几乎全在 `js-dl`（+2303.4ms）；站点无人为等待（`setTimeout(remove,260)` 在 boot 隐藏后清 DOM，`requestIdleCallback(timeout:1500)`/`setTimeout(200)` 只预热 title），boot 也不等引擎初始化（快路径 engine-start 1070.6ms，远晚于 boot 消失 109.6ms）。**2300ms 是测试注入，不是线上实测网络**；线上入口 09:45 仍 409，免费盒子冷却到 10:13 CST，真实 `main.bundle.js` 下载时间待复测（v3.5.46 已实测：LCP 中位 2,064ms、TTFB 1,497ms、source edge）。产品版本保持 3.5.34（只加诊断工具/文档）。专项报告：[Boot 2.4 秒分解](docs/20261206-0951-Boot2.4秒分解-v3.5.45-Doubao.md)。

**v3.5.44（2026-12-06 09:32 CST 完成，首屏 2.4 秒帧分析）**：新增 `tools/test-fill-gap.mjs`，CDP 逐帧抓 FCP→LCP（延迟 main bundle 2300ms）。100–2300ms 是 boot 加载屏（标题+流动条+提示，无菜单）；2500ms 标题页出现，但 boot 的 250ms 淡出仍叠在菜单上，形成双曝光；2800ms 才干净。修复：`#boot-screen.is-done` 立即 `visibility:hidden`，并把提示补成“首次加载稍慢，请稍候”。修复后 `CLEAN_AT 2500ms`（`NO_FIX` 对照 2800ms），感知可用 2760→2500ms，省约 260ms；LCP 仍 2500ms、FCP 仍 104ms。`FILL GAP | fcp 104 | lcp 2500 | blank 2396ms | worst-missing clean-title-menu | fix instant-hide-boot`。未选骨架/提前标题/延迟标题。产品版本保持 3.5.34（只改 critical CSS/提示与测试工具）。专项报告：[首屏 2.4 秒帧分析](docs/20261206-0932-首屏2.4秒帧分析-v3.5.44-Doubao.md)。

**v3.5.43（2026-12-06 09:12 CST 完成，内联 main JS 取舍）**：新增 `tools/test-inline-tradeoff.mjs`，production-like `no-cache + ETag` / immutable JS、390×844、65ms JS/CSS 延迟、9 轮中位，对比 `preload + defer` 外链与 3,749B 内联。首访 external FCP 112ms / LCP 260ms / 可交互 166.7ms，inline FCP 200ms / LCP 200ms / 可交互 99.9ms；**LCP 省 60ms、可交互省 66.8ms，但 FCP 倒退 88ms**。复访两边 main JS transfer 均 0B，HTML 304 约 300B，**内联缓存损失 0ms**——用户原先“每次重下 3.7KB”的前提不成立；只有 HTML 200 时才付 +1,546B gzip（约 5.5ms）。509ms 是 HTML 首包总耗时，不是 3.7KB 传输时间（raw 约 13ms / gzip 约 6ms）。当前 CSP `script-src 'self'` 会直接拦截内联脚本，放开 `'unsafe-inline'` 或改 hash/SRI 门禁的代价大于 60ms，故 **keep**。`INLINE TRADEOFF | first 60ms | repeat 0ms | cache-loss 0ms | breakeven never(304) | verdict keep`。产品版本保持 3.5.34（只加测试工具/文档）。专项报告：[内联 mainJS 取舍](docs/20261206-0912-内联mainJS取舍-v3.5.43-Doubao.md)。

**v3.5.42（2026-12-06 08:37 CST 完成，CSS 非阻塞实测）**：确认 `style.min.css` 已是 `preload + media=print + noscript` 非阻塞；本轮补手机端 critical CSS `.title-cn{font-size:54px;letter-spacing:14px}`，消除切 `all` 时 84→54 跳变。390×844、65ms CSS 延迟、5 次中位：blocking FCP 240ms / LCP 240ms / 可交互 162ms，async FCP 104ms / LCP 184ms / 可交互 99ms；`CSS UNBLOCK | fcp 240ms→104ms | lcp 240ms→184ms | fouc n | save 56ms`。FOUC 修复前 y（84→54，CLS 0.0885），修复后 n（54→54，CLS 0.0101，与 blocking 相同）。新增 `tools/test-css-unblock.mjs` 可复现。产品版本保持 3.5.34（只改 critical CSS/测试脚本）。专项报告：[CSS 非阻塞实测](docs/20261206-0837-CSS非阻塞实测-v3.5.42-Doubao.md)。

**v3.5.41（2026-12-06 08:02 CST 完成，站点可控预算）**：把 509.9ms HTML 首包拆为 `CONTROL BUDGET | fixed 408.7ms | site 65.7ms | client 35.5ms | quick-wins 3 | best-case 426ms`。固定成本是 TCP 0.2 + TLS 199.3 + 边缘 TTFB 扣源站 209.2；站点归因是源站 0.6 + 未压缩正文 65.1（18,314B）；客户端是 DNS 35.5。gzip 已开，HTML 静态估算 5,958B（正文约 21ms）；509.9 的 65.1 是 curl 未压缩口径。3 个快赢：Brotli 约 9ms、全量 CSS 非阻塞 45–65ms 首绘、内联 3.7KB main JS 30–50ms 交互（有缓存取舍）。全做完 HTML 首包约 426ms（DNS 缓存）/462ms（首访）；首屏完整约 2.4–2.5s，不能把 509.9 当整页。产品版本保持 3.5.34（只做预算分析）。专项报告：[站点可控预算](docs/20261206-0802-站点可控预算-v3.5.41-Doubao.md)。

**v3.5.40（2026-12-06 07:24 CST 完成，TLS 成本测量）**：新增 `tools/tls-cost.sh`，固定 TLS 1.3，成对测量 full→resume，输出 `TLS COST | version 1.3 | rtt 2 | chain 3 | resumption y | 2nd-conn 195.8ms | save 0.0ms`。默认协商 `TLS_AES_128_GCM_SHA256` + ECDH P-256 + RSA 2048；客户端默认只带 X25519 key share，触发 HelloRetryRequest，实际 **2-RTT**，full 197.1ms；强制 P-256 后 124.5ms（省约 72.6ms），但这是客户端/边缘控制，不是会话复用。证书链 3 级 3,770B（1,474+1,122+1,174），去掉根证书省 1,174B（约 16ms），由 InstaBox 边缘控制。同 IP 复用 7/7、跨 IP 0/7；0-RTT `Max Early Data: 0` 不支持；TLS 1.3 复用成对中位收益 **0.0ms**。TLS 1.2 resume 可省 67.3ms，但不建议降级。产品版本保持 3.5.34（只加诊断脚本）。专项报告：[TLS 成本测量](docs/20261206-0724-TLS成本测量-v3.5.40-Doubao.md)。

**v3.5.39（2026-12-06 06:38 CST 完成，边缘基线复测）**：新增 `tools/edge-baseline.sh`，对同一 `/` 同时测公网边缘、箱内 `127.0.0.1:8090`、容器 nginx 80、Node `/api/health`，记录状态码、DNS/TCP/TLS/TTFB/total、字节数，并用 `cmp` 校验公网/源站正文一致。6 次快采（50s 间隔）中位：`EDGE BASELINE | edge 509.9ms | origin 0.6ms | delta 509.3ms | samples 6 | verdict normal`；edge TTFB 209.8ms（基线 209ms，+0.4%）、TLS 199.3ms、DNS 35.5ms、origin 0.6ms、nginx 0.2ms、upstream 0.5ms、正文 18,314B、状态 200/200、body_match 6/6。结论：209ms 是 TLS 后 TTFB 不是 total；483ms 落在 464.6–523.7ms 常态区间，未发现节点退化。小时级 cron 已安装（每小时 `--once`）。产品版本保持 3.5.34（只加诊断脚本）。专项报告：[边缘基线复测](docs/20261206-0638-边缘基线复测-v3.5.39-Doubao.md)。

**v3.5.38（2026-12-06 00:55 CST 完成，静态缓存头与预连接）**：静态 JS/CSS/图片保持 `Cache-Control: public, max-age=31536000, immutable`；HTML 从 `no-store` 改为 `no-cache` + ETag，二次访问走 304（浏览器导航实测 `383ms -> 363ms`，正文传输 `6,229B -> 300B`）；`/VERSION` 也改为 `no-cache`；nginx 显式 `etag on`、`keepalive_timeout 65s`，HTTP/1.1 实测 `Connection: keep-alive`；首页加自身域名 `preconnect` + `dns-prefetch`。箱内直连 200→304：`0.27ms → 0.27ms`、正文 `18,063B -> 0B`，耗时差异不可测，省的是正文。产品版本保持 `3.5.34`（只改响应头与首页提示）。

**v3.5.37（2026-12-06 00:35 CST 完成，线上延迟拆解）**：新增 `tools/online-latency.sh`，对 `/VERSION`、`/`、主 JS、CSS、`/api/health` 各采样 3 次，拆 DNS/TCP/TLS/TTFB/total，并用 `127.0.0.1:8090` 同服务对照。箱内实测：DNS `17.6ms`、TCP `0.2ms`、TLS `187.9ms`、TTFB `205.4ms`、total `444.9ms`、local `0.6ms`；localhost 5 项均 `0.5–1.3ms`，说明应用本身不慢，瓶颈在公网边缘路径（TLS+TTFB 占约 88%），不是盒子 CPU/应用。产品版本保持 `3.5.34`（仅诊断工具）。

**v3.5.36（2026-12-06 00:15 CST 完成，线上健康巡检）**：新增 `tools/online-health.sh`，检查公网 `/VERSION`、`/`、主 JS、CSS、`/api/health` 五项；逐项输出状态码、耗时、字节数，任一非 200、空响应或超时 exit 1；末行 `ONLINE HEALTH | version <v> | checks <n>/5 | p95 <ms> | fail <n>`。实测线上 `5/5`，p95 `1697ms`；把 URL 改成不存在路径后 `0/5`、exit 1。产品版本保持 `3.5.34`（仅巡检工具）。

**v3.5.35（2026-12-05 23:55 CST 完成，部署冷却守卫）**：`tools/box_cron_deploy.sh` 部署前探测公网 `/VERSION`，识别 HTTP 409 或 `machine_cooldown/retryAfter` 后只写 `COOLDOWN until <ts>`，本轮 exit 0 跳过，不重试、不告警、不回滚、不写 `failed.sha`；selfcheck 首页/主 JS/CSS 与运行巡检命中 409 也走同一出口，避免冷却被误判成新版本故障。curl 预检超时仍 exit 1，不伪装成冷却。新增 `tools/test_cooldown_guard.sh` 三例（409 跳过 / 正常部署 / 超时失败），输出 `COOLDOWN GUARD | 409 skip ok | normal ok | timeout ok`；专项报告：[部署冷却守卫](docs/20261205-2355-部署冷却守卫-v3.5.35-Doubao.md)。产品版本保持 `3.5.34`（仅部署工具改动）。

**v3.5.34（2026-12-05 20:40 CST 完成，selfcheck 自动回滚）**：`tools/box_cron_deploy.sh` 的 selfcheck 非 OK（业务失败或超时）时自动回滚到部署前提交：`git reset` → 同步站点与账号 → 重启账号容器 → 再跑 selfcheck。输出 `AUTO ROLLBACK START | from <v> to <prev>`；成功 `AUTO ROLLBACK OK | selfcheck 5/5` 且 `result=ROLLED_BACK`；失败 `AUTO ROLLBACK FAIL | <item>` 且 `result=FAIL` 并保留现场日志。坏提交写入 `failed.sha`，避免 cron 重复部署。测试情形 23（主 JS 始终 404）验证回滚失败；情形 24（仅新版本 404）验证自动滚回上一版本；情形 19 验证超时也进入回滚。`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.34-39e50aa9`。提交 `b7d9b22`，盒子 cron 于 2026-12-05 12:48:16 UTC 部署上线，`SELFCHECK 5/5 OK`、`result OK`，`/VERSION=3.5.34`；首次部署运行时仍是 3.5.33 旧安装脚本，部署末尾自更新后新脚本生效；13:18:20 UTC 同版本重推 `36f10d6` 由新脚本部署，`SELFCHECK 5/5 OK`、无回滚，脚本 SHA-256 部署前后一致（`917be434...`）。专项报告：[selfcheck 自动回滚](docs/20261205-2040-selfcheck自动回滚-v3.5.34-Doubao.md)、[当前开发进度](docs/20261205-2040-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-2040-下一步待实现-Doubao.md)。

**v3.5.33（2026-12-05 20:04 CST 完成，selfcheck 业务可用性）**：`selfcheck` 从 HTTP/版本 2 项扩为 5 项：首页 `id="game"` 根节点、主 JS 200 且解码后 >2KB、主 JS/CSS `content-type` 正确；成功输出 `SELFCHECK 5/5 OK`，任一失败输出 `SELFCHECK FAIL at <item>` 并置 `selfcheck=FAIL`、`result=FAIL`。主 JS 路径从首页解析，大小按解码文件计算，避免压缩字节误判。测试场景 23 用主 JS 404 验证 `SELFCHECK FAIL at main-js` 与 `result FAIL`；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.33-7621ba0c`。专项报告：[SELFCHECK 业务可用性](docs/20261205-2004-SELFCHECK业务可用性-v3.5.33-Doubao.md)、[当前开发进度](docs/20261205-2004-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-2004-下一步待实现-Doubao.md)。

**v3.5.32（2026-12-05 19:30 CST 完成，探针冷热校正与绝对门槛）**：`tools/box-probe.sh --once` 改为预热 2 次丢弃 + 连测 3 次取中位，并输出 3 个样本；`tools/box_cron_deploy.sh` 的 SUMMARY 改为 `PROBE: before <中位>ms (<s1>/<s2>/<s3>) / after ... / delta ...`；相对门槛 `after > before×1.5` 保留为 `WARN: TTFB 劣化`，新增绝对门槛 `after > 800ms` 的 `WARN: TTFB 过高`，两条独立并存。测试场景 21 验证相对告警 `100→300ms/+200%`，场景 22 验证绝对告警 `100→1000ms/+900%`；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.32-448ca213`。专项报告：[部署探针冷热校正](docs/20261205-1930-部署探针冷热校正-v3.5.32-Doubao.md)、[当前开发进度](docs/20261205-1930-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-1930-下一步待实现-Doubao.md)。

**v3.5.31（2026-12-05 18:57 CST 完成，部署前后 TTFB 探针）**：`tools/box-probe.sh` 新增 `--once`，只测首页 TTFB 与 `/VERSION`；`tools/box_cron_deploy.sh` 在部署前（`git reset` 后、备份/同步前）和部署后（`selfcheck` 后）各跑一次，`DEPLOY SUMMARY` 追加 `PROBE: before <ms>ms / after <ms>ms / delta <±%>`；`after > before×1.5` 时打印 `WARN: TTFB 劣化`，探针失败只显示 `N/A`、不阻断部署。测试夹具用同步后延迟实测 `100.0ms→300.0ms / +200.0%` 触发 WARN；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.31-8650e767`。专项报告：[部署前后 TTFB 探针](docs/20261205-1857-部署前后TTFB探针-v3.5.31-Doubao.md)、[当前开发进度](docs/20261205-1857-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-1857-下一步待实现-Doubao.md)。

**v3.5.30（2026-12-05 18:36 CST 完成，STATS 接入 LASTFAIL）**：`--deploy-history [N]` 的 `DEPLOY STATS` 末尾追加最近失败现场，格式 `LASTFAIL: logs/deploy-fail-YYYYMMDD-HHMM.log (N lines)`；无现场输出 `LASTFAIL: none`。连续失败 ≥3 时，`ALERT` 行后紧跟同一 `LASTFAIL` 行；汇总顺序改为先落当前现场、再判断连续失败。测试新增 STATS none 与告警后 LASTFAIL 断言；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.30-d3d6a6be`。专项报告：[STATS 接入 LASTFAIL](docs/20261205-1836-STATS接入LASTFAIL-v3.5.30-Doubao.md)、[当前开发进度](docs/20261205-1836-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-1836-下一步待实现-Doubao.md)。

**v3.5.29（2026-12-05 18:09 CST 完成，失败现场保留）**：`tools/box_cron_deploy.sh` 在 result 为 FAIL/TIMEOUT 时，把本次运行日志尾部 40 行写入 `logs/deploy-fail-<分钟>.log`；文件名精确到分钟，同一分钟只保留一份，最多保留最近 20 份，超限按修改时间清理旧文件。测试新增 TIMEOUT 场景：`deploy-fail-20261205-1808.log` 共 21 行，保留上限实测 20 份；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6。专项报告：[部署失败现场保留](docs/20261205-1809-部署失败现场保留-v3.5.29-Doubao.md)、[当前开发进度](docs/20261205-1809-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-1809-下一步待实现-Doubao.md)。

**v3.5.28（2026-12-05 17:56 CST 完成，部署历史趋势入口）**：`tools/box_cron_deploy.sh` 新增 `--deploy-history [N]`，默认输出最近 10 条部署历史，并在末尾追加 `DEPLOY STATS: total/ok/fail/timeout/skip/last`；历史文件缺失或为空按 0 条处理、返回 0，不写文件。新增测试断言；`npm test` 87/87、`test:syntax` 1/1、`test_verify_release.sh` 6/6，构建指纹 `3.5.28-7611d74d`。专项报告：[部署历史趋势入口](docs/20261205-1756-部署历史趋势入口-v3.5.28-Doubao.md)、[当前开发进度](docs/20261205-1756-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-1756-下一步待实现-Doubao.md)。

**v3.5.15（2026-12-05 14:03 CST 上线，部署重启门禁实测）**：冷却结束后只读核验线上恢复：`/VERSION` 与 `/api/health` 均 HTTP 200，`database=ok`；确认盒子 `/root/sakura-deploy.sh` 已于 `05:54:13Z` 自更新含观测行，`06:03:03Z` 首次产生真实行 `should-restart: restart (32b373e→40b1dee)`，`tools/box-log-check.sh` 判定观测行有、`restart`、短 SHA 合法；`06:03:04Z` 部署成功 `32b373e→40b1dee v3.5.15`，发版自检核心 20/20（INP/首样本/CDN 三项非核心因盒内无 `node` 未跑通，不阻断）。`npm test` 87/87、`test:syntax` 1/1。版本 **3.5.15**，构建指纹 **`3.5.15-0ec3fde8`**，线上 `/VERSION` 与 `/api/health` 均为 3.5.15。
**v3.5.14（2026-12-05 01:46 CST 本地完成，标题页提前显示）**：收回 v3.5.13 的取舍——标题页不再等 `load + 900ms`，`boot-title.js` 在主包执行后立即解除 `booting`、显示静态标题；`title.bundle` 改用 `requestIdleCallback({timeout:1500})` 预热（不支持时 `setTimeout(200)`）；首次点击仍走“未就绪先加载再执行”。实现时发现标题壳的 `pointerdown -> ensureGame()` 会在 pointerdown/pointerup 之间激活完整 CSS，把标题页从 84px 切到 54px、菜单上移 81.5px，导致 click 目标从按钮变成 `.title-menu`、动作静默丢失；已删除该预取，完整引擎只在 click 动作里加载。三次 4× CPU 首屏 **82/49/46ms**（全部 <150ms），interactive **483/424/414ms**（全部 <1000ms）；`npm test` 87/87、`test:e2e` 7/7、`test:settings` 11/11、`test:perf-budget` 1/1（interactive 404ms、heap 5.2MB）。冷启动点击验收：标题 142ms 可见，224ms 点「开始新游戏」，494ms 进 `prologue_1`；刷新后 150ms 点「继续游戏」，255ms 恢复存档；九宫格/设置/读档均正常，0 报错。版本 **3.5.14**，构建指纹 **`3.5.14-0ff45e20`**，**已由盒子 cron 部署；部署自检已在盒子实跑（核心 20/20，3 项非核心受限），已知限制与 cron 行为偏差见 [docs/部署待办-3.5.10到3.5.14.md](docs/部署待办-3.5.10到3.5.14.md)（文首已加醒目标注）**。专项报告：[标题页提前显示与 pointerdown 抢跑修复](docs/20261205-0146-标题页提前显示与pointerdown抢跑修复-Doubao.md)、[当前开发进度](docs/20261205-0146-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-0146-下一步待实现-Doubao.md)。

**v3.5.13（2026-12-05 01:08 CST 本地完成，首屏压缩点 #2 run1）**：只攻 run1 长尾——新增 `js/boot-title.js` 首屏引导（按钮绑定、`window.Engine` 占位、首屏后预热），`saves-title + engine-title` 移入 `title.bundle`，完整 `engine` 移入 `engine.bundle`；`body.booting` 首帧隐藏 `#game/#title-screen`，首帧只布局 boot 屏（dirtyObjects 42→10），标题页/完整 CSS 都推到首屏窗口之后；标题、继续、9 个入口行为不变。main raw **8,138B→3,572B**、br **2,767B→约1.28KB（-95.3% vs 3.5.12 的 29,396B）**；3 次 4× CPU 首屏 **125/100/112ms，三次全部 <150ms**（run1 余量 25ms；run1 Layout 100.8ms 在 boot 屏次长任务，首任务 parse 0，EvaluateScript 61.8ms）。`npm test` 87/87、`npm run test:e2e` 7/7、`npm run test:settings` 11/11、`npm run test:perf-budget` 1/1（interactive 1708ms、heap 5.5MB）。版本 **3.5.13**，构建指纹 **`3.5.13-4bfcbcf7`**，**只本地验证、未部署**，线上仍 3.5.10。专项报告：[首屏压缩点 #2 run1 标题壳拆分](docs/20261205-0108-首屏压缩点2-run1标题壳拆分-Doubao.md)、[当前开发进度](docs/20261205-0108-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-0108-下一步待实现-Doubao.md)。

**v3.5.12（2026-12-05 00:33 CST 本地完成，首屏压缩点 #2）**：只拆启动脚本——新增 `js/saves-title.js` 标题门面（设置/flags/快存/自动存档/结局判断/未读邮件数），完整 `js/saves.js`、`js/lifecycle.js`、`js/media-cache.js` 移入 `post.bundle.js`，加载后 `Object.assign` 增强同一个 `window.Saves`；`js/engine.js` 改读门面。main bundle br **37,535B→29,396B（-21.7%）**，首任务解析等待 **61.6→52.1ms（run1）**，run2/run3 未检出；3 次最长首屏 **221.0/139.0/120.0ms**，**run2/run3 <150ms，run1 超 71.0ms，三次未全部达标**。`npm test` 87/87、`npm run test:e2e` 7/7；标题/继续/9 个入口真实可见。版本 **3.5.12**，构建指纹 **`3.5.12-5781ce00`**，**未部署**，线上仍 3.5.10。专项报告：[首屏压缩点 #2](docs/20261205-0033-首屏压缩点2-启动脚本拆分-Doubao.md)、[当前开发进度](docs/20261205-0033-当前开发进度-Doubao.md)、[下一步待实现](docs/20261205-0033-下一步待实现-Doubao.md)。

**v3.5.11（2026-12-04 22:07 CST 完成，首屏压缩点 #1）**：只压标题页首帧布局/样式——critical CSS 补 `.hidden`、未显示顶栏、基础布局与 390px 标题 mobile 规则；`body.title-mode` 隐藏标题页背后的游戏态背景/立绘/线索/日程/心条；通用菜单浮层移入 `text/html` 数据块，首次打开才克隆；标题粒子延后到 `markInteractive` 后 idle 启动。首帧布局对象 **125→42（-66.4%）**，`LocalFrameView::performLayout` 基线 **142.1ms→98.7/97.7/79.4ms**；但 3 次最长首屏任务为 **223.0/156.0/206.0ms**，**三次均未达到 <150ms**，最差差 73.0ms（最接近的 run2 差 6.0ms）。剩余差距来自首任务内启动脚本解析等待/执行，属压缩点 #2，本轮按要求未动。`npm test` 87/87、`npm run test:e2e` 7/7；版本 **3.5.11**，构建指纹 **`3.5.11-0c86466f`**，**未部署**，线上仍 3.5.10。专项报告：[首屏压缩点 #1](docs/20261204-2207-首屏压缩点1-criticalCSS与装饰延后-Doubao.md)、[当前开发进度](docs/20261204-2207-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-2207-下一步待实现-Doubao.md)。

**v3.5.10（2026-12-04 15:07 CST 完成，BGM 关闭不再创建 audio 缓存）**：只改 `js/engine.js` 的 `stopBgm()`——不再用 `Object.values(ensureBgmTracks())` 无条件遍历，改为 `if (bgmTracks)` 时才遍历释放；BGM 关闭时不再创建 5 个 audio，BGM 开启时的播放、切歌、返回标题停止行为不变。版本 **3.5.10**，构建指纹 **`3.5.10-10d411a1`**。390×844、4× CPU 的 30s A/B：BGM 关闭 `audioCreated` **5→0**；总 detached 由 **+31** 降到 **+20~+22**（不是 +27；该口径下 5 个 audio 实际贡献约 9~11 个计数，剩余约 20 个是 about/CG 浮层残留）；BGM 开启对照仍 5 个 audio、**+30**，与 3.5.9 的 +31/+32 在周期波动内一致。`npm test` **87/87**（新增 `stopBgm` 契约）、`test:soak-gate` **7/7**、`test:e2e` **7/7**。**本地 10 分钟长稳（15:45，21 样本 / 74 周期，BGM 默认开启）PASS**：listener `+0.000/周期`、observer `0`、heap 稳态 `+0.029 MB/min`、detached 稳态 `+0.024 节点/min`；30s/600s 快照 detached 根 7→6（5 个 BGM audio + boot，Text 消失），无新增 about/CG/Worker 根。代码提交 `d5e57f2`；**线上已由盒子 cron 于 15:51:04 自动部署 `ca79549`，站点为 3.5.10**。线上 2 分钟冒烟 PASS：390×844、4× CPU、BGM 默认开启，5 个 BGM audio、pageerror 0，离线 SW 接管正常；报告 [3.5.10 上线核账与 2 分钟冒烟](docs/20261204-1652-3.5.10上线核账与2分钟冒烟-Doubao.md)。**线上 10 分钟长稳（390×844、4× CPU、BGM 默认开启，21 样本 / 78 周期）PASS**：listener `+0.000/周期`（32→32）、observer `0`、heap 稳态 `+0.023 MB/min`、detached 稳态 `-0.14 节点/min`；报告 [3.5.10 线上 10 分钟长稳](docs/20261204-1725-3.5.10线上10分钟长稳-Doubao.md)。专项报告：[v3.5.10 stopBgm 不再创建 audio](docs/20261204-1507-stopBgm不再创建audio-v3.5.10-Doubao.md)、[3.5.10 本地 10 分钟 soak](docs/20261204-1548-3.5.10本地10分钟soak-Doubao.md)、[当前开发进度](docs/20261204-1507-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-1507-下一步待实现-Doubao.md)。

**v3.5.9（2026-12-04 12:45 CST 完成，关于页 toggle 委托生命周期收口）**：只改 `js/ui/about-route.js` 与 `js/engine.js` 的 about dispose 调用——`bindChangelog` 不再用 `WeakSet` 让 `#overlay-body` 的 `toggle` 捕获委托常驻到页面结束，改为 `changelogBinding = { body, handler }` 随「关于」挂载绑定，`SakuraAbout.dispose()` 在关闭/切走时显式 `removeEventListener`；`mountGeneration` 保证关闭后异步 `fill` 不会把监听挂回去。先试 `AbortController`，但诊断器只包装 `addEventListener/removeEventListener`，原生 abort 不记账，5 周期会假涨到 23，故最终用显式 remove。390×844、4× CPU 连开 5 次「关于」：本地与线上 `after-about` 持久 listener 均为 **19/19/19/19/19**，`bindChangelog` 不再出现在新增列表；C1 `after-game` 的 20 是首次教学 `showTutorial`，C2 起回 19。折叠/展开：初次 `open=false/rendered=0`；展开 `open=true/rendered=1`、正文 6,482 字符且含 `v3.5.9`；收起、再展开、关闭重开再展开均正常。初测 `npm test` 79/79、e2e 7/7；加门禁后 86/86。线上 `/VERSION`、health、`sw.js=sakura-v3.5.9`、meta、资源指纹 `3.5.9-16a75e2c` 均已核对。代码提交 `7e5676d`。**本地 10 分钟 soak（13:55，21 样本 / 83 周期，390×844、4× CPU）**：heap 稳态 +0.031 MB/min、detached 稳态 -0.01 节点/min、listener 19→19（0/周期）、observer 全 0；仅首轮预热 +1.28 MB/+32 节点，之后无 >0.3 MB 或 >20 节点跳变。明确为本地基线，不与线上 3.5.8 绝对值对比；线上 3.5.9 补跑排在 Instabox 冷却结束（15:32 CST）后。**soak 已加自动门禁**：`tools/soak_gate.mjs` 判定 listener/周期、observer、heap 稳态、detached 稳态，失败 exit 1 并打印规则；`tools/soak_10m.mjs` 采样后自动判定；`npm run test:soak-gate` 7/7，已接入 `.github/workflows/test.yml` 的 server job。**离线 SW 红灯修复（14:34）**：测试 CDN 改写补齐 post/story/about-route，修 Chromium 第 14 步 `post bundle 加载失败`；`test:offline` 1/1、`test:offline:sw` 7/7、`npm test` 86/86；产品代码未动。**0→30s detached 归类（14:54）**：+32 主要是 5 个 BGM audio 及 UA 媒体内部节点，listener/Worker/about/CG 无新增；稳态 -0.011，属一次性暖机，不修。专项报告：[v3.5.9 关于 toggle 生命周期](docs/20261204-1245-v3.5.9-关于toggle生命周期-Doubao.md)、[3.5.9 本地 10 分钟 soak](docs/20261204-1355-3.5.9本地10分钟soak-Doubao.md)、[soak 自动门禁与 CI 接入](docs/20261204-1402-soak自动门禁与CI接入-Doubao.md)、[离线 SW post bundle 修复](docs/20261204-1434-离线SW-post-bundle路径修复-Doubao.md)、[0→30s detached 来源归类](docs/20261204-1454-0-30s-detached来源归类-Doubao.md)、[当前开发进度](docs/20261204-1245-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-1245-下一步待实现-Doubao.md)。

**v3.5.8（2026-12-04 09:29 CST 完成，changelog listener 收口）**：只改 `js/ui/about-route.js`——`bindChangelog` 不再把 `toggle` 绑在会随 `innerHTML` 重建的 `details#about-changelog` 上，改为在稳定的 `#overlay-body` 上做一次捕获委托，`WeakSet` 保证每个 body 只注册一次；懒渲染逻辑不变。5 周期（390×844、4× CPU）：after-about live listener 3.5.7 为 `24/25/27/30/33/36`，3.5.8 为 `24/25/27/29/31/33`；after-game 为 `24/26/29/32/35/38` → `24/26/29/31/33/35`；`bindChangelog` 的 after-about `newL` 从 C3–C5 的 `1/1/1` 变为 `0/0/0`。detached 仍为 `13/43/40/44/45/46` 平台，active observer 全 0。剩余 +2/周期总 listener 是诊断器未模拟 portrait `<img>` 的 `{ once:true }` 自动注销，属于误报。changelog 展开/关闭/重建后二次展开正文 6,374 字符；`npm test` 79/79、e2e 7/7；线上 `/VERSION`、health、`sw.js`、meta 均为 3.5.8，线上 5 周期与本地同值。随后只修 QA 诊断器的 `{ once:true }` 记账（产品零改动、版本仍 3.5.8）：持久 listener 5 周期为 `19/20/20/20/20/20`，C2–C5 新增 0；报告 [诊断器 once 账本修正](docs/20261204-1038-诊断器once账本修正-Doubao.md)。线上 10 分钟 soak（30s 采样、78 周期）：detached 稳态 `53～55`，+0.05 节点/min；persistent listener `19→20` 后持平；active observer 全 0；heap 稳态 +0.030 MB/min，无 >0.3MB 单次跳变；报告 [线上 10 分钟 soak](docs/20261204-1140-3.5.8线上10分钟soak-Doubao.md)。专项报告：[v3.5.8 changelog 监听收口](docs/20261204-0929-v3.5.8-changelog监听收口-Doubao.md)、[当前开发进度](docs/20261204-0929-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-0929-下一步待实现-Doubao.md)。

**v3.5.7（2026-12-04 08:43 CST 完成，CG 图鉴 IntersectionObserver 泄漏修复）**：只修 `renderCGGallery` 主泄漏——`js/ui/panels.js` 增加模块级 `activeCgObserver` 与 `disposeCgGallery()`，`renderCGGallery()` 重开前、`appendBatch()` 发现 grid 脱离文档时、全部加载完时断开；`js/engine.js` 的 `closeOverlay()` 在 `overlayMode==="cg"` 时 dispose。`bindChangelog` 未动，作为对照。5 周期（390×844、4× CPU）：active observer 从 `0/1/1/2/3/4` 降为 `0/0/0/0/0/0`；after-game detached 本地从 `13/182/179/321/460/598` 降到 `13/43/40/45/46/46`、线上为 `13/43/40/44/46/47`；Memory.nodes 本地从 `357/771/726/868/1007/1145` 降到 `357/632/587/592/593/593`、线上为 `357/632/587/591/593/594`；单独 `CG → gallery` 后 detached `.cg-grid` 从 1 个 / 57 节点降为 0 / 0。live listener 前后都是 `24/26/29/32/35/38`，`bindChangelog` 仍 +1/周期。`npm test` 79/79、syntax 1/1、e2e 7/7。专项报告：[v3.5.7 CG 图鉴 observer 泄漏修复](docs/20261204-0843-v3.5.7-CG图鉴observer泄漏修复-Doubao.md)、[当前开发进度](docs/20261204-0843-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-0843-下一步待实现-Doubao.md)。

**v3.5.6（2026-12-04 04:52 CST 完成，core 字体 idle 预载；线上 05:29 复核）**：只改字体调度——`fonts-core.css` 在标题 `load` 后 idle 预载，`fonts-extra.css` slices 仍等首次 `pointerdown`，首次交互兜底与字体文件未动。4× CPU 本地 4 轮（302 条/轮）：p95 50/46/66/67ms（基线 61/76/61/59），区间 max 120/120/128/120ms；标题首帧 8 轮 first Paint 170→156ms、FCP 672→652ms、Commit 合计 123.6→114.1ms，无 >10ms 回退；首次点击字体成本中位 157.7→80.0ms。线上 3 分钟 p95 29ms、全量 max 117ms、区间 max 104ms，3.5.5 线上 p95 31/30/32/29，p95 未回退；本地 p95 50/46/66/67 与线上 29 数值不一致，线上更快，不能逐毫秒对齐。syntax 1/1、e2e 7/7。专项报告：[v3.5.6 core 字体 idle 预载](docs/20261204-0452-v3.5.6-core字体idle预载-Doubao.md)、[当前开发进度](docs/20261204-0452-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-0452-下一步待实现-Doubao.md)。

**v3.5.5（2026-12-04 02:45 CST 完成，标题页粒子降载）**：`cherry_full` 粒子 60→24；`pointerdown` 暂停粒子帧、`pointerup` 延迟 120ms 恢复；樱花每帧只 `save/restore` 一次，逐粒子改 `setTransform` 绝对变换；字体加载未动。线上实测 24 颗/帧、1 次 save/帧，按住 300ms 只多 1 帧。4× CPU 4 轮 INP（1198 条/轮）：p95 31/30/32/29ms，区间 max 128/96/120/120ms，全量 max 101/107/107/94ms，max 标签仍为 `title-screen`。粒子自耗：`save` 32.0→1.7ms，粒子循环 JS 39.4→17.9ms，点击窗口原生绘制/合成 98.3→19.0ms。专项报告：[v3.5.5 粒子降载与 INP](docs/20261204-0245-v3.5.5-粒子降载与INP-Doubao.md)、[当前开发进度](docs/20261204-0245-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-0245-下一步待实现-Doubao.md)。

**v3.5.4（2026-12-04 00:34 CST 本地完成，教程层 INP 修复）**：只改 `tutorial-layer`。去掉全屏浮层的 `layer.focus()`，教程层首挂再让一帧，等 `gotoNode` 首屏布局落地；Esc/Enter/空格/按钮/遮罩五种关闭方式已复验。4× CPU 教程层本体：注入 0.3ms、首绘 29.2ms、绑定 0.1ms；修复前 `focus` 是 96.7–181.4ms 的第一热点。线上 4 轮 INP：p95 34/34/30/33ms，区间 max 136/136/112/120ms；教程层不再是最大项，剩余 136ms 热点为 `title-screen` 空白点击，2 轮未过 120ms。专项报告：[v3.5.4 教程层 INP 修复](docs/20261204-0034-v3.5.4-教程层INP修复-Doubao.md)、[当前开发进度](docs/20261204-0034-当前开发进度-Doubao.md)、[下一步待实现](docs/20261204-0034-下一步待实现-Doubao.md)。

**v3.5.2（2026-12-03 22:45 CST 本地完成，云端守卫修复版）**：**修掉 cloud-guards 的唯一代码根因**——账号模块按需加载，玩家先开局再打开设置注册/登录时 `sakura:saved` 监听尚未挂上，`state.dirty` 读不到标记，自动同步直接 `return`；新增 `localFingerprint()`/`hasUnsyncedLocal()`，登录/注册/启动按本机存档指纹恢复待同步。**未改任何断言**。CI `test` run `47127669763`（commit `d7307e0`）全绿：Node22 `144328426931`、Node24 `144328426974`，cloud 7/7、`npm test` 79/79。
长稳 2MB 负例改为 800×128 数字属性可观测注入：`leakObserved=true`、峰值 5.9MB、增长 1.9MB、pass=false、exit 1。`first-sample` run `47127669537`：62.9/71.3/66.3ms，P95 71.3ms，220ms gate PASS。INP 改为全量交互统计（count/p50/p95/max），4× 4 轮：1198～1384 条/轮，p95 33/31/32/29ms；run3 区间 136ms 超 100ms 门（tutorial-layer），其余 3 轮 pass。线上 3.5.2：`/VERSION=3.5.2`、`gayme@4f742db`、首屏 3 请求 / 58,639B、smoke 3 个 200。
专项报告：[v3.5.2 云端守卫修复与 INP 全量口径](docs/20261203-2245-v3.5.2-云端守卫修复与INP全量口径-Doubao.md)、
[当前开发进度](docs/20261203-2245-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-2245-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.5.1（2026-12-03 21:30 CST 本地完成，门禁收口版）**：**不改玩法，把 CI 红项和长稳真正做成门禁**——
`test.yml` 4 个 checkout 全部 `fetch-depth: 0`，修掉浅克隆找不到 CDN 提交 `69e7900`；`defects.e2e.mjs` 第 7 例先写 `tutorialSeen` 再 `newGame()`，修掉慢 runner 教程层拦截点击；另修引擎头/更新日志 3.5.1、懒加载断言误把 story/post/about/account 运行时注入算成静态外链、SW/预缓存 CDN 指针不一致。全程未 skip 门。
`soak_30m.mjs` 默认阈值收紧为 **heap 峰值 ≤6MB、0min 基线增长 ≤1MB、INP ≤100ms**，新增 `SOAK_LEAK_MB` 2MB 泄漏负例，负例必须非 0；新增 `soak.yml`（`workflow_dispatch` + nightly，不挂 push）。
3.5.1 首屏仍 **3 请求 / 58,393B**，只审计未删 CSS/字体/图片。CI：`test` run `47116037766`、`first-sample` run `47116037777`（commit `4b6a989`）；长稳：heap 峰值 3.5MB、增长 +0.1MB、INP 0ms；INP 4×：0ms（无 >16ms 入样；线上 3.5.0 最大 136ms）。线上仍是 3.5.0。
专项报告：[v3.5.1 CI 复绿与长稳固化](docs/20261203-2130-v3.5.1-CI复绿与长稳固化-Doubao.md)、
[当前开发进度](docs/20261203-2130-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-2130-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.5.0（2026-12-03 19:35 CST 本地完成，工程门禁版）**：**不改运行时，只把门禁真正跑起来**——
新增 GitHub Actions `first-sample` job：`ubuntu-latest` + 4× CPU + 本地 8098，按 **220ms** 门跑 3 次首样本；真实 CI 值 **18.5 / 62.6 / 66.3ms，P95 66.3ms**（GitHub runner 与本地/线上环境不同，不能互相冒充），负例 `FAKE_P95=240` 必须非 0 退出并把 `NEGATIVE_EXIT` 打进日志。`test_verify_release.sh` 用 `GAYME_SKIP_PERF_GATES=1` 跳过离线假站点的性能门，避免 CI 误杀；本地/发版 `verify_release.sh` 仍按 180ms 硬门。新增 `tools/soak_30m.mjs`：30 分钟不刷新页面循环「关于/CG/结局图鉴/新游戏/滚动」，每 5 分钟采 heap 与 INP。3.5.0 只动版本常量/说明与构建指纹，不改玩法；线上保持 3.4.99。
专项报告：[v3.5.0 CI 首样本与长稳](docs/20261203-1935-v3.5.0-CI首样本与长稳-Doubao.md)、
[当前开发进度](docs/20261203-1935-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-1935-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.4.99（2026-12-03 17:51 CST 本地完成，19:17 后已上线）**：**只攻全新浏览器进程首个 JS 样本，不改玩法**——
浮层 UI/SW/小游戏与角色/立绘 SVG/图鉴/关键词元数据拆到 `post.bundle.js`，在 `first-screen-js` 后加载；标题页不再同步 `setScene`/粒子/剧本预取，`hasSceneStyle` 不再对 `cherry_full` 扫全部样式表；`perf-mark.js` 前移到 main 最前，避免 sw-register 进 post 后首屏标记被吞。
全新 profile（每次新 Chromium 进程 + 新 user-data-dir，4× CPU）3 次首样本 **135.4 / 133.3 / 136.9ms，P95 136.9ms**（v3.4.98 约 240.3ms，降约 43%）；分段：下载 11.9ms、解析/编译 85.4ms、engine 顶层 38.1ms、init 10.9ms。`verify_release.sh` 新增 `[FIRST]` 硬门（P95 >180ms 直接 fail），负例 240ms exit 1 已进 `npm test`。
4× CPU INP 三轮：**104 / 120 / 112ms，总最大 120ms**；关于页 104/120/112ms，CG 72/72/64ms。首屏仍 **3 请求 / 约 60.3KB**（HTML 16,457B + main br 36,545B + CSS br 7,312B，≤200KB / ≤3）；`npm test` **79/79**、e2e **7/7**。
专项报告：[v3.4.99 首样本编译专攻](docs/20261203-1751-v3.4.99-首样本编译专攻-Doubao.md)、
[当前开发进度](docs/20261203-1751-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-1751-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.4.98（2026-12-03 16:55 上线，历史）**：**只做 INP 余量与门禁，不改玩法**——
关于页完整渲染改双 rAF，CG 首批降到 4 张并双 rAF 插入；标题/场景 BGM 与环境音延到首帧后，`new-game` 首节点延后一帧；GPU 探测移到 15s 后，账号模块移出 main 按需加载。4× CPU、4G 三轮：**INP 最大 120ms**（120/112/80）、关于页 **120ms**（120/112/80）、CG **72ms**（72/56/64）；首屏 JS 冷启动（预热后新 context）**102.9ms**（102.9/84.0/95.5）。
新增 `verify_release.sh` 的 `[INP]` 硬门：4× CPU 最大值 **>180ms 直接 fail**，核心 20 项计数不变；首屏仍 **3 请求 / 约 91KB**（≤200KB / ≤3）；`verify_release` **20/20**、`npm test` **77/77**、INSTALL-VERIFY **24/24 + 5/5**（模拟器）不回退。
专项报告：[v3.4.98 INP 余量与回归门](docs/20261203-1655-v3.4.98-INP余量与回归门-Doubao.md)、
[当前开发进度](docs/20261203-1655-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-1655-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.4.97（2026-12-03 15:23 上线，历史）**：**只攻 INP，不改玩法**——
`SCRIPT` 剧本对象约 357KB 拆到 `js/story.bundle.js`，main 从 609,819B 降到约 307.8KB；story 在 `load` 后空闲预取，不占首屏。关于页拆成 `js/ui/about-route.js` 路由模块（首帧 shell、完整 HTML idle 展开、load 后预取），CG 图鉴首批 6 张 + 滚动追加；首次点击「关于」不再同步创建 AudioContext / 预取 8 个音效，标题进入游戏的音频初始化也移到 idle。浮层去 `backdrop-filter`、去 `box-shadow`，打开时暂停粒子。
4× CPU、4G 三轮：**INP 最大 200ms**（200/136/144）、关于页 **200ms**（200/96/114）、CG **144ms**（144/136/120）；首屏 **108,259B / 3 请求**（≤200KB/≤3）；线上单次 JS 冷启动 `main-start→first-screen-js` **162.7ms**。`verify_release` **20/20**、`npm test` **77/77**、INSTALL-VERIFY **24/24 + 5/5**（模拟器）、CDS **4/4**、SRI **1/1**。
专项报告：[v3.4.97 INP 专攻与剧本拆包](docs/20261203-1523-v3.4.97-INP专攻与剧本拆包-Doubao.md)、
[当前开发进度](docs/20261203-1523-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-1523-下一步待实现-Doubao.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)。

**v3.4.96（2026-12-03 14:09 上线，历史）**：首屏从 254,558B/4 请求压到线上 **192,605B/3 请求**；critical CSS 2,603B；vendor+app 合并单 `main.bundle.js`；16 张图片 2,648,636B → 455,445B（-82.8%）；4× CPU INP 304–544ms。专项：[v3.4.96 首屏 200KB 与图片 AVIF](docs/20261203-1358-v3.4.96-首屏200KB与图片AVIF-Doubao.md)。

**v3.4.95（2026-12-03 12:57 上线，历史）**：**字体预算与首屏 4 请求**——
首屏 Regular 核心压到 **55,484 B**（234 字形，标题页/启动屏 + 非 CJK 符号）；正文按常用 3500 字拆 7 个分片，单片最大 **118,968 B**、全部 ≤120KB，覆盖 **missing 0**，总 **773,792 B**，首次交互后才插入分片 CSS。Bold **385,360 B** 保留 `font-display: swap`，从 SW 后台预热移除，首屏实测 700 字重 `unloaded`。
为压到 4 请求，`tools/build_bundles.py` 把 3 个 app chunk 合并为单 **455,864 B** app bundle（本地 br 106,524 B；CDN 编码体 131,799 B）。
**首屏 4 请求 / 254,558 B**（HTML 18,529 + vendor 48,146 + app 132,099 + 字体 55,784），比 3.4.94 的 6 请求 / 573,043 B 降 **55.6% 字节**；`verify_release` **20/20**、`npm test` **77/77**、INSTALL-VERIFY **24/24 + 5/5**（模拟器）、CDS 4/4、头检查可控 6/6、SRI 2/2。
**线上 `/VERSION=3.4.95`、health 3.4.95/database ok、`sw.js=sakura-v3.4.95`。**
发布：源码 `6d1190c`、构建 `4523778`、指纹 `3.4.95-caa5afcf`；默认源仍 jsDelivr，不做自动 fallback。
专项报告：[v3.4.95 字体预算与首屏四分请求](docs/20261203-1257-v3.4.95-字体预算与首屏四分请求-Doubao.md)、
[安装验收（模拟器，无真机）](INSTALL-VERIFY.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)、
[当前开发进度](docs/20261203-1257-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-1257-下一步待实现-Doubao.md)。

**v3.4.94（2026-12-03 09:10 上线，历史）**：**PWA 安装能力 + 可访问性 + 4G/堆预算**——
manifest 补 `id`、`display_override`、192 maskable 与 3 条 shortcuts（`start_url` / `standalone` / `scope` 为审计保留项）；新增 180 iOS 图标与 24 张启动图（竖/横各 12），shortcut 启动只接受 `new/continue/load` 并清 query；SW 对带 `?action=` 的导航用 `ignoreSearch` 命中缓存 index。
17 条玩法路由补齐 Tab 入口与顺序，塔罗牌堆补键盘入口；通用浮层、GameKit 层、旧小游戏、CG 查看器全部支持 Esc，关闭后焦点回触发元素；8 个交互组件补 role/aria；正文最低对比度 **5.01:1**；`prefers-reduced-motion` 全页关闭动画且不阻断流程。
**安装 6/6、a11y 30/30（17 路由 + 13 通用）、Lighthouse a11y 100（桌面+移动）、Lighthouse PWA 100（桌面+移动）**；4G 首屏 **2587ms**、JS heap **5.0MB**（CDN 构建）；离线 **4/4**、SW 更新 **3/3**、17 路由 **17/17**、SRI **4/4**、CSP 负例 **2/2**；`npm test` **77/77**、19 组回归 **19/19**。
**线上 `/VERSION=3.4.94`、health 3.4.94/database ok、`sw.js=sakura-v3.4.94`、`verify_release` 20/20、CDS 4/4、CDN 探测 18/18；首屏实测 6 个请求 / 573,043 B（4G 冷缓存，含字体）。**
发布：源码 `8e8e2e1`、构建 `8a7e1be`、指纹 `3.4.94-a4bf7ec5`；默认源仍 jsDelivr，不做自动 fallback。
专项报告：[v3.4.94 PWA 安装与可访问性](docs/20261203-0730-v3.4.94-PWA安装与可访问性-Doubao.md)、
[安装验收（模拟器，无真机）](INSTALL-VERIFY.md)、[首屏预算清单](FIRST-SCREEN-BUDGET.md)、
[当前开发进度](docs/20261203-0730-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0730-下一步待实现-Doubao.md)。

**v3.4.93（2026-12-03 05:15 上线，历史）**：**离线与 SW 更新收口**——
新 SW 安装后停在 `waiting`，页面提示目标版本；点「刷新」先发 `SKIP_WAITING`，收到 `controllerchange` 才刷新，5 秒兜底；首次安装不误报。`activate` 删除旧 `sakura-v*` 核心仓、保留 `sakura-media`；静态资源 404/410/5xx 按路径 `ignoreSearch` 回退，导航 5xx/断网回退 index，连 index 都没有时返回可见离线页（不再白屏）；CDN 构建的 4 个跨源 bundle 由 SW 从 Cache Storage 回放（只放行 `PRECACHE` 里真实路径）；`/api/` 与媒体仍不拦截。
17 条玩法路由覆盖 8 个动态 chunk，SRI 4/4（8 标签）不变；动态 `import()` 按规范不受 SRI 保护，靠 CSP `script-src 'self'` 同源约束。懒加载器新增 `securitypolicyviolation` 记录，被 CSP 拦的 chunk 必须 reject 并提示具体指令（实测 `script-src-elem`）。
**离线 4/4、SW 更新 3/3、17 路由 17/17、SRI 4/4、CSP 负例 2/2**；`npm test` **77/77**、19 组回归 **19/19**、`verify_release` **20/20**、CDS 4/4、jsDelivr 探测 **18/18**（TTFB 中位 807.2ms）；线上真实断网 8 个 CDN 响应来自 SW、console error 0；`/VERSION=3.4.93`、health 3.4.93/database ok、`sw.js=sakura-v3.4.93`。
发布：源码 `0acb3f1`、构建 `13e0a56`、指纹 `3.4.93-8db33b71`；默认源仍 jsDelivr，不做自动 fallback。
专项报告：[v3.4.93 离线与 SW 更新](docs/20261203-0515-v3.4.93-离线与SW更新-Doubao.md)、
[当前开发进度](docs/20261203-0515-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0515-下一步待实现-Doubao.md)。

**v3.4.92（2026-12-03 04:56 上线，历史）**：**页面内 CSP 与 SRI 收口**——
meta CSP 固定 12 条指令，`default-src` / `script-src` / `style-src` / `img-src` / `connect-src` / `font-src` 六条核心指令齐全，`script-src` 只放行本站与 jsDelivr；`frame-ancestors` 不能写进 meta，继续由 nginx 响应头承担，`verify_release` 单独核对。
4 个唯一外链 JS（vendor + 3 chunk）全部注入 sha384 SRI 与 `crossorigin="anonymous"`，8 个标签（4 preload + 4 script）；没有外链 CSS，所以 CSS 覆盖为 0，不是漏配。`tools/gen_sri.mjs` 落盘 `integrity.json`，构建和指纹流程都会重算；资源改了不重算，`check_headers` 以 `hash-mismatch` / `integrity-json-stale` 失败。
门禁负例 15 → **18**：SRI 缺失、SRI 篡改、CSP 缺指令都必须 `exit 1`；`--warn-only` 仍不阻断正常发布。
**SRI 覆盖 4、CSP 指令 12、负例 18**；`npm test` **77/77**、17 组回归 **17/17**、`verify_release` **20/20**、CDS 发布 4/4、部署 3/3、jsDelivr 探测 18/18（TTFB 中位 805.9ms）；`/VERSION=3.4.92`、health 3.4.92/database ok、`sw.js=sakura-v3.4.92`。
发布：资产 `4f54eac`、构建 `3e4ba81`、指纹 `3.4.92-841ef24e`；默认源仍 jsDelivr，不做自动 fallback。线上 Chromium 4 个 script 均有 integrity+crossorigin，console error 0。
专项报告：[v3.4.92 页面内 CSP 与 SRI 收口](docs/20261203-0456-v3.4.92-页面内CSP与SRI收口-Doubao.md)、
[当前开发进度](docs/20261203-0456-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0456-下一步待实现-Doubao.md)。

**v3.4.91（2026-12-03 04:06 上线，历史）**：**缓存头可控性收口，7 项全归平台限制**——
Pages 加 `_headers`（`gh-pages` `b7dcd3e`）并实测：GitHub Pages 不读取，`/` 仍 `max-age=600`、无 CSP/XCTO/Referrer-Policy，JS/CSS 404；`_headers` 文件加 `.nojekyll` 后才 200，只是静态文件可取。
jsDelivr 17 个查询参数/端点变体逐项实测，`cache-control`/CSP/immutable 均不变；HTML 301→raw 的 CSP 是 raw 的，不算 jsDelivr 修复。
新增 `check_headers.mjs`：可控 6/6（主站 5 + Pages 声明文件 1），平台 7 项缺失只 warn，`--warn-only` 接 `verify_release`，不阻断发布；门禁负例 **15/15**。
**可控头新增修复 0、平台限制 7、负例 15**；`npm test` **77/77**、17 组回归 **17/17**、`verify_release` **20/20**、CDS 发布 4/4、部署 3/3；`/VERSION=3.4.91`、health 3.4.91/database ok、`sw.js=sakura-v3.4.91`。
发布：资产 `e061199`、构建 `5685e22`、指纹 `3.4.91-df1a92b6`；默认源仍 jsDelivr，不做自动 fallback。中间首次冷 CDN 下 3.4.70 旧档超时 1 次，预热后复跑 77/77。
专项报告：[v3.4.91 缓存头可控性收口](docs/20261203-0406-v3.4.91-缓存头可控性收口-Doubao.md)、
[当前开发进度](docs/20261203-0406-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0406-下一步待实现-Doubao.md)。

**v3.4.90（2026-12-03 03:09 上线）**：**跨浏览器同条件对照 + 缓存头审计**——
`cold-connection.mjs` 接 Chromium/Firefox/WebKit，记录 `pageerror` 与失败资源，主动取消单独归类；新增 `cross-browser-cold.mjs`，三家各 5 次 story，缺一家直接失败，不允许 Chromium 代替。
VM 实测（`--throttle=none`，与 3.4.89 的 4G 不可直接比较）：Chromium P95 **1639ms**、Firefox **1389ms**、WebKit **1787ms**；三家 `pageerror=0`，Firefox 5 条 BGM `NS_ERROR_PARSED_DATA_CACHED` 原样记录。
新增 `audit_cache_headers.mjs`：jsDelivr 与 Pages 六项资源审计，只报告差异、不改默认源；本轮缺失 **7** 项（jsDelivr HTML no-cache/CSP、JS/CSS immutable、Pages HTML no-cache/CSP/XCTO），Pages JS/CSS 404 单列 2 项；缺头只告警、不阻断发布。
探测 **18/18、失败 0、降级 0、TTFB 中位 809.0ms**；7 天趋势 11-27～12-03，6 天“无归档”。
门禁负例补到 **13 项**（跨浏览器缺一家必须失败；缓存头缺失必须告警）；静态 24/24、`npm test` **77/77**、17 组回归 **17/17**、`verify_release` **20/20**、CDS 发布 4/4、部署 3/3；`/VERSION=3.4.90`、health 3.4.90/database ok、`sw.js=sakura-v3.4.90`。
发布：资产 `7ad3d5d`、构建 `3cd7849`、指纹 `3.4.90-1fdaa672`；默认源仍 jsDelivr，不做自动 fallback。中间 `703f76a` 因更新日志缺 v3.4.90 被弃用，最终只取 `7ad3d5d`。
专项报告：[v3.4.90 跨浏览器与缓存头审计](docs/20261203-0309-v3.4.90-跨浏览器与缓存头审计-Doubao.md)、
[当前开发进度](docs/20261203-0309-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0309-下一步待实现-Doubao.md)。

**v3.4.89（2026-12-03 02:34 上线）**：**story 首图与趋势门禁做实**——
`cold-connection.mjs` 新增 `--flow=story`：点新游戏后推进到首张 CG/立绘，单独记 `story-first-image`；首图挂到 DOM 即停止点对话、等真正加载，找不到图直接 `STORY_FLOW_NO_IMAGE`，不用假图。
标题页 `first-image` 与剧情 `first-image` 均为 `null`，剧情图只写 `story-first-image`。
同版本固定 commit `c6c697b`：VM 5 次 story **P50 2710 / P95 3377ms**，Mac 5 次 **P50 2190 / P95 2223ms**，10 次合并 **P50 2340.4 / P95 3234.6ms**；**2 组出口、2 个 IP**，单点不判 CDN。
探测 `cdn-probe-20261203.json` **18/18、失败 0、降级 0、TTFB 中位 807.5ms**；7 天趋势覆盖 11-27～12-03，缺 6 天写“无归档”，不补造。
门禁负例补到 **11 项**（发布 4 + 部署 3 + 告警干跑 2 + story 无首图 + 趋势缺日期）；17 组回归 **17/17**、`npm test` **77/77**、`verify_release` **20/20**、CDS 发布 4/4、部署 3/3；`/VERSION=3.4.89`、health 3.4.89/database ok、`sw.js=sakura-v3.4.89`。
不改默认源、不做自动 fallback。
专项报告：[v3.4.89 story 首图与趋势门禁](docs/20261203-0234-v3.4.89-story首图与趋势门禁-Doubao.md)、
[当前开发进度](docs/20261203-0234-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0234-下一步待实现-Doubao.md)。

**v3.4.88（2026-12-03 01:57 上线）**：**冷启分布化 + 首屏分段**——
把临时 macOS 脚本入库为 `tools/cold-connection.mjs`（`--url/--runs/--label`，记录 remoteIP、最慢资源、age/x-cache、分段 TTFB 与 P50/P95）；app 内加 `boot/dcl/first-screen-js/first-image/interactive` mark。
本地 20 次首屏 **P50 4411ms / P95 4434ms**（mark P95：dcl 3641 / 首屏 JS 4330 / 可交互 4340；标题页无 `<img>`，first-image 为 null）。
出口对照 **2 组环境、2 个独立出口 IP**：VM 冷边缘 P95 **4676ms**、VM 复测 **6112ms**；Mac 直连 **2427ms**；同一 35.80.114.145 边缘下 Mac 明显快于 VM，定位为 VM 出口链路，不是 CDN。
探测按日归档 `cdn-probe-YYYYMMDD.json`、保留 **7 天**，并出 7 天趋势；最终 **18/18、失败 0、降级 0、TTFB 中位 809.1ms**（保留验证轮曾 17/18，已复测）。
门禁负例由 7 项补到 **9 项**（发布 4 + 部署 3 + 告警干跑 2）；17 组回归 **17/17**、`npm test` **77/77**、`verify_release` **20/20**、CDS 发布 4/4、部署 3/3；`/VERSION=3.4.88`、health 3.4.88/database ok、`sw.js=sakura-v3.4.88`。
不改默认源、不做自动 fallback。
专项报告：[v3.4.88 冷启分布与首屏分段](docs/20261203-0157-v3.4.88-冷启分布与首屏分段-Doubao.md)、
[当前开发进度](docs/20261203-0157-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0157-下一步待实现-Doubao.md)。

**v3.4.87（2026-12-03 01:00 上线）**：**冷启回退归因 + CDN 门禁负例**——
v3.4.86 默认源 P95 回退（8554 / 11332 / 12685ms）已定位为 **VM 本地出口/链路抖动**：边缘 `age=3209s`、`x-cache=MISS, HIT`，本机直连 P95 **3039ms**，VM 复测 P95 **4721 / 7018ms**，不是 jsDelivr 边缘冷缓存。
`check_cdn_release.py` 补 tag / chunk 改但 commit 不变 / commit 不存在 / 正常通过 4 类；`check_deploy_cds.sh` 补缺 chunk0 / commit 不一致 / manifest 无 commit 3 类，共 **7/7 负例**嵌入 `npm test`，总数仍 **77**。
`probe_cdn.py` 改 8s 超时，HEAD 失败降级 GET，结果保留 7 天；最终一轮 **18/18 可达、失败 0、降级 0**（前一轮降级 1 次），TTFB 中位 964.8ms。
17 组回归 **17/17**、`npm test` **77/77**、`verify_release` 核心 **20/20**、线上 CDS **3/3**；
`/VERSION=3.4.87`、health 3.4.87/database ok、`sw.js=sakura-v3.4.87`。
冷启 P50 **5074ms** / P95 **7018ms**，仍未达 5.2s；不改默认源、不做自动 fallback。
专项报告：[v3.4.87 冷启归因与 CDN 负例](docs/20261203-0105-v3.4.87-冷启归因与CDN负例-Doubao.md)、
[当前开发进度](docs/20261203-0105-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261203-0105-下一步待实现-Doubao.md)。

**v3.4.86（2026-12-02 23:30 上线）**：**CDN 切换可验证、可回滚**——
`tools/check_deploy_cds.sh` 部署后抓首页，校验 `app.chunk0.js` 的 URL commit 与 `build-manifest.json` 一致，失败直接终止，线上 **3/3**；
`tools/check_cdn_release.py` 增加「chunk 变了必须换 commit」硬门禁，固定 commit/历史可达/逐字节一致/上次记录四项 **4/4**；
`tools/probe_cdn.py` 对 3 个 chunk 各 3 轮 HEAD+GET，接进 `verify_release` 只告警：本轮 **18/18 可达，TTFB 中位 1004.7ms**。
GitHub Pages 手动切换副本 5 次冷启 **P50 11,608ms / P95 21,542ms**，已回滚 404，默认仍 jsDelivr，**不做自动 fallback**。
17 组回归 exit 0、`npm test` **77/77**、`verify_release` 核心 **20/20**、live-check **6/6**；
`/VERSION=3.4.86`、health 3.4.86/database ok、`sw.js=sakura-v3.4.86`。
默认源本轮多组冷启 P95 **8554 / 11332 / 12685ms**，均未达 5.2s，保留为下一轮风险，不拿 v3.4.85 的 4949ms 冒充。
专项报告：[v3.4.86 CDN 可验证与 Pages 回滚](docs/20261202-2354-v3.4.86-CDN可验证与Pages回滚-Doubao.md)、
[当前开发进度](docs/20261202-2354-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-2354-下一步待实现-Doubao.md)。

**v3.4.85（2026-12-02 23:00 上线）**：**静态源 A/B + app 拆 3 chunk**——
同一份 v3.4.84 app 包从 Instabox / GitHub Pages / jsDelivr 各拉 5 次（4G 1.6Mbps/RTT150、
新连接、不缓存）：下载速率中位 **14.2 / 29.8 / 69.4KB/s**，jsDelivr 是 Instabox 的 **4.89 倍**，
超过 3 倍门槛，**静态 JS 切 jsDelivr**（HTML 与 `/api` 仍留 Instabox）。
app 拆成 3 个 chunk（br 本地 45,650 / 41,548 / 21,435B；jsDelivr 实测 57,077 / 51,170 / 25,922B），
全部 ≤60KB；vendor 独立（实测 46,809B）；首屏关键请求 **5**（HTML + vendor + 3 chunk），`maxParallel=4`。
构建改用 esbuild minify，`build-manifest.json` 记录 raw/br 体积；CSP 放行 jsDelivr，SW 预缓存跨域 chunk。
冷启 5 次 `4953 / 4107 / 3737 / 4931 / 3199ms`，**P50 4107ms、P95 4949ms**，达到 4.5s/5.2s；
较 v3.4.84 的 P95 32101ms 下降 **84.6%**。17 组回归 exit 0、`npm test` **77/77**、
`verify_release.sh` **20/20**、live-check **6/6**；`/VERSION=3.4.85`、health 3.4.85/database ok、
`sw.js=sakura-v3.4.85`。
专项报告：[v3.4.85 静态源 A/B 与 chunk 拆分](docs/20261202-2305-v3.4.85-静态源AB与chunk拆分-Doubao.md)、
[当前开发进度](docs/20261202-2305-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-2305-下一步待实现-Doubao.md)。

## 【当前开发进度】

**v3.4.84（2026-12-02 19:45 上线）**：**首屏降并发 + 4/6/8 A/B**——
CSS 全量内联，JS 合成 `vendor.bundle.js` + `app.bundle.js`，首屏关键请求 **13 → 3**
（HTML + vendor + app；另有 1 个延后字体，总网络 **4**，≤5），`maxParallel=4` 已写进
`js/build-manifest.json` 与 `<meta name="gayme-max-parallel">`。
4/6/8 各 5 轮 A/B：4 的单请求 P95 **17708.6ms**、Max **23257.1ms**，为三种里最低；
6/8 的尾延迟更差，因此按单请求尾延迟锁 4。冷启 5 次（4G 1.6Mbps/RTT150）
`18174 / 32531 / 23431 / 23950 / 30380ms`，**P50 23950ms、P95 32101ms，未达到 4.5s/5.2s**。
同 URL 串行 5 次也出现 12.6–30.9s 单请求，并行 39–47s，说明并发不是唯一根因，
平台边缘/测试机出口的单响应体速率是主因；把多个大文件合并成 app 607KB（gzip 169KB）
反而把“大响应体”做成新尾延迟。
17 组回归 exit 0、`npm test` **77/77**、`verify_release.sh` **20/20**、live-check **6/6**；
`/VERSION=3.4.84`、`/api/health` 3.4.84/database ok、`sw.js=sakura-v3.4.84`。详见
[v3.4.84 专项](docs/20261202-2021-v3.4.84-首屏降并发AB-Doubao.md)、
[当前开发进度](docs/20261202-2021-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-2021-下一步待实现-Doubao.md)。

## 【当前开发进度】

**v3.4.83（2026-12-02 19:06 上线）**：**首访冷启动定位 + 内容指纹**——
确认 `script.js 7461ms` 不是体积或 h2 复用缺失；原样本受 VM 出口代理污染，直连后失败轮在
DNS/TCP/TLS/TTFB 正常时仍出现整条连接被拖住（1KB 小文件也 5.98s）。
已加 22 个 js/css 内容指纹 `?v=3.4.83-68a86434`、关键三件 preload、SW 注册挪到 load 后；
4G 冷连接两组复测 P95 **9349ms / 9574ms**，**未达到 5.2s**，按约束不写成通过。
15 组硬约束回归全绿（含 2 组补充共 17 组 exit 0）、`npm test` **77/77**；线上 `verify_release.sh` **20/20**、
live-check **6/6**；`/VERSION=3.4.83`、`sw.js=sakura-v3.4.83`。详见
[v3.4.83 专项](docs/20261202-1838-v3.4.83-首访冷启动与内容指纹-Doubao.md)、
[当前开发进度](docs/20261202-1915-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1915-下一步待实现-Doubao.md)。

**v3.4.82（2026-12-02 18:06 上线）**：**首屏玩法按需加载**——
`js/games/lazy-loader.js` 为 8 个模块 / 89 个类型注册占位 handler，进入玩法节点才 `import()`；
`index.html` 不再首屏加载 8 个 `js/games/*.js` 与 `css/games.css`，SW 仍预缓存全部按需 chunk，
断网连切三玩法 **3/3** 可玩（SW 接管 2152ms）。
同口径首屏 JS 传输 **344.2KB → 243.7KB**（-100.5KB，-29.2%），JS/CSS 请求 **21 → 13**；
线上实测 JS **245.1KB**、总传输 257.3KB、13 请求。
4G 稳定组 5 次 P50 **3840ms** / P95 **4442ms**、后台 30s **5ms**，达到 4.5s / 5.2s / 2s 目标；
部署后首组冷启动 P95 **8519ms**（run1 9537ms）已保留，最慢为 `script.js` / `game-help.js` / `gamekit.js`，
不把稳定组通过写成任何首访都稳定。15 组核心回归全绿、`npm test` **77/77**、441 节点 0 坏节点；
线上 `verify_release.sh` **20/20**、live-check **6/6**。详见
[v3.4.82 记录](docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md)、
[当前开发进度](docs/20261202-1809-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1809-下一步待实现-Doubao.md)。

**v3.4.81（2026-12-02 17:12 上线）**：**旧档门禁 + SW 稍后 + 4G/后台联合复跑**——
四份历史旧档夹具接入 `npm test`，每个版本一个用例，`npm test` **72 → 76**；
任一版本断档、丢变量/flags/循环数、缺失 settings 未回落默认值都会红。
SW 更新条显示目标版本号并加「稍后」；连续两次发布 **12/12**，检测 **878ms / 865ms**，
点稍后不自动刷新、重新打开能进新版，旧核心缓存清理正确。
新增 `qa-results/4g-background-check.mjs`：固定 1.6Mbps/RTT150、后台 30s；
本地 4G P50 **2721ms**、线上 3 次 **4902ms**，后台恢复 **6ms**，阈值 5500/2000 均通过。
本地 15 组回归全部退出 0；线上 `verify_release.sh` **20/20**、live-check **6/6**。详见
[v3.4.81 记录](docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md)、
[当前开发进度](docs/20261202-1647-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1647-下一步待实现-Doubao.md)。

**v3.4.80（2026-12-02 16:03 上线）**：**旧档兼容 + SW 更新提示 + 4G 首屏**——
用 v3.4.70/73/76/78 的真实历史代码各造一份旧档，在 3.4.80 下继续游戏与槽位读档
**4/4 版本、28/28 断言**通过，旧档不丢进度，未发现需要迁移的字段。
SW 更新改为常驻「有新版本，刷新后生效」+ 刷新按钮，`updatefound`/`controllerchange`
双通道，回前台补探；同 origin 连续两次发布 **8/8**，检测 **362ms / 366ms**，旧缓存清理正确。
4G 1.6Mbps / RTT150：线上 3.4.80 复测 **4.46s**（5 次 P50），未超过 8 秒，不启用额外内联；
部署前 3.4.79 为 4.69s，9.53s 是本地 Python 未压缩导致的假超。线上 `verify_release.sh`
**20/20**、live-check **6/6**。详见
[v3.4.80 记录](docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md)、
[当前开发进度](docs/20261202-1544-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1544-下一步待实现-Doubao.md)。

**v3.4.79（2026-12-02 15:04 上线）**：**弱网/后台近似验收 + Android dry-run + 解锁操作卡**——
新增 CDP 弱网/后台脚本，在 4G、离线、真实后台 5 分钟下验证存档、音频恢复与续玩；
`scripts/android-acceptance.sh` 支持不依赖 adb/设备的 `--dry-run`，非法参数统一退出 4；
iPhone 18 Pro 单页操作卡写入 docs 并由 README 指向。产品侧只补 `visibilitychange`
回前台音频恢复，不改玩法、剧情、数值。
**本地结果**：CDP 近似 **6/6 PASS**（4G 冷启动 4568ms、全流程 9678ms；后台前后存档均
`prologue_1`；强制暂停 BGM 后回前台 `play 1→2`；4G 续玩到 `prologue_1`；离线冷启动
到 `prologue_1`，SW 缓存 `sakura-v3.4.79`）；Android dry-run 退出 **0**，8 项 `NOT_RUN`；
`npm test` 72/72、settings 11/11、账号 36/36、云端 7/7，其余浏览器套件全绿。
**边界**：iPhone 仍锁屏，11 项 0/11；Android 真机 8 项 0/8（云主机无 KVM、adb offline），
不再耗模拟器。详见 [v3.4.79 记录](docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md)、
[当前开发进度](docs/20261202-1504-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1504-下一步待实现-Doubao.md)、
[3 分钟必做](docs/20261202-1247-解锁后3分钟必做-Doubao.md)。

**v3.4.78（2026-11-30 上线；12-02 12:50 复核，不升版本）**：**GPU 降级回归固化**——
CI 固定用 SwiftShader 启动，断言 renderer 命中 `WEAK_GPU_PATTERNS`、判弱并自动加
`no-blur`；perf 回归新增 4× CPU 帧时间采样，记录 median/p95 并校验阈值契约。
**线上确认**：`/VERSION=3.4.78`、`/api/health` version 3.4.78 / database ok、
SW `sakura-v3.4.78`、标题页 `v3.4.78 · Demo`、headless SwiftShader 判弱且 `no-blur=true`；
上线时间 **2026-11-30 17:46:58 CST**，自检 20/20。
**12-02 不依赖解锁的收尾**：屏幕矩阵 **5/5 PASS**（375×667、390×844、430×932、
768×1024 竖屏 + 844×390 横屏，全部到 `prologue_1`，横向溢出 0px、控制台错误 0）；
Lighthouse 13.6.0 mobile **性能 0.79 / 可访问性 1.00 / 最佳实践 1.00**，PWA 分类用
11.7.1 补测 **1.00**（13 已移除 PWA，不混写）；PWA **可安装、离线可开局到
`prologue_1`**（离线音频/字体有 12 条 `ERR_INTERNET_DISCONNECTED` 噪声，不宣称音频全可用）。
iPhone 仍锁屏，iOS 11 项 **0/11**；`scripts/ios-acceptance.sh` 就绪但实测 BLOCKED。
Android SDK/AVD 已装，模拟器在无 KVM 的云主机上启动与 adb 状态见专项文档；报告会标
「Android 模拟器，非真机」，不冒充真机。无产品代码缺陷，未升 3.4.79。详见
[四项收尾](docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md)、
[当前开发进度](docs/20261202-1250-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1250-下一步待实现-Doubao.md)、
[3 分钟必做](docs/20261202-1247-解锁后3分钟必做-Doubao.md)。

**v3.4.77（2026-11-30）**：**8 核 + 弱 GPU 自适应降级**——低配判定新增 GPU 能力探测：
先看 WebGL renderer / unmasked renderer 黑名单（SwiftShader、llvmpipe、老 Mali/Adreno、
老 Intel 核显等），名称没命中再用 600ms 帧时间采样兜底（中位数 >22ms 判弱）。
命中后与低配一样自动关界面模糊；设置仍是三态，不加新开关，手动“始终开启”可覆盖。
`npm test` 72/72、settings 10/10、浏览器回归（双内核/五画像/双视口）全绿、账号 36/36、P1 15/15、安全 14/14、
兼容 4/4、PWA 更新通过。缓存换代 `sakura-v3.4.77`。
详见 [v3.4.77 记录](docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md)、
[当前开发进度](docs/20261130-1156-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261130-1156-下一步待实现-Doubao.md)。

**v3.4.76（2026-11-30）**：**低配自动关模糊 + 设置三态**——`blurAuto` 默认开启，
4 核/4GB 及以下自动给 `<body>` 加 `no-blur`；「界面模糊」改为自动 / 始终开启 / 始终关闭，
手动选择即覆盖自动降级并持久化。`npm test` 72/72、settings 7/7、浏览器 14/14、
账号 36/36、安全 14/14、兼容 4/4、PWA 更新通过。缓存换代 `sakura-v3.4.76`。
详见 [v3.4.76 记录](docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md)、
[当前开发进度](docs/20261130-0926-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261130-0926-下一步待实现-Doubao.md)。

**v3.4.75（2026-11-29）**：**键盘选项导航修复**——真实键盘焦点落在选项按钮上时，
全局 keydown 把 `<button>` 当输入控件直接 return，方向键移焦与 1-9 快选全部失效；
改为只对 `#choices` 内放行，菜单按钮仍走原生激活。新增 P1 实测脚本 15 项
（键盘/无障碍树/减少动效/存档导入导出/多标签）。`npm test` 72/72、语法 1/1、e2e 双内核、
mobile/defects/persistence/graph 全过。缓存换代 `sakura-v3.4.75`。
详见 [v3.4.75 修复记录](docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md)、
[P0 兼容安全与长时测试](docs/20261129-1604-P0兼容安全与长时测试-Doubao.md)、
[当前开发进度](docs/20261129-1845-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-1845-下一步待实现-Doubao.md)。

**v3.4.73（2026-11-29）**：**16 张美术全量重制**——11 张 CG（1600×960）+ 5 张立绘（高 1536，透明底）全部换新；
风格沿用旧版（CG 日系水彩 / 轻小说，立绘赛璐璐 + 柔和半厚涂），构图以旧版为基准，差分 0、不新增配套素材。
只用用户提供的智谱 Key（免费 `cogview-3-flash`；`glm-image` / `cogview-4` 余额不足不可用）；
LaMa ONNX 修掉右下角「AI生成」底板，`rembg` 抠立绘并把水印区 alpha 归零。
CG/立绘 URL 加 `?v=3.4.73`，页面媒体缓存仓升 v2；素材体积 CG 2.1 MB + 立绘 440 KB。
离线媒体缓存键统一去掉 `?v=`，预热 URL 与页面 URL 一致，避免断网命中不了。
`npm test` 71/71、语法 1/1、账号 36/36、部署流程 20 项、备份 6、降权 6、nginx 9、版本自检 6、心跳统计 3 全过；
浏览器 14 套均已通过：第二轮前 8 套通过，剩余 6 套补跑全过（persistence 1、offline 1、settings 6、perf 1、account:e2e 1、cloud 7）；分两段执行，不是单进程一次性跑完。
已知不足：`cg_sportsmeet` 仍全身短裙、`cg_meet_sunian` 画室近景、`cg_festival` 左侧诗雨头发偏长且少了蓝丝带，`cg_meet_xiazhi` 改为广角全身；
逐张说明见 [v3.4.73 美术重制记录](docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md)。
详见 [当前开发进度](docs/20261129-1115-当前开发进度-Doubao.md)、
[下一步规划](docs/20261129-1332-下一步规划-Doubao.md)。

**v3.4.72（2026-11-29）**：**心跳文件长期开销可观测化**——`deploy.phase.beat` 增第三列「本轮写入次数」，
与心跳在同一次原子替换中写入，不新增心跳文件写；心跳启动后 `phase()` 不再并发刷新，避免覆盖计数。
每轮退出在部署日志写「本轮心跳写入 N 次（间隔 S 秒）；阶段 X」；新增 `tools/heartbeat_stats.sh`
汇总运行轮数、done 轮数、总写入、平均与单轮最大。默认心跳间隔仍 5 秒，未在数据不足时调整。
`npm test` 71/71、语法 1/1、账号 36/36、部署流程 19 个情形、备份 6、降权 6、nginx 9、版本自检 6、
心跳统计 3 全过；浏览器 14 个套件第六次全过（设置 6 项、云存档 7 项、五画像 5 个全部到结局，控制台错误 0）。
线上 `20:15:03`（盒内 UTC）`016e0e0→638ba11 v3.4.72`，`01:15:25` 文档提交 `afc7ac4` 自动部署成功；公网 `/VERSION` 与 `/api/health` 均为 3.4.72；
账号容器仍为 `10001:10001`，`--check` 全过；版本自检 20 项全过。新脚本截至 `2026-11-29 01:21:02`（盒内 UTC）98 轮（80 空闲 + 16 成功部署）
共写 158 次（平均 1.6 次、成功部署平均 4.2 次、最大 49 次）；98 行统计日志 7793 字节，约 36KB/天（按 303 分钟 98 轮折算约 466 轮/天，480 轮上限约 38KB/天）；
注意 `00:12–00:24` 因 `box_service_watchdog.sh` 占用 cron 缺少 3 个节拍，3 分钟是上限、不是保证；`01:03` 一次账号健康探测被客户端断开（代理 499，账号 200/3.2 秒）后恢复，未复发；
`01:10` 一次文档部署耗时约 4 分 21 秒、写入 49 次，已确认主要是站点同步约 187 秒，慢因未复现；`01:15` 下一次部署仅 5 次/23 秒；
根分区 76%、`/data` 36%，无告警/IO 错误。长期 1–2 天观察尚未满足，结论待继续积累。
详见 [v3.4.72 版本记录](docs/20261129-0455-v3.4.72-心跳文件长期开销-Doubao.md)、
[当前开发进度](docs/20261129-0455-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0455-下一步待实现-Doubao.md)、
[16 张美术待拍板清单](docs/20261129-0637-16张美术待拍板清单-Doubao.md)。

**v3.4.71（2026-11-29）**：**账号容器降权**——`sakura-account` 从 root 改为专用
`10001:10001` 运行，数据库、WAL、备份目录一并交给该 UID；容器去掉全部 capability 并禁止提权。
新增 `tools/box_account_harden.sh`（`--check` / `--apply`，先备份、旧容器保留、健康失败自动回滚）
与 6 情形离线测试，已进 CI。`npm test` 71/71、语法 1/1、账号 36/36、nginx 9 情形、版本自检
6 情形、部署流程 18 情形、备份 6 情形、降权 6 情形全过。没有玩法与剧情改动。迁移前线上
`users=0`；详见
[v3.4.71 版本记录](docs/20261129-0258-v3.4.71-账号容器降权-Doubao.md)、
[当前开发进度](docs/20261129-0258-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0258-下一步待实现-Doubao.md)。
线上已部署：`19:03:04 1106d22→b9e0fe6`、`19:06:04 b9e0fe6→2cae61f`、
`19:30:04 2cae61f→4bced22`（盒内 UTC），
迁移后容器 `10001:10001`、`CapDrop=[ALL]`、`no-new-privileges:true`；`--check` 返回 0，
公网 `/VERSION` 与 `/api/health` 均为 3.4.71，版本自检 20 项全过；迁移后备份与恢复演练也都成功。
浏览器 E2E 25/25 通过（含 Chromium/Firefox 双内核与五画像试玩）。

**v3.4.70（2026-11-29）**：**阶段心跳与命令级进度**——`deploy.phase` 扩为四列（锁开始时间、
命令开始时间、阶段、具体命令），细分到 `rsync 站点文件`、`docker restart sakura-account`、
`等待账号 /api/health 就绪` 等；拿锁后每 5 秒刷新 `deploy.phase.beat`。锁超时告警同时给出
「阶段 › 命令」与心跳状态（已停止 N 秒 / 未读到本轮心跳），能区分「命令慢」与「进程卡死」。
部署流程测试从 15 类扩到 18 类，新增慢备份、慢同步、慢健康与心跳停止断言。`npm test` 71/71、
语法、账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 18 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.70 版本记录](docs/20261129-0154-v3.4.70-阶段心跳与命令级进度-Doubao.md)、
[当前开发进度](docs/20261129-0154-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0154-下一步待实现-Doubao.md)。

**v3.4.69（2026-11-29）**：**部署阶段进度**——部署进入拉取、备份、同步、重启、健康检查、
自检、回滚等阶段时写 `deploy.phase`；锁超时告警能直接指出停在哪个阶段、停留多久，并用锁开始
时间排除上一轮残留。测试情形 14 覆盖有效阶段，情形 15 覆盖残留不误读。`npm test` 71/71、语法、
账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 15 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.69 版本记录](docs/20261129-0051-v3.4.69-部署阶段进度-Doubao.md)、
[当前开发进度](docs/20261129-0051-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0051-下一步待实现-Doubao.md)。

**v3.4.68（2026-11-29）**：**锁超时告警**——部署锁持有超过 10 分钟时，下一轮拿不到锁的运行
推一次「部署告警」，同一段持锁只推一次，恢复拿锁后清标记。阈值来自实测：17 轮部署从 cron
启动到成功最短 2 秒、中位 3 秒、最长 11 秒，端到端最长约 13 秒，10 分钟留足余量。
部署流程测试新增情形 14。`npm test` 71/71、语法、账号 36/36、nginx 9 情形、版本自检 6 情形、
部署流程 14 情形、备份脚本 6 情形全过。没有玩法与剧情改动。详见
[v3.4.68 版本记录](docs/20261129-0016-v3.4.68-锁超时告警-Doubao.md)、
[当前开发进度](docs/20261129-0016-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0016-下一步待实现-Doubao.md)。

**v3.4.67（2026-11-28）**：**部署并发锁**——cron 每 3 分钟拉起一次，而一次部署（拉取、备份、
同步、重启、自检）可能超过 3 分钟；本版加 `flock`，同一时刻只允许一个实例，拿不到锁的那轮
直接跳过并记一行日志，不再出现两边同时 rsync、重复重启、争抢失败记录。部署流程测试新增情形 13；
备份测试改用假 `df`，不再受本机磁盘占用影响，并补 80% 阈值告警情形。`npm test` 71/71、语法、
账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 13 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.67 版本记录](docs/20261128-2351-v3.4.67-部署并发锁-Doubao.md)、
[当前开发进度](docs/20261128-2351-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2351-下一步待实现-Doubao.md)。

**v3.4.66（2026-11-28）**：**公网探针**——空闲巡检每 30 分钟核对公网 `/VERSION` 与本机一致，
补上盒内检查看不到的 DNS、域名与边缘缓存问题；不一致推「运行告警」，恢复后推「运行恢复」。
修复「未到探测间隔时把已有公网告警误判为恢复」的边界。`npm test` 71/71、语法、账号 36/36、
nginx 9 情形、部署流程与备份测试全过。没有玩法与剧情改动。详见
[v3.4.66 版本记录](docs/20261128-2316-v3.4.66-公网探针-Doubao.md)、
[当前开发进度](docs/20261128-2316-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2316-下一步待实现-Doubao.md)。

**v3.4.65（2026-11-28）**：**备份脚本离线测试**——新增 `tools/test_box_backup.sh`，用假
docker/curl/crontab 覆盖演练成功、没有备份、临时实例起不来、健康检查不过、计划任务安装与幂等；
缺备份与实例启动失败改为写告警日志，CI 增加对应步骤。`npm test` 71/71、语法、账号 36/36、
nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.65 版本记录](docs/20261128-2304-v3.4.65-备份脚本测试-Doubao.md)、
[当前开发进度](docs/20261128-2304-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2304-下一步待实现-Doubao.md)。

**v3.4.64（2026-11-28）**：**每周自动恢复演练**——`box_backup.sh` 的 `--verify` 此前从未被调度；
本版新增 `--verify-only`，计划任务改成每日 03:30 备份、每周日 04:10 把最新备份恢复到临时实例，
校验健康检查与 `users` / `saves` 表可读，失败写告警日志。备份脚本告警文案只保留关键信息。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.64 版本记录](docs/20261128-2252-v3.4.64-每周恢复演练-Doubao.md)、
[当前开发进度](docs/20261128-2252-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2252-下一步待实现-Doubao.md)。

**v3.4.63（2026-11-28）**：**空闲运行巡检**——盒子 cron 在没有新提交时也检查 8090 首页、账号
`/api/health` 的 database 与 2096 证书剩余天数；异常写「运行告警」日志，恢复后清标记并写「运行恢复」。
同一故障只写一次；没有账号容器或 2096 未开 TLS 时跳过对应项，避免误报。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.63 版本记录](docs/20261128-2210-v3.4.63-空闲运行巡检-Doubao.md)、
[当前开发进度](docs/20261128-2210-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2210-下一步待实现-Doubao.md)。

**v3.4.62（2026-11-28）**：**部署失败也告警**——拉取失败、部署前备份失败、健康检查失败回滚、
脚本自更新失败，四类原先只写日志的故障统一写「部署告警」日志；`alert_once` 按故障键去重，
同一故障只写一次，拉取恢复后清标记。离线流程测试补回滚告警、备份告警与同提交不重复记录断言。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.62 版本记录](docs/20261128-2140-v3.4.62-部署失败告警-Doubao.md)、
[当前开发进度](docs/20261128-2140-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2140-下一步待实现-Doubao.md)。

**v3.4.61（2026-11-28）**：**告警日志转义修复**——用盒子已安装的部署脚本把自检地址指到
`127.0.0.1:9` 制造一次真实失败：日志正常，但旧告警通道返回 400，原因是失败文本里的
`name="gayme-account-api"` 未转义、手拼 JSON 被截断。改为 JSON 序列化，
并只保留前 3 条失败；离线测试补「载荷必须是合法 JSON、引号保留、只 3 条」断言。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.61 版本记录](docs/20261128-2100-v3.4.61-告警载荷修复-Doubao.md)、
[当前开发进度](docs/20261128-2100-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2100-下一步待实现-Doubao.md)。

**v3.4.60（2026-11-28）**：**部署后自动自检**——盒子部署脚本在站点与账号健康检查通过后，再跑一次
公网自检（版本、`/api/health`、两站点防嵌入头、缓存仓、敏感目录）；失败不回滚（这些配置不在仓库里），
写日志并记录告警，每个新提交只记录一次。离线流程测试补了「自检通过」「自检失败只告警」两条。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.60 版本记录](docs/20261128-2038-v3.4.60-部署后自动自检与告警-Doubao.md)、
[当前开发进度](docs/20261128-2038-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2038-下一步待实现-Doubao.md)。

**v3.4.59（2026-11-28）**：**版本自检脚本**——`tools/verify_release.sh` 一条命令核对站点与账号版本、
`/api/health`、防嵌入响应头、缓存仓版本、敏感目录是否 404；任何一项不一致直接非零退出，
不再靠手工 curl 两条地址（v3.4.57 的账号版本滞后就是手查漏看导致的）。脚本带 6 个离线情形测试，
已接入 CI。`npm test` 71/71、语法、账号接口 36/36、nginx 9 情形、部署脚本与自检测试全过。
没有玩法与剧情改动。详见
[v3.4.59 版本记录](docs/20261128-1045-v3.4.59-版本自检脚本-Doubao.md)、
[当前开发进度](docs/20261128-1045-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-1045-下一步待实现-Doubao.md)。

**v3.4.58（2026-11-28）**：**账号健康检查版本号实时读取**——v3.4.57 部署后核对发现站点已是 3.4.57、
`/api/health` 仍报 3.4.56：账号服务在模块加载时缓存了 `VERSION`，而部署脚本只在 `server/` 有变化时
才重启容器，纯版本号更新不会重启。现改为每次请求读一次小文件，以后纯版本号更新也能立刻报对。
`npm test` 71/71、语法通过、账号接口 36/36、nginx 补丁 9 个情形与部署脚本流程测试全过。
没有玩法与剧情改动。详见
[v3.4.58 版本记录](docs/20261128-0944-v3.4.58-账号版本号实时读取-Doubao.md)、
[当前开发进度](docs/20261128-0944-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-0944-下一步待实现-Doubao.md)。

**v3.4.57（2026-11-28）**：**防嵌入加固**——8090 与 2096 两个 nginx 站点都下发
`X-Frame-Options: SAMEORIGIN` 与 `Content-Security-Policy: frame-ancestors 'self'`，
游戏页面不能再被第三方站点用 iframe 套住做点击劫持。每个站点各建一份 `security_headers.conf`，
server 级与每个 `location` 各引入一次（location 自己写了 `add_header` 就不继承 server 级）。
本轮同时修掉工作区里 v3.4.57 半成品的四条问题：`changed_has` 未定义、测试预期与新逻辑冲突、
「配置没变只补文件」的分支被反向限制、新建安全头文件在 `nginx -t` 失败时无法回滚。
补丁工具离线测试扩到 9 个情形；`npm test` 71/71、语法通过、部署脚本流程测试全过。
没有玩法与剧情改动。详见
[v3.4.57 版本记录](docs/20261128-0937-v3.4.57-防嵌入加固-Doubao.md)、
[当前开发进度](docs/20261128-0937-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-0937-下一步待实现-Doubao.md)。

**v3.4.56（2026-11-24）**：**持续集成与账号服务加固**——测试流水线从「只跑静态契约与语法」扩成全量
（16 套加 Firefox 内核，约 8 分钟），并用一次性分支验证过「改坏会变红」（补上了引擎回归红了四天没人发现的漏洞）；
新增契约保证 `package.json` 里每个测试脚本都出现在流水线里。账号服务加固七项：密码哈希改异步（一次校验不再让
其他玩家排队）、客户端地址只取可信代理写入的最后一项、未处理异常后退出由容器重启、数据库与备份文件权限 600、
孤儿审计记录随定期清理清掉、网页服务器不再回显版本号、隐私说明补上自动同步与历史版本。另新增仓库根目录
条目分类契约，nginx 补丁工具重写并配离线测试。没有玩法与剧情改动。盒子全量 17 项通过，已于 2026-11-24
部署并通过线上核对（文件权限 600、响应头不再带版本号、伪造地址不生效、孤儿审计记录 4 行 → 0 行），
GitHub 流水线五个任务全绿。详见
[v3.4.56 版本记录](docs/20261124-1120-v3.4.56-持续集成与账号服务加固-GLM-5.4.md)、
[当前开发进度](docs/20261124-1120-当前开发进度-GLM-5.4.md)、
[下一步待实现](docs/20261124-1120-下一步待实现-GLM-5.4.md)。

**v3.4.55（2026-11-24）**：**云存档数据安全与部署加固**——审查坐实的四条缺陷全部修复，每条都有回归用例：
①新设备勾选自动同步、②清空本地后重新开局，都不再能覆盖云端（服务端两道保护：空存档、收集进度变少；
前端当场提示并暂停自动同步）；③共用设备换账号不串号（本机存档记归属）；④自动同步失败一律可见，
且只在存档真的变化时才上传、两次至少间隔 60 秒、页面转后台立即补传、限流按账号计数。新增云端历史版本
（每账号 10 版，可恢复到本机）与 v3.4.54 老库自动迁移。**账号功能改由部署决定**（仓库默认关闭），
引擎端到端回归自 v3.4.53 起首次转绿。盒子部署脚本入库并加固：部署前备份、站点逐文件完整性核对、
站点根只放运行文件、自愈、自更新。测试 **16 套全过**（静态契约 59、账号接口 31、云存档保护 7、
部署脚本流程 104 条断言等）。详见 [v3.4.55 版本记录](docs/20261124-0534-v3.4.55-云存档数据安全与部署加固-GLM-5.4.md)、
[当前开发进度](docs/20261124-0534-当前开发进度-GLM-5.4.md)、[下一步待实现](docs/20261124-0534-下一步待实现-GLM-5.4.md)。

**v3.4.54 审查（2026-11-24，历史记录）**：拉取最新代码后对账号与云存档（v3.4.53 新增的后端）做了整
体审查。测试 14 套里 13 套通过，引擎端到端回归失败（v3.4.53 起引入的一条 404）。**复现了 4 条
产品缺陷**，全部集中在云存档：新设备勾选自动同步会把云端存档清空；清空本地后重新开局会覆盖
云端；共用设备换账号会把上一个人的存档传进新账号的云端；自动同步撞到限流后界面没有任何
提示。另有线上数据库零备份、素材许可与 CG/立绘来源说明未决两项测试前必须解决的事项。审查当天未改游戏源码；
四条缺陷与零备份已在 v3.4.55 解决，审查用的复现脚本也已改写为固定回归用例
`tests/browser/cloud-guards.e2e.mjs`（`npm run test:cloud`）。审查原文见
[当前开发进度](docs/20261124-0309-当前开发进度-GLM-5.4.md) 与
[下一步待实现](docs/20261124-0309-下一步待实现-GLM-5.4.md)。下文「已知无产品缺陷」的旧结论已作废。

**v3.4.54（2026-11-20）**：**梦境碎片提示修复**——提示条从屏幕正中移到上方 88px，不再遮住梦境
场景正文；碎片提示改显玩家可读的碎片文本（删除 `dream_shard_*` 内部 ID 暴露），停留 2.6 秒；
同一时间只保留一张场景卡，连续点击不同场景不再叠卡。浏览器实测提示与正文矩形零重叠，
连点后场景卡数量为 1，控制台零错误；L0 56/56、语法 1/1、账号 API 24/24。详见
[梦境提示修复](docs/20261120-1354-v3.4.54-梦境提示修复-Doubao.md)。已提交 `78e37b7` 并推送
GitHub/GitCode；盒子 cron 已拉取，公网 `/VERSION` = 3.4.54。

**v3.4.53（2026-11-20）**：**可选账号与云存档**——新增同源 Node/SQLite 账号服务（`server/`）：
注册/登录/一次性找回码/改密/昵称/设备列表与单设备退出/导出/注销，云存档整包同步 + `revision`
冲突检测（409 后必须手动选择云端覆盖本机或本机覆盖云端）。设置页接入账号面板；不登录仍纯本地、
离线可玩，账号服务不可达只显示未连接。新增 `server/test_api.mjs`（24 项）、
`tests/browser/account.e2e.mjs`、`server/ctl.sh`、在线备份与 `tools/patch_nginx_account.py`。
线上 InstaBox 盒子已部署账号容器与 `/api/` 反代，`/api/health` = 3.4.53，
公网注册/上传/刷新保持登录实测通过。详见
[账号专题](docs/20261120-1321-v3.4.53-账号与云存档-Doubao.md)。

**v3.4.52（2026-11-20）**：**同节点空白兜底 + 部署期域名注入**——`gotoNode` 防重入分支补「界面已被清理则
重放渲染」兜底（气味闪回递归跳 `d4_silence` 二次进入会留空白，graph 走查实测 no-visual），并在节点切换时
清理残留玩法浮层；graph e2e 视觉等待由固定 60ms 改为 `waitForFunction`（≤1.2s），消掉高负载抢跑。新增
`tools/patch_site_origin.py`，`deploy_box.sh` rsync 后按 `SAKURA_URL` 改写 og:url / og:image / twitter:image /
robots Sitemap / sitemap loc——换盒子不再手改仓库。a11y 顶栏补 `role="navigation"`，nginx 补 `text/markdown`
（NOTICE/PRIVACY 不再被当二进制下载）。实测：L0 56/56、engine 7/7、graph 441/0（1.3s）。

**v3.4.51（2026-11-19）**：**字体补齐 + 元数据缓存**——按当前字符集（1909 字 / 汉字 1683）重建
Noto Serif SC 子集，字形 1722 → **1868**，此前缺失的 **127 个常用字**（曲/跨/纳/讲/绝/英/隙/迎/陷/蝉…，
正文出现 227 次）全部补回，不再回退系统字体；字体 URL `?v=` 3.2.4 → 3.4.51，CSS 与 SW 预缓存同步。
nginx 新增精确 location：`manifest.webmanifest` → `no-cache`，`robots.txt` / `sitemap.xml` →
`max-age=300`，不再被一年 immutable 规则锁死。实测：L0 56/56、graph 441/0、overflow 0 溢出（新字宽下）、
线上字体 368,944B / 1868 字形 / 0 控制台错误。

**v3.4.76（2026-11-30）**：上述「界面模糊」开关升级为三态（自动 / 始终开启 / 始终关闭），
`blurAuto` 默认开，4 核/4GB 及以下自动关闭；手动选择覆盖自动，不再需要用户自己去关。

**v3.4.50（2026-11-19）**：**低配可玩性 + 分享卡片修复**——设置面板新增「界面模糊」开关
（`blurEffects`，默认开启、视觉零变化）：关闭时 `<body class="no-blur">` 摘掉常驻对白框 / 选项层 /
心条 / 日程条与全部 `*-layer` 玩法浮层的 `backdrop-filter`，并压实底色维持对比度。软件渲染实测
选项层 48.1ms（p95 66.7ms）→ 16.7ms（p95 16.7ms），3 秒采样帧数 62 → 180；新增
`tests/browser/settings.e2e.mjs`（4 项：开关生效 / 刷新保持 / 旧档默认 / 导入白名单 / 与减少动效独立）
与 `tests/browser/perf.e2e.mjs`（computed style 硬断言 + 帧耗时 A/B 记录）。同时修正分享卡片：
`og:url` 改为唯一真源，`og:image` / `twitter:image` 与其同源（此前三条 meta 仍指向已失效的
`oh.sbbz.tech:8080`，实测 301→HTTPS→**525**），测试从「硬编码域名」改为同源自洽断言，
新增 `scripts/check-meta.mjs` 部署后校验；`playtest` 点击预算 2s→8s 并统计慢点击（>1s 只告警不判失败）；
部署补丁给 `/qa-results/` 返回 404，rsync 同步排除该目录。

**v3.4.49（2026-11-18）**：**loopText 收官**——第三批 13 节点，全剧 214 处，d 链玩法
节点 43/43 全覆盖（v3.4.11 搁置的既定缺口清零）；**CSP 首个真矩阵全绿**（round6 十套 10/10，
五画像 0 控制台错误）——过程中抓出并修复测试基建的 iframe.eval 问题（游戏本体零 eval），
更正了 round4 的版本标注误差。推送 gitcode 主 + GitHub 镜像。
**v3.4.44（2026-11-17）**：**全量技术测试通过**——12 套矩阵全绿（54 契约 + 六套 e2e +
Firefox 双内核 + 新增**持久化完整性 8 项**与**离线端到端不设跳过**两套），零产品缺陷，
过程修的 5 处全为测试侧编写问题（逐条对照源码核实）。版本规约：只部署 InstaBox 盒子
（GitHub 单源 cron），HF 停更留档。Cloudflare Tunnel 材料已备（cloudflared 已装盒 +
一键脚本），等面板令牌接线即复活 oh/play 域名。
**v3.4.43（2026-11-16 四连发）**：v3.4.40 版本更新流程固化 + GitHub Actions 纯测试 CI +
塔罗逆位修复；v3.4.41 **媒体离线缓存**（页面侧 Cache API + blob，离线也能听 BGM/看 CG/立绘，
不经 SW 拦截不影响 Firefox 稳定性）；v3.4.42 涂抹类玩法首次「手指划过」演示；
v3.4.43 loopText 首批 12 玩法节点（177→189）+ 记忆/关键词音效改配采样。
测试环境迁至 InstaBox 盒子（`/data/home/gayme-test`，每版六套全绿后部署）。
**v3.4.39（2026-11-16 合并）**：GitCode 并行线 4 提交并入主线——序章线索不可达修复、
备份导入两处 XSS 转义、跨标签存档加固、SW 运行时缓存白名单、离线立绘回退、
**新增第 6 套 e2e（11 项缺陷回归，`npm run test:defects`）**；三远程同步、HF 补部署 v3.4.39。
**v3.4.36**：视觉审计修复四连（首屏 FOUC 内联关键样式 / 旁白名牌残留 / 手机顶栏溢出 /
CG 查看器加载占位）——源自三轮真实浏览器截图审计。
剧情主线、后日谈、92 种互动实现与存档/图鉴系统全部完成（441 节点），
56 项静态测试 + 双内核 e2e（采样 8 项 + **全图走查 441 节点零错误**）全过。
**HF 线上试玩验收（2026-11-06）**：三画像（认真/懒人/探索）在 HF Space 上全部通关、
0 错误 0 卡点 0 缺文件；首进站约 2.83MB，回访 46/46 全 SW 缓存直供（出网≈0）。
注意 Space 版本停在 v3.4.25，建议尽快 `HF_TOKEN=... bash tools/deploy_hf.sh` 同步到 v3.4.35
（含真实音效）；自有服务器 2026-11-06 起两个入口均不可达（疑似临时实例又重建），HF 为唯一线上入口
→ [docs/20261106-2340-HF线上真人画像试玩-GLM.md](docs/20261106-2340-HF线上真人画像试玩-GLM.md)。
**云环境接管（2026-10-30，v3.4.26）**：Remote 沙箱（Linux / Node v24.1.0）实测六套全过——
`npm test` 47/47、`test:syntax`、`test:e2e` 11.4s、`test:graph` 29.1s、
`test:play` 五画像 332s（全部到达结局、0 错误）。内部预览＝沙箱静态服务（800 端口 + 内置浏览器），
Trae 预览代理只转发 IDE 注册端口，不转发 Agent 起的服务。**v3.4.26 首访去重**：SW 预缓存改用与
页面一致的 `?v=` 地址（顺带修掉 3 条裸 preload 与 panels.js 漏缓存），请求 25→19，
本地未压缩流量 2,341KB→1,750KB（-25%），二次访问仍 0KB。
**v3.4.27**：**移动端触控回归 + 动态视口**——`#game` 改用 `100dvh`（手机浏览器工具栏伸缩不再裁掉底部）；
新增 `tests/browser/mobile.e2e.mjs`（390×844 真触控：标题触控开始、8 个代表玩法挂载/说明栏折叠/
跳过收尾、存档浮层开关与边界、零横向溢出、零控制台错误，4.7s 全过）；Firefox 双内核实测全过
（e2e 14.1s、441 节点全图走查 32.2s，无引擎改动）——云端回归从六套扩到八套。
**v3.4.28**：**自动存档失败不再静默**——`Saves.autoSave` 写入失败（配额满 / 隐私模式 /
WebView 存储压力）此前只 `console.error`，玩家会误以为进度已存、刷新后回到旧位置；
现连续 2 次失败提示一次「自动存档不可用：请在设置 → 数据备份 导出 JSON」（同会话不重复），
新增静态契约（48 项）。
**v3.4.29**：**立绘位图全量接入**——5 名角色（诗雨 / 夏织 / 苏念 / 沈屿 / 学姐）AI 立绘接入，
替换 v3.4.0 的内联 SVG：纯白底生图 → 泛洪抠白 → 透明 webp（高 1536，单张 64~111KB，合计 475KB）；
`PORTRAIT_BITMAPS` 五项启用，SW 媒体层新增 `/assets/portraits/` 路由（跨版本复用、不随 bump 重下）；
新增「立绘清单与文件一致」「立绘走媒体缓存」两项静态契约（48→50）。游戏内 1440×900 与 390×844 实测
五张 `naturalWidth>0`、零控制台错误；桌面截图见 `docs/preview/portrait-*.webp`。
详见 [docs/20261030-0213-整体分析与下一步建议-DeepSeek-V4.1-Flash.md](docs/20261030-0213-整体分析与下一步建议-DeepSeek-V4.1-Flash.md)。
**v3.4.30**：**分享卡片与页面截图**——新增 5 张 1280×720 测试截图
（走廊 / 田径场 / 美术室 / 旧校舍 / 樱花祭夜景）；`og:image` 改为当前测试站同源绝对地址，补 `og:url` / `og:site_name` /
`twitter:image` / 尺寸声明，社媒分享不再丢图；新增分享卡片契约（50→51）。
**v3.4.31**：**真实音效落地**——8 个 CC0 录制采样进 `audio/sfx/`（点击 / 翻页 / 信纸 / 成功 / 失败 /
风铃 / 雨 / 蝉，约 187KB，ffmpeg 统一转 48kHz 单声道 Ogg）；`playSfx` 改为采样优先、未就绪或解码失败
回落程序化合成；雨 / 蝉作为短环境音随场景切换（rain / summer / field）播放，切场景时自动打断；
风铃接入 windchime 玩法；关于页补 Kenney 与 OpenGameArt 作者署名；新增采样清单一致性与回退路径
契约（51→53）。
**v3.4.32**：**音效可试听**——设置面板音效音量行新增「▶ 试听」按钮（播放信纸采样），滑杆松手也试听一次
（音量为 0 时不播），调音量后能立刻判断是否合适；窄屏下该行允许换行并收窄滑杆，避免横向溢出；
新增试听契约 + e2e 按钮点击断言（53→54）。
**v3.4.33**：**回归审计问题全修**——八套流程全量回归 + 24 张截图视觉审计后：
① **Firefox e2e 偶发失败根治**：SW 的 `respondWith` 改为全路径兜底（永不出 `undefined` / 不 reject），
并让媒体资源（BGM / CG / 立绘）改由浏览器原生加载——四组对照实验证明「Firefox 拦截媒体 + 刷新取消
请求」必报 `unexpected error`（不拦截 6/6 通过，拦截 0/6），代价是离线退化（无 BGM/CG、立绘回退 SVG）；
② **移动端三处溢出修复**：钢琴键宽自适应、倒影偏移按舞台宽度收敛、糖块格子收敛 + 位置 clamp；
③ 说明栏收起按钮触控热区 26×16 → 40px；④ 新增 `npm run test:overflow`（390×844 扫全部 95 个玩法节点，
横向溢出 0）；⑤ 文档计数对齐（loopText 176 节点 / 489 段）。
详见 [docs/20261101-0152-v3.4.33回归审计问题修复-Auto.md](docs/20261101-0152-v3.4.33回归审计问题修复-Auto.md)。
**v3.4.34**：**远程收口（无玩法改动）**——GitHub 备份源补齐到 `c0e35e8`（沙箱 git 走 GnuTLS，
push 大包报 `recv error -110`，`http.postBuffer=524288000` + `HTTP/1.1` 后成功）；
`origin`(当时=gitee) / `gitcode` / `github` 三远程 `main` 与线上 `/VERSION` 全部对齐，
gh-pages 分支保留未动；README 远程表按当时实际命名修正（v3.4.35 起 `origin` 已固定为 GitHub）。
详见 [docs/20261101-0850-GitHub远程补齐与三远程同步-Auto.md](docs/20261101-0850-GitHub远程补齐与三远程同步-Auto.md)。
**v3.4.35**：**远程命名定规（无玩法改动）**——`origin` 固定指向 GitHub（两次 `git remote rename`
互换 + `git branch -u origin/main main` 重置 upstream），gitee 作为部署主源、同步部署必须显式
`git push gitee main`；README 远程表与提交规约按此改写，经验档把「origin 硬约束」升级为不得改回。
详见 [docs/20261101-1015-origin固定指向GitHub-Auto.md](docs/20261101-1015-origin固定指向GitHub-Auto.md)。
**云端测试基线（2026-10-29，不改版本号）**：GitHub 补齐到 v3.4.25（原落后 2 个提交），
三远程 `main` 对齐；GitHub 干净克隆实测 `npm test` 46/46 + `test:syntax` + `test:e2e` +
`test:graph`（441 节点）+ `test:play`（五画像）全过；README 新增「远程仓库与云端测试」
章节（克隆命令、Node ≥ 22、首次需 `npx playwright install chromium` 约 150MB）。
**v3.4.26**：**首访去重**（SW 的 `PRECACHE` 的 js/css 条目改为与 `index.html` 相同的 `?v=<VERSION>`，
不再按裸路径重复下载；顺带把 3 条裸 `preload` 版本化、补上漏掉的 `js/ui/panels.js`）；
新增「预缓存与页面版本化资源一一对应」契约 + e2e 裸路径断言（契约 46→47）。
实测：首访请求 25→19、本地未压缩 2,341KB→1,750KB，二次访问 0KB；DCL 242ms。
**v3.4.25**：**学姐线入口门槛放宽**（方案 B：`playCount>=1 || loopCount>=2`——普通结局玩家不再
永久锁死这条线，新增门槛契约四项断言）；**五画像真人试玩器入库** `npm run test:play`
（tests/browser/playtest.e2e.mjs，懒人/认真/探索/快通/二周目全部到达结局，0 错误）。
修真 bug：setup 顺序——`newGame()` 会重置 skipMode，快通画像的预设曾被开局清掉导致覆盖是假的
（已加断言防回归）；二周目画像（loopCount=2）现覆盖学姐线隐藏入口。
**v3.4.24**：**五画像点击驱动试玩**（懒人/认真/探索/快通/二周目全部到达结局，0 错误）——
修真 bug：SW 注册 `reg` 未判空导致 `reg.update` 抛错、连带丢失新版本提示；
发现设计问题：学姐线入口门槛 `playCount>=1` 仅真结局可增，普通结局玩家永久锁死（本轮已按方案 B 修复）；
17 个「未走通」玩法经专项探针实证**均可通关**（此前是模拟器手势不到位）。详见试玩报告。
**v3.4.23**：苏念三个视角门槛原借用林诗雨记忆（逻辑错配），改互斥记忆数组任一解锁。
**v3.4.22**：视角从互动节点降级为可选补充，快进不再被视角节点卡住。
**v3.4.21**：确认按钮灰置时自动补「还没完成交互——XX 目前不可用」说明。
**v3.4.19~20**：71 玩法说明补「收尾」行 + 视角节点 1→13（诗雨/夏织/苏念/学姐内心独白）。
**v3.4.15**：d 链 loopText 轻量层（15 锚点既视感，162→177）——重玩氛围与快通闭环。
**v3.4.14**：全结局可达性契约（13/13 BFS）+ 移动视口全图走查（390×844，0 坏节点）+
BGM calm 组补漏（学姐夜戏 8 场景不再配日常曲）。
**v3.4.13**：**已读快通**——快进中已读玩法 300ms 自动中性收尾（点提示条可保留），
GameKit 统一层 88 玩法 + 3 基础小游戏受益；**二周目重玩约 40 分钟 → 10 分钟**。
**v3.4.12**：学姐线叙事级通读（35 节点全文走查：入口门槛/时间线/影子设定/知识顺序/分支流
全部自洽，0 修复项）——多模型协作下的内容质量验收方法定型。
**v3.4.11**：loopText 终批（132→**162**）：后日谈全部 21 + 路线入口 4 + 序章情感 5；
**计划完结**——剩余缺口（d 链玩法 prompt/转场短句）明确不做，理由入档。
**v3.4.10**：SW 新版本提示（5 分钟轮询 + 刷新 toast，PWA 更新通道）+ 关于页「版本更新」
折叠日志（changelog 契约锁首条=当前版本）。
**v3.4.9**：e2e 全图运行时走查（`npm run test:graph`，441 节点逐一执行，双内核 28s 零坏节点）；
走查揪出并修复真缺陷：迷你游戏浮层挂 body 逃出引擎清理/减动效作用域 → 改挂 #game。
**v3.4.8**：reduce-motion 三组合验证（系统/设置双通道独立生效）。
**v3.4.7**：引擎 UI 拆分（14 个浮层渲染器 → js/ui/panels.js，engine 2,439 行）。
**v3.4.5~6**：loopText 批次四（女主 good 链+共通关键对话）+「她说」密度抽检制。
**v3.4.3~4**：打包脚本修复（含 BGM 10MB）+ 测试加速前置 **https://play.sbbz.tech:2096/** +
回响 Tab 扩展（自由回信入列）+ e2e firefox。
（Phase 3 债务清偿 v3.3.18~v3.4.2 见文档索引；以下为 v3.3.x 历史记录）
**v3.3.17**：CG 位图全量接入——11 张 CG 全部换成 AI 位图（1600×960 JPEG，合计约 2.3MB，
水彩插画风 + 暖色黄昏基调，人物外观设定统一）；样张改名 `cg_meet_shiyu.jpg` 统一命名；
SW 预缓存补齐 11 张（离线图鉴可看），静态契约测试补资源存在性；内联 SVG 保留为兜底路径。
**v3.3.16**：CG 位图支持 + 首张样张——CGS 新增可选 `img`（优先于内联 SVG），
图鉴卡片与大图查看器统一走 `cgArt()`；「走廊的初次相遇」接入 AI 位图（1600×960，355KB）
用于确认美术风格，后续批量只需产图 + 加一行 `img`，未替换的 CG 继续用 SVG。
**v3.3.15**：真实 BGM 落地——5 个场景 mood 接入自托管免版权 Ogg 曲目
（daily / bright / sad / calm / active，Patrick de Arteaga，CC BY 4.0，合计约 8MB），
双曲交叉淡入淡出 1.2 秒、循环播放、自动播放被拦截时等用户手势重试；音频缺失时回退原程序化配乐；
SW 预缓存加入曲目（离线可听），「关于」页补音乐与字体署名，设置面板 BGM 音量滑杆同步作用于真实曲目；
e2e 新增 BGM 解码断言。
**v3.3.14**：学姐线多周目文本（Phase 2 · P2-1a）——学姐线 13 个高信号节点补 loopText
（senior_2/3/4a/4b/4c/5/6/7/8/10/11/14/ending，64→77 节点），按「加深不反转」书写。
**v3.3.13**：存档增强 + 新手引导（Phase 1 · P1-4 / P1-7）——存档槽支持重命名、单槽导出 / 导入
（本地 JSON）；新档首次弹出可跳过的新手引导（`tutorialSeen` 只出现一次）。
**v3.3.12**：设置扩展（Phase 1 · P1-3）——新增「减少动效」开关（停粒子 + 关动画过渡，与系统偏好
叠加）与「界面字号」缩放（`--ui-scale`，0.9–1.3，实时生效）；均纳入 `DEFAULT_SETTINGS` 与设置键契约。
**v3.3.11**：CG 大图查看器（Phase 1 · P1-2）——图鉴中点击已解锁 CG 弹出放大视图，
←/→ 切换、Esc 或点击空白关闭；浮层 class 以 `-layer` 结尾，自动纳入交互锁与返回标题清理。
**v3.3.10**：键盘无障碍 + 数据统计（按完整计划 Phase 1 推进，P1-1 / P1-5）——选项/信件按钮支持
方向键移动、Enter/Space 确认、数字键 1-9 快选，补 `role`/`aria` 与 `:focus-visible` 焦点环；
新增「数据统计」浮层（剧情进度/结局/CG/关键词/合成/记忆/周目/累计时长）；累计时长写入独立
`STATS_KEY`（不碰剧情 flags）。
**v3.3.9**：共通线与后日谈多周目文本——`d2_library_8 / d2_field_5 / d2_art_3 /
d2_senior_easter_3 / d2_senior_easter_4 / afterword_three / afterword_4 / afterword_stamp /
afterword_autumn / afterword_wall` 共 10 个高信号节点补 loopText（54→64 节点）；并产出
**下一步开发完整计划**（分阶段任务清单）。
**v3.3.8**：女主线多周目文本扩展——诗雨 `sy_9 / sy_13_good / sy_11_bad`、夏织
`xz_7 / xz_9 / xz_14_good`、苏念 `sn_6 / sn_9 / sn_13_good` 共 9 个高信号节点补 loopText
（45→54 节点），均按「加深不反转」原则书写；引擎运行时无逻辑改动。
**v3.3.7**：图鉴标题 + 多周目文本——inbox / 自由回信 / 视角三处字符串 memory 补 `memoryTitle`
（15 个，图鉴卡片不再显示 id）；d4_night_family×2、d10_senior_slip×2、afterword_entry 补
loopText（40→45 节点）；新增「字符串 memory 都配 memoryTitle」「loopText 结构规范」契约（42 项）。
**v3.3.6**：限时消息持久化 + 焦点陷阱 + 引擎瘦身——inbox 倒计时改为持久化首次打开时间戳
（反复开关不再无限重置）；浮层焦点陷阱（Tab 不再逃逸到背景）；快进模式「跳过已读」自动连跳；
localhost 也注册 Service Worker（e2e 可覆盖）；删除 engine.js 中与 `js/games/*.js` 重复的
66 块 `node.xxx` schema 注释（-904 行）；e2e 补 SW / 焦点 / 倒计时断言。
**v3.3.5**：交互 / 无障碍 / 设置面板修复——打字机对白区改用 `aria-busy`（避免屏幕阅读器逐字
播报）；修复 `settings.sfx` 不存在导致音效总开关恒假，改为按音效音量判定；设置面板新增
「背景音乐音量」滑杆；`perspective-layer` 补 class（视角浮层不再逃过交互锁/清理）；minigame
节点隐藏对话框；删除选项空回执死代码；新增 settings 键白名单契约（40 项）+ e2e 滑杆断言。
**v3.3.4**：记忆/图鉴数据契约再修复——inbox 免费回信记忆取 id 错误（字符串取 `.id` 回退成
匹配键，写入 `brave` 等英文 id）；inbox 2 组分支互斥记忆（诗雨·凌晨 / 夏织·教练）共用 id
→ 拆分独立；性格画像补齐 8 维度中文映射与默认结构（careful/patient/calm/creative 原显示
英文）；唯一性契约升级为对象 + 字符串全覆盖并修正 requires_memory 自证口径，新增 personality
白名单契约（39 项）。
**v3.3.3**：CG 解锁缺口修复——cg_festival「学园祭之夜」写了但从未有节点 cg_unlock 引用
（玩家永远拿不到），接入后日谈开篇；深度审计全数据引用（结局/CG/关键词/配方/requires_*
无断链，requires_memory 修正口径后全部有效）；consistency 新增 CG 解锁点与
requires_memory 契约（38 项）。
**v3.3.2**：分支记忆 id 独立化——修复 7 组分支互斥记忆共用 id（saveMemory 按 id 去重，
后解锁分支的记忆被吞、图鉴缺分支记忆），15 处拆分独立 id，二周目可补齐；consistency
新增 memory id 全局唯一契约（36 项）。
**v3.3.1**：图鉴收集率统计——结局图鉴 / CG 图鉴 / 关键词面板顶部新增收集进度条
（结局 x/13、CG x/11、关键词/合成/记忆计数），一眼看到收集缺口；记忆存档新增 title
字段，记忆卡片展示友好标题（旧存档无 title 回退 id）；e2e 补收集进度断言。
**v3.3.0**：学姐线形态 A——二周目（loopCount≥1 且解锁 true_unbroken）第 5 日出现隐藏
第 4 选项「⟲ 去旧校舍找学姐」；24 节点专属剧情（3 选择点 + 自由写信 4 分支 + 4 段记忆 +
CG「看见」+ SIDE 结局，图鉴 13 张）；引擎新增 requires_ending 过滤；修复 free letter
回信记忆对象格式既有 bug（4 组，改字符串 id + 引擎兼容旧数据）+ consistency memory 契约。
**v3.2.4**：字体子集重建——修正 noto-cjk 源地址并补齐 91 个缺失汉字（覆盖检查 0 缺失）；
语法测试改为扫描全部 `js/**/*.js` 与 `sw.js`。**v3.2.3**：部署链路去 GitHub CI/CD——移除全部 GitHub Actions
workflow（GitHub 仓库降级纯备份），服务器改 root cron 每 3 分钟自动拉取部署
（gitee 主源→github 备源，rsync + 版本校验）；本地测试为唯一门槛，push 后不阻塞等 CI；
新增根目录「经验」文件夹沉淀 4 类经验。**v3.2.2**：多周目内容纵深 + 游玩体验——P1-1
主线 39 节点新增多周目差异化文本（loopText 随循环次数变化）；P1-2 合成系统扩展
（回忆 6→11 段、配方 7→11 条）；P1-3 学姐线形态 B（后日谈学姐视角回忆 3 节点）；
P0-2 符号兜底（91 汉字缺字已于 v3.2.4 补齐）；P2-1 关于页反馈入口 + GAME_VERSION 常量；
P2-2 首屏性能（脚本 defer + gzip）；P3 存档审计（107 键安全）。此前 v3.2.1：e2e 浏览器
回归落地并接入 CI；v2.8.5 → v3.2.0：工程债务清偿、功能增强、剧情治理、表现升级。

详细内容见 → [docs/20261025-0733-整体分析与下一步建议-GLM.md](docs/20261025-0733-整体分析与下一步建议-GLM.md)
（学姐线通读 → [docs/20261025-1300-学姐线叙事通读报告-GLM.md](docs/20261025-1300-学姐线叙事通读报告-GLM.md)；
loopText 完结 → [docs/20261025-1240-loopText终批完结-GLM.md](docs/20261025-1240-loopText终批完结-GLM.md)）

## 【下一步待实现】

**当前状态（v3.5.191，2026-12-20 23:55）**：版本 3.5.191 / 指纹 `3.5.191-a143f966`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；离线回归 12 条断言 / 56s；三个等待变量 `GAYME_RETRY_SLEEP`/`GAYME_VERIFY_SLEEP`/`GAYME_HEADERS_SLEEP` 默认与实测一致。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.191 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：剩余 30s 花在等超时，可选加 `GAYME_FETCH_TIMEOUT`（默认 12s 不变）再压。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2350-离线回归压到56秒-v3.5.191-Doubao.md)、[下一步待实现](docs/20261220-2350-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2350-当前开发进度-Doubao.md)。

**上一状态（v3.5.190，2026-12-20 23:05）**：版本 3.5.190 / 指纹 `3.5.190-9f166873`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；`npm run test:verify-release` 12 条断言 / 约 78s，覆盖全绿、抖动 000、站点离线、产物空体、404 判读五类分支。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.190 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：抖动模式仍占 30s，可只对 2 条关键路径断连压到 40s 内。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2300-空体护栏离线回归-v3.5.190-Doubao.md)、[下一步待实现](docs/20261220-2300-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2300-当前开发进度-Doubao.md)。

**上一状态（v3.5.189，2026-12-20 21:40）**：版本 3.5.189 / 指纹 `3.5.189-a602a234`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检脚本五类分支（全绿/4b/404/抖动 known/离线 fail）均可在本地 3s 内回归。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.189 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：假站点可再加「慢响应 sleep 3s」验 `--max-time` 超时分支。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2140-假站点抖动与离线模式-v3.5.189-Doubao.md)、[下一步待实现](docs/20261220-2140-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2140-当前开发进度-Doubao.md)。

**上一状态（v3.5.188，2026-12-20 20:40）**：版本 3.5.188 / 指纹 `3.5.188-0609013f`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检脚本已能在本地离线整轮回归（`npm run test:verify-release`）。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.188 后跑线上自检，确认 known 明细出现并记录两条；随后 `fast` 单画像冒烟；发版前全量 11 画像。
3. **P2**：假站点加「50% 丢连接 / 整站离线」模式，离线验 000→known 与离线→fail 的分流。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2035-假站点harness入库-v3.5.188-Doubao.md)、[下一步待实现](docs/20261220-2035-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2035-当前开发进度-Doubao.md)。

**上一状态（v3.5.187，2026-12-20 19:35）**：版本 3.5.187 / 指纹 `3.5.187-d8e7aab4`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检工具能在汇总处打出 known 明细。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.187 后跑线上自检，确认汇总处出 `K1/K2` 明细并记录本轮 known 两条；随后 `fast` 单画像冒烟；发版前跑全量 11 画像（约 15–25 分钟）。
3. **P2**：假站点 harness 收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1935-自检汇总打印已知告警明细-v3.5.187-Doubao.md)、[下一步待实现](docs/20261220-1935-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1935-当前开发进度-Doubao.md)。

**上一状态（v3.5.186 线上核对后，2026-12-20 18:32）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.186-b0105b0a`；线上 v3.5.186 自检连续两轮 0 失败，产物逐字节一致。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：`fast` 单画像线上冒烟（v3.5.186 只改自检脚本与头注，冒烟用于确认）；发版前跑一轮全量 11 画像（约 15–25 分钟）。
3. **P2**：汇总行打出本轮 known 条数便于跨轮比对；假站点 harness 可收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮核对报告](docs/20261220-1832-线上3.5.186自检全绿-v3.5.186-Doubao.md)、[下一步待实现](docs/20261220-1832-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1832-当前开发进度-Doubao.md)。

**上一状态（v3.5.186，2026-12-20 17:34，验证+工具轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.186-b0105b0a`；发版自检可在 5 分钟内跑完并给出「24 通过 / 0 失败 / 2 known」。线上 v3.5.185 已核对，本轮推送后自动部署 3.5.186。

1. **P0 待拍板**：是否对外发版（自检已稳定全绿，具备条件）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.186（预期 0 失败，engine 产物因头注再长一点）。
3. **P2**：汇总行可加「本轮 known 条数」便于跨轮比对入口质量；假站点 harness 可考虑收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1734-线上3.5.185自检首绿与取数容错提到4次-v3.5.186-Doubao.md)、[下一步待实现](docs/20261220-1734-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1734-当前开发进度-Doubao.md)。

**上一状态（v3.5.185，2026-12-20 16:37，工具+测试轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.185-0121c7f3`；自检脚本已能把「入口层 000」与「目录泄露」分开判。线上 v3.5.184，本轮推送后自动部署 3.5.185。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.185（1–4 段全绿、[4b] 五产物 5/5、第 5 段 7/7 或 known、整轮 <5 分钟）。
3. **P2**：假站点 harness 可考虑收进 `tools/test-fixtures/` 做成 `test:verify-release`（注意别拖慢 `npm test`）；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1637-自检区分入口抖动与目录泄露-v3.5.185-Doubao.md)、[下一步待实现](docs/20261220-1637-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1637-当前开发进度-Doubao.md)。

**上一状态（v3.5.184，2026-12-20 15:50，验证+工具轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.184-48e0ab60`；发版自检可在 5 分钟内跑完并给出汇总（23 通过 / 2 假失败）。线上 v3.5.183 已核对，本轮推送后自动部署 3.5.184。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.184（改动只碰自检脚本，目标 1–4 段 + 4b 全绿、整轮 <5 分钟）。
3. **P2**：404 检查的 000 口径——同一轮 `/VERSION` 为 200 时应记 `known` 而非 `fail`，否则每轮固定留 2 条假失败；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1550-线上3.5.183自检与404检查时长收口-v3.5.184-Doubao.md)、[下一步待实现](docs/20261220-1550-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1550-当前开发进度-Doubao.md)。

**上一状态（v3.5.183，2026-12-20 14:35，工具+测试轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.183-07ab9cdf`；发版自检已能逐字节核对五个产物，线上 v3.5.182 实测 5/5 一致。线上仍是 v3.5.182，本轮推送后盒子 cron 自动部署 3.5.183。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：用新 `verify_release.sh` 核对线上 v3.5.183（目标 4b 五条全绿 + 敏感路径 7/7）；两处观测项（`sunan` 2 浮层 / `constellation` 截选项）转「等触发」，靠全量回归取证。
3. **P2**：自检脚本时长优化（第 5 段 7 条串行 + 重试会拖到 290s，404 检查可只重试 1 次）；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1435-发版自检补产物逐字节核对与入口重试-v3.5.183-Doubao.md)、[下一步待实现](docs/20261220-1435-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1435-当前开发进度-Doubao.md)。

**上一状态（v3.5.182，2026-12-20 13:28）**：线上 v3.5.182 核对全绿（版本 / health / 首页 6 处指纹 / 三文件 `cmp`），`fast` 冒烟 202 步 / 63.5s / 0 报错；`npm test` **159/159**，指纹 `3.5.182-defb1b02`；`docs/` 919/919 + `经验/` 16/16 收录、0 断链。

1. **P0 待拍板**：是否对外发版（线上已具备条件）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1**：发版前可跑一轮线上全量 11 画像作最后保险（首轮常有 1–2 个入口超时需补跑，约 15–25 分钟）；两处未定性改口径：`sunan` 2 浮层再取样 2 次仍未复现、`constellation` 截选项无法定向取样（不是画像名，是剧情节点），两条都转「等触发」，靠全量回归自动取证。
3. **P2**：`docs/analysis/`（17 篇外部分析）是否纳入索引契约需先筛；验证脚本统一「200 + 非空 + `cmp` 0 + size 对照」四件套；`WAIT_TIP.delay` 等常量收口暂缓。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮核对报告](docs/20261220-1234-线上部署核对与fast冒烟-v3.5.182-Doubao.md)、[下一步待实现](docs/20261220-1234-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1234-当前开发进度-Doubao.md)。

**上一状态（v3.5.182，2026-12-20 11:26，测试+文档轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖；`npm test` **159/159**，指纹 `3.5.182-defb1b02`；`docs/` 顶层 919/919 + `经验/` 16/16 全部被索引收录、0 断链。本轮只动测试与文档，未部署、未跑 e2e。

1. **P0 待拍板**：是否对外发版（线上仍 v3.5.180）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：v3.5.182 部署核对（`/VERSION`、health `database=ok`、首页 6 处指纹、`engine/post/sw` 三文件 `cmp`）+ 线上 `fast` 冒烟（验证轮不升版）。
3. **P2 工程存量**：`docs/analysis/`（17 篇外部分析）是否纳入索引契约需先筛；`WAIT_TIP.delay` 等看护常量收口暂缓；两条未定性（`sunan` 2 浮层 / `constellation` 截选项）继续取样。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1126-索引契约扩到经验目录并补收3篇-v3.5.182-Doubao.md)、[下一步待实现](docs/20261220-1126-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1126-当前开发进度-Doubao.md)。

**上一状态（v3.5.181，2026-12-20 02:46，测试+文档轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；`npm test` **159/159**（consistency 60 条，新增第 60 条文档索引契约），指纹 `3.5.181-c58b7df1`；`docs/` 顶层 919 篇 **全部被索引收录、0 断链**。本轮只动测试与文档，未部署、未跑 e2e。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶（三项涉及玩法变更，拍板前不碰）。
2. **P1 下一轮首选**：v3.5.181 部署核对（`/VERSION`、health `database=ok`、首页 6 处指纹、`engine/post/sw` 三文件 `cmp`）+ 线上 `fast` 冒烟（验证轮不升版）。
3. **P2 工程存量**：索引契约只覆盖 `docs/` 顶层，`docs/analysis/` 与 `经验/*.md` 尚未纳入（扩面前先确认存量是否都该收）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项）继续取样。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-0246-文档索引补齐漏收文档并加一致性契约-v3.5.181-Doubao.md)、[下一步待实现](docs/20261220-0246-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-0246-当前开发进度-Doubao.md)。

**上一状态（v3.5.180，2026-12-18 16:02，验证轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.180 线上 **全量 11 画像 11/11、0 控制台错误、3,969 步**（首轮 10/11 + `xiazhi` 单画像补跑 1/1，落点与 v3.5.179 一致；仅 `fast` 等加载 1 拍 0.2s；含补跑入口失败 5/16 约 31.3%，全部 `page.goto ERR_TIMED_OUT`，维持收窄到 Instabox 盒子 / 隧道入口层）；lazy-csp 已拆共享 harness + 4 分区 + 17 行入口，`npm test` **158/158**（consistency 59 条）、`lazy-csp` Chromium 22/22、audit 637/637 + 979 边，指纹 `3.5.180-546ce9ee`。

1. **P0 线上验证**：v3.5.180 部署核对 + `fast` 冒烟 + 全量 11 画像回归均已完成（16:02 CST，合并 11/11、3,969 步、0 报错；首轮 10/11，`fast`/`lazy` 重开 1 次通过、`xiazhi` 用尽后补跑 1/1 首跑即过）；入口层抖动只影响 `page.goto`（5/16 次失败），进页后 0 卡住 0 报错，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.180 全量 11/11、连续多版本稳定）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 已拆（v3.5.180）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，本轮均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（本轮救回 `fast`/`lazy` 2 个，`xiazhi` 补跑首跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1604-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1604-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1604-线上全量11画像回归-v3.5.180-Doubao.md)。

**上一状态（v3.5.180 源码与部署，2026-12-18 15:13，P2 #13 后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；`lazy-csp.e2e.mjs` 已拆成共享 harness + 4 个分区用例 + 17 行入口，22 条用例不丢；`npm test` **158/158**（consistency **59 条**）、`lazy-csp` Chromium **22/22**（171.5s）、`audit --strict` 637/637 + 979 边，指纹 `3.5.180-546ce9ee`；线上 **已部署 3.5.180**（15:16:10 CST `/VERSION=3.5.180`、15:16:51 CST health `version=3.5.180`/`database=ok`、首页指纹 6 处、engine/post/sw `cmp` 一致）+ `fast` 冒烟首跑通过 205 步/66.9s/0 报错 → `shiyu_normal`。

1. **P0 线上验证**：v3.5.179 全量 11 画像合并 11/11、3,820 步、0 报错（14:58 CST，首轮 9/11 + `sunan`/`xiazhi_rev` 补跑 1/1 + 1/1）；v3.5.180 仅测试脚本/头注/版本号变化，部署核对 + `fast` 冒烟通过，全量 11 画像未重跑；入口层抖动只影响 `page.goto`，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.180、v3.5.179 全量 11/11）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：~~`lazy-csp.e2e.mjs` 拆分~~ 已完成 v3.5.180（helper + load/gap/hedge/gamekit 四分区 + 17 行 runner；未加 npm 分区脚本，CI 全量清单契约会红且重复跑）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（v3.5.179 全量首轮救回 `sunan_web` 1 个、2 个补跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1513-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1513-当前开发进度-Doubao.md)、[lazy-csp 拆分报告](docs/20261218-1513-lazy-csp拆分共享harness与4个分区-v3.5.180-Doubao.md)。

**上一状态（v3.5.179 验证轮后，2026-12-18 14:59）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.179 线上 **全量 11 画像 11/11、0 控制台错误、3,820 步**（首轮 9/11 + `sunan` / `xiazhi_rev` 单画像补跑各 1/1，落点与 v3.5.178 一致；仅 `fast` 等加载 2 拍 0.2s 级；入口失败 9/20 约 45%，`/VERSION` 探活 9 次仅 3 次 200、6 次 8–10s 超时，维持收窄到 Instabox 盒子 / 隧道入口层）；同一 kind 玩法浮层重复 `createShell` 先收旧层（P2 #12，v3.5.179）已上线；`npm test` 157/157、lazy-csp 22/22、audit 637/637 + 979 边，指纹 `3.5.179-7047c96c`。

1. **P0 线上验证**：v3.5.179 部署核对 + `fast` 冒烟 + 全量 11 画像回归已完成（14:58 CST，合并 11/11、3,820 步、0 报错；首轮 9/11 + `sunan` / `xiazhi_rev` 补跑 1/1 + 1/1）；入口层抖动只影响 `page.goto`（9/20 次失败），进页后 0 卡住 0 报错，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.179 全量 11/11、连续多版本稳定）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,500+ 行 / 22 条待拆；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（本轮救回 `sunan_web` 1 个，2 个用尽后单画像补跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1459-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1459-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1459-线上全量11画像回归-v3.5.179-Doubao.md)。

**上一状态（v3.5.179 源码与部署，2026-12-18 13:13）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.179 已部署核对 + 线上 `fast` 冒烟通过（同一 kind 玩法浮层重复 `createShell` 先收旧层，P2 #12 完成；`npm test` 157/157、lazy-csp 22/22、audit 637/637 + 979 边，指纹 `3.5.179-7047c96c`；`89473d9` 推双远端，13:15:10 CST `/VERSION=3.5.179`、health `version=3.5.179`/`database=ok`、首页指纹 6 处、post/engine/sw/gamekit 与本地一致，`fast` 重开 1 次后 206 步/62.9s/0 报错 → `shiyu_normal`）；最近线上全量 v3.5.178 为 **11/11、0 报错、3,891 步**（首轮 10/11 + `shiyu_bad` 单画像补跑 1/1）。

1. **P0 部署与线上验证**：v3.5.179 部署核对 + 线上 `fast` 冒烟已完成（13:15–13:16 CST，重开 1 次后 206 步/62.9s/0 报错 → `shiyu_normal`）；v3.5.179 线上全量 11 画像回归待跑。入口层抖动口径同 v3.5.178（P0 #3 维持收窄到 Instabox 盒子 / 隧道入口层，产品代码暂不动，验收侧重试封装已落地 v3.5.176）。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,500+ 行 / 22 条待拆；`createShell` 同 kind 去重已完成（v3.5.179）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1313-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1313-当前开发进度-Doubao.md)、[同 kind 玩法浮层重复创建先收掉旧层](docs/20261218-1313-重复创建同种玩法浮层先收掉旧层-v3.5.179-Doubao.md)。

**上一状态（v3.5.178，2026-12-18 13:02，验证轮）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.178 **全量 11 画像 11/11、0 报错、3,891 步**（首轮 10/11 + `shiyu_bad` 单画像补跑 1/1，落点与 v3.5.175 基线一致；等加载仅 `fast` 3 拍 0.2s 级）；构建脚本单跑自动重算指纹（v3.5.178，P2 #14 完成）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）。

1. **P0 线上观察**：v3.5.178 全量回归入口失败 9 次 / 21 次导航尝试（约 43%），同期 `/VERSION` 探活 6 次 2 次 6s 超时、成功时 1.10–1.29s，单局耗时较基线偏慢但进页后 chunk/剧本/标题加载全为 1 次成功 0 超时——已收窄到 Instabox 盒子 / 隧道入口层，产品代码暂不动，验收侧重试封装已落地 v3.5.176，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,400+ 行待拆；`createShell` 同 kind 去重；`WAIT_TIP.delay` 等看护常量收口；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1302-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1302-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1302-线上全量11画像回归-v3.5.178-Doubao.md)。

**上一状态（v3.5.178，2026-12-18 11:18）**：0 孤儿、0 断链（637 节点 / 979 条边），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.178 已部署核对（`/VERSION=3.5.178`、health `version=3.5.178`/`database=ok`、首页 `3.5.178-56f03748` 6 处、engine/sw 与本地逐字节一致），`fast` 冒烟第 1 次 goto 超时自动重开 1 次后通过 202 步/60.1s/0 报错 → `shiyu_normal`；构建脚本单跑自动重算指纹（v3.5.178，P2 #14 完成）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）；v3.5.176 线上全量合并 11/11、0 报错、3,730 步。

**上一状态（v3.5.177，2026-12-18 10:57）**：0 孤儿、0 断链（637 节点 / 979 条边），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.177 已部署核对（`/VERSION=3.5.177`、health ok、首页 `?v=3.5.177-92490c7d`、post/engine 含 `focusNodeContent`），`fast` 冒烟 207 步/67.3s/0 报错 → `shiyu_normal`；v3.5.176 线上全量合并 11/11、0 报错、3,730 步（`explore` 补跑第 3/3 次过）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）。

**上一状态（内容路线，2026-12-09 起）**：三线按骨架 4 章 × 8 场景、每线 7,000–8,000 字扩写，每线 3 个中段选择 + 1 个最终三选一、各 3 结局；v3.5.107 后三线全部进入区间。

**v3.5.71 持久化环境修复（2026-12-08 13:54 CST，13:57 CST 已部署）**：`test:persistence` 已从“浏览器启动失败”修到 **8/8**；测试会自动在用户缓存/盒子预装目录找可用 Chromium，刷新后先加载 post 等完整 `Saves` 再断言关键词/槽位。顺带修掉 `window.__game.saveToSlot()` 在浮层关闭时的 `overlayBody` 空引用；正常存档浮层保存仍刷新槽位。**P0（已完成）**：线上 `/VERSION=3.5.71`、首页指纹 `3.5.71-f0b489d8`、health 3.5.71 均核对；390×844 实际开局后，浮层关闭直写槽位成功、打开浮层 9 槽位正常渲染、错误 0。**P1**：可把 `findChromiumExecutable()` 抽到共享 helper，减少其他浏览器测试同类环境坑；单独做、逐个回归。**P2**：持久化测试 48.5s，可只让第 4/5 节加载 post 缩短，但不能把关键词断言退回标题门面。详见 [持久化环境修复](docs/20261208-1354-持久化环境修复-v3.5.71-Doubao.md)、[下一步](docs/20261208-1354-下一步待实现-Doubao.md)。

**上一状态（v3.5.70 压缩库去重已上线，2026-12-08 13:37 CST）**：post 不再重复打包 `fflate`/`save-codec`，raw 省 34,495 B、Brotli 省 11,980 B；title 与首屏 4 请求不变。线上已核对 `/VERSION=3.5.70`、health 3.5.70、post 182,250 B 且 `fflate` 命中 0；线上压缩设置专项 `textSpeed=43`、`codecSame=true`、`fflateSame=true`、错误 0。**P1**：评估 fflate 按需 chunk（仅 localStorage 出现 `ZL1:` 才加载）或最小 ESM 构建；必须同时看压缩设置用户的 `titleReady`、首次点击与设置生效，不能只砍体积。**P2**：补 `test:persistence` 的 Playwright `chromium_headless_shell-1248`，或给测试加完整 Chromium `executablePath` 回退。详见 [压缩库去重](docs/20261208-1332-压缩库去重-v3.5.70-Doubao.md)、[下一步](docs/20261208-1332-下一步待实现-Doubao.md)。

**v3.5.69 弱网点击已测（2026-12-08 11:12 CST，只读，本地同代码）**：48/48 点击早于 `Engine.ready`；`title+200` 的 on 臂 Engine 被 story 在途拖慢 **+115.3ms（4G）/+268.2ms（Fast 3G）**，但 `click→story` 仍省 **510.0/1326.6ms**；`interactive+800` 4G story 6/6 已完成（25.5ms）、Fast 3G 6/6 在途（318.9ms）；story 48/48 仅 1 条请求。**下一步 P0**：主站 12:53:47 CST 冷却结束后，用同一脚本线上复跑 4G/Fast 3G，确认 edge TTFB 下早点击 Engine 延迟是否仍为百毫秒级；P1 才考虑“点击时取消/降速 story 预取”的 A/B（需同时看 `Engine.ready` 与首个剧情节点可见时间，不能只看 click→story）。详见 [弱网点击](docs/20261208-1112-弱网点击竞争-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-click-20261208/README.md)。

**v3.5.69 弱网首屏复核（2026-12-08 10:33 CST，只读）**：4G/Fast 3G 各 6×2 已完成，首屏无回归：titleReady 前 story **0B**、24/24 LCP 早于 story、总字节 281,510B 与 story 87,700B×1 两臂相同；4G titleReady +140.5ms/LCP -24ms、Fast 3G -199.1ms/-232ms，方向相反且 CI 含 0。**不调 rIC timeout**。下一步 P0 改为弱网点击与 `Engine.ready` 竞争：on 臂 12/12 在 post/engine 在途时发 story；建议在 Fast 3G 下 `interactive+800ms`/`titleReady+200ms` 点击，记录 engine 完成、click→story、story 是否仍 1 条。详见 [弱网首屏](docs/20261208-1033-弱网首屏测量-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-network-20261208/README.md)。

**v3.5.68 剧情包传输测量（2026-12-08 09:41 CST，只读）**：`story.bundle.js` gzip 87,700B / 解码 302,832B；真实点击 6 次 click→story 中位 **878ms**，其中 story 传输 **763ms（87%）**、TTFB **690ms**、下载仅 87ms；6/6 次点击时 story 请求尚未开始。只 preload 字节原型（不执行）baseline **1,077→172ms（-84%）**，story 仍 1 条请求、点击前 Engine.ready=false、CSS 仍 print；代价是标题页多 87.7KB，与 post/engine 并发。落地前需补 titleReady/LCP/弱网 A/B，待拍板。另发现 `sw.js` story 预缓存用指纹、运行时用 `?v=3.5.68`，缓存键不一致。详见 [剧情包传输](docs/20261208-0941-剧情包传输测量-Doubao.md)、[证据](qa-results/story-transfer-20261208/README.md)。

**v3.5.68 首帧预取（2026-12-08 09:22 CST，已上线）**：click→story 中位 **1021.4→899.2ms（-122.2ms，-11.96%）**，绝对 story-start 中位 **4039.1→3774.5ms（-264.6ms）**；`prefetch-game` 比 titleReady 早 **217.8ms**；post/engine 各 1 次请求。限制：6×2、两个网络尖刺保留、只测 Chromium、北京 VM、`interactive+800ms` 点击锚点；Safari/iOS、Firefox 未测。下一步优先**边缘/CDN**和 **post 67KB 传输**，不再继续提前触发点；title 合并/主包 A/B、首张 CG 单独拆仍待做。详见 [首帧预取](docs/20261208-0922-首帧预取-v3.5.68-Doubao.md)、[下一步](docs/20261208-0922-下一步待实现-Doubao.md)。

**上一状态（v3.5.67）标题可见后预取（2026-12-08 09:05 CST，已上线）**：click→story 中位 **1541.6→970.3ms（-571.3ms，-37.1%）**；post/engine 各 1 次请求，预取阶段不执行、不切 CSS。限制：3×2、只测 Chromium、北京 VM、`CLICK_DELAY_MS=800` cap 在自动预热前；Safari/iOS、Firefox 未测。下一步候选：预取 story 是否值得、title 合并/主包 A/B、首张 CG 单独拆。详见 [可见后预取](docs/20261208-0905-可见后预取-v3.5.67-Doubao.md)、[下一步](docs/20261208-0905-下一步待实现-Doubao.md)。

**边缘方案调研（2026-12-08 08:35 CST，只读）**：北京→Instabox 首字节 0.9–1.1s；腾讯云上海 TTFB 142ms（热）/224–418ms（冷），但 5MB HTTP 下载 10.32s（约 4.1Mbps），15.1MB 首访约 30s，**全量迁移前必须先升带宽**；香港路径参考 TTFB 0.2–0.3s。推荐先试 EdgeOne/ESA“全球（不含中国大陆）”CNAME + 静态缓存，`/api/` 回源 Instabox；Cloudflare 免费版实测 0.63s 不推荐，CloudFront 中国区已停止接新客户。详见 [边缘方案调研](docs/20261208-0835-边缘方案调研-Doubao.md)。

**首屏耗时拆分（2026-12-08 08:40 CST，只读）**：10 次中位 TTFB 1408ms、标题可见 1884ms、LCP 1900ms、`Engine._titleReady` 2129ms；2KB `main.bundle.js` 仍等首字节 354ms；点击“开始新游戏”到剧情 1665ms，打开到剧情约 3.8s。CSS/字体不在 LCP 关键路径；先动 edge、title、post/engine。详见 [首屏耗时拆分](docs/20261208-0840-首屏耗时拆分-v3.5.66-Doubao.md)。

**当前状态（v3.5.66，2026-12-08 07:55 CST）**：5 首 BGM 已压到 96kbps Vorbis，总 8,378,120→4,925,021B（-41.22%），版本化 `?v=` 绕过 immutable 并清理旧 BGM 缓存；`npm test 93/93`、`test:e2e 1/1`、`test:lazy:csp 3/3`、4G 预算 420ms/5.4MB、`test:account 36/36`、`test:cloud 7/7`；07:54:24 CST 部署 `result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.66`。下一步主项：Safari/iOS 真机 BGM、人工听感/ABX 拍板、线上首播量化；q1/80k 与 Opus 48k 仅作备选，未拍板前不改。详见 [下一步待实现](docs/20261208-0755-下一步待实现-Doubao.md)。

**上一状态（v3.5.65，2026-12-08 07:35 CST）**：title preload 已上线，`fetchpriority="low"`；A/B title 就绪提前约 330ms、bootHidden 提前约 71ms；`npm test 92/92`、`test:e2e 1/1`、`test:lazy:csp 3/3`、4G 预算 PASS、`test:account 36/36`、`test:cloud 7/7`；07:33:23 CST 部署 `result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.65`、health 3.5.65。下一步主项是跨太平洋边缘（香港/新加坡或 Cloudflare），需拍板；可选补 Safari/iOS 与带 SW 二次访问。详见 [下一步待实现](docs/20261208-0735-下一步待实现-Doubao.md)。

**上一状态（v3.5.63，2026-12-08 06:38 CST）**：前端已按 429 退避：标准 `Retry-After` 优先、JSON `retryAfter` 兜底；按 `login`/`login:<username>`/`register`/`recover`/`account`/`upload` 分作用域；倒计时、按钮禁用、访客输入保留、自动上传顺延；e2e 2/2、`npm test` 91/91、`test:account` 36/36；06:38:53 CST 已部署，线上 `/VERSION=3.5.63`、health 3.5.63，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：退避常量统一来源、用户名级锁定精确化、退避持久化、跨源 expose。

**上一状态（v3.5.62，2026-12-08 05:57 CST）**：429 已补标准 `Retry-After`（秒），登录锁定与上传限流响应头均与 JSON `retryAfter` 同值；本地 900、线上 899；05:57 CST 已部署，线上 `/VERSION=3.5.62`、health 3.5.62、首页 200，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：跨源 expose、`RateLimit-*` 配额头；限流持久化仍按原拍板不做。详见 [下一步待实现](docs/20261208-0554-下一步待实现-Doubao.md)。

**上一状态（v3.5.61，2026-12-08 05:15 CST）**：reset 失败负例已并入默认全量主流程，**254 通过 / 0 失败**；`test-auto-rollback` 4/4；05:15 CST 已部署，线上 `/VERSION=3.5.61`、health 3.5.61、首页无兜底标记，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：共用 reset 断言函数、同步中断/磁盘满故障注入、备用站配置化。详见 [下一步待实现](docs/20261208-0512-下一步待实现-Doubao.md)。

**上一状态（v3.5.49，2026-12-07 18:34 CST 线上验收）**：`MULTI TAB | 本地 1/1 + 线上 1/1 | dirty=true | dirtyGen+ | 待同步 | cloud restore dirty=false | npm 91/91`。账号模块新增 `storage` 监听；另一标签写 `gayme_cloud_dirty=1` 后，本标签补 `dirty=true`、`dirtyGen` 前进、提示「本机存档已变化，待上传到云端」，面板已挂载时立即重绘；接收标签不重复排自动上传，避免两个标签并发 PUT。本地 e2e 同一浏览器上下文第二标签验证；18:34 CST 线上真实临时账号重跑：A 导入 `dirty=true`/`dirtyGen=2`，B `dirty=true`/`dirtyGen=1`/面板「待同步」，第二设备恢复 `dirty=false`，注销 200、旧会话 `user=null`、控制台错误 0，账号已清理。版本 `3.5.49`、指纹 `3.5.49-1ec98087`；下一步：跨标签上传锁、导入标签提前关闭时的自动补传。详见 [多标签待同步](docs/20261207-1821-多标签待同步-v3.5.49-Doubao.md)、[当前开发进度](docs/20261207-1821-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1821-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**上一状态（v3.5.48，2026-12-07 18:06 CST）**：`IMPORT DIRTY | 1/1 | dirty=true | gayme_cloud_dirty=1 | dirtyGen+ | 待同步 | cloud restore dirty=false | npm 91/91`。`Saves.importData()` 成功后补发 `sakura:saved`（`detail.imported=true`），账号监听标脏并排定自动同步；账号面板已挂载时主动重绘并提示「备份已导入，待上传到云端」；云端恢复继续用 `state.suppressSync` 跳过标脏、成功后清 dirty。e2e 用真实 `#cfg-import-file` 导入修改过槽位的备份，断言面板「待同步」与 `gayme_cloud_dirty=1`，并反向断言第二设备云恢复 `dirty=false`。版本 `3.5.48`、指纹 `3.5.48-57e33fde`；本地同代码 1/1；已推送 `a69620e` 并部署（18:12 CST，`/VERSION=3.5.48`、`/api/health` 正常），线上真实账号导入待验（v3.5.49 线上验收已覆盖同一导入标脏路径）。下一步：线上临时账号导入标脏、自动同步开启时是否自动上传、多标签导入补标脏。详见 [修本地导入标脏](docs/20261207-1806-修本地导入标脏-v3.5.48-Doubao.md)、[当前开发进度](docs/20261207-1806-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1806-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**上一状态（v3.5.47，2026-12-07 17:45 CST）**：`PERSIST UNCERTAIN | 5/5 | online refresh 20/20 | online 6MiB refresh 22/22 | 6291456B | 9 slots/1800 | put 1 | stale conflict rev5 | dirty false`。待核对上传改为按账号写入 `localStorage["gayme_upload_uncertain"]`：只存 `sha256 + baseRevision + gen + 稳定内容指纹`，不存整包；刷新/重开页面后启动阶段直接用 `/api/auth/me` 的云端 revision+sha256 比对，一致立即收尾，不额外 GET、不重复 PUT、不误弹冲突；本机换档则旧状态作废并进入冲突选择。稳定指纹排除 `exportedAt` 与页面加载/卸载会变的自动进度、统计记录。主站已于 16:48 CST 上线 v3.5.47；17:32 CST 真实主站临时账号验证刷新自动收尾 **20/20**（rev2、PUT 仍 1、无冲突、待核对键清除、注销 401）；17:45 CST 同版本真实主站 **6 MiB 刷新 22/22**（精确 6,291,456 B、9 槽/1800 条、PUT 仍 1、rev2、无冲突、注销 401）。下一步：真机、微信内置浏览器与 30s 默认超时；多标签待核对键作用域。详见 [待核跨刷新](docs/20261207-1613-待核跨刷新-v3.5.47-Doubao.md)、[线上 6 MiB 刷新](docs/20261207-1745-线上6兆刷新-v3.5.47-Doubao.md)、[当前开发进度](docs/20261207-1613-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1613-下一步待实现-Doubao.md)、[证据](qa-results/cloud-refresh-online-6mib-20261207/README.md)。

**上一状态（v3.5.46，2026-12-07 15:36 CST）**：`OFFLINE RECONCILE | 9/9×2 | 6MiB 9 slots/1800 | long-offline rev4 no second PUT | errors 0`。长断网恢复后自动比对 sha256：上传超时且核对 GET 也失败时只记 `sha256 + baseRevision + dirtyGen`；恢复网络重试前先 `GET /api/saves`，一致直接成功，不一致才冲突，仍连不上不 PUT。详见 [长断网自动核对](docs/20261207-1536-长断网自动核对-v3.5.46-Doubao.md)、[当前开发进度](docs/20261207-1536-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1536-下一步待实现-Doubao.md)、[证据](qa-results/cloud-offline-reconcile-20261207/README.md)。

**上一状态（v3.5.45，2026-12-07 14:58 CST）**：`HIGH ENTROPY | decision 按配额 | local-with-data 7/7 | empty-device 5/5 | compressed ~5.13M chars | deleted=true`。高熵 6 MiB 已按配额验收通过：只要求配额不足时安全失败、旧档不丢、提示正确，不要求任何 6 MiB 包必然失败，不引入 IndexedDB/分片。详见 [高熵验收口径拍板](docs/20261207-1458-高熵验收口径拍板-Doubao.md)、[当前开发进度](docs/20261207-1458-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1458-下一步待实现-Doubao.md)、[证据](qa-results/account-online-high-entropy-20261207/README.md)。

**上一状态（v3.5.44，2026-12-07 13:26 CST）**：`ONLINE LARGE | cases 4/4 | PUT 200/413 | exact 6291456B | rev1 | 9 slots/1800 history | deleted=true`。线上正式账号的 9 槽/6 MiB 大包上传、6 MiB+1 拒绝与注销清理已补；下一步补第二设备恢复 6 MiB、6 MiB 上传超时/长断网、真实 9 槽 localStorage 容量与真机，并继续拍板旧空槽语义。详见 [线上大包闭环](docs/20261207-1326-线上大包闭环-v3.5.44-Doubao.md)、[当前开发进度](docs/20261207-1326-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1326-下一步待实现-Doubao.md)、[证据](qa-results/account-online-large-20261207/README.md)。

**上一状态（v3.5.43，2026-12-07 13:02 CST）**：`ONLINE LOOP | cases 5/5 | rev1 → offline no-rev → rev2 | msg y=524-561 | deleted=true`。线上正式账号闭环已补：真实主站注册临时账号、上传 rev1、断网失败提示首屏可见、恢复网络 rev2、注销清云端；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`。临时账号 `loop19695430` 已删除。下一步补真机/微信内置浏览器、9 槽/6 MiB 大包与上传超时重试，并继续拍板旧空槽语义。详见 [线上正式账号闭环](docs/20261207-1305-线上正式账号闭环-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1305-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1305-下一步待实现-Doubao.md)、[证据](qa-results/account-online-loop-20261207/README.md)。

**上一状态（v3.5.43，2026-12-07 12:55 CST）**：`MESSAGE MOVE | old y=1639.78 → new y=524-561 | viewport 844 | account e2e 1/1 | weaknet 4/4`。已登录账号面板的上传/恢复提示已紧贴云存档操作按钮，390×844 首屏无需滚动；登录/注册/找回码页提示仍在表单底部，是否统一上移待拍板。下一步补真机/微信内置浏览器复测、线上正式账号离线上传失败闭环，并继续拍板“全手动槽删光但自动进度仍在时上传清空云端手动槽”的旧语义。详见 [提示上移](docs/20261207-1255-提示上移到云存档操作区-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1255-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1255-下一步待实现-Doubao.md)、[证据](qa-results/account-message-move-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 11:09 CST）**：`CONCURRENCY | cases 6/6 | api 1×200 + 5×409 | read 20/20 | ui 1 win 1 conflict | force rev5 | auto rev6 | pageErrors 0`。并发链路在单 Node 进程 + 临时 SQLite 下通过；下一步先拍板是否改事务内 revision 比对以支持多进程，再补双 force、9 槽/6 MiB 与弱网并发。详见 [并发验收](docs/20261207-1109-并发验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1109-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1109-下一步待实现-Doubao.md)、[证据](qa-results/cloud-concurrent-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:54 CST）**：`EMPTY SLOT | cases 11/11 | holes 4/9 rev1 | restore 4/9 | delete rev2 3/9 | all-empty rev3 0/9 | pageErrors 0`。9 槽空槽链路已跑通；测试用临时 SQLite，未写线上账号库。下一步先拍板“全手动槽删光但自动进度仍在时是否允许清空云端手动槽”，再补无自动进度的空覆盖 UI、损坏导入、9 槽弱网与并发删除。详见 [空槽验收](docs/20261207-1054-空槽验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1054-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1054-下一步待实现-Doubao.md)、[证据](qa-results/cloud-empty-slot-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:31 CST）**：`WEAKNET | main 4G/background/offline 6/6 | cloud 4/4 | slow 2557ms | offline no-rev | retry rev3 | pageErrors 0`。主站弱网/后台与云存档单槽弱网均通过；上传失败提示位置待拍板。详见 [弱网验收](docs/20261207-1031-弱网验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1031-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1031-下一步待实现-Doubao.md)、[证据](qa-results/cloud-weaknet-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:09 CST）**：`FALLBACK LIVE | gh-pages 6888dea→eb77c60 | files 217 | bytes 22128544 | verify 5/5 | local play y | live play y`。备用站已增量到 3.5.41，线上 `/VERSION=3.5.41`、`js/account.js` 含 `request_too_large`，本地与线上均开局到 `prologue_2`；只改 7 个文件，根跳转页/`_headers`/`.nojekyll` 未动。下一步补主站正式账号超大存档闭环、fallback 完整整局与真实 409 SW 302。详见 [备用站 3.5.41 上线验证](docs/20261207-1009-FALLBACK-3.5.41上线验证-Doubao.md)、[当前开发进度](docs/20261207-1009-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1009-下一步待实现-Doubao.md)、[证据](qa-results/fallback-3.5.41-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 09:45 CST）**：`LARGE SAVE UI | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | uiBodyText true | health 200 | localQuota false | recovery rev3 | pageErrors 0`。9 MiB 请求体补齐 UI 文案，不再回落为网络错误；`test:cloud:large` 1/1，`test:cloud` 7/7、`test:account` 36/36、`test:account:e2e` 1/1。提交 `1d69f58`，三远端已推送；09:51 CST 自动部署后 `/VERSION=3.5.41`、health 3.5.41、线上 account.js 文案已核对。下一步补线上正式账号超大存档闭环、真实 9 槽 localStorage 容量、上传中断重试、弱网与并发冲突。详见 [补超大存档文案](docs/20261207-0945-补超大存档文案-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-0945-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0945-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-3.5.41-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 09:26 CST）**：`LARGE SAVE | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | health 200 | localQuota false | recovery rev3 | pageErrors 0`。超大存档隔离库边界已跑通；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号超大存档闭环、真实 9 槽 localStorage 容量、上传中断重试、弱网与并发冲突。详见 [超大存档测试](docs/20261207-0926-超大存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0926-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0926-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 09:10 CST）**：`NINE SLOTS | slots 9 | upload rev1 | restore 9/9 | load 9/9 | single-slot rev2 | pageErrors 0`。9 槽云存档闭环已跑通；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号 9 槽闭环、9 槽多历史版本/删除空槽/超大存档/弱网/并发冲突。详见 [9 槽云存档测试](docs/20261207-0910-9槽云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0910-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0910-下一步待实现-Doubao.md)、[证据](qa-results/cloud-nine-slots-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:58 CST）**：`CLOUD SAVE | test:cloud 7/7 | account 36/36 | health 200/3.5.40/db ok | unauth 401 | account flag on`。云存档 7 项浏览器回归与账号 API 36 项全部通过；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号“注册→上传→第二设备恢复→注销”闭环，以及超大存档、弱网、并发冲突与 9 槽全量覆盖。详见 [云存档测试](docs/20261207-0858-云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0858-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0858-下一步待实现-Doubao.md)、[证据](qa-results/cloud-save-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:47 CST）**：`FALLBACK RUN | verify 5/5 | version 3.5.40 | sw controller refresh2 | save/load pass | true_unbroken 11 | pageerror 0`。线上备用站已从只做冒烟提升到普通分支 + 槽位 0 存读档实跑；三线 GOOD 仍是夹具预置。下一步补自然三线同档 → 真结局 → 后日谈、普通分支另外两个文案、备用站 `true_end`/`afterword`/完整整局与 9 槽存读档。详见 [备用站实跑](docs/20261207-0847-备用站实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0847-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0847-下一步待实现-Doubao.md)、[证据](qa-results/fallback-run-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:29 CST）**：`LOCAL BUILD | fingerprint 3.5.40-995b69b9 | tracked-diff 0 | true_unbroken 11 | pageerror 0`。隔离本地构建与入库 v3.5.40 逐字节一致，普通分支在本地到“未 破 环”；三线 GOOD 仍是夹具预置。下一步补自然三线同档 → 真结局、普通分支另外两个文案、后日谈其余选项/retry、fallback。详见 [本地构建验证](docs/20261207-0829-本地构建验证-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0829-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0829-下一步待实现-Doubao.md)、[证据](qa-results/local-build-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:20 CST）**：`TRUE_UNBROKEN | id true_unbroken | type LOOP ENDING | nodes 11 | pageerror 0`。主站已从“★ 真结局 ★”入口走普通选项到“未 破 环”；三线 GOOD 是夹具预置，且普通分支不会解锁 `true_end`/后日谈。下一步补自然三线同档 → 真结局、普通分支另外两个文案、后日谈其余选项/retry 分支、本地/fallback。详见 [普通分支实跑](docs/20261207-0820-普通分支实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0820-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0820-下一步待实现-Doubao.md)、[证据](qa-results/normal-branch-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:10 CST）**：`AFTERWORD | id afterword | nodes 26 | games 5/5 | pageerror 0`。主站已从“樱海后日谈”入口实际走到结局页，但 `true_end` 是夹具预置。下一步补自然三线同档 → 真结局 → 后日谈、`true_unbroken` 普通分支、后日谈其余选项/retry 分支、本地/fallback 后日谈。详见 [后日谈实跑](docs/20261207-0810-后日谈实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0810-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0810-下一步待实现-Doubao.md)、[证据](qa-results/afterword-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:00 CST）**：`TRUE END | id true_end | nodes 15 | pageerror 0`。主站已从标题“★ 真结局 ★”入口实际走到 `true_break_ending`，但前置三线 GOOD 与合成材料是测试夹具预置。下一步补“自然三线同档”、`true_unbroken` 普通分支、后日谈、本地/fallback 真结局，并评估把真结局夹具收敛为可重复测试。详见 [真结局实跑](docs/20261207-0800-真结局实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0800-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0800-下一步待实现-Doubao.md)、[证据](qa-results/true-end-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 07:19 CST）**：`FULL PLAY | local 5/5 PASS | main lazy PASS | main careful PASS | endings shiyu_good/sunian_good | console errors 0`。本地五画像全部到结局；主站 `lazy` 与 `careful` 均到 `shiyu_good`，`careful` 实际完成 45 个玩法。下一步补主站 `explore/loop/fast`、`true_end`/后日谈、fallback 整局与存档、真实 409 的 SW 302。详见 [五画像整局与主站通关](docs/20261207-0719-五画像整局与主站通关-Doubao.md)、[当前开发进度](docs/20261207-0719-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0719-下一步待实现-Doubao.md)、[证据](qa-results/full-play-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 04:44 CST）**：`SW 409 AUTO | 302 y | fallback 3.5.40 y | play y | 503 fallback-unavailable y | harddown y | fallback verify 5/5`。主站与 fallback 均已到 3.5.40；下一步做真实 InstaBox 409、首访无 SW、fallback 整局通关/存档/音频与 60 秒自恢复验证。详见 [FALLBACK 3.5.40 上线验证](docs/20261207-0444-FALLBACK-3.5.40上线验证-Doubao.md)、[下一步待实现](docs/20261207-0405-下一步待实现-Doubao.md)。

**上一状态（v3.5.39，2026-12-07 01:16 CST）**：`FALLBACK LIVE | gh-pages 51733c1 | files 217 | bytes 22074007 | verify 5/5`。已真实推送 GitHub Pages，验证脚本首轮识别旧页/404、15 秒后 PASS；下一步做真实浏览器 SW 302 硬断复测与 fallback 可玩性冒烟。详见 [上线验证](docs/20261207-0116-FALLBACK-3.5.39上线验证-Doubao.md)、[下一步待实现](docs/20261207-0116-下一步待实现-Doubao.md)。

**上一状态（v3.5.38，2026-12-06 19:43 CST）**：`MIRROR C SW | line 179 | mode 302 | loop-guard y | local-ok y | cycles 3/0`。`fallbackDocument()` 改为 302 跳独立兜底页（先 HEAD 探活），COOLDOWN_PAGE 自身直通防环；真实 Pages 3 轮、同源模拟 3 轮、离线回归 7/7。未部署、未推 gh-pages；C staging 仍是 3.5.37 快照。详见 [MIRROR C SW](docs/20261206-1943-MIRROR-C-SW-302防环-v3.5.38-Doubao.md)。

**上一状态（v3.5.37，2026-12-06 16:11 CST）**：`RECOVER AUTO | probe y | auto-jump y | quiet-fail y | path /home/user/gayme-v3470/qa-results/recover-auto-20261206`。兜底页每 60 秒探 `/VERSION`，恢复后自动跳；503/断网/CORS/脏正文均静默；线上已实测自动回跳。详见 [兜底页自恢复](docs/20261206-1611-兜底页自恢复-v3.5.37-Doubao.md)。

**上一状态（v3.5.36，2026-12-06 15:44 CST）**：`OFFLINE UX | harddown text | online-ok y | nav-fallback y | path /home/user/gayme-v3470/qa-results/offline-ux-20261206`。主站硬断时 SW 优先返回独立兜底页正文，不再显示缓存标题页；兜底页不可达才回退缓存 index，真离线仍可玩。409 分支与缓存策略未改。详见 [主站硬断导航回落](docs/20261206-1544-硬断导航回落-v3.5.36-Doubao.md) 与 [下一步待实现](docs/20261206-1544-下一步待实现-Doubao.md)；线上已核对 `/VERSION=3.5.36`、SW active、页面 `v3.5.36 · Demo`。
**更早状态（v3.5.55，2026-12-06 15:16 CST）**：`FALLBACK PAGE | page-ok y | 409-ux text | url https://pixian5.github.io/gayme/fallback/ | path /home/user/gayme-v3470/fallback/index.html`。已安装 SW 的复访用户遇到 409 时看到站点兜底文案与预计恢复时间；首访没有 SW 仍会看到平台 409，平台若空白则首访仍可能空白。详见 [409 冷却兜底页](docs/20261206-1516-409冷却兜底页-v3.5.55-Doubao.md) 与 [下一步待实现](docs/20261206-1516-下一步待实现-Doubao.md)；外部 monitor 仍首选 UptimeRobot（账号待注册）。
iPhone 仍锁屏 **0/11**，Android 真机 **0/8**（无 KVM、adb offline），不冒充真机。
- **部署自检已知限制**：盒子只做部署核验，INP/首样本留在本地或 CI 测；补 node 仅为备选方案，详见 [部署待办（已知限制）](docs/部署待办-3.5.10到3.5.14.md)。
- 评估在盒子 cron 拉取后、部署前插入 `npm test` 门禁（当前任何提交含 docs-only 都会直接上线）；见 [部署待办（已知限制）](docs/部署待办-3.5.10到3.5.14.md)。

**当前阶段：内部技术测试。** 只验证稳定性、数据安全、离线/弱网、部署回滚、兼容性与异常输入；
不提供公开下载或对外入口。`LICENSE` / `NOTICE` 仅作为仓库文档。tag `v3.4.74` 只作版本快照，不代表发行。

**已完成 P0**：
- 账号数据破坏性 17 项、离线 1/1、弱网 390×844/400ms/800kbps 可开局。
- 安全冒烟 14/14：目录穿越、XSS、CSRF/Origin、畸形/超大 JSON、越权设备、导出泄露全拒绝。
- 兼容矩阵 4/4：Android Chrome、iOS Safari、macOS Safari、Firefox；开局/快存读档/设置/账号入口/音频均可用。
- 低配 4× CPU + 256MB：首屏 1.40s、441 节点 17s、JS 堆 +0.6MB；选项页模糊开 p95 50ms（20fps），关模糊后 16.8ms（60fps）。
- 五画像真人试玩 5/5 到结局、控制台错误 0。
- 长时加速：5×441 节点（2205 次切换）堆 +1.4MB；10 分钟挂机堆 -0.3MB；60 分钟完整挂机通过；2 小时三次尝试分别到 119/108/91 分钟被环境清理终止，堆恒定 3.9MB，已按拍板结案。
- 真实坏提交回滚：故障窗口约 4 秒，`failed.sha` 记住坏提交；恢复提交部署后自检 20/20。

已知限制：上传限流是进程内内存窗口，服务重启后配额清零（不丢数据、不串号）；
**2 小时墙钟挂机未取得完整结束行**：60 分钟完整轮通过，119/108/91 分钟旁证堆恒定；按拍板以“60 分钟完整 + 多段旁证”结案，不宣称 2 小时通过（见 [结案记录](docs/20261130-1105-长时挂机结案-Doubao.md)）。
执行记录见 [P0 账号与弱网测试](docs/20261129-1518-P0账号与弱网测试-Doubao.md) ·
[P0 兼容安全与长时测试](docs/20261129-1604-P0兼容安全与长时测试-Doubao.md)。

| 测试项 | 状态 |
|---|---|
| 账号数据破坏性 | 已完成 17/17 |
| 离线/弱网 | 已完成 |
| 真实部署回滚 | 已完成（4 秒回滚） |
| 安全冒烟 | 已完成 14/14 |
| 兼容矩阵 | 已完成 4/4 |
| 低配性能 | 已完成；4× CPU 模糊开 p95 50ms，关模糊 16.8ms |
| 长时游玩 | 已结案：五画像 + 2205 节点 + 60 分钟完整挂机通过；119/108/91 分钟旁证堆恒定，不宣称 2 小时通过 |

- **技术测试计划（以此为准）** → [docs/20261129-1459-技术测试计划-Doubao.md](docs/20261129-1459-技术测试计划-Doubao.md)
- **当前进度（首选）** → [docs/20261208-0735-当前开发进度-Doubao.md](docs/20261208-0735-当前开发进度-Doubao.md)
- **下一步待实现（首选）** → [docs/20261208-0735-下一步待实现-Doubao.md](docs/20261208-0735-下一步待实现-Doubao.md)
- **v3.5.65 标题预加载（本轮）** → [docs/20261208-0735-标题预加载-v3.5.65-Doubao.md](docs/20261208-0735-标题预加载-v3.5.65-Doubao.md)
- **v3.4.95 字体预算/首屏 4 请求** → [docs/20261203-1257-v3.4.95-字体预算与首屏四分请求-Doubao.md](docs/20261203-1257-v3.4.95-字体预算与首屏四分请求-Doubao.md)
- **v3.4.82 首屏按需加载/4G P95** → [docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md](docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md)
- **v3.4.81 旧档门禁/SW 稍后/4G 后台** → [docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md](docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md)
- **v3.4.80 旧档兼容/SW 更新/4G 首屏** → [docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md](docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md)
- **v3.4.79 弱网/后台近似与 Android dry-run** → [docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md](docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md)
- **四项收尾（矩阵/Lighthouse/PWA/Android）** → [docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md](docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md)
- **解锁后 3 分钟必做（一页）** → [docs/20261202-1247-解锁后3分钟必做-Doubao.md](docs/20261202-1247-解锁后3分钟必做-Doubao.md)
- **Android 验收脚本与模拟器（阻塞记录）** → [docs/20261202-1255-Android验收脚本与模拟器-Doubao.md](docs/20261202-1255-Android验收脚本与模拟器-Doubao.md)
- **iOS 自动化分类与脚本** → [docs/20261202-1205-iOS真机验收自动化分类-Doubao.md](docs/20261202-1205-iOS真机验收自动化分类-Doubao.md)
- **桌面引擎复核（历史）** → [docs/20261202-1205-桌面引擎兼容复核-Doubao.md](docs/20261202-1205-桌面引擎兼容复核-Doubao.md)
- **v3.4.78 GPU 降级回归固化** → [docs/20261130-1453-v3.4.78-降级回归固化-Doubao.md](docs/20261130-1453-v3.4.78-降级回归固化-Doubao.md)
- **v3.4.77 弱 GPU 自适应降级** → [docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md](docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md)
- **v3.4.76 低配自动关模糊** → [docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md](docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md)
- **v3.4.75 修复记录** → [docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md](docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md)
- **远端命名对齐** → [docs/20261129-1830-远端命名对齐与凭据-Doubao.md](docs/20261129-1830-远端命名对齐与凭据-Doubao.md)
- **v3.4.74 技术记录** → [docs/20261129-1431-v3.4.74-文档与许可整理-Doubao.md](docs/20261129-1431-v3.4.74-文档与许可整理-Doubao.md)
- **v3.4.73 美术重制记录** → [docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md](docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md)
- **旧版完整计划（历史参考）** → [docs/20261024-0934-下一步开发完整计划-DeepSeek.md](docs/20261024-0934-下一步开发完整计划-DeepSeek.md)
- 上一版分篇（v3.4.59 当天，历史快照） → [当前开发进度](docs/20261128-1045-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-1045-下一步待实现-Doubao.md)
- 更早一版（v3.4.58 当天，历史快照） → [当前开发进度](docs/20261128-0944-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-0944-下一步待实现-Doubao.md)
- 更早一版（v3.4.57 当天，历史快照） → [当前开发进度](docs/20261128-0937-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-0937-下一步待实现-Doubao.md)
- 更早一版（v3.4.56 当天，历史快照） → [当前开发进度](docs/20261124-1120-当前开发进度-GLM-5.4.md) ·
  [下一步待实现](docs/20261124-1120-下一步待实现-GLM-5.4.md)
- 更早一版（v3.4.54 整体审查当天，历史快照） → [当前开发进度](docs/20261124-0309-当前开发进度-GLM-5.4.md) ·
  [下一步待实现](docs/20261124-0309-下一步待实现-GLM-5.4.md)
- 上一版分篇（v3.4.54 版本当天，历史快照） → [当前开发进度](docs/20261120-1354-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261120-1354-下一步待实现-Doubao.md)
- **v3.4.44~51 补档** → [docs/20261120-0256-v3.4.44-51开发记录补档-Doubao.md](docs/20261120-0256-v3.4.44-51开发记录补档-Doubao.md)

## 文档索引与经验

- 全部文档（版本记录 / 规划 / 外部分析 / 工具说明）逐篇介绍 → [文档索引.md](文档索引.md)
- QA 证据（目录、文件族、当前优先证据与引用规则）→ [qa-results/README.md](qa-results/README.md)
- 分类经验（部署 / 版本规范 / 工程避坑 / 内容开发）→ [经验/](经验/)（docs 不一定都对，以实测为准）

## 合规与许可

- 第三方素材许可清单：`NOTICE.md`
- 自有代码/剧情/美术许可：`LICENSE`（保留所有权利，第三方素材按其原始许可）
- 隐私说明（本地存储、无上传/无遥测）：`PRIVACY.md`
- 字体许可全文：`fonts/OFL.txt`

## 目录结构

```
index.html          入口（样式 style.css + games.css；脚本 14 个按序加载，engine.js 最后）
css/style.css       基础与引擎 UI 样式（顶部为自托管 @font-face）
css/games.css       全部玩法浮层样式（94 套，v2.9.2 拆出）
fonts/              自托管 Noto Serif SC 子集（非 Mac 平台兜底；macOS 优先用本机 Songti SC，重建见 tools/rebuild_font_subset.sh）
audio/bgm/          5 首真实 BGM（Ogg，约 8MB；Patrick de Arteaga · CC BY 4.0，署名见游戏「关于」页）
audio/sfx/          8 个真实音效采样（Ogg，约 187KB；Kenney · OpenGameArt，CC0，署名见「关于」页）
assets/cg/          CG 位图 11 张（1600×960 WebP，约 2.1MB；由 js/script.js 的 CGS.img 引用）
assets/portraits/   角色立绘 5 张（高 1536、透明底 WebP，约 440KB）
js/saves.js         存档与图鉴数据层（localStorage，107 个键；记录型存取由 recordStore 工厂生成）
js/script.js        剧情数据（CHARACTERS / PORTRAITS / KEYWORDS / CGS / SCRIPT 417 节点 + 学姐线 24 节点）
js/lifecycle.js     浮层异步生命周期（读档/返回标题时安全取消）
js/minigames.js     3 个基础迷你游戏（writing / running / painting）
js/gamekit.js       玩法框架基座：统一浮层外壳 / 结果收尾 / 生命周期 / host 桥 / 通用分发 types()
js/games/           全部 89 个玩法模块：afterword 5 / senses 8 / craft 13 / nature 13 /
                    perception 14 / mechanism 14 / imagery 12 / direct 10（直跳型）
js/engine.js        纯引擎：节点分发（GameKit.types() 通用循环）/ UI 浮层 / 存读档 / 图鉴 / 粒子 / BGM
sw.js               Service Worker：预缓存 23 项核心资源（字体/图标后台预热）（BGM / CG 走 sakura-media 运行时缓存），缓存版本 sakura-vX.Y.Z 随版本更新同步
tools/              工程工具：玩法迁移转换器 / 等价性校验器 / 版本号同步 / 字体子集三件套 /
                    deploy_hf.sh（抱脸 static Space 同步）+ hf-space-readme.md（Space 首页文案）
tests/              Node 原生测试（93 项）+ tests/browser/ 浏览器 e2e 回归（engine.e2e.mjs、account.e2e.mjs 2 项）
docs/               版本记录与规划文档（多模型分析文档在 docs/analysis/）
```

## 约定

- 版本号：每次修改 +0.0.1，满十进一（当前 v3.5.73）
- 版本同步：`python3 tools/bump_version.py <新版本>` 一键同步 `VERSION` / `package.json` /
  `package-lock.json`（v3.3.4 起）/ `index.html`（`?v=` 与标题页）/ `sw.js`（PWA 缓存版本）/
  `js/engine.js`（GAME_VERSION 常量）；
  `js/engine.js` 头注释手工补一行变更说明（一致性测试兜底）
- 玩法开发：新玩法一律 `GameKit.register()` + `createShell()` / `shell.finish()`，
  经引擎的通用分发循环自动触发；样式写进 css/games.css；实现放 js/games/ 对应主题文件
- 新增玩法存储：使用 `js/saves.js` 的 `recordStore` / `unlockListStore` 工厂
- games 文件内**禁止引用引擎内部符号**（applyAdd / gotoNode / state 等）——用 GameKit 宿主桥，
  tools/equivalence_check.py 会扫描
- 字体：新增文案若出现子集未覆盖的汉字 → `bash tools/rebuild_font_subset.sh`
- BGM：`audio/bgm/{daily,bright,sad,calm,active}.ogg` 对应 5 个场景 mood，替换同名文件即可；
  素材为 CC BY 4.0，署名必须保留在游戏「关于」页
- 音效：`audio/sfx/{click,page,letter,success,fail,windchime,rain,cicada}.ogg` 由引擎 `SFX_SAMPLES`
  引用，采样优先、解码失败自动回落程序化合成；素材为 CC0，Kenney 与 OpenGameArt 作者署名保留在「关于」页
- CG 位图：11 张已全部接入（`CGS.img` → `assets/cg/<id>.jpg`，1600×960、5:3、JPEG q82，
  单张 115–355KB）；新增/替换 CG 只需产图 + 改 `img` 路径（或加字段），并把新文件补进
  `sw.js` 预缓存与 `tests/static.test.mjs` 资源清单；无 `img` 的条目仍用内联 SVG 兜底。
  生图后统一后处理：裁掉底部白色 letterbox → `scale=1600:960:flags=lanczos`（详见
  [docs/20261024-1614-CG位图批量-Doubao.md](docs/20261024-1614-CG位图批量-Doubao.md)）
- 字符集改动等价性：跨文件迁移/重构后跑 `tools/equivalence_check.py`（旧引擎快照 vs 新文件）
- 提交：中文 commit，完成后推送双远程（先 `git push gitcode main`（部署主源），再 `git push origin main`
  （GitHub 镜像））；推完 InstaBox 盒子的计划任务 3 分钟内自动部署（`tools/deploy_box.sh` 手动直推备用）
- 云端测试：`origin` = GitHub（Trae 关联仓库依赖该命名与域名，**不要改成 gitee**），
  流程见上文「远程仓库与云端测试」；云端提交后记得把 `main` 同步推到 `origin`，否则盒子不会部署到最新
- 部署链路：本地测试（npm test + test:syntax + test:e2e）是唯一门槛，不依赖任何 CI；
  盒子自动部署脚本 /root/sakura-deploy.sh（GitHub 单源→rsync→健康检查→失败回滚）
- 部署到 Hugging Face：`HF_TOKEN=hf_xxx bash tools/deploy_hf.sh`（static Space，只同步运行文件，
  二进制走 Git LFS；Space README 源文件是 `tools/hf-space-readme.md`）；版本更新后手动跑一次即可
- 开发测试版：允许重构，无需兼容旧数据，但重构前先备份
