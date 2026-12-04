# v3.5.14 标题页提前显示与 pointerdown 抢跑修复

- 版本：3.5.14
- 时间：2026-12-05 01:46 CST
- 构建指纹：`3.5.14-0ff45e20`
- 状态：本地验证通过，未部署；线上仍 3.5.10
- 前序：v3.5.13 / `6e2c5d3`（标题页等 `load + 900ms`，interactive 1708ms）

## 1. 目标

把 v3.5.13 的取舍收回来：标题页不再等 `load + 900ms`，DOM/主包一就绪就解除 `booting` 并显示静态标题；`title.bundle` 改用 `requestIdleCallback`（带超时兜底）异步预热；首次点击仍走“未就绪先加载再执行”。

## 2. 改法

### 2.1 `js/boot-title.js`

- 新增 `revealTitle()`：立即 `document.body.classList.remove("booting")`，给 `#boot-screen` 加 `is-done`，260ms 后移除。
- `markInteractive()` 在 `requestAnimationFrame` 内先 `revealTitle()`，再检查 `#title-screen` 可见且 `[data-action="new"]` 宽度 >0，然后打 `interactive` / `first-screen-js`。
- 新增 `warmTitle()`：优先 `requestIdleCallback(run, { timeout: 1500 })`，不支持时 `setTimeout(run, 200)`；不再监听 `load`，不再固定 900ms。
- 删除未使用的 `pendingAction` 变量；首次点击仍写 `window.__gaymePendingTitleAction` 并调用 `ensureTitle()`。
- `ensureTitle()` 失败兜底仍会解除 `booting` 并提示，不会卡在 boot 屏。

### 2.2 `js/engine-title.js`

- `init()` 仍幂等地解除 `booting`、淡出并移除 boot 屏；标题壳可先到，后到也不冲突。
- **关键修复：删除标题页 `pointerdown -> ensureGame()` 预取**。`ensureGame()` 第一行是 `activateAsyncCss()`，会把 `media="print"` 的 `style.min.css` 切成 `all`；标题页在 pointerdown 与 pointerup 之间发生 80px 级重排，真实点击的 pointerup 落到 `.title-menu`，click 目标不再是按钮，动作静默丢失。
- 完整引擎改为只在 click 动作里加载；`title.bundle` 的预取只保留 `boot-title.js` 的 pointerdown -> `ensureTitle()`，它不会激活完整 CSS。
- `scheduleWarmLoad()` 仍保留 `load + 900ms` 预热完整 engine；本轮只把 title bundle 改为 idle 预热，没有改 engine 的 900ms。
- 去掉 `ensureGame()` 里重复的 `if (gamePromise) return gamePromise;`。
- `VERSION` 兜底从 `3.5.13` 改为 `3.5.14`。

### 2.3 版本与构建

- `GAME_VERSION=3.5.14`，changelog 首条 3.5.14；`VERSION/package/index/sw/manifest` 同步。
- `python3 tools/build_bundles.py` 与 `python3 tools/asset_fingerprint.py` 重跑；最终指纹 `3.5.14-0ff45e20`。
- 包体（raw / br）：main 3,749B / 1,415B；title 6,847B / 2,372B；post 180,795B / 43,170B；engine 89,266B / 26,343B。

## 3. 首次上线前发现的抢跑（已修）

第一次冷启动验收：标题 142ms 可见，224ms 点击「开始新游戏」，20s 内未进入游戏，`window.Engine` 已 ready、`__game` 已挂载，但 `inGame=false`、`node=null`。

事件采样：

| 事件 | 目标 | 按钮 y |
|---|---|---:|
| pointerdown | `BUTTON[data-action=new]` | 340.5 |
| pointerup | `DIV.title-menu` | 259.0 |
| click | `DIV.title-menu` | 259.0 |

根因不是标题壳没绑定，而是标题壳的 pointerdown 预取调用了 `ensureGame()` -> `activateAsyncCss()`；完整 CSS 从 `media=print` 切到 `all` 后，`@media(max-width:640px)` 把 `.title-cn` 从 84px 降到 54px，`.title-main` 高度 324→161px，菜单整体上移 81.5px，pointerup 落在了菜单容器上。删掉这段 pointerdown 预取后，点击目标不再中途漂移；完整 CSS 在 click 动作内激活，动作已进入队列。

## 4. 三次 4× CPU 首屏与 interactive

测量条件不变：390×844、DPR 1、Chromium 1169、Playwright、4× CPU、4G（下行 1.6Mbps / 上行 750Kbps / RTT 150ms），窗口 `navigationStart → loadEventEnd + 600ms`；脚本 `tools/tmp-firstscreen-trace-3.5.10.mjs`，输出 `/tmp/firstscreen-trace-3.5.14d.json`。

| run | load | top1 | top2 | top3 | 最长 | interactive |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 750ms | 82ms（Layout 58.4ms，dirtyObjects 35/42） | 54ms（Layout 33.8ms，10/10） | 47ms（EvaluateScript 16.2ms） | **82ms** | 483ms |
| 2 | 692ms | 49ms（RunTask 20.9ms + EvaluateScript 14.5ms） | 43ms（Layout 27.6ms，35/42） | 37ms（EvaluateScript 24.3ms） | **49ms** | 424ms |
| 3 | 685ms | 46ms（EvaluateScript 24.7ms） | 41ms（RasterTask 13.1ms） | 32ms（Layout 20.8ms，35/42） | **46ms** | 414ms |

结论：

- 三次最长首屏 **82 / 49 / 46ms**，全部 `<150ms`；最差 run1 余量 68ms。
- 三次 interactive **483 / 424 / 414ms**，全部 `<1000ms`；相比 v3.5.13 的 1708ms 明显收回。
- `title-start` 743 / 685 / 680ms，title bundle 在首屏窗口内由 idle 预热，但不再阻塞 interactive；`first-screen-js` 均早于 title 请求。

## 5. 回归与冷启动验收

- `npm test`：**87/87**，fail 0。
- `npm run test:e2e`：**7/7**，fail 0；覆盖页面加载、推进链、八模块、快存-刷新-读档、浮层面板、真结局、学姐线。
- `npm run test:settings`：**11/11**，fail 0。
- `npm run test:perf-budget`：**1/1**，`interactive=404ms`、JS heap peak 5.2MB。
- 额外冷启动验收（临时脚本 `tools/tmp-coldclick-3.5.14.mjs`，未入库）：
  - 标题 142ms 可见，224ms 点「开始新游戏」，494ms 进入 `prologue_1`；
  - 展开九宫格菜单，可见 11 个 `data-menu` 入口；存档、设置浮层均可开关；
  - 跳到 `common_day3_morning`，`pagehide` 自动存档后真实刷新；标题 94ms 可见，150ms 点「继续游戏」，255ms 恢复到 `common_day3_morning`；
  - 刷新后继续进入，再开读档、设置浮层均正常；pageerror/console error 0。

## 6. 未做与风险

- **未部署**；版本只在本地，线上仍是 3.5.10。
- 标题页在 click 后激活完整 CSS 仍会发生 84→54px 的标题字号切换；因为标题马上隐藏/进游戏，本轮没有做视觉过渡。若后续要在标题页停留，考虑给 title bundle 单独准备与完整 CSS 一致的 mobile 字号，或把完整 CSS 拆出标题段按需激活，避免“点击后闪一下”。
- 完整引擎仍 `load + 900ms` 预热；首次点击链路在本地 4G 下约 250–500ms 进游戏，未单独做 INP 度量。
- 冷启动点击验收目前是临时脚本；建议下一轮固化为独立 e2e，防止 pointerdown 预取再次引入目标漂移。
