# 弱网首屏测量（v3.5.69 剧情预取）

- 时间：2026-12-08 10:30 CST
- 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`（实际地址以 `summary.json` 的 `base` 为准）
- 版本/指纹：`3.5.69` / `3.5.69-dca4eb81`
- 目的：确认 titleReady 后预取 `story.bundle.js`（87,700B gzip）是否拖慢弱网首屏的 `titleReady`、LCP、`load`、`interactive`，并核对首屏前是否多下载 story。

## 方法

- Chromium headless，390×844、DPR2、`isMobile`/`hasTouch`。
- 每次新建 context；CDP `Network.setCacheDisabled`；`serviceWorkers: "block"`；CPU 不额外降频。
- 两档 CDP 限速：
  - **4G**：4Mbps 下行 / 3Mbps 上行 / RTT 20ms。
  - **Fast 3G**：1.6Mbps 下行 / 750kbps 上行 / RTT 150ms。
- 每档 **6×2**，`?storyprefetch=off` 与默认 title 预取交替；`titleReady` 后至少观察 3s，等 `load` 与 story 请求收尾后收集。
- 首屏口径：
  - **titleReady 前**：`resource.startTime < titleReady` 的资源 `transferSize` 合计，代表用户可看到标题前已发起的网络请求量。
  - **完整观察窗口**：导航到收集时的全部资源 `transferSize`，包含 titleReady 后自动预热/预取的 story。
- LCP 用 `PerformanceObserver` 的 `largest-contentful-paint`（buffered）；`titleReady` 用 rAF 轮询 `Engine._titleReady` 第一次为 true 的 `performance.now()`。

## 4G 结果（6×2）

| 指标 | off | on | 差值（on-off） |
|---|---:|---:|---:|
| titleReady 中位 | 2036.2ms | 2176.7ms | **+140.5ms** |
| LCP 中位 | 1898.0ms | 1874.0ms | **-24.0ms** |
| load 中位 | 1956.9ms | 1924.0ms | **-32.9ms** |
| interactive 中位 | 1873.8ms | 1846.7ms | **-27.1ms** |
| titleReady 前请求量中位 | 132,711B | 132,711B | **0B** |
| 完整窗口总请求量中位 | 281,510B | 281,510B | **0B** |
| story 请求量中位 | 87,700B | 87,700B | **0B** |
| story 请求 start − titleReady | 935.6ms | 1.3ms | **-934.3ms** |
| post 完成中位 | 2689ms | 2909ms | +220ms |
| engine 完成中位 | 2691ms | 2760ms | +69ms |

## Fast 3G 结果（6×2）

| 指标 | off | on | 差值（on-off） |
|---|---:|---:|---:|
| titleReady 中位 | 2318.4ms | 2119.3ms | **-199.1ms** |
| LCP 中位 | 2138.0ms | 1906.0ms | **-232.0ms** |
| load 中位 | 2273.4ms | 2067.5ms | **-205.9ms** |
| interactive 中位 | 2111.3ms | 1877.4ms | **-233.9ms** |
| titleReady 前请求量中位 | 132,364B | 132,364B | **0B** |
| 完整窗口总请求量中位 | 281,510B | 281,510B | **0B** |
| story 请求量中位 | 87,700B | 87,700B | **0B** |
| story 请求 start − titleReady | 936.3ms | 1.5ms | **-934.8ms** |
| post 完成中位 | 3145ms | 3032ms | -113ms |
| engine 完成中位 | 2988ms | 2884ms | -104ms |

## 结构性计数（两档合计 24 次）

| 事实 | 计数 |
|---|---:|
| LCP 早于 titleReady | **24/24** |
| story 请求早于 titleReady | **0/24** |
| story 请求早于 LCP | **0/24** |
| 每次 story 网络请求数 | **1 条** |
| `initiatorType`（off / on） | script / link |
| story 请求在 post 完成前发出（off / on） | 0/12 / **12/12** |
| story 请求在 engine 完成前发出（off / on） | 0/12 / **12/12** |

## 解释

1. **结构上碰不到首屏**：预取在 `Engine._titleReady=true` 之后才插 `<link>`；24/24 次 story 请求都晚于 titleReady，也晚于 LCP。titleReady 前 story 字节为 **0**，所以 titleReady/LCP 不可能被它直接拖慢。
2. **4G 的 +140.5ms 不能归因**：Fast 3G 同指标是 -199.1ms，方向相反；两档的 95% bootstrap 中位差置信区间都包含 0。4G on 臂还包含一次 8.3s 网络尖刺（titleReady 8324ms），保留在原始数据中。story 在 titleReady 后 1.3ms 才发出，因果上不可能反过来影响 titleReady。
3. **首访总字节没有增加**：两档完整窗口都是 281,510B，story 都是 87,700B、1 条请求。off 臂的 engine 自动预热也会拉 story，title 预取只是把同一份 87.7KB 提前约 935ms，不是额外再下一份。
4. **真正的代价是并发窗口**：on 臂 12/12 在 post/engine 仍在途时就开始 story；off 臂 0/12。4G 的 post/engine 完成中位分别晚 220/69ms，Fast 3G 反而早 113/104ms，方向不一致；弱网点击与 `Engine.ready` 的竞争仍需单独测。
5. **不调整 `requestIdleCallback` timeout**：没有首屏退化证据；提前触发点只会把 story 更早塞进 post/engine 窗口，收益是点击等待，不是首屏。

## 限制

- 只测 Chromium headless、北京 VM、CDP 限速，不代表真实运营商/手机浏览器。
- 每档 6 次/臂，样本小；4G on 有一个 8.3s 尖刺，Fast 3G 两臂各有 >3s 尖刺。
- CPU 未降频；Safari/iOS、Firefox、真实 4G/5G、弱网切换、SW 首访安装均未测。
- 未测“titleReady 后立刻离开”的 bounce 流量；此时 on 臂可能已开始下载 story，off 臂可能还没到自动预热。

## 原始数据与脚本

- `raw/weak-first-screen.json`：24 次逐次记录、两档中位/差值、bootstrap 95% 区间、post/engine/story 时序。
- `summary.json`：精简结论与关键计数。
- `measure-weak-first-screen.mjs`：测量脚本；`RUNS`、`PROFILES`、`OUT` 可调。

复现：

```bash
cd /home/user/gayme-v3470
RUNS=6 PROFILES=4g,fast3g \
  node qa-results/story-prefetch-weak-network-20261208/measure-weak-first-screen.mjs
```
