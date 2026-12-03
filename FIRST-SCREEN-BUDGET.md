# FIRST-SCREEN-BUDGET.md

**版本：v3.4.95（构建提交 `4523778`，指纹 `3.4.95-caa5afcf`）**
**测量对象：线上 https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/**
**测量时间：2026-12-03 12:54 CST**

## 1. 结论数字

**首屏 4 个请求，传输 254,558 B（约 248.6 KiB）。**

- 响应体编码字节 **253,358 B**，响应头等开销 **1,200 B**。
- “传输字节”取 Resource Timing 的 `transferSize`（含响应头）；`encodedBodySize` 是压缩后的响应体。
- 首屏定义：文档 + vendor + app + 首屏实际加载的 Regular 核心字体；不含 manifest、图标、SW 后台预热与后续剧情资源。

与 v3.4.94 对比：

| 版本 | 请求 | 传输 | Regular 字体 |
|---|---:|---:|---:|
| v3.4.94 | 6 | 573,043 B | 369,244 B |
| **v3.4.95** | **4** | **254,558 B** | **55,784 B**（核心片） |

## 2. 测量条件

| 项目 | 值 |
|---|---|
| 浏览器 | Chromium（Playwright headless） |
| 网络 | 4G：RTT 150ms，下行 1.6Mbps，上行 750kbps |
| 缓存 | HTTP 缓存关闭，`serviceWorkers: "block"`，冷启动 |
| 视口 | 1280×800 @1x |
| 页面状态 | 标题页可见，已等待字体与 load |
| 原始数据 | `qa-results/first-screen-3.4.95.json` |
| 复跑脚本 | `tools/first_screen_budget.mjs` |

## 3. 请求明细

| # | 资源 | 类型 | 传输字节 | 响应体编码字节 | 解压后字节 | 占传输 |
|---:|---|---|---:|---:|---:|---:|
| 1 | `/`（HTML） | document | 18,529 | 18,229 | 67,064 | 7.3% |
| 2 | `js/vendor.bundle.js` | script | 48,146 | 47,846 | 151,158 | 18.9% |
| 3 | `js/app.bundle.js` | script | 132,099 | 131,799 | 455,864 | 51.9% |
| 4 | `fonts/NotoSerifSC-Regular.woff2` | font | 55,784 | 55,484 | 55,484 | 21.9% |
|  | **合计** |  | **254,558** | **253,358** | **729,570** | **100%** |

补充：

- JS 三项合计 **180,245 B**，占首屏 **70.8%**；字体核心 **55,784 B**，占 **21.9%**。
- `js/build-manifest.json` 的 `firstScreenRequests=4`，统计口径与实测一致（HTML + vendor + app + 字体）。
- 首屏没有请求 `NotoSerifSC-Bold.woff2`；`Noto Serif SC 700` 实测 `unloaded`。
- 首屏没有请求 7 个正文分片；分片 CSS 在首次交互后插入。
- CSS 已内联；`manifest.webmanifest` 不计入渲染请求。

## 4. 字体预算

### 4.1 首屏核心

| 文件 | 字节 | 字形 | 覆盖 |
|---|---:|---:|---|
| `fonts/NotoSerifSC-Regular.woff2` | **55,484** | 234 | 标题页/启动屏 + 全部非 CJK 符号 |

### 4.2 正文分片（首屏不请求）

| 文件 | 字节 | 字符数 |
|---|---:|---:|
| `NotoSerifSC-Regular-2.woff2` | 118,960 | 713 |
| `NotoSerifSC-Regular-3.woff2` | 118,820 | 607 |
| `NotoSerifSC-Regular-4.woff2` | 118,592 | 565 |
| `NotoSerifSC-Regular-5.woff2` | 118,888 | 538 |
| `NotoSerifSC-Regular-6.woff2` | 118,896 | 541 |
| `NotoSerifSC-Regular-7.woff2` | 118,968 | 525 |
| `NotoSerifSC-Regular-8.woff2` | 5,184 | 16 |
| **合计** | **773,792** | **3,505** |

- 单片最大 **118,968 B**，全部 ≤120KB。
- 常用 3,500 字覆盖 **missing 0**。
- 项目 1,936 字符覆盖 1,894，42 个符号走系统回退，缺失 0。

### 4.3 为什么不是单文件

“3500 常用字 + 标点”的 woff2 实测 **720,032 B**；120KB 上限约 **650 字形**。
因此单文件 ≤120KB 与 3500 字覆盖不可兼得，只能拆“核心 + 分片”。

## 5. ≥100KB 资源清单

### 5.1 首屏网络传输 ≥100KB

| 资源 | 传输字节 | 占首屏 | 判定 |
|---|---:|---:|---|
| `js/app.bundle.js` | 132,099 B | 51.9% | 唯一 ≥100KB 首屏请求；为 4 请求合并单包的代价 |

v3.4.94 的唯一 ≥100KB 首屏项是 369,244 B 的 Regular 字体；v3.4.95 已把它降到 55,784 B，但 app 单包升到 132,099 B。

### 5.2 非首屏、但会被后台预热

| 资源 | 体积 | 现状 |
|---|---:|---|
| `fonts/NotoSerifSC-Regular.woff2` | 55,484 B | `DEFERRED_PRECACHE` 保留核心字体 |
| `fonts/NotoSerifSC-Bold.woff2` | 385,360 B | 已从 `DEFERRED_PRECACHE` 移除；首屏不请求 |

## 6. 结论与后续

- 首屏 **4 请求 / 254,558 B**，满足本轮硬指标（≤300KB、≤4 请求）。
- app 单包 132,099 B 超过 60KB 经验线，是本轮为 4 请求做的明确取舍；若真实 P95 抬升，优先回看。
- 正文字体总流量 773,792 B，是“单片 ≤120KB + 3500 字覆盖”的代价；是否继续优化，等产品决策。

**本轮没有改默认静态源，没有做自动 fallback。**
