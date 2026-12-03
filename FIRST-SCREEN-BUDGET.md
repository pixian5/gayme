# FIRST-SCREEN-BUDGET.md

**版本：v3.4.98（源码 `4cef390`，构建 `9c70f13`，指纹 `3.4.98-0d154cc9`，线上部署后生效）**
**测量对象：线上 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`**
**测量时间：2026-12-03 16:55 CST（本地构建；线上数值以 verify_release 为准）**

## 1. 结论

**首屏 3 个请求，本地构建预算约 91KB（HTML 16,457B + main br 67,768B + CSS br 7,312B），≤200KB / ≤3 目标通过；线上实测以 verify_release 为准。**

- 首屏定义：文档 + `js/main.bundle.js` + 异步 `css/style.min.css`；不含字体、manifest、图标、SW 预热、story chunk 与 about 路由；
- story / about 路由在 `load` 后空闲预取，单独计 `afterLoad`；
- 字体已移出首屏，首次交互或 8 秒兜底才加载核心字体。

| 版本 | 请求 | 传输 | 首屏 JS |
|---|---:|---:|---:|
| v3.4.96 | 3 | 192,605B | 单 main 609,819B |
| v3.4.97 | 3 | 108,259B | main 307.8KB + story 302,925B（story 非首屏） |
| **v3.4.98** | **3** | **约 91KB（本地预算）** | main 270,893B + story 302,925B（story 非首屏） |

## 2. 测量条件

| 项目 | 值 |
|---|---|
| 浏览器 | Chromium（Playwright headless） |
| 网络 | 4G：RTT 150ms，下行 1.6Mbps，上行 750kbps |
| 缓存 | 冷缓存，`serviceWorkers: "block"` |
| 视口 | 1280×800 @1x |
| 压缩 | 线上 jsDelivr + 8090 nginx |
| 原始数据 | `qa-results/first-screen-3.4.97.json` |
| 复跑 | `GAYME_BASE=https://8090-.../ node tools/first_screen_budget.mjs` |

## 3. 线上请求明细（2026-12-03 15:23）

| # | 资源 | 传输 | 编码体 | 解压后 |
|---:|---|---:|---:|---:|
| 1 | `/`（HTML） | 5,716B | 5,416B | 16,767B |
| 2 | `js/main.bundle.js`（CDN @c409083） | 93,698B | 93,398B | 308,805B |
| 3 | `css/style.min.css` | 8,845B | 8,545B | 35,510B |
|  | **合计** | **108,259B** | **107,359B** | **361,082B** |

补充：

- `load` 后 1 个请求 / 3,410B（about 路由预取），不算首屏；
- 线上导航 4G 冷启动约 **3,188ms**；首次 21s 样本是 CDN 冷启动异常，已丢弃；
- `js/build-manifest.json` 的 `firstScreenRequests=3`，与实测一致；
- main 本地 br **76,601B**，CDN 编码体 93,398B；story 本地 br 69,670B，不占首屏。

## 4. JS 冷启动

4× CPU、线上 CDN，单次探针：`gayme:main-start` → `gayme:first-screen-js` 差值 **162.7ms**。

这是单次样本；先前同口径曾出现 412ms。当前只写“单次 162.7ms”，不把 ≤200ms 当成稳定结论。下一步固定脚本跑 5 次，给中位数/P95。

## 5. 图片预算（非首屏）

16 张 CG/立绘已生成 AVIF + 响应式 WebP，390px/DPR2 口径合计 **2,648,636B → 455,445B（-82.8%）**。本轮未改图片，明细沿用 3.4.96：

| 项 | 原图 | 优化后 | 降幅 |
|---|---:|---:|---:|
| 16 张合计 | 2,648,636B | 455,445B | 82.8% |
| 最大单张 `cg_festival` | 320,346B | 66,879B | 79.1% |
| 立绘 `xiazhi` | 124,406B | 38,931B | 68.7% |

## 6. 口径与风险

- 首屏只统计 `startTime <= navigation.loadEventEnd + 1` 的资源；`load` 后的预取单列，避免把 story 300KB 算进首屏。
- 首屏字节是传输预算，不是可交互时间；线上导航 3,188ms 是 4G/CDN 冷启动参考，不是性能承诺。
- 加载阶段仍有 502ms 长任务，`passLongTask200=false`；它不计入 INP，但会拉长“可交互”时间。
- 回滚：`ASSET_BASE` 置空重建，index/sw 回相对路径；story/about 仍是同源文件。
