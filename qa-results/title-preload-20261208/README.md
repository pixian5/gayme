# 标题包预加载（v3.5.65，2026-12-08 07:35 CST）

## 目的

给首屏 `title.bundle.js` 加预加载，让 16KB 标题包与 `main.bundle.js` / `style.min.css` 并行下载，缩短标题页真正可操作的等待时间；不改玩法、接口和主包执行顺序。同时移除指向 jsDelivr 的死 `preconnect` / `dns-prefetch`。

## 实现

- `tools/build_bundles.py` 的 `build:preload` 区块新增：
  `<link rel="preload" href="js/title.bundle.js?v=..." as="script" crossorigin="anonymous" fetchpriority="low">`
- `crossorigin="anonymous"` 与 `js/main.bundle.js` 动态插入 title 脚本时的 `crossOrigin="anonymous"` 一致，查询参数与当前构建指纹一致；否则会重复下载或预加载不命中。
- 标题包仍在 `main` 的 `bootHidden` 之后动态插入执行，preload 只提前网络传输。
- `fetchpriority="low"` 是 A/B 后的选择：默认 `auto` 会让 bootHidden 中位数变晚；`low` 不抢 main/CSS 带宽，titleReady 仍明显提前。
- 移除 `index.html` 中指向 `https://cdn.jsdelivr.net` 的 `preconnect` / `dns-prefetch`；当前构建 10 个首屏资源全部同源，没有 jsDelivr 请求。
- 构建清单 `firstScreenRequests` 从 3 改为 4（HTML + main + 异步 CSS + 预加载 title）。

## A/B 结果

同一线上站点、同一轮网络条件；Playwright 拦截 HTML，`before` 只删掉 title preload，`after` 保持线上版本。每边 5 次，交替顺序。

| 指标（中位数） | before 无预加载 | after 有预加载 | 变化 |
|---|---:|---:|---:|
| TTFB | 968.5ms | 977.0ms | +8.5ms（链路噪声） |
| `title.bundle.js` 开始 | 1516.1ms | 1032.2ms | **提前 483.9ms** |
| `title.bundle.js` 结束 | 1941.2ms | 1611.4ms | **提前 329.8ms** |
| 标题真正就绪（`Engine._titleReady`） | 1958.3ms | 1628.8ms | **提前 329.5ms** |
| bootHidden | 1529.7ms | 1458.7ms | **提前 71.0ms** |
| bootHidden − TTFB | 553.9ms | 449.5ms | **提前 104.4ms** |
| 标题就绪 − bootHidden（点开后的等待） | 417.5ms | 195.0ms | **提前 222.5ms** |

- 两边 `title.bundle.js` 资源条目都是 **1 条**，没有重复下载。
- 线上发布后 3 次 `test-real-boot`：TTFB 1245–1342ms、LCP 1708–1820ms、bootHidden 1688–1800ms、title 结束 1848–1971ms；本轮线上 TTFB 比 A/B 时高约 270ms，绝对值不能与上一轮横比，结论以同条件 A/B 为准。
- 线上 3 次 `title.bundle.js` 仍各 1 条，`titleAfterBoot` 中位数 159.7ms。

## 验证

- `npm test` **92/92 PASS**（新增 title preload / 无 jsDelivr 死预连接契约）。
- `test:e2e` **1/1 PASS**；`test:lazy:csp` **3/3 PASS**；4G 性能预算 **PASS**（interactive 420ms、JS heap 4.8MB）。
- `test:account` **36/36 PASS**；`test:cloud` **7/7 PASS**。
- 线上 `/VERSION=3.5.65`、health `3.5.65/database ok`；`index.html` 的 preload 行与构建指纹 `3.5.65-8e57375e` 一致；jsDelivr 死预连接为 0。
- 盒内部署：`a121853 → 456294e`，`DEPLOY SUMMARY | version 3.5.65 | selfcheck OK | elapsed 22s | result OK`，`SELFCHECK 5/5`；07:39:21 CST 文档提交 `852b903` 自动重部署，仍 `3.5.65`；盒内 HEAD 跟随 main（功能提交 `456294e`）。

## 文件

- `ab-live.mjs`：A/B 脚本；`VARIANTS=before,after`、`RUNS=5`，输出 `ab-final.json`。
- `ab-final.json`：v3.5.65 最终 5×2 原始结果。
- `live365-boot-1/2/3.json`：发布后 `tools/test-real-boot.mjs` 原始结果。
- `live-runs.json`：发布后 3 次的关键指标与中位数。

## 边界

- `interactive` 这个 mark 在标题壳可见时就写入，早于 `title.bundle.js` 执行；它不能代表“标题真正可点”。本轮额外测了 `Engine._titleReady`，避免把壳可见误当成可交互。
- A/B 只覆盖 Chromium、390×844、无 SW 缓存的首次访问；Safari/iOS、真实弱网与带 SW 二次访问未覆盖。
- 预加载仍会增加首屏 16KB 传输；收益来自把传输从 boot 后提前到 main/CSS 旁边，不是减少字节。
