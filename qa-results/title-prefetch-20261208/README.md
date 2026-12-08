# 标题可见后预取 post/engine（v3.5.67，2026-12-08 09:05 CST）

## 目的

验证“标题可见后预取 `post.bundle`/`engine.bundle`”是否能把点击“开始新游戏”到剧情开始从约 1.5s 压到 1s 内，同时不提前执行脚本、不切完整 CSS、不产生重复下载。

**结论：线上 A/B 3×2，点击→剧情中位 `1541.6ms → 970.3ms`（-571.3ms，-37.1%）；post/engine 各只有 1 次网络请求，点击复用预取缓存；预取阶段 `Engine.ready=false`、`__SAKURA_POST_READY__=false`、完整 CSS 仍 `media=print`。**

## 实现口径

- 位置：`js/engine-title.js` 的 `init()` 末尾，title bundle 执行完（标题页已可见、已可点）后 `schedulePrefetchGame()`。
- 调度：`requestIdleCallback(..., {timeout: 1200})`；无 `requestIdleCallback` 时 300ms 后执行。
- 资源：`<link rel="preload" as="script" crossorigin="anonymous" fetchpriority="low" data-sakura-prefetch="post|engine">`，URL 带 `?v=<BUILD_VERSION>`。
- 只下载：不调用 `ensureGame()`、不 `activateAsyncCss()`、不插 `<script>`；`Engine.ready` 与 `__SAKURA_POST_READY__` 保持 false。
- 跳过条件：`navigator.connection.saveData`、`effectiveType=slow-2g/2g`、`prefers-reduced-data: reduce`、页面隐藏。
- 正式加载：点击后 `ensureGame()` 照常插 script；预取链接不提前 remove，加载成功后再清理，避免把在途 preload 一起丢掉。
- 计时：`gayme:prefetch-game`、`gayme:prefetch-post`、`gayme:prefetch-engine`；跳过时 `gayme:prefetch-skip`。

## 为什么不是 `rel=prefetch`

第一版用 `<link rel="prefetch" as="script">`，浏览器测试在**预取响应体已完成**后点击，`post.bundle` 仍出现 **2 次网络请求**：prefetch 进的是独立预取缓存，后续动态 `<script>` 不复用。改成 `rel="preload"` 后同一测试变为 **1 次**；预取在途时立即点击（人为延迟 300ms）也仍是 **1 次**，浏览器会合并同一 URL 的在途请求。

## 线上 A/B

条件：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`、`3.5.67`、Chromium headless、390×844、`serviceWorkers:"block"`、冷 context、不节流；测试机北京 VM。`CLICK_DELAY_MS=800`，实际点击被 cap 在 `loadEventEnd+700ms` 前，避免撞上 `load+900ms` 的自动预热。每组 3 次。

| 组 | click→story（3 次） | 中位 | 资源 initiator | post/engine 请求数 |
|---|---:|---:|---|---|
| 预取开启 | 1065.5 / 970.3 / 791.1ms | **970.3ms** | `link` / `link` | 1 / 1 |
| 预取关闭（模拟旧版） | 1660.6 / 1469.8 / 1541.6ms | **1541.6ms** | `script` / `script` | 1 / 1 |

- 中位差：**571.3ms（-37.06%）**。
- 预取资源自身耗时：post 629.7/938.6/683.5ms，engine 628.0/762.2/880.7ms；低优先级、在用户读标题时并行，不阻塞 titleReady。
- `story-start` 绝对中位：on 3936.2ms / off 4319.0ms；但两组点击时刻不同，**不用绝对差归因**，只看 click→story。
- 三组 on/off 的 `engineReadyBeforeClick` 均为 false，说明点击时没有靠“自动预热已完成”作弊。

## 回归

- `npm test` **94/94**（新增静态契约：prefetch 函数不得 `ensureGame`/`activateAsyncCss`/`injectScript`）。
- `npm run test:title-prefetch` **2/2**：预取完成后点击、预取在途时点击，均 post=1/engine=1。
- `npm run test:e2e` **1/1**、`npm run test:lazy:csp` **3/3**、`npm run test:perf` **2/2**、`npm run test:perf-budget` **PASS**（interactive 414ms、heap 4.8MB）。
- 线上 `/VERSION=3.5.67`、health `ok=true/version=3.5.67/database=ok`。

## 文件

- `summary.json`：on/off 中位数与差值。
- `measure-prefetch-click.mjs`：标题可点后等待/点击/剧情启动采样；`DISABLE_PREFETCH=1` 模拟旧版。
- `raw/on-800.json`、`raw/off-800.json`：6 次原始样本。
- `../../tests/browser/title-prefetch.e2e.mjs`：浏览器缓存复用与在途点击回归。
- `../../docs/20261208-0905-可见后预取-v3.5.67-Doubao.md`：实现与决策记录。

## 复现

```bash
cd /home/user/gayme-v3470
TARGET_URL=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ \
CHROME_PATH=/usr/local/bin/chromium CLICK_DELAY_MS=800 RUNS=3 \
node qa-results/title-prefetch-20261208/measure-prefetch-click.mjs
```

```bash
TARGET_URL=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ \
CHROME_PATH=/usr/local/bin/chromium CLICK_DELAY_MS=800 RUNS=3 DISABLE_PREFETCH=1 \
node qa-results/title-prefetch-20261208/measure-prefetch-click.mjs
```

## 限制

- 3×2 样本，不是统计显著性检验；数值会随北京 VM / Instabox 出口抖动。
- 只测 Chromium；Safari/iOS、Firefox 未测。`preload` 不被支持时会退化为点击时正常加载，不会阻断游戏。
- 只测“点开始→剧情启动”，未测首张 CG/立绘；首屏结构未改，`titleReady`/LCP 仍按 v3.5.66 口径。
