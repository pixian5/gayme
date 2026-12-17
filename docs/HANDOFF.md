# 交接文档（HANDOFF）

> 更新时间：2026-12-18 02:59 CST
> 仓库：`/home/user/gayme-v3470`（本机）；Trae 沙箱为 `/workspace`（浅克隆 depth=1）
> 分支：`main`
> 当前版本：`3.5.174`（试玩页导航与引擎就绪等待上限收进 `PAGE_TIMEOUT`：`tests/browser/test-timeouts.mjs` 新增 `PAGE_TIMEOUT={goto:60_000,engineReady:30_000}`，playtest 调用处 60000/30000 改走常量数值不变，consistency 第 50 条适配 + 新增第 53 条；本地 152/152、audit 637/637+979；本机 fast 205 步/59.2s；待部署核对）
> 构建指纹：`3.5.174-5315b532`

## 1. 当前状态

- **最新一轮 v3.5.174（试玩页面导航与引擎就绪等待上限收进 `PAGE_TIMEOUT`）**：`tests/browser/playtest.e2e.mjs` 原先在调用处写死 `page.goto(..., { waitUntil: "domcontentloaded", timeout: 60000 })` 与 `waitForFunction(→ __game, null, { timeout: 30000 })`，与整条用例上限 `TEST_TIMEOUT` 不是一回事；线上盒子抖动想单独调 goto 得翻调用处。现 `tests/browser/test-timeouts.mjs` 新增 `PAGE_TIMEOUT = { goto: 60_000, engineReady: 30_000 }`（数值不变、单位毫秒），playtest 引入并改走 `PAGE_TIMEOUT.goto` / `PAGE_TIMEOUT.engineReady`；`tests/consistency.test.mjs` 第 50 条（v3.5.164 契约）改为要求常量引用，新增第 53 条锁 `test-timeouts.mjs` 导出两档常量、playtest 导入引用且不得再写死 60000/30000。`npm test` **152/152**（consistency 53 条、story-graph 30 条）；audit 637/637 + 979 边 0 断链；本机 `fast` 整局 205 步/59.2s/快通 39 兜底 2/浮层 41/chunk失败 0 重试 0/0 报错 → `shiyu_normal`；指纹 `3.5.174-5315b532`，main br 2,422B、title br 3,829B、post br 44,465B、engine br 40,913B（+126B 仅头注/changelog）；`js/engine.js` 头注 + `GAME_CHANGELOG` 首条 v3.5.174；产品玩法与剧本零改动。docs `20261218-0259-*`。**待部署核对回填**。
- **最新一轮 v3.5.173（试玩等加载诊断按节点记拍数与真实耗时）**：v3.5.172 线上验收遇盒子抖动时 `[play]` 只有「等加载 792 拍」总数。现 `tests/browser/playtest.e2e.mjs`：`runPersona` 的 `stats` 新增 `loadingByNode` / `loadingOrder` / `loadingMsByNode` / `loadingRuns` / `loadingSince` / `loadingNode`；`closeLoadingRun()` 在换节点等待前、pending 清空、结局、卡死、超时收尾时把 `Date.now() - loadingSince` 累加到节点并记段数；等满 50s 预算落进卡死判定时记 `stats.stuckLoading={node,waitedMs,ticks,pending}`；新增 `formatLoadingBreakdown(r)` 输出 `（M 段：node A 拍/Xs，…）` 接在 `[play]` 行 `等加载 N 拍` 后，`report` 增打「卡住时的等加载：node=… waited=…ms ticks=… pending=[…]」。验证：`node --check` 通过；真实函数源码验证 2 段样例 → `（2 段：d3_tarot 225 拍/45.0s，d4_shiyu_collage 4 拍/0.8s）`、空对象 `""`；本机 `lazy` 368 步 / 59.3s / 浮层 85 / chunk失败 0 重试 0 / 0 报错；consistency 第 52 条新增 + 第 50 条适配；`npm test` **151/151**（consistency 52 条）、audit 637/637 + 979 边 0 断链。指纹 `3.5.173-a1a4d42f`，main 2,422B、title 3,829B、post 44,465B、engine 40,787B（+115B，仅头注/changelog）；docs `20261218-0102-*`。**已部署并核对**（01:06:49 CST `/VERSION=3.5.173`、health `version=3.5.173`/`database=ok`、首页 `?v=3.5.173-a1a4d42f`、post 200、线上 engine bundle 含 `3.5.173`）。线上冒烟 `fast`：第 1 次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，重试通过——205 步 / 63.7s / 快通 40 兜底 2 / 浮层 42 / chunk失败 0 重试 0 / 0 报错 → `shiyu_normal`；新诊断线上输出 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`。产品玩法代码零改动，未跑全量 11 画像。
- **最新一轮 v3.5.172（玩法结算后要收走「跳过这个玩法」，并停掉自动跳过计时器）**：`createShell.finish()` 的结果面板 append 进 layer 后，说明栏（含 `.gh-skip`「跳过这个玩法」）仍留在 DOM 上；60s `nudgeTimer` 仍会加 `gh-nudge` 提示去跳过，180s `autoSkipTimer` 更会以「已自动跳过这个玩法，继续剧情」直接关结果面板跳走（v3.5.168 后按 `resultNext`），快通 `fastCancel` 也在 300ms 后 `exitNode()`。现 `js/gamekit.js`：`helpBar` 改 `let`；`finish()` 在 `showReading` 前 `clearTimeout(nudgeTimer); clearTimeout(autoSkipTimer); fastCancel?.(); helpBar?.remove(); helpBar = null;`；`showReading` 后 `layer.querySelector(`.${prefix}-reading-close`)?.focus?.({ preventScroll: true })`；入场 rAF 改 `if (!cleaned && !resultSettled)`。Esc 仍走 `exitNode()` 按 `resultNext`。新增 `__GAME_KIT_TIMEOUTS__ = { nudge, autoSkip }` 仅供 e2e（默认仍 60000/180000）。lazy-csp 第 16 条更新（结算后无 `.gh-skip`/`.game-help-bar`，Esc 与继续仍 → `d2_evening`，未结算 Esc → `d1_night_home`）；新增第 20 条 `SETTLED_CLEANUP`（`nudge:250, autoSkip:700`：未结算 250ms 亮 `gh-nudge`、约 700ms 档自动跳过 → `d1_night_home`；结算后立即无说明栏/跳过、焦点 `.cs-reading-close`，等 1300ms 结果面板仍在、1 个浮层、节点不动、无 `gh-nudge`，点继续 → `d2_evening`）；反证 `git show HEAD:js/gamekit.js` 重建后第 20 条 `not ok`，恢复通过。consistency 第 51 条。`npm test` **150/150**（consistency 51 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步 / 59.0s / 浮层 85 / chunk失败 0 重试 0 / 0 报错；指纹 `3.5.172-6c2176ba`（index.html 6 处、sw.js 19 处），main 2,422B、title 3,829B、post 44,465B（+7B）、engine 40,672B（+187B）；docs `20261216-1522-*`。**已部署并核对**（15:27:09 CST `/VERSION=3.5.172`、health ok、首页 `?v=3.5.172-6c2176ba`、post 200 含 `__GAME_KIT_TIMEOUTS__`）。线上验收遇 Instabox 盒子/隧道抖动（`/VERSION` 偶发无响应、恢复后 2.8–4.1s）：两轮全量各有 2 个画像 `page.goto` 报 `ERR_TUNNEL_CONNECTION_FAILED`；第 2 轮跑通的 8 个画像（fast/lazy/xiazhi/loop/shiyu_bad/explore/xiazhi_rev/sunan）全绿、`chunk失败 0 重试 0`、控制台错误 0（`sunan_web` 当轮被抖动打中 3 次 chunk 超时）；恢复后定向复跑 `reverse`/`careful`/`sunan_web` **3/3 清白通过**（372/64.6s、405/184.8s、367/62.3s，0 报错、0 chunk 失败）。合并覆盖 **11/11 在 v3.5.172 上清白到达结局**（3,881 步、0 控制台错误、全画像 chunk失败 0 重试 0）；落点与基线一致。
- **最新一轮 v3.5.171（过期对冲迟到成功要兑现当前闸门放行当前占位）**：v3.5.170（`fce1d0b`，慢提示时并行发换 URL 对冲请求）10:18:13 CST 部署后线上全量 **9/11**：`lazy` 与 `sunan` 卡 `d3_tarot`。① 真缺陷（`lazy` 784 步/163.9s、`failures=3` nature/direct/perception 各超时一次、`loaded=[nature,direct,perception]`、`pending=[]`、`层=[]`、`dialog hidden`）：首版每占位各自 `hedgePromise`，`hedgeModule` 成功只喊自己那个占位的 `hedgeResolve`；上一节点超时作废后发出的旧对冲在新节点占位就位后才成功时，旧占位已 settle 不理、新占位仍等自己那轮 `loadModule` 的永挂 Promise（模块已 loaded+注册却没人放行）。② harness 误报（`sunan` 573 步/113.5s、`pending=[perception]`、`loaded=[]`、`等加载 480 拍`）：`d2_dreamweave → d3_tarot` 同模块背靠背，`pending` 一刻不空，`loadingSince` 不重置，50s 预算被第一段 45s 吃掉、第二段 5s 就判卡死。改法：`js/games/lazy-loader.js` `loadModule(name)` 每轮建闸门 `const gate = new Promise((resolve) => { token.releaseGate = resolve; });`，返回 `Promise.race([Promise.all([ensureGamesCss(), importModule(name, token)]).then(() => true), gate]).then((v) => v === true).catch(...)`；`hedgeModule` 成功：`const token = loadTokens.get(name); if (token) { token.cancelled = true; loadTokens.delete(name); if (typeof token.releaseGate === "function") token.releaseGate(true); } loadPromises.set(name, Promise.resolve(true));`；占位 handler 删 `hedgeResolve`/`hedgePromise`/`Promise.race`，直接 `loadModule(moduleName).then(...)`，`slowTimer` 里 `hedgeDone = true; hedgeModule(moduleName);`。`tests/browser/playtest.e2e.mjs`：`if (!stats.loadingSince || stats.loadingNode !== s.node) { stats.loadingSince = Date.now(); stats.loadingNode = s.node; }`，`else` 清 `loadingNode = null`。新增 lazy-csp 第 19 条（扣住旧占位第一条对冲、`retry=1` 与不带 retry 永挂，`d4_shiyu_collage` 新占位就位 700ms 后放行旧对冲 → 50–52ms 开 `#collage-layer`、`failures` 仍 1、`hedged={total:2,succeeded:1,byModule:{direct:2}}`、`pending=[]`、`pendingInteraction=false`）+ consistency 第 49 条更新（锁 `releaseGate` 与 `doesNotMatch /hedgeResolve|hedgePromise/`）+ 第 50 条（锁 `loadingNode`）；反证撤 lazy-loader 回 3.5.170 首版第 19 条即 `not ok`。`npm test` **149/149**、lazy-csp **19/19**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步 / 54.9s / 浮层 85 / 0 报错；指纹 `3.5.171-c9bf7185`，engine br 40,485B（+253B）。docs `20261216-1054-*`。**已部署并核对**（10:57:13 CST `/VERSION=3.5.171`、`/api/health` `version=3.5.171`/`database=ok`、首页 `?v=3.5.171-c9bf7185`、`post.bundle.js` 200、线上 `lazy-loader.js` 含 `releaseGate`）；**线上全量 11/11：3,977 步 / 440.2s / 0 报错 / 0 没跑完**，全画像 `chunk失败 0 重试 0`、控制台错误 0、`fast` 等加载 1 拍；`lazy` 368/65.2s/浮层 85 → `shiyu_normal`、`sunan` 369/60.0s/浮层 85 → `sunian_bad`，落点与基线一致。
- **最新一轮 v3.5.170（慢提示时并行发换 URL 的对冲请求，别干等 45 秒跳过整段玩法）**：3.5.169 解决了挂一次连累整个模块，但当次那段玩法仍会丢。线上只读探针（`/tmp/probe-sw.mjs` 新上下文 3 次）：SW 在 `load` 后空闲注册、`clients.claim` 接管页面在导航后约 **4–6 秒**，接管后预缓存 23 条完整（含 `nature.js?v=指纹`）、chunk 走缓存秒开——开局前几秒的玩法节点走直连网络，托管抖动直接打到玩家身上。现 `js/games/lazy-loader.js` 新增 `hedged={total,succeeded,byModule}` / `hedgeSeq` / `hedgeModule(name)`：`importModuleOnce(name, seq)`，`seq=(hungRetries[name]||0)+RETRY_DELAYS.length+1+hedgeSeq`（首个即 `retry=4`，不与 `retry=1/2` 撞键）；对冲成功记数、作废旧令牌、`loadPromises.set(name, Promise.resolve(true))`；失败静默。占位 handler 新增 `hedgeDone/hedgeResolve/hedgePromise`，`slowTimer` 在 `flashHint` 后（节点已换走则前面已 return）发一次对冲；等待改 `Promise.race([loadModule(moduleName), hedgePromise])`，走原成功路径开层、看护收手、`failures` 不记。两条都回来模块可能执行两次：各模块顶层只做 `register(...)`，可接受。新增 lazy-csp 第 18 条（`direct.js` 不带 retry 的永挂、带 retry 延迟 300ms 放行，slow 300 / giveUp 5000 → 约 660–714ms 开 `#spectrum-layer`、`failures=0`、`hedged={total:1,succeeded:1,byModule:{direct:1}}`、`pending=[]`）+ 第 17 条适配对冲（路由把对冲也挂住、只放行作废后的 `retry=1`）+ consistency 第 49 条；反证撤 lazy-loader 改动第 18 条即挂。`npm test` **148/148**、lazy-csp **18/18**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步 / 56.3s / 浮层 85 / 0 报错；指纹 `3.5.170-16f6a4e9`，engine br 40,232B（+328B）。docs `20261216-0951-*`。
- **最新一轮 v3.5.169（玩法包挂死超时后，同模块的后续玩法节点换 URL 重新加载）**：顺着 v3.5.168 线上全量首次跑那次 `sunan_web` 的 `nature.js` 挂住 >45s 回读代码——超时跳过只修了当次节点；挂住的 import 既不 resolve 也不 reject，`loadPromises` 里永远留着它，之后再进同模块玩法节点（`nature` 13 个玩法）拿回的仍是这条永挂 Promise → 再等 45s 再被跳过，一个 chunk 挂一次整个模块一局报废；且同 URL 再 import 只会并回模块表里那条挂住的旧请求。现 `js/games/lazy-loader.js`：新增 `hungRetries` / `loadTokens` 与 `invalidateHungModule(name)`，giveUp 时（`clearWatchdogs()` 之后、**`skipBrokenNode` 之前**）作废这次载入——令牌 `cancelled` 停旧循环、摘掉未加载的 `loadPromises` 项、`hungRetries[name]+1`；`importModuleOnce(name, base + attempt)` 序号 >0 才带 `retry=N`（正常首次 URL 不变、SW 缓存键不变）；`loadModule` 的 catch 加 `loadPromises.get(name) === p` 身份守卫；`__GAME_LAZY__.hungRetries` 暴露作废次数。顺带复核 `direct.js` 绕过 `createShell` 的 15 处 `gotoNode`：无「结算后走默认 next」同类写法，不动。新增 lazy-csp 第 17 条（`direct.js` 首条请求永不返回 → `d3_spectrum` 跳 `common_day3_morning`、`failures=1`、`hungRetries={direct:1}` → 进 `d4_shiyu_collage` 换 `retry=1` URL 重载并开 `#collage-layer`、`failures` 仍 1）+ consistency 第 48 条；反证撤 lazy-loader 改动即 `not ok`（`layerSeen` false）。`npm test` **147/147**、lazy-csp **17/17**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步 / 56.2s / 浮层 85 / 0 报错；指纹 `3.5.169-c5585139`，engine br 39,904B（+252B）。docs `20261216-0921-*`。**已部署并核对**（09:27 CST `/VERSION=3.5.169`、`/api/health` `version=3.5.169`/`database=ok`、首页 `?v=3.5.169-c5585139`、`lazy-loader.js` 已含 `invalidateHungModule`）；**线上全量 11/11：3,869 步 / 507.8s / 0 报错 / 0 没跑完**，全画像 `chunk失败 0 重试 0`，`fast` 等加载 3 拍；`careful` 405/184.4s、`explore` 408/190.2s，落点与基线一致。
- **最新一轮 v3.5.168（结果面板上按 Esc 会丢掉刚匹配到的分支 next）**：`createShell.finish()` 的结果面板是 append 进 layer 的，面板开着时 `cleaned` 仍 false：layer 的 Esc keydown、还挂着的「跳过这个玩法」、180s 自动兜底定时器都能触发，原来一律 `jumpNext(nodeId, undefined)` → 节点默认 next，把 `matched.next` 的覆盖丢掉（剧本 18 处：`d4_puzzle→d4_puzzle_named`、`d5_perfume`、`d7_echoloc→d8_old_photo`、`d15_flag`、`afterword_proofread` 等）。现 `js/gamekit.js` 新增 `resultSettled` / `resultNext`，`finish()` 记下 `matched.next`，五处出口（跳过 / 已读快通 / 自动兜底 / Esc / 结果面板「继续」）统一走 `exitNode()`：结算过按 `resultNext`、没结算按默认 next。lazy-csp 新增第 16 条（借 `d1_night_stars` 星图把 `letter_only` 分支 next 改成 `d2_evening`：Esc / 继续 / 结算后点跳过都 → `d2_evening`，未结算 Esc → 默认 `d1_night_home`）+ 第 47 条契约；反证：撤 gamekit 改动新用例报「实际 d1_night_home」。`npm test` **146/146**、lazy-csp **16/16**、audit 637/637 + 979 边 0 断链、本机 `lazy` 372 步 / 54.5s / 85 浮层 / 0 报错；指纹 `3.5.168-193726e3`、post br 44,458B、engine br 39,652B；08:24 CST 部署核对通过（`/VERSION=3.5.168`、health `version=3.5.168` / `database=ok`、首页 `?v=3.5.168-193726e3`）。线上第一次全量 10/11：`sunan_web` 遇 `nature.js` 挂住 >45s，产品按设计跳过 `constellation` 并跑完（614 步/101.9s → `sunian_normal`），仅因 `console.error` 被判失败；单跑与**全量复跑均 11/11**（4,005 步 / 456.7s / 0 报错 / 0 没跑完；fast 等加载 1 拍、xiazhi_rev 等加载 28 拍）
- **最新一轮 v3.5.167（玩法包慢时加载间隙只剩空屏，挂出「玩法准备中…」提示条）**：v3.5.162 占位期藏了对话框后，包没回来的几秒屏幕是纯空白（无对白、无浮层、无文字），直到 8 秒慢提示才有一句「玩法资源正在加载…」。现 `js/games/lazy-loader.js` 占位超 300ms 挂 `div#lazy-wait-tip`「玩法准备中…」（`role=status`、`pointer-events:none`、不设 class、id 不以 `-layer` 结尾——不能算互动层）；`clearWatchdogs()` 统一收起（包回来 / 超时 / 失败），模块一直挂住时由 200ms 看门狗按 `nodeChangedSince(owner)` 收走（返回标题 / 读档 / 重开）；`__GAME_LAZY__.waitTip` 暴露配置、`__GAME_LAZY_TIMEOUTS__.waitTip` 可覆盖延迟。lazy-csp 新增第 14、15 条（150ms 不闪→300ms 出现→包回来收起；挂住后返回标题 / 读档都收走）+ 第 46 条契约；反证：撤 lazy-loader 改动新用例 `not ok`。`npm test` **145/145**、lazy-csp **15/15**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步 / 61.1s / 85 浮层 / 0 报错；指纹 `3.5.167-b9eda53c`、engine br 39,512B；07:30 CST 部署核对通过（`/VERSION=3.5.167`、health `version=3.5.167` / `database=ok`、首页 `?v=3.5.167-b9eda53c`），**线上全量 11 画像 11/11：3,780 步 / 555.9s / 0 报错 / 0 没跑完**（fast 等加载 2 拍、reverse 等加载 1 拍）
- **最新一轮 v3.5.166（返回标题或读档换节点后，迟到的加载提示不该弹在别的界面上）**：3.5.152 的 8 秒慢提示 `slowTimer` 只判 `if (settled) return;`，没判节点是否还是当初那个——进玩法节点后等不到包，返回标题（`currentNode=null`）或读档换到别的节点，`WATCHDOG.slow` 到点照样弹「玩法资源正在加载，网络慢时会多等一会儿」（探针实测标题页 `inGame=false, node=null` 时仍收到）。现 `slowTimer` 回调加 `if (nodeChangedSince(nodeId, entrySeq)) return;`（与 `giveUpTimer` / `.then` / `.catch` 同口径）。新增 lazy-csp 回归用例「玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上」（覆盖 `backToTitle()` 与读档换到 `d2_evening` 两条路径；反证：撤修复即报标题页收到提示）+ consistency 第 **45** 条。`npm test` **144/144**、lazy-csp **13/13**、audit 637/637 + 979 边 0 断链、本机 `lazy` 367 步 / 60.0s / 85 浮层 / 0 报错。指纹 `3.5.166-5c921538`、engine br 39,049B（+46B）。已部署并核对（06:57 CST `/VERSION=3.5.166`、health `version=3.5.166`/`database=ok`、首页 `?v=3.5.166-5c921538`），**线上全量 11 画像 11/11、0 报错、3,801 步、552.3s、0 条没跑完**（fast 204/63.9s 等加载 2 拍；careful 401/200.8s、explore 403/203.6s、sunan 355/88.3s/85 浮层）。另探过快进模式（`skipMode` 且已读）进未加载玩法节点：包回来走 300ms 快通自动收尾正常进 `d3_tarot`。详见 `docs/20261216-0657-返回标题或读档换节点后迟到的加载提示不该弹在别的界面上-v3.5.166-Doubao.md`。
- **最新一轮 v3.5.165（玩法包没回来时读档到同一节点会叠出两个浮层）**：加载间隙在玩法节点存档 → 立刻读档回同一节点（`gotoNode(nodeId,{restoring:true})`）：3.5.162 的 `nodeChangedSince(nodeId)` 只比 `state.currentNode !== nodeId`，同一节点时判断为「没换走」；旧占位照常开层、新一次进入也开一次 → 实测 `d2_dreamweave` 上 `["dreamweave-layer","dreamweave-layer"]`。现 `js/engine.js` 的 `state` 新增 `nodeEnterSeq: 0`，`gotoNode()` 真进节点处（`currentNode = nodeId; pendingInteraction = false;` 之后）`nodeEnterSeq += 1`（含 restoring）；`js/games/lazy-loader.js` 占位进入时记 `entrySeq`，`nodeChangedSince(nodeId, entrySeq)` 先比 `currentNode` 再比 `nodeEnterSeq`，对不上同样算「已换走」（三处调用都传 `entrySeq`；被顶替的那次只记 `staleOpens`、不动界面）。新增 lazy-csp 回归用例（反证：撤修复即报两个 `dreamweave-layer`）+ consistency 第 **44** 条（同步 41/42 条新签名）。`npm test` **143/143**、lazy-csp **12/12**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步 / 58.1s / 85 浮层 / 0 报错。指纹 `3.5.165-58f41fb0`、engine br 39,003B（+164B）。已部署并核对（06:24 CST `/VERSION=3.5.165`、health `version=3.5.165`/`database=ok`、首页 `?v=3.5.165-58f41fb0`），**线上全量 11 画像 11/11、0 报错、3,877 步、503.8s、0 条没跑完**（fast 207/62.1s 等加载 2 拍；careful 405/184.5s、explore 405/189.9s、sunan 362/75.4s/85 浮层）。详见 `docs/20261216-0624-玩法包没回来时读档到同一节点会叠出两个浮层-v3.5.165-Doubao.md`。
- **最新一轮 v3.5.164（试玩回归一条失败不吞后续批次也不吊住进程）**：3.5.163 线上全量里 `careful` 在 `page.goto` 等 `load` 上偶发 30 秒超时 → `Promise.all` 立刻 reject → 抛错跳过 `browser.close()` → node 吊到外层 `timeout 1200` 才被杀（EXIT=124），第 5 批 `sunan` / `sunan_web` / `xiazhi_rev` 根本没跑。现 `playtest.e2e.mjs` 每批 `Promise.allSettled` 把失败收进 `batchFailures`、其余批次照跑（`SEQ=1` 同口径）；`browser.close()` 进 `finally`；结尾逐条打印 `[play] X 画像没跑完` 再 `assert.equal(batchFailures.length, 0)`；`goto` 改 `waitUntil:"domcontentloaded", timeout:60000`、引擎就绪等待 15s→30s。consistency 第 **43** 条。`npm test` **142/142**、audit 637/637 + 979 边 0 断链；反证：旧脚本连不上端口吊到 `timeout 45`（exit 124），新脚本 4.0s 收尾并报出两条。只改测试脚本与引擎头注，产品代码零改动。指纹 `3.5.164-fbe65540`、engine br 38,839B。已部署并核对（05:45 CST `/VERSION=3.5.164`、health `version=3.5.164`/`database=ok`、首页 `?v=3.5.164-fbe65540`），**线上全量 11 画像 11/11、0 报错、3,789 步、564.3s、0 条没跑完**（`fast` 等加载 2 拍；careful 402/203.5s、explore 399/206.2s、sunan 353/73.1s/85 浮层）。详见 `docs/20261216-0544-试玩回归一条失败不吞后续批次也不吊住进程-v3.5.164-Doubao.md`。
- **最新一轮 v3.5.163（返回标题时迟到的玩法包会在标题页开浮层）**：`backToTitle()` 把 `state.currentNode` 置 null，3.5.162 的 `nodeChangedSince` 写成 `!!current && current !== nodeId` 把 null 当成「没变」→ 包回来后照旧 nodeId 调 `GameKit.run`，标题页上开出 `dreamweave-layer`。现只要引擎状态在就严格比对 `state.currentNode !== nodeId`；stale 分支不再动对话框（新节点 / 标题页已自己设好显隐），三处守卫只记 `staleOpens` 后 return；`giveUpTimer` / `.catch` 也不再按旧节点 `skipBrokenNode`。新增 lazy-csp 回归用例（反证：撤修复即挂 `dreamweave-layer`）+ consistency 第 **42** 条。`npm test` **141/141**、lazy-csp **11/11**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步 / 58.9s / 85 浮层 / 0 报错。指纹 `3.5.163-6faa2d7e`。已部署并核对（05:21 CST `/VERSION=3.5.163`、health `version=3.5.163`/`database=ok`、首页 `?v=3.5.163-6faa2d7e`）；**那一轮线上全量没拿全**：`careful` 的 `page.goto` 30s 超时暴露 harness 缺陷，`Promise.all` 直接抛错、跳过 `browser.close()`，第 5 批三条未跑（次轮 v3.5.164 修复后全量 11/11 覆盖）。详见 `docs/20261216-0519-返回标题时迟到的玩法包会在标题页开浮层-v3.5.163-Doubao.md`。
- **最新一轮 v3.5.162（玩法包没回来时点对白会跳过玩法节点）**：通用玩法分发不隐藏对话框（隐藏本来是 `createShell` 干的），占位 handler 接管的那几秒对话框还停在上一节点文字上，玩家再点一下就走 `advance()` → `gotoNode(node.next)`（实测 `d2_dreamweave` 点成 `d3_tarot`），包回来后又照旧 nodeId 开层，`dreamweave-layer` 叠在 `tarot-layer` 上。现 `lazy-loader.js` 占位期 `holdUiForPendingLoad()`：藏 `#dialog-box` + `state.pendingInteraction = true`；`.then` 先 `releaseUiAfterPendingLoad()` 再交给真实 handler；`nodeChangedSince(nodeId)` 在 `.then`/`.catch`/`giveUpTimer` 三处守卫，节点已换走则放弃开层并记 `staleOpens`，没能跳过时也放开界面。新增 lazy-csp 回归用例（反证：撤掉修复即挂）+ consistency 第 **41** 条。`npm test` **140/140**、lazy-csp **10/10**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步 / 58.3s / 85 浮层 / 0 报错。指纹 `3.5.162-e1425318`。已部署（04:54 CST 核对 `/VERSION=3.5.162`、health ok、首页 `?v=3.5.162-e1425318`），**线上全量 11 画像 11/11**（3,872 步 / 515.4s / 0 报错；`fast` 出现「等加载 3 拍」，3.5.161 的等待判定首次线上生效）。详见 `docs/20261216-0452-玩法包没回来时点对白会跳过玩法节点-v3.5.162-Doubao.md`。
- **最新验证 v3.5.161 线上全量 11 画像（2026-12-16 04:23）**：**11/11 到达结局、0 控制台错误、3,988 步、墙钟 425.3s**。逐画像：fast 204/57.2s、lazy 370/57.0s、loop 376/57.7s（学姐线）、xiazhi 361/58.2s、reverse 374/60.6s、shiyu_bad 376/54.0s、careful 407/168.2s、explore 411/175.1s、**sunan 370/55.4s/85 浮层**、sunan_web 373/55.6s、xiazhi_rev 366/56.8s。全画像 `chunk失败 0 重试 0`、`剧本加载 1 次（0/0）`、`标题加载 1 次（0/0）`；本轮无「等加载」记录、无卡住取证行——3.5.160 的 `sunan` 失败未复现，「那次为何只有 2 个浮层」仍未定性。本轮未改源码，版本保持 3.5.161。详见 `docs/20261216-0423-线上3.5.161全量11画像回归11比11-v3.5.161-Doubao.md`。
- 最新一轮 v3.5.161（卡住在加载还是真卡死）：v3.5.160 线上全量回归 10/11，唯一失败的 `sunan` 卡在 `d3_rubbing`——146 步 / 26.0s、`浮层节点 2`、`卡住时的浮层` 为空、0 控制台错误；同批 `sunan_web` 同一节点 **85 个浮层**，本地单跑 370 步 / 53.1s 也正常。差别只在「那一刻玩法包还没回来」：玩法节点既不建浮层也不出对白（引擎通用分发直接 `GameKit.run`，不走打字机），屏幕本来就是空的，被判成「连续 11 步无进展」。现 `__GAME_LAZY__.pending()` 暴露在途模块，试玩 `pending` 非空按等待计（每次 +200ms，上限 50 秒，产品侧 45 秒会自己按 `next` 跳过），加载结束清指纹重新计数；卡住时补两条取证行（加载：`pending/loaded/failures/lazyLoader/GameKit 型数`；界面：`node/keys/dialog/层/#game`），`[play]` 在有等待时追加 `等加载 N 拍`。consistency 第 **40** 条。`npm test` **139/139**、audit **637/637 + 979 边 0 断链**、本机 `sunan` 370 步/53.1s/85 浮层/0 报错、`sunan,sunan_web` 2/2。指纹 `3.5.161-52f65b60`；产品玩法逻辑、剧情、判定、节点数、UI 均未改。**那次为什么只有 2 个浮层仍未定性**，下一轮复现时新取证行会直接给出答案。已部署：19:45 CST 线上 `/VERSION=3.5.161`、health `version=3.5.161` / `database=ok`、首页 `?v=3.5.161-52f65b60` 一致；线上 `sunan` **370 步 / 56.3s / 85 浮层 / 0 报错** → `sunian_bad`、`sunan_web` 371 步 / 58.1s → `sunian_normal`。详见 `docs/20261215-1942-卡住要先分清在加载还是真卡死-v3.5.161-Doubao.md`。
- 最新一轮 v3.5.160（试玩回归失败留证与收尾）：线上 11 画像全量在第 4 批挂住——`constellation` 浮层截住 `day2_choice` 选项，且失败后 `ctx.close()` 没执行、node 进程吊住。现 `runOne` 外层 `finally` 走 `closePageQuietly(page, ctx, null)`、内层 `playOne` 保留整局逻辑；选项点击失败先取证（节点 / elementFromPoint / `.game-layer` 列表）再抛。consistency 第 **39** 条。`npm test` **138/138**、本机 careful/explore 408 步均到结局。指纹 `3.5.160-76b77c84`，产品零改动。**浮层本身仍未定性（负载下偶发）**。详见 `docs/20261215-1923-试玩回归失败要留证并收尾-v3.5.160-Doubao.md`。
- 最新一轮 v3.5.159（标题包指标进试玩日志）：`[play]` 行新增 `| 标题加载 N 次（失败 F 超时 T）`，读 `__BOOT_LOAD__`；此前标题包是唯一不进日志的加载环节，它挂了玩家连标题页都进不去而试玩照跑。只记录不判红（正常恒 `1/0/0`）；consistency 第 **38** 条锁字段并禁止写成断言。`npm test` **137/137**、audit **637/637 + 979 边**、本地 fast 204/60.9s。指纹 `3.5.159-e27a7d9f`，产品代码零改动。已部署：18:50 CST 线上 `/VERSION=3.5.159`、health `database=ok`、首页 `?v=3.5.159-e27a7d9f` 一致，线上 fast 205 步 / 57.5s / 0 报错，新字段线上可见。详见 `docs/20261215-1848-标题包指标进试玩日志-v3.5.159-Doubao.md`。
- 最新一轮 v3.5.158（测试基建收尾护栏）：上一轮 Firefox 下「503」用例断言失败 → `context.close()` 没执行 → 下一条「挂住」用例的 route 永不 fulfill → 进程吊 20+ 分钟。现新增 `tests/browser/close-guard.mjs`（先 `unrouteAll({behavior:"ignoreErrors"})`、再给 close 加 5 秒死线），`title-prefetch` 九条用例走 `withPage`、`lazy-csp` 的 `withApp` 同口径，均挂 `finally`；consistency 第 **37** 条禁止用例自己 launch/close。`npm test` **136/136**、audit **637/637 + 979 边**、双内核各 **9/9**（Firefox title 31.2s）、本地 fast 206/60.9s。指纹 `3.5.158-6c4ee9b5`，产品代码零改动。已部署：12:55 CST 线上 `/VERSION=3.5.158`、health `database=ok`、首页 `?v=3.5.158-6c4ee9b5` 一致，线上 fast 207 步 / 62.2s / 0 报错。详见 `docs/20261215-1245-测试基建收尾护栏-v3.5.158-Doubao.md`。
- 最新一轮 v3.5.157（标题包补重试与看护）：`title.bundle.js` 原来一次 onerror 只提示「请刷新后重试」、挂住时点击永远停在「正在展开信笺…」。现 300/900ms 退避 + `retry=N`、`BOOT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`；`settled/timedOut` 守卫、失败清 `titlePromise` 让再点能重来；`__BOOT_LOAD__` 计数，`__BOOT_TIMEOUTS__` 可覆盖。consistency 第 36 条。`npm test` **135/135**、audit **637/637 + 979 边**、title-prefetch 双内核 **9/9**、本地 fast 201 步/64.8s。指纹 `3.5.157-cd170265`，**main br 1,946→2,422B**（+476B 容错进主包）。已部署：11:22 CST 线上 `/VERSION=3.5.157`、health `database=ok`、首页 `?v=3.5.157-cd170265` 一致，线上 fast 202 步 / 61.8s / 0 报错。详见 `docs/20261215-1118-标题包补重试与看护-v3.5.157-Doubao.md`。
- 最新一轮 v3.5.156（线上 11 画像全量验收 + 看护指标进日志）：线上 3.5.155 跑全量 **11/11、0 报错、3,938 步、墙钟 476.9s**，落点与 3.5.151 基线一致、`chunk失败 0 重试 0` 全为 0（careful 404/179.1s、explore 406/182.7s）。随后把 `__STORY_LOAD__` 与 `__SCRIPT_LOAD__.timeouts` 打进 `[play]` 行（`剧本加载 N 次（失败 F 超时 T，脚本超时 S）`），只记录不判红；consistency 第 35 条。`npm test` **134/134**、audit **637/637 + 979 边**、本地 fast 204/63.4s、lazy 370/56.2s。指纹 `3.5.156-f952b3e9`。详见 `docs/20261215-0901-线上11画像全量验收与看护指标进日志-v3.5.156-Doubao.md`。
- 最新一轮 v3.5.155（标题壳脚本补超时看护）：`injectScript()` 只认 onload/onerror，`engine.bundle` 挂住时点击后标题页永远停在「正在展开信笺…」。现 `SCRIPT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒提示、单次 20 秒、整体 45 秒收手；`settled/timedOut` 守卫让迟到脚本不算成功并摘掉，`__SCRIPT_LOAD__.timeouts` 计数，`__SCRIPT_TIMEOUTS__` 可覆盖；失败文案改「点一次重试」。consistency 第 34 条。`npm test` **133/133**、audit **637/637 + 979 边**、title-prefetch 双内核 **7/7**、lazy-csp 9/9、本地 fast 205 步/61.3s。指纹 `3.5.155-d4faa056`。详见 `docs/20261215-0648-标题壳脚本补超时看护-v3.5.155-Doubao.md`。
- 最新一轮 v3.5.154（剧本包补超时看护）：v3.5.153 的重试只接得住 reject，请求挂着时 script 既不 onload 也不 onerror，`loadStory` 停在第一次 await——点「开始新游戏」什么都不发生。现 `STORY_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒提示、单次 20 秒、整体 45 秒收手（每次取 `min(attempt, remaining)`）；`settled` 守卫让迟到脚本不算成功并摘掉，`__STORY_LOAD__.timeouts` 记次数，`__STORY_TIMEOUTS__` 可覆盖。consistency 第 33 条。`npm test` **132/132**、audit **637/637 + 979 边 0 断链**、懒加载双内核各 **9/9**、本地 fast 204 步/64.8s。指纹 `3.5.154-bdefb7ea`、engine br 37,453B。详见 `docs/20261215-0448-剧本包补超时看护-v3.5.154-Doubao.md`。
- 最新一轮 v3.5.153（开局脚本加载补退避重试）：v3.5.150~152 把玩法 chunk 的容错补齐了，但开局两包还是裸加载——`story.bundle.js`（95KB）一次 503 只弹一句提示、不重试不推进；标题壳 `injectScript()` 的 engine/post/fflate 更是一次 `onerror` 就 reject。现统一 300/900ms 退避两次、`retry=N` 绕开坏缓存；剧本全失败后清 `storyLoadPromise`（否则再点拿到的还是同一个 rejected promise）、提示改「请检查网络后点一次继续」；`__STORY_LOAD__`/`__SCRIPT_LOAD__` 记 attempts/failures。e2e 新增三条，consistency 第 32 条。`npm test` **131/131**、audit **637/637 + 979 边 0 断链**、懒加载双内核各 **8/8**、title-prefetch 双内核各 **6/6**、本地 fast 204 步/60.8s。指纹 `3.5.153-23e4bc06`、engine br 37,206B。详见 `docs/20261215-0252-开局脚本加载补退避重试-v3.5.153-Doubao.md`。
- 最新一轮 v3.5.152（chunk 挂着不返回也要有出路）：重试只能接住 reject，挂住时 Promise 不落地、占位 handler 什么都不做，玩家面对空屏（与 v3.5.150 修的死点同表现）。现进玩法挂两个看护：8 秒提示「正在加载」、45 秒按失败处理走同一条跳过并记 `timeout`；`settled` 守卫保证超时后迟到的模块不再开浮层；三条路径都清计时器。新增 lazy-csp 挂起用例（路由永不 fulfill + 毫秒级看护），consistency 第 31 条。`npm test` **130/130**、audit **637/637 + 979 边 0 断链**、懒加载双内核各 **6/6**、本地 fast 205 步/63.2s。指纹 `3.5.152-4ccf8511`、engine br 36,783B；已部署（00:54 CST 线上核对一致，lazy 370 步 / 56.9s / chunk失败 0）。详见 `docs/20261215-0050-chunk挂着不返回也要有出路-v3.5.152-Doubao.md`。
- 上一轮 v3.5.151（线上整局验收 + chunk 失败可观测）：线上构建跑完整 11 画像 **11/11、0 控制台错误、3,731 步、545.7s**，九个落点与本地一致，`explore` 406 步 / 206.0s 正常。但无法确认这局是否再撞 503（上轮靠“卡住”倒推），故把失败做成数据：`__GAME_LAZY__.failures`（模块/节点/原因/是否跳过/重试次数）+ `retried`（总数与分模块），playtest 每画像输出 `chunk失败 N 重试 M`，只记录不判红；lazy-csp 持续 503 用例补记录断言，consistency 第 30 条锁结构。`npm test` **129/129**、audit **637/637 + 979 边 0 断链**、懒加载双内核各 **5/5**；本地 fast 203 步/62.2s。指纹 `3.5.151-5043a34f`、engine br 36,519B；已部署（23:03 CST 线上核对一致，`careful` 新指标 0/0）。详见 `docs/20261214-2259-线上整局验收与chunk失败可观测-v3.5.151-Doubao.md`。
- 上一轮 v3.5.150（玩法 chunk 加载失败不再卡死）：对线上构建跑整局，`explore` 19 秒卡在 `d3_spectrum`；线上静态托管**偶发 503**（`js/games/imagery.js` 一次 503、重试即 200），而 lazy-loader 一次失败只 `flashHint`，不重试、不推进，跳过按钮又在未打开的浮层里，玩家只能刷新。现退避重试两次（`RETRY_DELAYS=[300,900]`，`retry=N` 绕开失败缓存条目）、CSP 拦截不重试；彻底失败按节点 `next` 走 `GameKit.jumpNext` 跳过并提示「已跳过这一小段」。`npm test` **128/128**、audit **637/637 + 979 边 0 断链**、`test:lazy:csp` 与 Firefox 版各 **5/5**（新增偶发 503、持续失败两条），本地 fast 204 步 / 64.8s / 0 报错。指纹 `3.5.150-a351f785`、engine br 36,283B；已部署（19:04 CST 线上核对一致，`explore` 线上 408 步 / 175.1s / 0 报错）。详见 `docs/20261214-1900-玩法chunk加载失败不再卡死-v3.5.150-Doubao.md`。
- 上一轮 v3.5.149（跨内核试玩跑通与启动参数收口）：`BROWSER=firefox npm run test:play` 写在用法注释里但跑不起来——playtest 没有 Firefox 可执行文件回退，还把 Chromium 的 `--no-sandbox`/`--disable-dev-shm-usage` 传给 Firefox；这段回退顺序在 engine/graph/lazy-csp/title-prefetch 已各抄一份。现收进 `tests/browser/browser-paths.mjs` 的 `findFirefoxPath()` / `browserLaunchOptions()`，五处共用，consistency 第 28 条防回退；Firefox 整局 780.7s 逼近 900s，新增 `TEST_TIMEOUT.m30` 给 Firefox。**Firefox 全量 11 画像首次跑通：11/11、0 控制台错误、3,358 步、780.7s**；Firefox graph 637/0 坏、lazy-csp 3/3、title-prefetch 5/5、engine 1/1；Chromium graph 637/0 坏、fast 201 步/61.4s。`npm test` **127/127**、audit **637/637 + 979 边 0 断链**；产品、剧情、判定、UI 未改。指纹 `3.5.149-5ed675eb`；已部署（17:08 CST 线上核对一致）。详见 `docs/20261214-1703-跨内核试玩跑通与启动参数收口-v3.5.149-Doubao.md`。
- 上一轮 v3.5.148（跨内核回归与图走查门禁硬化）：Firefox `graph` **1/1（637 节点 / 0 坏 / 12.4s）**、`lazy:csp` **3/3**、`title-prefetch` **5/5**，三套串行 **58.9s**；Chromium graph 同步 **1/1（637 节点 / 0 坏 / 12.3s）**。跑 graph 发现标题写死「441 节点」、实际已 637，断言只要求 `ids.length > 400`，删 200 多个节点也能过；标题去掉数字，新增 `MIN_NODES=637`、断言改为 `>= MIN_NODES`，`playtest` 头注释与 `tools/hf-space-readme.md` 同步 637，consistency 第 27 条防回退。`npm test` **126/126**、audit **637/637 + 979 边 0 断链**；只改测试/文档，产品、剧情、判定、UI 未改；未重跑 11 画像（v3.5.147 的 11/11、3,906 步、463.9s 仍有效）。指纹 `3.5.148-904e84d1`、engine bundle br 35,806B；已部署（15:02 CST 线上核对一致）。详见 `docs/20261214-1457-跨内核回归与图走查门禁硬化-v3.5.148-Doubao.md`。
- 上一轮 v3.5.147（结局浮层观察项核清）：v3.5.146 全量回归里 `fast` 打印「未自动收尾的浮层：echo-layer，dream-layer」，上一轮文档误写成结局残留。把旧版 `ffbd6e6` 拉临时 worktree 补结局断言，单跑 `fast` 实测 **204 步 / 62.8s / endingLayers=[]**——旧版结局没有残留，两层只是快通兜底触发时 `skipMinigame` 已收掉的记录。因此撤回临时 `showEnding()` 清理，产品代码行为不变；`playtest` 每画像新增 `stats.endingLayers` 并断言为空，日志改为「快通兜底浮层（已收尾）」，`consistency` 第 26 条锁断言与日志语义。`npm test` **125/125**、audit 637/637 + 979 边 0 断链；fast 单跑 204 步 / 61.1s；全量 11 画像 **11/11、0 报错、3,906 步、463.9s**。剧本未改。指纹 `3.5.147-c87cd8aa`、engine br 35,702B；已部署（13:13 CST 线上核对一致）。详见 `docs/20261214-1308-结局浮层观察项核清-v3.5.147-Doubao.md`。
- 上一验证（v3.5.146 全量 11 画像，2026-12-14 11:12）：`npm run test:play` **11/11 到达结局、0 控制台错误、3,923 步、450.8s**。逐画像落点：fast shiyu_normal 205 步 / 61.3s（快通 37、兜底 2）、reverse shiyu_good 362 / 75.8s、xiazhi xiazhi_good 346 / 76.2s、lazy shiyu_normal 354 / 77.0s、loop shiyu_normal 365 / 78.9s（学姐线进入）、shiyu_bad shiyu_bad 377 / 55.4s（新两拍真实覆盖）、careful shiyu_normal 408 / 177.7s、explore sunian_good 410 / 181.4s、sunan sunian_bad 369 / 61.9s、sunan_web sunian_normal 367 / 62.0s、xiazhi_rev xiazhi_good 360 / 62.0s。观察项：fast 结束时 `echo-layer`、`dream-layer` 未自动收尾，结局屏 z-index 50 盖住、不影响可见，下一轮 `showEnding()` 补 `removeActiveInteractionLayers()` 并加断言。未改源码，版本仍 3.5.146；详见 `docs/20261214-1112-全量11画像回归-v3.5.146-Doubao.md`。
- 上一轮 v3.5.146（持久化推进等待事件化）：`test:persistence` 的 `advance()` 原来每个节点固定「点击→100ms→点击→260ms 盲等」，8 个用例共 95 个推进节点，光等待约 25s，实测 **54.9s**；机器慢时不够、快时白等。改为第一次点击跳字后等 `isTyping=false`，第二次点击推进后等 `currentNode` 真变化，仍保留两次真实 DOM 点击；1s/2s 上限只作失败兜底。`test:persistence` **8/8、24.8s（−55%）**；新增 consistency 第 25 条禁止退回固定 sleep；`npm test` **124/124**、audit 637/637 + 979 边 0 断链。剧本未改（诗雨 101/7,891、夏织 91/7,986、苏念 90/7,999）。指纹 `3.5.146-f9426dd6`、engine br 35,565B；已部署（09:30 CST 线上核对一致）。详见 `docs/20261214-0925-持久化推进等待事件化-v3.5.146-Doubao.md`。
- 上一轮 v3.5.145（诗雨 BAD 结局补拍）：原链 `sy_11_bad`（雨天空课桌）→ `sy_12_bad`（抽屉稿纸末行）→ `sy_ending_bad`（35 字「听说她去了北方」），最终选择之后没有任何实地痕迹，比夏织 BAD（医院两访 + 柜顶钉鞋 140 字）、苏念 BAD（画筒 + 换柜 57 字）都薄。补两拍：校门口旧书摊摊主记得她，说她买走外婆集子时给过五块、讲过「以后还来」；图书馆靠窗桌空着，桌角留着她写不出东西时用指甲划的痕，抽屉里那页仍无署名。结局保留「北方 / 法律系」，收在她带走的那本集子上。`sy_12_bad.next` 改指新节点，不加分支、不改判定；诗雨 99/7,656→**101/7,891**（+235 字，余 109），全图 **637 节点 / 979 边**；新增 story-graph 第 30 条契约，`npm test` **123/123**、audit 637/637 + 979 边 0 断链；`PERSONA=shiyu_bad` **373 步 / 58.8s / 跳过 85 / 选项 12 / 0 报错**。指纹 `3.5.145-f26fc374`、engine br 35,461B、story br 94,974B；已部署（06:58 CST 线上核对一致）。详见 `docs/20261214-0654-诗雨BAD结局补旧书摊与空桌-v3.5.145-Doubao.md`。
- 上一轮 v3.5.144（浏览器用例上限收口）：41 处 `test()` 的 timeout 原本散在 19 个 e2e（60s ×5、90s ×5、120s ×18、150s ×1、180s ×4、240s ×5、300s ×2、600s ×1、900s ×1）；抽到 `tests/browser/test-timeouts.mjs` 九档（m1–m15），26 个 e2e 统一引用，页面内 `waitForFunction` / click 毫秒等待未动。`consistency` 新契约扫描 26 个 e2e，禁止 `test(..., { timeout: 数字 })` 再出现；`npm test` **122/122**。不传 `CHROME_PATH` 验证 play 1/1（54.8s）、xiazhi 3/3、account 2/2、senior 5/5 全过；audit 635/635 + 977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999。指纹 `3.5.144-f8a57008`、engine br 35,259B；已部署（20:55 CST 线上核对一致）。详见 `docs/20261214-0450-浏览器用例上限收口-v3.5.144-Doubao.md`。
- 上一轮 v3.5.143（浏览器测试路径收口）：本机 playwright 1.64 期望 revision 与预装 `chromium-1169` 不一致，`chromium.launch()` 报 `Executable not found`；26 个 e2e 此前各写一份硬编码或只读 `CHROME_PATH`。新增 `tests/browser/browser-paths.mjs`：显式 `GAYME_CHROMIUM`/`CHROME_PATH`/`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 先验存在 → 扫描 `PLAYWRIGHT_BROWSERS_PATH` 下 `chromium-<数字>` 按版本降序 → 系统 Chrome → 空串；找不伪造。26 个 e2e 全部接入，`grep chromium-1169/CHROME_PATH` 归零；PWA 安装性改持久化 user-data 上下文，避开匿名上下文稳定返回的 `in-incognito`，6/6。`npm test` **121/121**；不传 `CHROME_PATH` 跑通 play/engine/graph/xiazhi/conditional/trueend/afterword/senior/persistence/cloud/offline/settings/a11y/pwa-install 等 20+ 套件；`test:e2e:firefox` 1/1。audit 635/635 + 977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999。指纹 `3.5.143-a064f7be`、engine br 35,133B；**03:12 CST 自动部署，线上 `/VERSION=3.5.143`、health `database=ok`**。详见 `docs/20261214-0308-浏览器测试路径收口-v3.5.143-Doubao.md`。
- 上一轮 v3.5.142（试玩补诗雨 BAD 画像）：`shiyu_bad` 此前只有 story-graph 静态可达断言，lazy 走 NORMAL、reverse 走 GOOD，没有画像把「也许她真的该消失一次」点下去；两个签名落点、第 12–17 日没去追的那几天、第 18 日雨天缺席都未被整局真实点击。新增 `PERSONA=shiyu_bad`（走诗雨线、最终三选一取消失、玩法全跳过），断言必须经过 `sy_10_bad` 与 `sy_11_bad`、落点 `shiyu_bad`；consistency 第 114 条锁画像清单、`syBad` 标记、两个必经节点与结局落点。画像单跑 **372 步 / 54.0s / 跳过 85 / 0 报错**，全量 11 画像 **11/11、0 报错、421s**；`npm test` **120/120**；audit 635/635 + 977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999。指纹 `3.5.142-1359e17d`、engine br 34,994B；**01:06 CST 自动部署，线上 `/VERSION=3.5.142`、health `database=ok`**。详见 `docs/20261214-0052-试玩补诗雨BAD画像-v3.5.142-Doubao.md`。
- 上一轮 v3.5.141（断链审计补边）：先扫 `thresholds` / `interpretations` / `recipes`，数组分支目标都叫 `next`，通用递归已覆盖，无需单列；真正漏掉的是三条不叫 next 的直接节点值边——`d4_scent_recall.scentRecall.acknowledgedNext` / `skipNext`、`d4_timecapsule.timecapsule.deliverAt`。旧白名单只查 next/then/else + moodJump/scoreJump，拼错会被静默丢掉。默认键补上三个，审计输出同步；新增 story-graph 第 29 条契约，合成样本 `skipNext` / `deliverAt` 断链先红、真实扫描边数不得低于 **977**。验证：`npm test` **119/119**、`story-graph` 29/29、`audit --strict` 635/635 + **977 边** 0 断链。剧本未改，三线 99/7,656、91/7,986、90/7,999。指纹 `3.5.141-7def5ffa`、engine br 34,681B。**版本说明**：远端 Trae `90146c2` 先占用 3.5.140（文档/门禁回填），本地合并 `95f7d8c` 后把审计轮顺延为 3.5.141；3.5.140 保留为远端文档轮，不改剧情。详见 `docs/20261214-0036-断链审计补三条结果边-v3.5.141-Doubao.md`。
- 上一轮 v3.5.140（远端 Trae 文档/门禁回填）：修正「未部署」与实际 v3.5.139 已于 2026-12-13 22:51 CST 自动上线的偏差；README/HANDOFF 测试计数 95→118、画像 5→10、节点 441→635 同步；`save-compat` 在无 Chromium 的环境显式跳过 4 条旧档用例（CI/盒子仍真实执行）；备用站 fallback 版本核对写进发版流程。不改剧情与判定；`npm test` 118 项（114 通过 + 4 跳过，本机无浏览器）、`audit --strict` 635/635 + 974 边 0 断链；指纹 `3.5.140-a808b081`；推送后由盒子 cron 拉取，随后被 3.5.141 覆盖上线。commit `90146c2`。
- 上一轮 v3.5.139（真结局入口口径）：v3.3.22 changelog 的「真结局线仅 loopCount≥3 可达」是当时的路径；现在 `updateTrueEndAccess()` 与 `handleTitleAction("trueend")` 都只认 `hasAllGoodEndings()`（诗雨/夏织/苏念三线 GOOD），`true_choice` 隐藏项 `minLoop:0` 只认合成樱花信，真结局还会把 `loopCount` 清零。新增 story-graph 第 28 条契约，锁两段入口代码只认 `hasAllGoodEndings`、不得出现 `loopCount`；旧 changelog 原文保留为历史。验证：`npm test` 118/118、`story-graph` 28/28、`test:trueend` 2/2、`audit --strict` 635/635 + 974 边 0 断链；剧本未改。指纹 `3.5.139-3edb0b17`、engine br 34,526B。commit `51d7494`；2026-12-13 22:51 CST 自动部署上线。
- 更早一轮 v3.5.138（苏念 web 支补截止）：第 6 日选「先别交」时，省展截止是当天下午五点半；第 8 日天台 `sn3_open_0_web` 原只写「报名表还在桌上」，玩家不懂她为什么还在问「交原件」「系办几点下班」。补四个字（顿号 + 截止了），只改文本，不改 `next`、不新增节点；苏念 **7,995→7,999 字**，仍 90 节点，落点不变。新增 story-graph 第 27 条契约，锁 web 支正文与 `sn3_open_0_track` 的 else。验证：`npm test` **117/117**、`story-graph` 27/27、`audit --strict` 635/635 + 974 边 0 断链、`test:conditional` 2/2（44 支）、`test:play` 十画像 1/1。三线 99/7,656、91/7,986、90/7,999。指纹 `3.5.138-41f397f7`、engine br 34,311B。详见 `docs/20261213-2053-苏念web支补截止-v3.5.138-Doubao.md`。
- 上一轮 v3.5.137（苏念第 11 日物证）：`sn4_2`（第 11 日樱花祭早上、最终三选一之前）原句「不管前面怎么走，她今天都把它带来了」把 `sn_loose` 两支抹平——松手支第 8 日把画留在画架、之后一直画到天黑，画不可能凭空进筒；按住支封筒后没再打开，原句也没给这个物证。改为「松手那回她今早卷进去；按住那回，那天起就没再打开」，整句仍 89 字，不新增节点、不改 `next`/判定；松手支接 `sn_10_good` 抽画，按住支接 `sn4_hold_end` 开筒。新增 story-graph 第 26 条契约，锁两句物证与 `sn4_gate_a` 的 `sn_loose / hold` 分流。验证：`npm test` **116/116**、`story-graph` 26/26、`audit --strict` 635/635 + 974 边 0 断链、`test:conditional` 2/2（44 支）、`test:play` 十画像 1/1。苏念仍 **90 节点 / 7,995 字**（三线 99/7,656、91/7,986、90/7,995）。指纹 `3.5.137-e1e4f62b`、engine br 34,209B。详见 `docs/20261213-1956-苏念第11日松手按住物证-v3.5.137-Doubao.md`。
- 上一轮 v3.5.136（苏念回响）：`sn_track` 第 2 章第 6 日就定下「交 / 不交省展」，却直到第 4 章 `sn4_open_0` 才读——选「先别交」的玩家，第 8 日天台仍听到同一段「复审要交作品原件」，像她从没做过这个选择。`sn3_open_0` 与 `sn3_open_0b` 之间加纯判定门 `sn3_open_0_track`：`expo` → `sn3_open_0_expo`「回执折成小方块，躺在她的铁盒里。」（16 字），`else` → `sn3_open_0_web`「报名表还在桌上。」（8 字），两支都 `next: sn3_open_0b`。同章把 `sn3_open_1b` 公告栏句 33 字压成「上了楼。」（4 字，−29），新增两句 24 字，净 −5；苏念 **87→90 节点 / 8,000→7,995 字**，全图 **632→635 节点、970→974 条边**。条件门 21→22，`story-graph` 新契约 + 硬断言、`conditional.e2e` 42→44 支同步。验证：`npm test` **115/115**、`story-graph` 25/25、`test:conditional` **2/2**（22 门 × 2 支 = 44 条真实 gotoNode）、`audit --strict` 635/635 + 974 边 0 断链、`test:play` 十画像 1/1（快通 41、0 报错、376s）。指纹 `3.5.136-c54b9370`、engine br 34,102B。详见 `docs/20261213-1751-苏念提交回响-v3.5.136-Doubao.md`。
- 上一轮 v3.5.135（好感路径修正）：v3.5.134 只按「各选择节点的最大值」求和，漏了选择与结局路径互斥——诗雨 GOOD 不能选「我替你交」（+2→NORMAL），只能选「你自己签」，原 +1，导致 GOOD 最高 9/10。把「你自己签」补到 +2，两分支同分；不改 `next`/`set`/台词/判定。consistency 第 113 条按推荐路径的选项下标逐项求和断言三线各 10，并锁诗雨两个 C 选项同为 2。验证：`npm test` **114/114**、consistency **22/22**、`audit --strict` 632/632 + 970 边 0 断链、`test:xiazhi` 3/3、`test:play` 十画像 1/1（快通 36、0 报错、360s）。指纹 `3.5.135-7a84ed6a`、engine br 34,004B。详见 `docs/20261213-1442-修GOOD路径好感漏洞-v3.5.135-Doubao.md`。
- 上一轮 v3.5.134（好感经济轮）：v3.5.132 结局屏显示「心动 N / 10」，但实际最优只有诗雨 7 / 夏织 3 / 苏念 2，夏织 GOOD 写着 3 / 10。只调三线关键选择好感（不新增节点/不改台词/不改判定）：诗雨 A read+3、B write+2、C me+2、GOOD+3；夏织 A treat+3、B her+2、C bench+2、GOOD+3；苏念 A read+3、B expo+3、C loose+4。每线最大正好 10；`showEnding` 与 `updateHeartBar` 加 `Math.min` 截断溢出。consistency 第 112 条加载真实 SCRIPT 求和断言 10 并锁两处截断。验证：`npm test` **113/113**、consistency **21/21**、`audit --strict` 632/632 + 970 边 0 断链、`test:xiazhi` 3/3、`test:play` 十画像 1/1（快通 40、0 报错、476s）。指纹 `3.5.134-7bb58159`、engine br 33,983B。详见 `docs/20261213-1248-好感经济补满10分-v3.5.134-Doubao.md`。
- 上一轮 v3.5.133（清理轮）：9 个 `set` 键写入后从没被读取——诗雨秘密/外婆、夏织家庭/膝旧伤（写两处）、苏念卡稿/亡兄、父母复婚、循环字条/落款；删 8 个 `set` 块，信息仍在正文/`memory`/`perspective` 里。consistency 第 111 条用花括号配对抽全部 `set` 块，要求每个键总出现次数 > 写入次数；先验红（9 个死键）再转绿。`set` 键 19→10。验证：`npm test` **112/112**、consistency **20/20**、`audit --strict` 632/632 + 970 边 0 断链、`test:xiazhi` 3/3；指纹 `3.5.133-2ed39834`、engine br 33,880B。详见 `docs/20261213-1049-死flag清理与set键守卫-v3.5.133-Doubao.md`。
- 上一轮 v3.5.132（界面小轮）：结局屏补「心动小结」。`showEnding()` 按 `ending.id` 前缀（`shiyu_`/`xiazhi_`/`sunian_`）取对应女主的好感值，在结局正文与循环提示之间显示 `♥ 夏织 · 心动 N / 10`，颜色沿用心跳条三色；`true_end`/`afterword`/`senior_shadow` 隐藏。只读 `state.variables.affection`，不改任何结局判定。测试：xiazhi 三结局都断言显示，afterword / trueend 断言隐藏。验证：`npm test` **111/111**、`test:xiazhi` **3/3**、`test:afterword` **2/2**、`test:trueend` **2/2**、`test:play` 十画像 1/1（快通 40、0 报错）；指纹 `3.5.132-6ee98e81`；engine br 33,859B。详见 `docs/20261213-0914-结局屏心动小结-v3.5.132-Doubao.md`。
- 上一轮 v3.5.131（审计扩展轮）：`danglingEdges` 增加 `mapKeys`，把 `moodJump` / `scoreJump` 这类「结果 → 节点」直接映射也扫进去——值本身就是节点 id，没有 `next` 包一层，拼错同样会被 `edgesOf` 静默吞掉。扫描 **954 → 970 条边，断链 0**；`audit --strict` 覆盖更宽。合成测试扩成四类断链（顶层 next、选项 next、moodJump、scoreJump），先验红再扫真实剧本。验证：`npm test` **111/111**、`audit --strict` 632/632/0 + 970 条边 0 断链、`test:play` 十画像 1/1（快通 38、0 报错）；指纹 `3.5.131-40defbb5`；engine br 33,570B（注释增量）。详见 `docs/20261213-0648-断链审计扩到结果映射-v3.5.131-Doubao.md`。
- 上一轮 v3.5.130（审计/测试基建轮）：① 补断链审计——`edgesOf` 只把「目标存在」的字符串算边，拼错的 `next` 会被静默丢掉（节点仍可达、审计仍 0 孤儿，运行时却推不动）。`story-graph-lib` 新增 `danglingEdges`，只扫 `next`/`then`/`else`，实测 **954 条边、0 断链**；`audit --strict` 断链即 exit 1；测试先用合成剧本验红再扫真实剧本。② 修试玩编排——五条并行在有负载机器上会饿死 `fast` 的 80ms 快通定时器（实测兜底 85、fastAuto 0、断言红）；改为 `fast` 单独一批 + 4/2/3 三批，十画像全过、快通 40、约 7.3 分钟。验证：`npm test` **111/111**、`audit --strict` 632/632/0 + 断链 0/954、`test:play` 1/1；指纹 `3.5.130-9497155d`；engine br 33,570B。详见 `docs/20261213-0502-断链审计与试玩批次隔离-v3.5.130-Doubao.md`。
- 上一轮 v3.5.129（工程清理轮）：`applyAdd` 加运行时守卫。静态契约只能扫剧本，旧存档/外部脚本仍可能塞字符串；现在增量必须是有限数字，非数字跳过并告警（同路径一次），旧值不是数字时按 0 起算——旧存档 `"0good"` 再遇到 `add: { bogus: 3 }` 变成 `3`，不再拼 `"0good3"`。`engine.e2e` 新增 6.5 节注入 `__v3129_bad_add` / `__v3129_bad_add2` 验证；`consistency` 第 110 条锁 `Number.isFinite`、`console.warn`、旧值按 0 三处实现。验证：`npm test` **110/110**、`test:e2e` **1/1**、十画像 5+5 全过（快通 41、0 报错、约 4.2 分钟）；指纹 `3.5.129-be476fa6`；engine br 33,426B。详见 `docs/20261213-0316-applyAdd运行时守卫-v3.5.129-Doubao.md`。
- 上一轮 v3.5.128（工程清理轮）：给 `add` 上类型守卫。`add` 只做数值累加（`affection` 等），分支判定用 `set` / `next`；v3.5.127 的 `"0good"` 就是 `add` 写字符串拼出来的。删掉诗雨 / 夏织 BAD 选项残留的两处空 `add: {}`；`consistency` 第 109 条用花括号配对（正则 `[^}]*` 会被嵌套 `affection: { ... }` 截断）抽出全部 226 个 `add` 块，断言无字符串值、无空块，抽不到 100 块也直接红。验证：`npm test` **109/109**（守卫先跑红再转绿）、十画像 5+5 全过（快通 39、0 报错、约 4.2 分钟）；三线字数与落点不变；指纹 `3.5.128-ae46e025`；engine br 33,238B。详见 `docs/20261213-0142-add类型守卫与空add清理-v3.5.128-Doubao.md`。
- 上一轮 v3.5.127（工程清理轮）：删掉 `flag_sy_route` / `flag_xz_route` 的 6 处写入（诗雨、夏织各三处最终选择）。这两个键用 `add` 写字符串（`undefined + "good"` 拼成 `"0good"`），全库无读取方——诗雨结局由选项 `next` 决定，夏织由 `set: xz_final` 决定。`affection`、`xz_final`、`next` 全部保留，老存档残留键不读不报错。`consistency` 第 108 条锁死键名不得回写，同时断言 `xz_final: "good"` 仍在。验证：`npm test` **108/108**、十画像 5+5 分批全过（快通 38、0 报错、约 4.3 分钟），三线字数与落点不变；指纹 `3.5.127-cac5f511`；engine br 33,243B（注释增量）。详见 `docs/20261212-2101-删除死变量flag-v3.5.127-Doubao.md`。
- 上一轮（v3.5.126，文档轮）发版前自检：七步全绿——`npm test` 107/107、`audit --strict` 632/632/0（exit 0）、`test:graph` 441 节点 1/1、`test:xiazhi` 3/3、`test:conditional` 2/2、`test:play` 十画像 1/1（快通 38、0 报错、两批约 4.5 分钟）、`test:trueend` 2/2、`test:afterword` 2/2。**部署通道纠错**：文档多处仍指向 `tools/deploy.sh`，该脚本 2026-11-07 已废弃（SSH 直连的 AWS 实例已回收、盒子无公网入站）；现役是 push `origin main` 后盒子 cron 每 3 分钟自动拉取，或手动 `bash tools/deploy_box.sh`（动线上文件前先跑 `box_backup.sh --backup-only`）。本轮只改文档，版本仍 `3.5.126`。详见 `docs/20261212-2054-发版前七步验证与部署通道纠错-v3.5.126-Doubao.md`。
- 上一轮 v3.5.126（内容并链 + 守卫轮）：孤儿清零。`audit --strict` 的 8 个孤儿（315 字，夏织第 5 日旧草稿）逐条核对后只保留不可替代的一组——`xz_6b` 磨穿的钉鞋与 `xz_6d`「它要是先退役，我就得光脚跑」并进 `xz_6`（48→137 字），给 BAD 结局最后「把那双钉鞋放到最上层」补前身；`xz_4b`（肌贴，第 6 日 `xz2_3b`／市赛 `xz4_1` 已有）、`xz_4c`–`xz_4e`（11.8 来历与照片，`xz_9_pre` 已讲）、`xz_6c`／`xz_6e` 删除。**孤儿本来不计入可达字数，删它们腾不出预算**：同线收束三处 −92 字（`xz_11_good` 冰袋铺陈、`xz_11_good_3` 收尾回望、`xz2_2` 诊室静场），净 −3，夏织 **90 节点 / 7,986 字**。全图 **640→632 节点、632 可达 / 0 孤儿**，`tools/story-graph-lib.mjs` 的 `KNOWN_ORPHANS` 清空，`tests/story-graph.test.mjs` 第 22 条从「不可达只能是这 8 个」改成「**不可达必须为 0**」，并锁 `xz_6` 的「钉鞋前端磨穿」「光脚跑」两句与 8 个旧 id 必须 `undefined`。验证：`audit --strict` 632/632/0（exit 0）、`npm test` **107/107**、`story-graph` 23/23、`PERSONA=xiazhi npm run test:play` **360 步 / 55.5s / 跳过 84 / 12 选择 / 0 报错** → `xiazhi_good`、`test:xiazhi` 3/3（28.0s）；story br 95,192→94,830B；`js/engine.js` 只加头注释与 `GAME_CHANGELOG` 首条。详见 `docs/20261212-2137-夏织第5日旧草稿并链与孤儿清零-v3.5.126-Doubao.md`。
- 前一轮 v3.5.125（测试覆盖轮）：试玩补 `xiazhi_rev` 画像。夏织线三处两选项都取后一项（练完这组 `xz_care=train` / 表给你自己签 `xz_signup=her` / 先报替补 `xz_race=bench`），最终三选一取「我陪你到终点线」（`xz_final=good`），玩法全跳过。一次整局走过 `xz_mg_gate`（train → 普通 `xz_minigame`）、`xz2_open`（train → `xz2_1_train`）、`xz3_if`（her → `xz3_3_her`）、`xz4_if`（bench → `xz4_2_bench`）、`xz11_care`（train → `xz_11_good_train`），落 `xiazhi_good`：**362 步 / 59.3s / 跳过 84 / 12 选择 / 0 报错**。标记 `xzTrain`/`xzHer`/`xzBench` + 五个必经节点断言。十画像 5+5 分批全过（快通 34、0 报错、约 6 分钟）；`npm test` **107/107**（第 107 条契约）。**三条线的 then 与 else 至此全部有真人整局覆盖**，画像覆盖无缺口。详见 `docs/20261212-1646-夏织逆选画像与三线覆盖清零-v3.5.125-Doubao.md`。
- 前一轮 v3.5.124（测试覆盖轮）：试玩补两条苏念画像。`sunan`：A/B/C 三处两选项都取后一项（只看画 `sn_drafts=leave` / 不交材料 `sn_track=web` / 先按住 `sn_loose=hold`），最终三选一取「挂上去」，走 `sn4_gate_a` 的 then 支 → `sn4_hold_end` 落 `sunian_bad`（**371 步 / 53.5s / 跳过 85 / 12 选择 / 0 报错**）。`sunan_web`：同前两项但 C 取「松手」→ `sn4_gate_b` 的 web 支 → `sn4_wall` 挂墙 → `sunian_normal`（**369 步 / 53.8s / 0 报错**）。四条标记 `snLeave`/`snWeb`/`snHold`/`snLoose` 断言；新增 `stats.visited`，`sunan_web` 必须经过 `sn4_wall`——只断言结局 id 会被最终选择「先拍下来」蒙混。九画像 5+4 分批全过（快通 41、0 报错、约 4.5 分钟）；`npm test` **106/106**（第 106 条契约锁两条画像）。详见 `docs/20261212-1507-苏念else支双画像覆盖-v3.5.124-Doubao.md`。
- 前一轮 v3.5.123（测试覆盖轮）：试玩加「逆选」画像（reverse），走诗雨线；中段两选项一律取后一项（`sy_read=wait` / `sy_draft=study` / `sy_submit=her`），最终三选一取第一项 GOOD，玩法全跳过。一次整局覆盖 `sy2_if`、`sy3_1_gate`、`sy3_2_gate`、`sy3_3_gate`、`sy4_gate` 五个 else 支（此前默认画像只走 then 支，这些分支从 v3.5.78 到 v3.5.121 从没被真人点过），落点 `shiyu_good`：**377 步 / 54.5s / 跳过 85 / 选择 12 / 0 控制台错误**。`shiyuLine`/`syWait`/`syStudy`/`syHer` 四个覆盖标记断言为真、结局必须 `shiyu_good`；`consistency` 新增第 105 条契约锁源码。七画像（5+2 分批）全过：lazy/careful/fast/loop → `shiyu_normal`、explore → `sunian_good`、xiazhi → `xiazhi_good`、reverse → `shiyu_good`；快通自动收尾 35、0 报错、约 4.5 分钟。`npm test` **105/105**。详见 `docs/20261212-1049-试玩补逆选画像与诗雨else支-v3.5.123-Doubao.md`。
- 前一轮 v3.5.122（测试覆盖轮）：真人试玩补「夏织线」画像（`PERSONA=xiazhi`）。五画像此前没有一条走夏织线（默认诗雨、explore 苏念），夏织第 5 日「先停下，去医务室」（`xz_care=treat`，else 支）从 v3.5.78 写出来到 v3.5.121 修好、从没被真人点过一次。新画像优先进夏织线、优先走 treat、其余默认第一项、玩法全跳过，整局真实点击到 `xiazhi_good`：**360 步 / 54.9s / 跳过 84 / 选择 12 / 控制台错误 0**；`stats.xiazhiLine` / `stats.xiazhiTreat` 两个覆盖断言，删画像直接红。并行策略改为 **5 条一批、批次串行**：六条 context 同跑会把 `fast` 的 80ms 快通定时器饿死（`fastAuto` 39→0、兜底 85、断言红），分批后恢复 37。`consistency` 新增第 104 条契约。验证：`npm test` **104/104**、`test:play` 六画像全到结局（lazy/careful/fast/loop → `shiyu_normal`、explore → `sunian_good`、xiazhi → `xiazhi_good`）0 控制台错误、约 5 分钟。详见 `docs/20261212-0923-试玩补夏织画像与treat支覆盖-v3.5.122-Doubao.md`。
- 前一轮 v3.5.121（引擎修正轮）：条件门 else 支全部失效。`js/engine.js` 的条件节点只读 `node.else`，而 21 个门（三条线全部）把 `else` 写在 `node.if` 里——条件不成立时 `node.else` 恒为 `undefined`，`else if` 跳过、直接 `return`，currentNode 停在门节点、对话框保留上一节点文字，`advance()` 又没有 `next` 可跟：**玩家一走到另一条分支就卡死**（空对话、点不动、不报错）。v3.5.78 引入条件门起活到 v3.5.120，跨 43 个版本；线上 `3.5.73` 早于 v3.5.78，**从未上线**。修复为从 `cond.then`/`cond.else` 读、保留节点级回退、缺分支 `console.warn`。新增 `tests/browser/conditional.e2e.mjs`（`npm run test:conditional`，端口 41796，21 门 × 2 支 = **42 条分支**逐条 `gotoNode`，落点与剧本语义手算一致；缺 else 门必须告警）与 `tests/browser/xiazhi.e2e.mjs`（`npm run test:xiazhi`，端口 41798，GOOD 11.7s / NORMAL 11.6s / BAD 4.8s，BAD 断言 `xz_13_bad_b` / 第 31 日 / 转院句）。`tests/story-graph.test.mjs` 新增第 23 条：21 个门必须有 then/else、目标存在、无正文，引擎源码必须按 `cond.*` 读取并保留告警。CI 加 `test:xiazhi` / `test:conditional` 两步。验证：`npm test` **103/103**、`test:conditional` 2/2、`test:xiazhi` 3/3、`test:graph` 441 节点通过（5.3s）、`test:play` 五画像全到结局（lazy 364 / careful 400 / fast 200 / loop 374 / explore 407 步，0 控制台错误）；engine br 32,393→32,548B。详见 `docs/20261212-0657-条件门else支失效修复-v3.5.121-Doubao.md`。
- 前一轮 v3.5.120（工具/守卫轮，未改玩法代码）：剧情图可达性审计器。`tools/story-graph-lib.mjs` 把口径定成「**任意层级里字符串值等于节点 id 即算边**」，覆盖 `next`/`then`/`else`、选项、信件、`scoreJump`/`moodJump`、`thresholds`/`interpretations`/`recipes`；`tools/audit-story-graph.mjs` 打印 `节点/可达/不可达`，`--strict` 有清单外孤儿 exit 1。结果 **640 节点 / 632 可达 / 8 个真孤儿（315 字）**，全是夏织第 5 日两拍（`xz_4b`–`xz_4e`、`xz_6b`–`xz_6e`）。**纠正前两轮的错误结论**：① 漏 `letter.options[].next` 曾把 common 第 3–5 日 527 节点判成孤儿；② 漏结果表映射曾把 13 个「玩法结果态」节点判成孤儿，并据此写下「引擎不按结果分流、要做功能轮」——作废，`d15_flag`/`d4_puzzle`/`d5_perfume` 的 `thresholds`、`sn_5b` 的 `moodJump` 一直在生效，`d8_old_photo` 也由结果表可达；③ 「13 个孤儿 219 字」实为 8 个 / 315 字。`tests/story-graph.test.mjs` 新增第 22 条：先断言四个入口（`prologue_1`/`route_shiyu_1`/`route_xiazhi_1`/`route_sunian_1`）可达（审计器再漏边会先死在这），再断言不可达正好等于 `KNOWN_ORPHANS` 且合计 315 字。`npm test` **102/102**（`story-graph` 22 条）；`audit --strict` exit 0；指纹 `3.5.120-a5aeb565`。详见 `docs/20261212-0443-孤儿审计纠错与守卫-v3.5.120-Doubao.md`。
- 上一轮 v3.5.119（内容修正轮）：夏织 BAD 结局链接回医院两访。`xz_13_bad` 的 `next` 原本直接写成 `xz_ending_bad`，139 字的 `xz_13_bad_b`（两次去医院 / 转院签字 / 没拆封的护踝 / 旧钉鞋 / 最后那条消息）整段没人看得到；结局收尾「把那双钉鞋放到最上层」因此没有前身。现在 `xz_13_bad → xz_13_bad_b → xz_ending_bad`，两访挪到**第 31 日傍晚**、`xz_ending_bad` 同夜（原来的 28 日晨消息 + 28 日傍晚「去过医院两次」是同一天跑两趟医院）。夏织只剩 110 字余量，文本 139→112 字（「护士说她办了转院，家属签字的是她爸」压成「转院了，签字的是她爸」；「换手机时第一件事就是把它导过去」删掉）。另删 `xz4_1`「缠得比第 5 日那天整齐」——第 5 日正文没有肌贴（`xz_4b` 是孤儿），这句在回指玩家没见过的场景。夏织 **90→91 节点、7,890→7,989 字**，落点 GOOD8/NORMAL8/BAD8 不变；诗雨 99/7,656、苏念 87/8,000 未动。`story-graph` 新增第 21 条契约（链序 / 第 31 日 / 转院 / 旧钉鞋 / 结局回指 / 不再回指第 5 日），`npm test` **101/101**；运行时一次性脚本验证 28 日上午 → 31 日傍晚医院段 → 结局，`pageerror` 0。
- 上一轮 v3.5.118（功能轮）：自由回信的否定作用域从「关键词前 1–2 字」扩到「整个子句」，按否定词个数奇偶判定（`js/saves.js` 的 `negCountAt`）。标点与空白止步、最长回看 8 字；`但/但是/可是/不过/而是/却/也/又/了/过` 截断作用域；`并非/绝非` 单计一次；`不管/不仅/不但/不同/不少` 里的「不」不算否定；关键词紧跟「不了/不动/不开/不下起完住」按后缀否定跳过。修掉三类真实误判：`不想现在就走`（「不」距「走」5 字）被判成想走、`并不是真的想离开` 被判成自由、`我没说不想留下` 被判成不命中；`走不了` 不再和「留」平票。`senior_12.留下` 补关键词「别走」「不要走」。先写 14 句边界表再改代码（`docs/20261212-0059-否定词作用域边界表-v3.5.118-Doubao.md`）。`story-graph` 第 19 条换奇偶断言、新增第 20 条（20/20）；`test:senior` 自由信 6→10 例。验证 `npm test` **100/100**、`test:senior` **5/5**、`test:trueend` 2/2、`test:afterword` 2/2、`test:defects` 1/1；三线字数与落点不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）；post br +253B、engine br +240B。详见 `docs/20261212-0059-当前开发进度-Doubao.md`。
- 上一轮 v3.5.117（功能轮）：自由回信判定补两道口，都在唯一入口 `Saves.rankReplies`（7 封自由信 + 3 封收件箱共用）。① **双重否定**：「不是不想走」的「走」被「不想」挡住但整体是肯定，否定词前紧接「不是 / 并非 / 绝非 / 未尝」时翻回肯定计命中；「要不是」是条件句不翻（`content[pos - 3] !== "要"`）。② **屏蔽词 `avoid`**：关键词落在短语区间内只跳过那一次出现、不排除整支——「这些年我一直站在走廊上等你」的「走」不再命中自由支，靠「你」落到「看见」；「想走但还在走廊上」仍能命中。配置只加在四条带单字「走」的分支：`d2_noon.brave`、`true_break_4.勇敢`、`senior_12.自由`、`afterword_reply.reply_release`，均 `avoid: ["走廊"]`。`story-graph` 第 17 条同步源码形态、新增第 19 条契约；`test:senior` 自由信 4→6 例。验证 `npm test` **99/99**、`test:senior` **5/5**；三线字数不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）；post br +170B、engine br +106B。详见 `docs/20261211-2303-自由回信双重否定与屏蔽词-v3.5.117-Doubao.md`。
- 上一轮 v3.5.116：学姐线 e2e 补最后两条没点过的路径，`tests/browser/senior.e2e.mjs` 由 3 条增至 **5 条**。① 不写信支：最后一夜「什么都不做，陪你坐到天亮」走 `senior_11c`，跳过 `senior_12` 自由信直接进 `senior_14 → senior_ending`；断言 `Saves.getLetter("senior_letter_free")` 为空、`cg_senior_shadow` 与 `senior_shadow` 照常落地、`loopCount` 1→2 且不解锁 `true_end`。② 四个普通分支：`senior_4b` / `senior_4c` / `senior_9a` / `senior_9b` 各起独立 context 直接落一次，断言特征句与 `next` 都汇回 `senior_5` / `senior_10`。产品代码零改动；`js/engine.js` 只加头注释与 changelog。验证 `npm test` 98/98、`test:senior` 5/5（5.0s + 38.2s + 5.5s + 29.1s + 12.6s），升版前后各跑一次均过；三线字数不变。详见 `docs/20261211-2220-学姐线不写信支与四分支e2e-v3.5.116-Doubao.md`。
- 上一轮 v3.5.115：学姐线（`senior_*`，24 节点）补上运行时 e2e（`npm run test:senior`，`tests/browser/senior.e2e.mjs`，端口 41797，3 条用例约 55s）。① 入口契约：`d5_route_check` 隐藏项要求 `loopCount≥1` 且 `true_unbroken` 已解锁，缺一不出；模拟 `true_end` 清零 `loopCount` 后，即使 `true_unbroken` 仍在结局表里也必须消失（「打完真结局回第 5 日看不到旧校舍灯」是设计）。② 全链路：真实点击隐藏项 → 旧校舍 → 替她走完 / 留白 / 去合成那封信三轮选择 → 自由信「看见」→ `cg_senior_shadow` 与 `senior_shadow` 结局屏；顺带锁住 SIDE ENDING 收尾 `loopCount` 1→2、不解锁 `true_end`。③ 自由信三条 `matchings`（留下 / 自由 / 看见）+ `defaultReply` 各走一遍（含空输入拦截）。未改判定逻辑；`js/engine.js` 只加头注释与 changelog。验证 `npm test` 98/98、`test:senior` 3/3（3.3s + 38.6s + 12.6s），升版前后各跑一次均过；三线字数不变；CI 已加 `test:senior`（改 workflow，推 GitHub 走 SSH）。详见 `docs/20261211-2203-学姐线运行时e2e-v3.5.115-Doubao.md`。
- **v3.5.74–v3.5.110 是内容轮，v3.5.111–v3.5.160 是功能/测试/修正轮**（真结局解锁链 + 自由回信判定 + 收件箱统一 + 后日谈 e2e + 学姐线 e2e + 学姐线剩余分支 e2e + 双重否定/屏蔽词 + 否定作用域 + 文档与门禁回填 + 断链审计补边）；v3.5.139 于 **2026-12-13 22:51 CST 自动部署上线**，v3.5.140 文档轮被 3.5.141 覆盖，3.5.141 于 **2026-12-14 00:42 CST 自动部署**，**3.5.142 于 2026-12-14 01:06 CST 自动部署**，**3.5.143 于 2026-12-14 03:12 CST 自动部署**（线上 `/VERSION=3.5.143`、health `database=ok`）；手动通道 `bash tools/deploy_box.sh`，**不要用已废弃的 `tools/deploy.sh`**。
- 上一轮 v3.5.114：后日谈（afterword）补上全链路 e2e（`npm run test:afterword`，`tests/browser/afterword.e2e.mjs`）。此前 afterword 只有 story-graph 静态可达断言——入口按钮、5 个玩法（明信片 / 时间线 / 分拣 / 留言墙 / 校对）、2 封自由信、结局屏都没被真实 DOM 碰过。用例 1：未解锁 `true_end` 时按钮隐藏、直接调动作只提示；解锁后回标题按钮出现、真实点击进入；按正确配置点完 5 个玩法；两封自由信各回一句；走到「樱海以后」；核对 `timeline` / `triage` / `wall` / `proofread` 四份记录与 `cg_festival` 真的写入。用例 2：两封自由信的三条 `matchings` + `defaultReply` 各走一遍（含空输入与 200 字上限）。**走查撞出一处内容缺口**：`afterword_postcard` / `afterword_timeline` 走 `gotoNode` 通用分发，`createShell` 立刻隐藏对话框，两段叙事引导（「学姐寄来一张明信片……」「我们把明信片摊在桌上……」）玩家从未看到；已补显式分支（与 triage 一致：先 typewriter 节点文本，400ms 后再开玩法），测试在玩法出现前断言引导文字已渲染。验证：`npm test` 98/98、`test:afterword` 2/2（69.8s + 22.5s）、`test:trueend` 2/2。三线字数不变。
- 上一轮 v3.5.113：v3.5.112 只修了 `showLetter`，收件箱三封自由回复（`d2_noon` / `sy_5` / `xz_6`，在 `ui/panels.js` 的 `showInboxReply`）仍是「第一个命中谁就赢」——同一句话写进信件和收件箱会落到不同分支。把判定抽成 `Saves.rankReplies`，engine 与 panels 共用；并加否定词护栏（关键词出现在「不 / 没 / 别 / 未 / 勿 / 莫」后 1–2 字内不计命中，`不用` / `别停` / `没关系` / `不走` 这类自身以否定词开头的关键词仍计数）。「不能跑了，先治伤」过去按 2:2 平票落到「陪她跑」，现在落到「歇养」。关键词收口 5 组（`xz_6` 补不能跑 / 没戏，`sy_5` 去掉泛词「下去」并补写不下去 / 写不动 / 睡一觉，`d2_noon` 补别走，`afterword_reply` 补写下去，`afterword_mailbox_reply` 去掉泛词「可以」补「慢慢」）。新增 defects e2e 两条真实点击回复（别急着走 → `诗雨·停`；不能跑 → `夏织·教练·歇养`）与 story-graph 第 18 条。`npm test` 98/98、`story-graph` 18/18、`test:defects` 14/15 + 1 环境跳过、`test:trueend` 2/2（3.7s + 102.6s）；三线字数不变。
- 上一轮 v3.5.112：补齐真结局全程 e2e（`true_end_entry → true_break_ending`，四条回信分支 + 空输入拦截 + 200 字上限 + 破环后 `loopCount` 归零），走查中撞出 `true_break_4` 的分支按配置顺序取第一个命中——勇敢关键词里的单字「走」让「走廊」被判成勇敢、回信却说「你写的第一个字是敢」。改为按命中关键词个数排序（同分按配置顺序）；`true_break_5a`／`5c` 开场改成不假定玩家具体写了哪个字；`story-graph` 新增第 17 条契约。`npm test` 97/97、`story-graph` 17/17、`test:trueend` 2/2（全程 94.7s）；三线字数不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）。学姐线口径：破环后需任意普通结局满足 `minLoop`，且必须曾解锁 `true_unbroken`，否则不打开是设计。
- 上一轮 v3.5.111：修真结局「樱花信」解锁链三处缺口——① `loopChoice` 用 `||` 兜 `minLoop`，`0` 被吞成 1（改 `??`）；② `true_choice` 隐藏项要求 `loopCount≥1`，但 `true_end` 会清零 `loopCount`，打完真结局再进真结局永远看不到钥匙项（改为只看 `requires_compose`）；③ 选项只在渲染时生成一次，现场合成樱花信后不刷新（面板广播 `gayme:compose` + `closeOverlay` 重绘）。新增 `tests/browser/true-end.e2e.mjs`（`npm run test:trueend`，1/1）；`story-graph` 16/16；三线字数不变（诗雨 99/7,656、夏织 90/7,890、苏念 87/8,000）。
- 上一轮 v3.5.110：修夏织第 5 日小游戏在 treat 支的成立性——A 选择「先停下，去医务室」后，校医刚按出骨膜水肿、她左脚还泡在冰桶里，`xz_minigame` 却照旧让她「冲一组」。加 `xz_mg_gate`（读 `xz_care`）：train 支原样进小游戏，treat 支进 `xz_minigame_treat`（她在校门口把秒表收走「一下都没按」，让我跑一组、她坐在看台最下面一级按表，「我的脚现在发不出那个声」）+ `xz_after_minigame_treat`（「第三步塌了」「节奏还在——不在我脚上，在我耳朵里」，「明天六点半」接回第 6 日医务室）。夏织 87→90 节点、7,644→7,890 字；GOOD8/NORMAL8/BAD8 不变。
- 上一轮 v3.5.109：夏织 NORMAL 静养期补一个守承诺的夜晚（`xz_11_normal_2`，第 28 日跑道边）——钉鞋鞋带穿了四遍没系、掐秒表报数很平、「一圈也是跑」、康复单背面训练计划今天那格用指甲划掉，「你鞋带穿了四遍」／「……三遍」。夏织 86→87 节点 / 7,303→7,644 字。详见 `docs/20261211-1559-夏织NORMAL静养夜-v3.5.109-Doubao.md`。
- 上一轮 v3.5.108：诗雨 GOOD 尾声补一拍（`sy_13_good_2`，第 35 日开箱）——封面笔名哑光油墨要斜过去才看得见、目录第三行拇指压出一小块潮、版权页整本找不到真名「这本书里没有我／有我写的东西」、目录页折角「留个记号」、拉链一直拉到底（回收第 5 日「拉到一半又拉开」）；`sy_15_good` 补「她没有翻书」。诗雨 98→99 节点 / 7,216→7,656 字。详见 `docs/20261211-1459-诗雨GOOD尾声开箱-v3.5.108-Doubao.md`。
- 上一轮 v3.5.107：苏念第 3 章补她走回来的那一路（`sn3_open_1b`）——通知单折缝上蹭「弃」字起毛、大厅玻璃里看自己、垃圾桶口举了又收回来、三楼拐角「他十年没进过这栋楼了」接住背板那行。第 3 章 1,382→1,580 字，苏念 87 节点 / 8,000 字（**正好压在区间上沿，再往苏念加字必须先同线减**）。详见 `docs/20261211-1257-苏念第3章走回来那一路-v3.5.107-Doubao.md`。
- 上一轮 v3.5.106：苏念第 3 章补一场试卷戏（`sn3_2`）——起内框左边六颗钉、卷到一半被右边钉子拽住、画筒盖拧半圈又退回；loose 把钉子敲回去重新绷平再刮开，hold 起完剩余钉子卷紧装筒（顺带修掉「连框进画筒」的物理不可能）。第 3 章 927→1,382 字，苏念 85→86 节点 / 7,673 字。
- 上一轮 v3.5.105：苏念三结局尾段补厚（NORMAL 613 / BAD 615 / GOOD 717 字，全部过骨架的 600 字线），苏念 85 节点 / 7,111 字；三线首次全部进入 7,000–8,000。
- v3.5.104：诗雨第 4 章三线中段补拍（GOOD 20/24/28/32、NORMAL 23、BAD 16），诗雨 98 节点 / 7,216 字，`story-graph` 15/15。详见 `docs/20261211-0658-诗雨第4章三线中段补拍-v3.5.104-Doubao.md`。
- v3.5.73 已提交 `85149a8`、推送双远端并完成自动部署。
- v3.5.73 改动：移除部署、备份、账号加固脚本的外部推送能力；`alert_once()` 只写故障去重标记；三套 Shell 测试改为断言无外部 POST。
- 功能脚本：`tools/box_cron_deploy.sh`、`tools/box_backup.sh`、`tools/box_account_harden.sh`。
- 上一版本 v3.5.72 功能提交：`0476c38`（测试：补齐持久化 e2e 120s 超时）。
- 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 线上核对：2026-12-15 09:03 CST 自动部署完成；`/VERSION=3.5.156`；`/api/health` 为 `ok=true/version=3.5.156/database=ok`；首页指纹 `?v=3.5.156-f952b3e9` 与本地一致；线上 `fast` **205 步 / 65.3s / shiyu_normal / chunk失败 0 重试 0 / 剧本加载 1 次（失败 0 超时 0，脚本超时 0）/ 0 报错**，新日志字段线上可用
- 发版自检：**20/20 通过**，INP 4× 最大 **56ms**（门限 180ms），首样本 P95 **85ms**（硬门 180ms）；已知告警 1 项：`assetBase` 为空，跳过 CDN chunk 硬校验。
- 盒子安装副本 `/root/sakura-deploy.sh` 已核对无 `BARK_FILE`、`notify()`、`-X POST`；`/root/.sakura-bark` 已删除，删除前确认服务器脚本无引用。

## 2. 未完成项

按优先级排列；都不是当前上线阻塞项。

### P1 共享测试超时常量（已完成 v3.5.144）

- 已抽到 `tests/browser/test-timeouts.mjs`，九档按分钟命名；41 处全部替换，页面内等待未动。
- 验收：`npm test` 122/122（契约禁止再写死）；play / xiazhi / account / senior 不传 `CHROME_PATH` 复跑全过。

### P2 持久化测试耗时（本轮已优化，保留后续可选）

- v3.5.146 已把 `advance()` 的固定 260ms 盲等改成等 `isTyping=false` + 等 `currentNode` 变化，保留真实 DOM 点击；`test:persistence` **54.9s→24.8s（8/8）**。
- 剩余约一半是 8 个独立 context 的页面/引擎冷启动；若要继续压，复用 context 并在用例间清 localStorage，必须先逐项确认 8 个断言仍成立。
- 硬约束不变：不能把关键词/槽位断言退回标题门面，也不能减少真实点击覆盖。

### P3 fflate 口径（已核清，关闭）

- v3.5.75 已把 `fflate` 拆成独立 `js/fflate.bundle.js`（10,601B / br 4,762B，sourceFiles 仅 `js/fflate.js`）；title 在 boot 后 idle 预取，title.bundle 只含 `save-codec.js` / `saves-title.js` / `engine-title.js`（10,590B / br 3,385B），不再内联 fflate。
- 2026-12-14 v3.5.145 复核 `js/build-manifest.json` 与实际 bundle 一致；`consistency` / `static` 已有契约禁止 fflate 回内联或进首屏 preload。此前「仍完整留在 title」的描述作废。
- 不再做「检测到 `ZL1:` 才加载」的按需 chunk：会改变压缩存档用户的标题初始化时序，收益与风险不划算。

### P4 浏览器内核解析复用（已完成 v3.5.143）

- 已抽到 `tests/browser/browser-paths.mjs`，26 个 e2e 全部接入；显式坏路径不采、按 revision 降序扫描、找不到不伪造。
- 验证：不传 `CHROME_PATH` 复跑 20+ 套件全绿；`test:e2e:firefox` 1/1 确认未把 Chromium 路径注入 Firefox；PWA 安装性 6/6。

## 3. 已否决方案

| 方案 | 结论 | 原因 / 依据 |
|---|---|---|
| 继续保留外部推送作为默认告警 | 已移除 | 用户明确要求移除外部推送；运行期不再读取推送地址、不再发起告警请求，故障只写日志。 |
| 把 `fflate` / `save-codec` 重新打进 `post.bundle.js`，换取 post 独立加载 | 否决 | v3.5.70 已实测 post raw 216,745→182,250 B、gzip5 67,236→53,672 B；重复打包会重新引入下载与解析。未来若出现独立 post 入口，应补共享 codec loader，不能重复打包。 |
| 把持久化的关键词/槽位断言退回标题 `Saves` 门面 | 否决 | 标题只有 `saves-title.js` 轻量门面，没有 `isKeywordUnlocked` / `load`；v3.5.71 已因此报 `is not a function`。 |
| 只给测试加 120s，不修等待对象或空引用 | 否决 | 120s 只是最后一道闸。v3.5.71 的真实问题是刷新后等错 `Saves`、`saveToSlot()` 在浮层关闭时刷新空 `overlayBody`；加 timeout 会把错误拖成更慢的失败。 |
| 用 1.2s 测试超时替代产品 30s 上传超时证据 | 否决 | 1.2s 只覆盖“响应丢失/未达服务端”分支；产品默认 `UPLOAD_TIMEOUT=30000`，6 MiB 大包还要单独留更长预算，不能把短超时结果写成 30s 真机结论。 |
| 部署网络超时按 409 冷却处理，或把 `TIMEOUT` 记成普通 `FAIL` | 否决 | 超时是网络失败，必须 `exit 1` 并保留 `DEPLOY TIMEOUT: <step>`；409 才是平台冷却。v3.5.25 / v3.5.35 已固化。 |
| 将限流状态持久化到 SQLite | 暂不采用 | v3.5.62 已拍板：`RateLimiter` 保持进程内内存，容器重启清零；避免把临时限流状态变成长期数据。 |
| 部署成功后保存“最近成功站点快照” | 暂不实施 | v3.5.61/62 评估过：额外磁盘与同步时间，且救不了 selfcheck 仍失败的情况。 |
| 为约 60ms 的 LCP 收益改内联脚本 CSP（sha256） | 不做 | 安全成本高于收益；当前保持 `script-src 'self'`，不开放 `'unsafe-inline'`。 |

## 4. 关键路径

### 4.1 前端加载链

`index.html` → `js/main.bundle.js` → `js/title.bundle.js` → `js/post.bundle.js` / `js/engine.bundle.js` → `js/story.bundle.js`

- `title.bundle.js` 只持有 `save-codec`；`fflate` 已独立为 `js/fflate.bundle.js`，boot 后 idle 预取并挂出 `window.fflate`，post 复用 `window.SavesCodec`。
- 账号模块按需加载；刷新后断言完整存档 API 前，要先 `Engine.ensureLoaded()` 并等 post 的 `Saves`。

### 4.2 存档链

`js/engine.js`（`saveToSlot()` / 自动进度）→ `js/saves.js`（槽位、导出导入、压缩存储）→ `js/account.js`（云上传、超时核对、锁）→ `server/`（Node + SQLite API）。

- `saveToSlot()` 只在存档浮层实际打开时刷新槽位；`window.__game` 直写不应触发 UI 刷新。
- 上传超时后先 `GET /api/saves` 比对 `sha256`，不要直接重试撞 409。

### 4.3 构建与发布链

1. 改源码。
2. `python3 tools/bump_version.py <x.y.z>` 同步版本、`GAME_VERSION`、`index.html`、`sw.js`、`package-lock.json`。
3. 改过 bundle 源时跑 `python3 tools/build_bundles.py`。
4. `python3 tools/asset_fingerprint.py` 重算内容指纹（bump/build 已包含时可不重复）。
5. 跑测试。
6. 提交并 `git push gitcode main`、`git push github-ssh main`。
7. InstaBox cron 约 3 分钟内自动部署；急用可 `bash tools/deploy_box.sh` 手动直推。

### 4.4 关键文件

| 路径 | 用途 |
|---|---|
| `js/account.js` | 账号、云存档、上传超时、跨标签锁 |
| `js/engine.js` | 引擎、存档入口、`GAME_CHANGELOG` |
| `js/saves.js` | 槽位、压缩存储、导出导入 |
| `js/saves-title.js` | 标题页轻量 `Saves` 门面 |
| `tests/browser/persistence.e2e.mjs` | 持久化 8 项回归，120s 用例上限 |
| `tests/browser/cloud-timeout.e2e.mjs` | 1.2s 短超时注入、响应丢失/未达服务端 |
| `tools/box_cron_deploy.sh` | 盒子自动部署、超时、回滚、selfcheck；告警只写日志 |
| `tools/box_backup.sh` | 每日备份、恢复演练、磁盘检查；告警只写日志 |
| `tools/box_account_harden.sh` | 账号容器降权、备份前置、失败回滚；告警只写日志 |
| `tools/bump_version.py` | 版本同步 |
| `tools/build_bundles.py` | bundle 构建、manifest、SRI |
| `tools/asset_fingerprint.py` | 内容指纹 |
| `tools/verify_release.sh` | 线上发版自检（首样本门需要本地 8098） |
| `docs/20261208-1407-超时口径-v3.5.71-Doubao.md` | 超时预算总表 |
| `docs/20261208-1417-持久化超时-v3.5.72-Doubao.md` | 上一轮 120s 改动与结果 |
| `docs/20261208-1519-移除外部推送-v3.5.73-Doubao.md` | 本轮外部推送移除与验证 |

### 4.5 真结局入口与 `minLoop`

- **当前入口**：标题按钮 `updateTrueEndAccess()` 与 `handleTitleAction("trueend")` 只校验 `hasAllGoodEndings()`（`shiyu_good` / `xiazhi_good` / `sunian_good` 三线 GOOD），不读 `loopCount`。
- **隐藏项**：`true_choice` 的额外项是 `minLoop: 0` + `requires_compose: "樱花信"`；引擎用 `(extra.minLoop ?? 1)` 判定，不能被 `||` 把 0 当成 1。
- **清零**：`true_end` 结局会 `Saves.setFlag("loopCount", 0)`；若按旧描述要求 `loopCount≥3`，通关后再进真结局会永久锁死隐藏项。
- **历史说明**：v3.3.22 changelog 的「仅 loopCount≥3 可达」是当时的路径，保留原文，不作为当前入口条件；`story-graph` 第 28 条契约锁两段入口不出现 `loopCount`。

### 4.5 真结局入口与 `minLoop`

- **当前入口**：标题按钮 `updateTrueEndAccess()` 与 `handleTitleAction("trueend")` 只校验 `hasAllGoodEndings()`（`shiyu_good` / `xiazhi_good` / `sunian_good` 三线 GOOD），不读 `loopCount`。
- **隐藏项**：`true_choice` 的额外项是 `minLoop: 0` + `requires_compose: "樱花信"`；引擎用 `(extra.minLoop ?? 1)` 判定，不能被 `||` 把 0 当成 1。
- **清零**：`true_end` 结局会 `Saves.setFlag("loopCount", 0)`；若按旧描述要求 `loopCount≥3`，通关后再进真结局会永久锁死隐藏项。
- **历史说明**：v3.3.22 changelog 的「仅 loopCount≥3 可达」是当时的路径，保留原文，不作为当前入口条件；`story-graph` 第 28 条契约锁两段入口不出现 `loopCount`。

### 4.6 剧情图断链审计口径

- 可达性用 `edgesOf`：任意层级里，字符串值正好等于某个节点 id 就算一条边，所以 `next`、`then/else`、选项、信件、`moodJump`、`scoreJump`、`thresholds` / `interpretations` / `recipes` 里的 `next` 都能覆盖。
- 断链审计 `danglingEdges` 需要键名白名单：`next` / `then` / `else` / `acknowledgedNext` / `skipNext` / `deliverAt`，外加整表映射 `moodJump` / `scoreJump`。数组结构不用单列，里面的 `next` 由通用递归查。
- 不叫 next 的边最容易漏：`scentRecall.acknowledgedNext` / `skipNext`、`timecapsule.deliverAt`；新增类似结构时，先把它加进默认白名单，再补合成样本契约。
- 当前基线：**635 节点 / 977 条边 / 0 断链 / 0 孤儿**；`KNOWN_ORPHANS` 为空，不要往里加新节点，断链先接线。

## 5. 环境依赖

| 依赖 | 当前值 / 说明 |
|---|---|
| 执行环境 | Linux 云主机 `vm`，仓库 `/home/user/gayme-v3470` |
| Node.js | `v22.23.4`；npm `10.9.9` |
| Python | `3.12.11`，用于 `tools/*.py` |
| Playwright | `^1.64.1`；期望 `chromium_headless_shell-1248` |
| 可用内核 | `/home/user/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell` |
| 盒子预装内核 | `/opt/vm/preinstall/ms-playwright/chromium-1248/chrome-linux64/chrome` |
| 内核覆盖 | `GAYME_CHROMIUM` / `CHROME_PATH`；`PLAYWRIGHT_BROWSERS_PATH` 可能指向 `/opt/vm/preinstall`，persistence 测试会自动兜底 |
| 线上入口 | `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/` |
| 部署 | GitCode `main` 为主源；GitHub `github-ssh` 为镜像；InstaBox cron 每 3 分钟拉取 |
| 账号服务 | 盒子内 Node + SQLite，`sakura-account` 容器；站点根不暴露 `server/` |
| 发版自检本地服务 | `http://127.0.0.1:8098/`，用于 `verify_release.sh` 的 FIRST 门 |

注意：以上是 Linux 盒子/云主机环境，不要套用 macOS 本机路径；本机程序与服务器程序不要混用。

## 6. 验证命令

在 `/home/user/gayme-v3470` 执行。

### 6.1 常规回归

```bash
npm test
npm run test:syntax
npm run test:e2e
npm run test:title-prefetch
npm run test:persistence
bash tools/test_box_cron_deploy.sh
bash tools/test_box_backup.sh
bash tools/test_box_account_harden.sh
```

当前基线：`95/95`、`1/1`、`1/1（内部 7/7）`、`5/5`、`8/8`（约 48.6s）；三套 Shell 离线测试全部通过。

### 6.2 发版自检

`verify_release.sh` 的 FIRST 门需要本地 8098 静态服务；不启动会出现 `ERR_CONNECTION_REFUSED`，即使核心 20 项已通过也会以非零退出。

```bash
python3 -m http.server 8098 >/tmp/gayme-http-8098.log 2>&1 &
HTTP_PID=$!
bash tools/verify_release.sh
kill "$HTTP_PID"
```

当前结果：v3.5.73 部署后 **20/20** 通过；INP 4× 最大 56ms；首样本 P95 85ms；已知告警为 `assetBase` 为空。

只做线上核心检查、不跑性能门时可用：

```bash
GAYME_SKIP_PERF_GATES=1 bash tools/verify_release.sh
```

这只能证明版本、健康、响应头、敏感路径，不可替代完整性能门。

### 6.3 线上状态

```bash
curl -sS https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/VERSION
curl -sS https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/api/health
curl -sS https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ \
  | grep -o 'js/\(main\|title\)\.bundle\.js?v=[^"<]*'
```

### 6.4 提交与发布

```bash
git status --short
git add <本次文件>
git commit -m "中文提交说明"
git push gitcode main
git push origin main
```

### 6.5 构建/升版

```bash
python3 tools/bump_version.py 3.5.74   # 只在需要升版时执行
python3 tools/build_bundles.py         # 改过 bundle 源或需要重建时
python3 tools/asset_fingerprint.py     # 最后重算指纹
```

### 6.6 外部推送核对

```bash
grep -RIn -- "-X POST\|BARK_FILE\|sakura-bark" tools js server tests
```

预期：运行代码无命中；仅测试脚本的“不发送外部通知”断言会包含 `-X POST` 字样。

## 7. 接手注意事项

- `docs/`、`tests/`、`tools/`、`经验/`、`server/` 不会进入公开站点根，线上 404 是预期。
- `test:persistence` 的 120s 是用例上限，不是性能目标；正常基线约 48.6s。
- 标题页 `Saves` 不是完整 `Saves`；刷新后断言 `isKeywordUnlocked`/`load` 前必须等 post。
- 部署异常先看盒内 `/var/log/sakura-deploy.log` 与 `logs/deploy-history.tsv`；`TIMEOUT`、`FAIL`、`SKIP` 语义不同。故障只写日志，不再有外部推送。
- 版本和指纹必须同时核对：`VERSION`、`/api/health`、首页 `?v=`、`sw.js` 缓存仓。
- 本轮完整验证证据：`qa-results/first-sample-3.5.73-cpu4.json`、`qa-results/inp-3.5.73-cpu4.json`、`qa-results/header-check-3.5.73.json`（后者被 `.gitignore` 忽略，仅本机保留）。
