# 剧情包（story.bundle.js）传输与预取测量（v3.5.68 → v3.5.69）

- 时间：2026-12-08 09:41 CST
- 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 版本/指纹：v3.5.68 传输测量为 `3.5.68` / `3.5.68-589ca524`；v3.5.69 落地复测为 `3.5.69` / `3.5.69-dca4eb81`
- 对象：`js/story.bundle.js?v=3.5.68`，即点击“开始新游戏”后才注入的剧本数据包；不是 `post.bundle.js`。

> v3.5.69 已按本文结论落地 titleReady 预取；落地复测见文末「v3.5.69 剧情预取落地复测」。以下 v3.5.68 的“待拍板/未测”保留为历史。
- 环境：Chromium headless、390×844、冷 context、`serviceWorkers:"block"`、不节流、北京 VM。
- 原始数据：`raw/runs.json`（post 10 次）、`raw/story-natural.json`（story 空闲预取 8 次）、`raw/story-click.json`（点击冷路径 6 次）、`raw/story-natural-click.json`（真实点击 6 次）、`raw/story-preload-ab.json`（预取原型 6×2）。

## 体积与响应头

```
content-type: application/javascript
content-encoding: gzip
cache-control: public, max-age=31536000, immutable
server: nginx
```

| 包 | gzip 传输 body | 含响应头 transfer | 解码后 | 压缩率 | 构建期 br(q11) |
|---|---:|---:|---:|---:|---:|
| story.bundle.js | 87,400 B | 87,700 B | 302,832 B | 28.86% | 69,564 B |
| post.bundle.js | 67,236 B | 67,536 B | 216,745 B | 31.02% | 55,593 B |

- 现网 nginx 只协商 gzip；`Accept-Encoding: br` 单独请求会退回未压缩 302,832 B，不发 `content-encoding: br`。
- 若能把构建期 q11 Brotli 以静态 `.br` 方式发出去，story 理论少 **17,836 B（-20.4%）**，post 少 **11,643 B（-17.3%）**；当前 nginx 未启用 brotli，不能直接落地。
- jsDelivr 的动态 br 实测 story 86,254 B、post 67,627 B，和现网 gzip 基本持平或略差，不能拿它证明 q11 收益。

## 自然空闲预取（不点击，8 次）

引擎在 `load+900ms` 自动预热后执行，执行完 `requestAnimationFrame` 调 `prefetchStory()`，故事包请求在 `engine-start` 后 **27.0ms（中位）** 发出。

| 指标 | 中位 | p10–p90 |
|---|---:|---:|
| story 请求 start − interactive | 1,152.1ms | 949.5–1,990.5ms |
| story 请求 start − engine-start | 27.0ms | 22.7–34.2ms |
| TTFB（responseStart−requestStart） | 613.1ms | 574.3–718.9ms |
| 下载（responseEnd−responseStart） | 116.5ms | 59.8–1,146.3ms |
| 总耗时 | 706.3ms | 655.3–1,868.2ms |

## 点击路径（6 次，压制 load+900 自动预热）

点击后 `ensureGame` 先执行 engine，再由 `loadStory()` 注入 story；点击到 story 请求发出中位 **718.1ms**。

| 指标 | 中位 | p10–p90 |
|---|---:|---:|
| click → story 请求 start | 718.1ms | 432.1–1,022.9ms |
| TTFB | 782.0ms | 642.6–1,043.2ms |
| 下载 | 57.3ms | 8.2–501.7ms |
| story 总耗时 | 858.8ms | 754.8–1,087.5ms |
| story end → story-start | 28.0ms | 9.8–40.0ms |
| click → story-start | 1,745.3ms | 1,228.8–1,897.0ms |

## 真实点击（6 次，interactive+800ms，不压制自动预热）

6/6 次点击时 story 请求都还没开始；点击后才由 engine 启动并注入 story。

| 指标 | 中位 | p10–p90 |
|---|---:|---:|
| click → story 请求 start | 104.4ms | 67.6–324.8ms |
| TTFB | 690.1ms | 482.1–850.3ms |
| 下载 | 87.2ms | 8.1–234.6ms |
| story 总耗时 | 763.5ms | 706.5–928.0ms |
| story end → story-start | 25.4ms | 7.9–51.7ms |
| click → story-start | **878.0ms** | 802.5–1,262.2ms |

- story 传输（763.5ms）约占 click→story（878.0ms）的 **87%**；TTFB（690.1ms）又占传输的 **90%**。
- 也就是说，当前点击后主要不是“下载 87KB”，而是等 story 响应头；下载本身中位只有 87ms。

## 只预取字节原型 A/B（6×2）

- 两臂都在 `interactive+800ms` 点击，都压制 `load+900ms` 自动预热，隔离点击路径。
- preload 臂在 `interactive` 后插 `<link rel="preload" as="script" crossorigin="anonymous" fetchpriority="low" href="js/story.bundle.js?v=3.5.68">`；只下载，不执行。
- 结果：baseline click→story 中位 **1,077.0ms**；preload 臂剔除 1 次 10.3s 网络尖刺后中位 **172.2ms**（n=5），少 **904.8ms（-84.0%）**；全样本中位 237.5ms。
- preload 提前点击中位 **576.5ms**；6/6 次 story 请求仍只有 **1 条**，`initiatorType=link`，没有二次下载。
- preload 臂点击前 `Engine.ready=false`、完整 CSS 仍 `media=print`，没有提前执行剧本。
- 代价：标题页会多传 87.7KB（gzip）且与 post/engine 的首帧预取并发；本轮未测 titleReady/LCP/弱网影响，落地前必须补。

## 结论

1. 剧情包是当前点击后的主等待：878ms 里约 763ms 是 story 传输，其中 690ms 是 TTFB。
2. “只 preload 字节”能把点击等待压到约 172ms（同条件原型），收益远大于继续提前 post/engine 触发点。
3. 真正落地前需要拍板：是否接受标题页多 87.7KB 传输，以及 preload 时机（interactive 立即 / titleReady 后 / post+engine 完成后再发）。
4. 另发现 `sw.js` 预缓存 story 用指纹 `?v=3.5.68-589ca524`，运行时 `loadStory()` 用 `?v=3.5.68`，缓存键不一致；本轮未测 SW 命中，需单独修/验。


## v3.5.69 剧情预取落地复测

- 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 版本/指纹：`3.5.69` / `3.5.69-dca4eb81`
- 代码：`scheduleStoryPrefetch()` 在 title bundle 注册 `window.Engine` 后，`requestIdleCallback(timeout=800)` 插入 `link rel="preload" as="script" crossorigin="anonymous" fetchpriority="low"`；只下载 `story.bundle.js`，不执行、不插 script、不切完整 CSS。
- URL 统一：预取、`loadStory()` 兜底、`sw.js` PRECACHE 全用构建指纹 `?v=3.5.69-dca4eb81`；预取写 `__SAKURA_STORY_URL`，点击复用同一键。
- 方法：Chromium headless、390×844、新建 context、`serviceWorkers:"block"`、压制 `load+900ms` 自动预热；`off` 臂 `?storyprefetch=off`，两臂同一点击锚点。

### interactive+800ms 点击（6×2）

| 指标 | off | on | 差值 |
|---|---:|---:|---:|
| click→story 中位 | 863.4ms | 420.1ms | **-443.3ms（-51.34%）** |
| click→story 全样本 | 524.0–1146.0ms | 142.3–838.8ms | — |
| story 请求 | 1×6 | 1×6 | 0 重复 |
| initiatorType | script ×6 | link ×6 | — |
| 点击前已插 preload | 0/6 | 6/6 | — |
| 点击前 preload 已完成 | 0/6 | 0/6 | 在途复用 |

### interactive+2000ms 点击（6×2）

| 指标 | off | on | 差值 |
|---|---:|---:|---:|
| click→story 中位 | 1053.8ms | 76.3ms | **-977.5ms（-92.76%）** |
| click→story 全样本 | 941.6–1357.7ms | 67.0–97.8ms | — |
| story 请求 | 1×6 | 1×6 | 0 重复 |
| initiatorType | script ×6 | link ×6 | — |
| 点击前 preload 已完成 | 0/6 | 6/6 | 缓存命中 |

### SW 二次访问（3 次）

同一 context 首次加载安装 SW，`navigator.serviceWorker.ready` 后 reload；第二次加载观察 title preload。

| 指标 | 结果 |
|---|---|
| `caches.match(storyUrl)` | true ×3 |
| story `transferSize` | 0 ×3 |
| `initiatorType` | link ×3 |
| `click→story` | 61.0 / 57.7 / 60.2ms |
| `navigator.serviceWorker.controller` | true ×3 |
| 错误 | 0 |

### 正常流程去重（2 次）

不压制 `load+900ms` 自动预热，`titleReady` 后等 2.5s 再点击“开始新游戏”。

| 模式 | 点击前 story 请求 | 点击后 story 请求 | 点击前 Engine.ready | 错误 |
|---|---:|---:|---|---:|
| 默认 title 预取 | 1 | 1 | true | 0 |
| `?storyprefetch=off` | 1 | 1 | true | 0 |

默认臂点击前 `link[data-sakura-story-prefetch]` 已被 `loadStory()` 清理，`__SAKURA_STORY_URL` 为 `js/story.bundle.js?v=3.5.69-dca4eb81`；两臂点击后都没有新增第 2 条请求。原始数据：`raw/story-prefetch-v3569-normal-dedupe.json`。

### 结论

- 预取在途时点击：等待从约 863ms 降到 420ms，收益来自复用同一个请求，不是二次下载。
- 预取完成后点击：等待从约 1054ms 降到 76ms，网络等待基本消失。
- 两档均保持 story **1 条请求**，`initiatorType=link`；没有出现 `rel=prefetch` 那种独立缓存导致二次下载的问题。
- SW 键统一后，二次访问 `transferSize=0`，说明 PRECACHE 真正命中；这是 v3.5.68 遗留的“SW 指纹 vs 运行时版本号”隐患的修复验证。

### 原始数据与脚本

- `raw/story-prefetch-v3569-ab.json`：`interactive+800ms` 6×2 原始结果。
- `raw/story-prefetch-v3569-ab-2000.json`：`interactive+2000ms` 6×2 原始结果。
- `raw/story-prefetch-v3569-sw.json`：SW 二次访问 3 次原始结果。
- `measure-story-prefetch-v3569.mjs`：线上 A/B 脚本；`CLICK_DELAY_MS` 可调点击锚点。
- `measure-story-preload-ab.mjs`：v3.5.68 原型脚本；`PRELOAD_AT=title` 支持 title 原型，原始结果见 `raw/story-preload-title-ab.json`。
- `measure-story-prefetch-sw.mjs`：SW 命中验证脚本。
- `measure-story-prefetch-normal-dedupe.mjs`：正常流程（不压制自动预热）去重脚本；原始结果见 `raw/story-prefetch-v3569-normal-dedupe.json`。

## 风险

- 标题页首访多下载 **87,700B（gzip）**；`saveData`/2g/隐藏页/reduced-data 已跳过，但 4G 下 titleReady/LCP 影响未在本轮复测。
- 预取与首帧 post/engine 预取共享链路，弱网下可能排队；需补弱网 A/B。
- Safari/iOS 真机未测；`requestIdleCallback` 缺失时回退 `setTimeout(0)`。
- 浏览器内存压力可能丢弃 preload；功能回退为正常请求，收益消失但不报错。
