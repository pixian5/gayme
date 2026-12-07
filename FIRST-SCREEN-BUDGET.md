# FIRST-SCREEN-BUDGET.md

> **v3.5.14 现状（2026-12-05 01:46 CST）**：首屏仍按 3 请求（HTML + main + style.css）；main raw 3,749B / br 1,415B；标题页 DOM/主包执行后立即显示，title bundle 在 `first-screen-js` 之后由 `requestIdleCallback` 预热；4× CPU 三次最长首屏 **82/49/46ms**（三次全部 <150ms），interactive **483/424/414ms**（三次全部 <1000ms）。标题壳的 pointerdown 预取会激活完整 CSS、造成 81.5px 重排并吞掉点击，已删除；完整引擎只在 click 或 load+900ms 加载。下文 v3.5.1 的包体/分段明细仅作历史对照，不再代表当前构建。详见 [docs/20261205-0146-标题页提前显示与pointerdown抢跑修复-Doubao.md](docs/20261205-0146-标题页提前显示与pointerdown抢跑修复-Doubao.md)。

> **v3.5.45 包体更新（2026-12-07 14:05 CST）**：新增 `js/fflate.js` + `js/save-codec.js` 后，main raw 3,749 B / br 1,415 B 不变；title raw 40,473 B / br 13,965 B；post raw 215,763 B / br 55,335 B；engine raw 95,089 B / br 28,548 B。首屏关键请求仍为 3（HTML + main + style.css），title/post 都不计入首屏三请求；本轮未重跑 4× CPU 首屏样本，不把旧样本当 v3.5.45 新结论。


**版本：v3.5.1（线上仍 3.5.0；3.5.1 首屏字节与 3.5.0 相同）**
**测量对象：本地构建 `http://127.0.0.1:8098/`；线上数值以 verify_release 为准**
**测量时间：2026-12-03 17:51 CST**

## 1. 结论

**首屏 3 个请求，按项目口径约 60.3KB（HTML 16,457B + main br 36,545B + CSS br 7,312B），≤200KB / ≤3 通过。**

- 首屏定义：HTML + `js/main.bundle.js` + 异步 `css/style.min.css`；
- 不含字体、manifest、图标、SW 预热、`post.bundle.js`（first-screen 后加载）、story chunk 与 about 路由；
- `post.bundle.js` 承载角色/立绘 SVG/图鉴/关键词/朋友圈元数据 + 浮层 UI/SW/小游戏，**不计入首屏三请求**。

| 版本 | 请求 | 首屏预算 | main |
|---|---:|---:|---:|
| v3.4.97 | 3 | 108,259B | 307.8KB |
| v3.4.98 | 3 | 约 91KB | 270,893B |
| **v3.4.99** | **3** | **约 60.3KB**（HTML 原始 + JS/CSS br） | **129,699B / br 36,545B** |
| **v3.5.1** | **3** | **58,393B（线上 transfer：HTML 5,706 + main 43,842 + CSS 8,845）** | **129,846B / br 36,711B** |

补充：HTML 自身 br 4,164B；若按全 br 传输口径，首屏约 **48.0KB**。项目历史表统一用“HTML 原始 + JS/CSS br”，此处保留同一口径，避免跨版本不可比。

## 2. 测量条件

| 项目 | 值 |
|---|---|
| 浏览器 | Chromium（Playwright headless） |
| 首样本 | 每次新建 Chromium 进程 + 全新 user-data-dir；不预热 |
| CPU | 4× CDP throttling |
| 缓存 | `serviceWorkers: "block"`，无 HTTP cache 复用 |
| 视口 | 1280×800 @1x |
| 原始数据 | `qa-results/first-sample-3.4.99-cpu4.json` |

## 3. 首屏请求明细（本地构建）

| # | 资源 | 原始 | br | 说明 |
|---:|---|---:|---:|---|
| 1 | `/index.html` | 16,457B | 4,164B | critical CSS 内联；preload main |
| 2 | `js/main.bundle.js` | 129,699B | 36,545B | perf-mark + saves/lifecycle/media-cache/gamekit + 入口 + engine |
| 3 | `css/style.min.css` | 35,510B | 7,312B | `media="print"` 异步，defer 执行时切 all |
|  | **合计** | **181,666B** | **48,021B** | 项目口径 16,457+36,545+7,312=**60,314B** |

首屏后加载：

- `js/post.bundle.js` 142,492B / br 33,723B（first-screen 后立即加载；元数据 + 浮层 UI/SW/小游戏）；
- `js/story.bundle.js` 302,925B（新游戏/读档时注入 SCRIPT）；
- `js/ui/about-route.js` 7,338B（post 执行后立即预取）。

## 4. 全新 profile 首样本

口径：`gayme:main-start`（main 顶部）→ `gayme:first-screen-js`（engine 末尾）。每次新 Chromium 进程 + 全新 profile，4× CPU。

| 样本 | 首样本 |
|---|---:|
| 1 | 135.4ms |
| 2 | 133.3ms |
| 3 | 136.9ms |
| **P95** | **136.9ms** |

> 复核批（同日 17:55）：132.5 / 132.4 / 133.0ms，P95 **133.0ms**。两批 6 个样本合并 P95 仍为 **136.9ms**；报告取较保守的 136.9ms，不拿单批最低值。

目标 ≤150ms 达成；硬门 ≤180ms 通过。分段（中位/最大）：

| 段 | 中位 | 最大 |
|---|---:|---:|
| 下载 main | 11.9ms | 12.0ms |
| 解析/编译 | 85.4ms | 88.0ms |
| engine 顶层 | 38.1ms | 39.8ms |
| init | 10.9ms | 11.0ms |

v3.4.98 的全新进程首样本约 **240.3ms**；本轮降到 **136.9ms**，降幅约 **43%**。不再引用预热后的 102.9ms 作为首样本。

## 5. INP（4× CPU，三轮）

| 轮次 | INP 最大 | 关于页首开 | CG 首开 |
|---|---:|---:|---:|
| 1 | 104ms | 104ms | 72ms |
| 2 | 120ms | 120ms | 72ms |
| 3 | 112ms | 112ms | 64ms |
| **总最大** | **120ms** | **120ms** | **72ms** |

三轮 9 个样本全部 ≤150ms；原始数据 `qa-results/inp-3.4.99-cpu4-round{1,2,3}-pref.json`。

## 6. 口径与风险

- 本地 136.9ms 不是线上 CDN 数字；线上首样本受网络影响，不能拿本地值承诺用户。
- 解析/编译仍占 85~88ms，是下一轮唯一大头；继续压需要拆 engine title-only 代码，不是继续搬初始化。
- 首样本有逐次波动（历史曾出现 38ms 低样本），门禁用 P95，不用单次最小值。
- 首屏 3 请求不包含 post/story/about；它们都在 `first-screen-js` 之后，否则预算口径失效。
