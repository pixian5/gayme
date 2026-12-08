# 首帧预取 post/engine（v3.5.68，2026-12-08 09:22 CST）

## 目的

把 `post.bundle` / `engine.bundle` 的预取从 `title.bundle` 的 `titleReady`（约 2.1–2.3s）提前到标题页第一帧可见后（约 1.8–2.4s），验证：

1. 预取链接是否真的在 `titleReady` 之前挂上；
2. 点击“开始新游戏”→剧情是否比 titleReady 触发更快；
3. 预取阶段是否仍不执行脚本、不切完整 CSS、不重复下载。

**结论：6×2 交替采样，首帧触发 click→story 中位 `1021.4ms → 899.2ms`（-122.2ms，-11.96%）；绝对 story-start 中位 `4039.1ms → 3774.5ms`（-264.6ms）；预取 `prefetch-game` 中位 `2342.1ms → 2048.0ms`，相对 titleReady 的提前量中位 `-13.8ms → +217.8ms`。post/engine 各 1 次请求，预取阶段 `Engine.ready=false`、CSS 仍 `media=print`。**

## 实现

- 预取逻辑从 `js/engine-title.js` 移到 `js/boot-title.js`（main 包）。原因：main 先执行，title 包后执行；放 title 里最早也只能等 `titleReady`。
- `markInteractive()` 的 rAF 里：`revealTitle()` → `warmTitle()` → `schedulePrefetchGame(true)`。
- `schedulePrefetchGame(true)` 双 rAF 确认标题页已画出一帧，再 `requestIdleCallback(timeout=300)` 插入两个 `rel="preload"`：
  - `js/post.bundle.js?v=<BUILD_VERSION>`
  - `js/engine.bundle.js?v=<BUILD_VERSION>`
  - `crossorigin="anonymous"`、`fetchpriority="low"`、`data-sakura-prefetch="post|engine"`、`data-sakura-prefetch-trigger="first-frame"`。
- 只下载：不调用 `ensureGame()`、`activateAsyncCss()`、`injectScript()`；不插 `<script>`。
- `js/engine-title.js` 只保留 `__sakuraSchedulePrefetchGame` / `__sakuraCancelPrefetchGame` 的兜底和清理；正式 `ensureGame()` 开始时设 `window.__SAKURA_GAME_LOADING__=true`，尚未执行的预取直接让路；在途 preload 保留，加载成功后清理 DOM。
- 跳过条件不变：页面隐藏、`saveData`、`slow-2g/2g`、`prefers-reduced-data: reduce`。
- `?prefetch=title` 回到 titleReady 触发；`?prefetch=off` 完全关闭；默认 `first-frame`。两个查询参数只用于 A/B/排障，不影响正常路径。

## 线上 A/B

条件：`3.5.68`、Chromium headless、390×844、`serviceWorkers:"block"`、冷 context、不节流；测试机北京 VM。点击锚点改为 `interactive + 800ms`（标题第一帧可交互后 800ms，且不早于 titleReady），避免用 `titleReady+800ms` 把首帧臂的点击时间人为推后。6 次 first-frame / 6 次 title 交替执行。

| 组 | click→story（6 次） | 中位 | 剔除 >3s 中位 | story-start 中位 |
|---|---:|---:|---:|---:|
| 首帧预取 | 988 / 908.1 / 887.9 / 852.1 / 890.4 / 6103.8ms | **899.2ms** | 890.4ms | **3774.5ms** |
| titleReady 预取 | 939.4 / 1056.9 / 27001.1 / 824.4 / 985.8 / 1081.2ms | **1021.4ms** | 985.8ms | **4039.1ms** |

- click→story 中位差 **122.2ms（-11.96%）**；剔除网络尖刺后 **95.4ms**。
- 绝对 story-start 中位差 **264.6ms**。
- `prefetch-game` 中位：首帧 **2048.0ms** / title **2342.1ms**；相对 titleReady 的提前量中位：首帧 **+217.8ms** / title **-13.8ms**（title 臂有 4/6 次在 titleReady 后才插链接，符合其触发点）。
- 每臂 6 次资源均为 post/engine `initiatorType=link`、各 **1 条**；transfer 67,536B / 36,222B；无 pageerror/console error；`engineReadyAtReady` 全部 false。
- 两个尖刺（首帧 6103.8ms、title 27001.1ms）保留，对应 post 传输 1342.9ms / 5863.4ms，属于网络抖动，不是脚本重复。

## 回归

- `npm test` **94/94**（静态契约改为 main 首帧触发；title 包不得再插 preload）。
- `npm run test:title-prefetch` **3/3**：首帧复用缓存、预取在途立即点击、`titleReady` 之前启动（人为延迟 title 500ms，断言 `titleReady=false` 时已有链接）。
- `npm run test:e2e` **1/1**（内部 7/7）、`npm run test:lazy:csp` **3/3**、`npm run test:perf` **2/2**、4G 预算 **PASS**（interactive 431ms、heap 5MB）。
- 线上 `/VERSION=3.5.68`、health `ok=true/version=3.5.68/database=ok`；09:18 CST 部署 `SELFCHECK 5/5`、`result=OK`。

## 文件

- `summary.json`：两臂中位数、差值、资源与请求数。
- `measure-first-frame.mjs`：`PREFETCH_MODE=first-frame|title|off`、`CLICK_DELAY_MS`、`RUNS` 采样；点击锚点为 `interactive + DELAY`。
- `raw/first-frame-interleaved.json`、`raw/title-interleaved.json`：6+6 合并原始样本。
- `raw/first-frame-1..6.json`、`raw/title-1..6.json`：交替逐次原始样本。
- `../../tests/browser/title-prefetch.e2e.mjs`：3 条浏览器回归。
- `../../docs/20261208-0922-首帧预取-v3.5.68-Doubao.md`：实现与决策记录。

## 复现

```bash
cd /home/user/gayme-v3470
TARGET_URL=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ \
CHROME_PATH=/usr/local/bin/chromium CLICK_DELAY_MS=800 RUNS=6 PREFETCH_MODE=first-frame \
node qa-results/first-frame-prefetch-20261208/measure-first-frame.mjs
```

```bash
TARGET_URL=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ \
CHROME_PATH=/usr/local/bin/chromium CLICK_DELAY_MS=800 RUNS=6 PREFETCH_MODE=title \
node qa-results/first-frame-prefetch-20261208/measure-first-frame.mjs
```

## 限制

- 6×2 样本，不是统计显著性检验；两个网络尖刺保留，剔除后 click→story 差值收窄到 95.4ms。
- 只测 Chromium headless、北京 VM、冷缓存、禁 SW；未测 Safari/iOS、Firefox、真实济南家庭宽带、SW 二次访问。
- 首帧预取在 title 包下载期间并发，post 传输可能被拉长；因此 click→story 改善小于绝对 story-start 改善（122ms vs 265ms）。若后续要再压，优先查 post 67KB 的传输/边缘，而不是继续提前触发点。
