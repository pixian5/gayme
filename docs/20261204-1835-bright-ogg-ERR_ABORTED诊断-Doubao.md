# v3.5.10 bright.ogg / daily.ogg ERR_ABORTED 诊断（2026-12-04 18:35 CST）

## 1. 结论

**正常行为，不是真缺陷。**

`bright.ogg` 23 次、`daily.ogg` 17 次，共 40 次 `net::ERR_ABORTED`，全部是 **HTTP 206 Partial Content 的 Range 预取请求被浏览器主动取消**；没有一次发生在 `currentTime > 0` 的循环播放过程中，也没有出现音频解码错误、`pageerror` 或 console error。

判定依据：

- 原始 10 分钟长稳共记录 44 个 BGM 请求（`bright` 25、`daily` 19），其中 **42 个是 206**，40 个被取消，2 个正常完成；40 次失败 **全部**能匹配到同文件的 206 响应。
- 40 次失败中有 19 对相邻失败间隔 <100ms，符合“起点 Range 被取消、尾段 Range 继续/完成”的媒体预取形态。
- CDP 复跑捕获的每一次 abort 都是 206、`canceled=true`，abort 时 `readyState=0`、`currentTime=0`、`paused=false`、`error.code=0`；同一文件的 `bytes=1638400-` 尾段请求在 abort 前已经发出并完成。
- 原始 30s 样本的最近邻对照：38/40 次 abort 时 `daily.ogg` 正在播放；2 次发生在首轮 BGM 尚未开始时。没有一次是“原本在播的曲目被 abort 后静音”。
- 若真是循环播放被中断，应看到 abort 时 `currentTime>0`、`readyState>=3`、`error.code≠0` 或 `ended=true`，且没有后续尾段 Range；实际观测相反。

因此本轮 **不修代码**，也不给“最小复现步骤”（不是缺陷）。

## 2. 方法与口径

### 原始 10 分钟长稳

- 版本：`3.5.10`；线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 视口 390×844、DPR 1、CPU 4×、BGM 默认开启；21 样本 / 78 周期。
- 原始 run 没有启用 CDP `Network` 域，只记录 Playwright `response` 与 `requestfailed`；因此没有每次请求的 `dataLength` / `durationMs` / `content-range`。
- 40 次失败明细：`qa-results/soak-3.5.10-online-10m-30s.json` 的 `summary.ogg.requestFailures`。

### CDP 复跑

- 临时脚本 `tools/tmp-bgm-cdp-3.5.10.mjs`（未入库），启用 CDP `Network` 域，记录 `.ogg` 的 `requestWillBeSent`、`responseReceived`、`dataReceived`、`loadingFinished`、`loadingFailed`，并按 requestId 聚合。
- 页面启动前包装 `window.Audio`，只以 `WeakRef` 持有实例；同时记录 `play/pause` 调用、媒体事件、250ms 状态采样。包装不改变产品代码。
- 复跑 10 分钟（76 周期）只捕获 2 次 abort（`bright` 1、`daily` 1）；2 分钟预飞捕获 4 次（`bright`/`daily`/`active`/`calm` 各 1）。复跑没有复现原始 40 次的切曲密度，**不能用复跑次数替代原始 40 次全量**；40 次的定性以原始 response 全量配对为准，逐次媒体状态以复跑能捕获的样本为准。

## 3. 请求生命周期表

### 3.1 原始 10 分钟：40 次失败的总体形状

| 文件 | 总请求 | 200 | 206 | 206 完成 | ERR_ABORTED | 206 取消率 |
|---|---:|---:|---:|---:|---:|---:|
| `bright.ogg` | 25 | 1 | 24 | 1 | **23** | 95.8% |
| `daily.ogg` | 19 | 1 | 18 | 1 | **17** | 94.4% |
| **合计** | **44** | **2** | **42** | **2** | **40** | **95.2%** |

- 40 次错误文本全部为 `net::ERR_ABORTED`。
- 40 次失败全部能匹配到同文件、失败前后 ±5s 内的最近 206 响应；其中 23 次间隔 ≤100ms，5 次 100ms–1s，12 次 1–5s。
- 19 对相邻失败间隔 <100ms，呈成对出现；对应“起点 Range 取消 + 尾段 Range 继续”的典型媒体请求形态。
- 失败时间窗：`17:11:54.851`–`17:21:11.907` CST（UTC `09:11:54.851`–`09:21:11.907`）。
- 分钟分布：17:16 8 次、17:17 10 次、17:18 6 次、17:19 4 次、17:20 4 次、17:21 6 次，另有 17:11/17:12 首轮各 1 次。
- 42 个 206 中只有 2 个完成（`bright`/`daily` 各 1 个），其余 40 个被取消；这与“浏览器只取需要的头部/尾部片段，剩余 Range 主动取消”一致。

### 3.2 CDP 复跑 10 分钟：逐请求细节

| 文件 | 请求数 | 200 | 206 | ERR_ABORTED | canceled | abort 请求 data | 总 encoded bytes | 耗时 min / p50 / p90 / max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `bright.ogg` | 3 | 1 | 2 | 1 | 1 | 1,048,576 B | 1,708,043 B | 515 / 668 / 756 / 756 ms |
| `daily.ogg` | 3 | 1 | 2 | 1 | 1 | 1,048,576 B | 1,723,467 B | 8 / 270 / 602 / 602 ms |

逐请求：

| 文件 | 请求 | 时刻（CST） | 状态 | Range | 结果 | 耗时 | data |
|---|---|---|---:|---|---|---:|---:|
| `bright.ogg` | 1 | 18:17:39.646 | 200 | 无 | finished | 756ms | 0（`encodedDataLength=1,708,043`） |
| `bright.ogg` | 2 | 18:17:41.304 | 206 | `bytes=0-` | **ERR_ABORTED** | 668ms | 1,048,576 B |
| `bright.ogg` | 3 | 18:17:41.926 | 206 | `bytes=1638400-` | finished | 515ms | 67,284 B |
| `daily.ogg` | 1 | 18:17:39.642 | 200 | 无 | finished | 602ms | 0（`encodedDataLength=1,723,467`） |
| `daily.ogg` | 2 | 18:18:10.733 | 206 | `bytes=0-` | **ERR_ABORTED** | 270ms | 1,048,576 B |
| `daily.ogg` | 3 | 18:18:10.980 | 206 | `bytes=1638400-` | finished | 8ms | 82,681 B |

`content-range`：

- `bright.ogg`：`bytes 0-1705683/1705684`；尾段 `bytes 1638400-1705683/1705684`。
- `daily.ogg`：`bytes 0-1721080/1721081`；尾段 `bytes 1638400-1721080/1721081`。

关键顺序：

- `bright` 尾段 Range 在 abort 前 **53ms** 已发出（10:17:41.926 vs abort 10:17:41.979），随后完成 67,284B。
- `daily` 尾段 Range 在 abort 前 **10ms** 已发出（10:18:10.980 vs abort 10:18:10.990），随后完成 82,681B。
- 不是“abort 后从 0 重发”；是同文件的分段预取切换，起点 Range 被取消，尾段 Range 继续。

### 3.3 补充：2 分钟预飞的 4 个音轨样本

| 文件 | 状态/Range | data | 耗时 | abort 时 stateBefore | 250ms 后 stateAfter | 尾段 Range 早于 abort |
|---|---|---:|---:|---|---|---:|
| `bright.ogg` | 206 `bytes=0-` | 131,072 B | 88ms | `paused=false, currentTime=0, readyState=0, networkState=2, error=0` | `readyState=0, currentTime=0, paused=false` | 7ms |
| `daily.ogg` | 206 `bytes=0-` | 1,048,576 B | 353ms | `paused=false, currentTime=0, readyState=0, networkState=1, error=0` | `readyState=4, currentTime=0.017, paused=false` | 41ms |
| `active.ogg` | 206 `bytes=0-` | 196,608 B | 51ms | `paused=true, currentTime=0, readyState=0, networkState=1, error=0` | `readyState=4, currentTime=0.031, paused=false` | 10ms |
| `calm.ogg` | 206 `bytes=0-` | 1,048,576 B | 155ms | `paused=false, currentTime=0, readyState=0, networkState=1, error=0` | `readyState=4, currentTime=0.038, paused=false` | 25ms |

这 4 个样本的 `abortsDuringPlayback=0`、`abortsDuringLoading=4`；4 个都有同文件尾段 Range 在 abort 前发出。

## 4. audio 状态对照

### 4.1 CDP 10 分钟捕获的 2 次

| 文件 | abort 时刻（CST） | 206 Range | stateBefore | stateAfter（250ms） | 同文件 pause？ |
|---|---|---|---|---|---|
| `bright.ogg` | 18:17:41.979 | `bytes=0-` | `paused=false, currentTime=0, readyState=0, networkState=2, error.code=0, volume=0.076` | `paused=false, currentTime=0, readyState=0, networkState=2, volume=0.298` | 无；最近事件是 520ms 前 `suspend` |
| `daily.ogg` | 18:18:10.990 | `bytes=0-` | `paused=false, currentTime=0, readyState=0, networkState=1, error.code=0, volume=0.066` | `paused=false, currentTime=0.021, readyState=4, networkState=1, volume=0.138` | 无；13ms 前 `suspend` |

两次都满足：

- `readyState=0`（`HAVE_NOTHING`），不是“正在播放”；
- `currentTime=0`，不是循环播放到一半；
- `error.code=0`，没有媒体解码错误；
- `paused=false` 只表示 `play()` 已调用/正在等待数据，不代表已经出声；
- abort 后 250ms 内，`daily` 已到 `readyState=4` 并开始前进；`bright` 仍在加载，但后续 `readyState=4`、`error.code=0`。

### 4.2 原始 40 次的近似状态

原始 run 没有逐次 audio 快照，只有 30s 采样。用“失败时刻之前最近的 30s 样本”对照：

- 38/40 次：样本中 `daily.ogg` 正在播放；失败发生在 `bright`/`daily` 的 Range 预取阶段，当前曲没有停。
- 2/40 次：首轮 BGM 尚未开始（页面加载早期，样本 `audio.bgmPlaying=0`）。
- 0/40 次：样本中 `bright.ogg` 正在播放。`bright` 的 23 次失败更容易发生在它作为待切曲目预取、而 `daily` 仍在播的时段。
- 全程 `pageerror=0`、console error=0；末次 `daily.ogg` 仍在播（`volume=0.4`、`readyState=4`、`currentTime=2.72`），`bright.ogg` 末次 `readyState=4`、`errorCode=0`。

这个近似对照不能替代逐次快照，但足以排除“循环播放被中断后整首静音”的方向：如果 40 次中有播放中断，30s 样本里应出现 BGM 长时间静音或 `errorCode≠0`，实际没有。

## 5. 为什么不是真缺陷

| 假设 | 预期证据 | 实际 |
|---|---|---|
| 循环播放被中断 | abort 时 `currentTime>0`、`readyState>=3`；可能有 `error.code`；无后续 Range | 复跑 abort 全部 `currentTime=0`、`readyState=0`；无 `error.code`；尾段 Range 已发出并完成 |
| 切歌/暂停主动取消 | abort 前同文件有 `pause()`，或 `stopBgm` 栈 | `bright`/`daily` abort 前无同文件 pause；最近事件是 `suspend`；2 分钟 `calm` 的 pause 是 `fadeBgm` 暂停旧曲 `active`，不是 abort 目标 |
| 请求失败导致音频缺文件 | `error.code≠0`、`readyState` 长期 0、BGM 静音 | 失败后 `readyState=4`（`daily`）或继续加载至 4（`bright`），`error.code=0`，BGM 继续 |
| 206 预取被浏览器主动取消 | 206、`canceled=true`、起点 Range 取消、尾段 Range 完成 | 40/40 匹配 206；CDP 样本全部 `canceled=true`；尾段 Range 在 abort 前发出并完成 |

因此定性为 **正常行为：媒体栈的 Range 预取/续取取消**，不是循环播放中断，也不是 BGM 状态机缺陷。

## 6. 最小复现步骤

不适用（结论为正常行为，不是缺陷）。

若要观察同类现象：线上页面默认开启 BGM，在标题/新游戏/场景切换之间反复切换，DevTools Network 过滤 `.ogg`，可见 `206` 请求出现 `ERR_ABORTED`，同时 `daily.ogg` 继续播放、无媒体错误。该现象本身不代表播放失败。

## 7. 产物与限制

- 原始 10 分钟数据：`qa-results/soak-3.5.10-online-10m-30s.json`（已提交 `a5345d2`）
- CDP 10 分钟复跑：`/tmp/bgm-abort-diag-10m-v3.json`（临时文件，未入库）
- 2 分钟预飞：`/tmp/bgm-abort-diag-2m-v2.json`（临时文件，未入库）
- 诊断脚本：`tools/tmp-bgm-cdp-3.5.10.mjs`（临时脚本，未入库）
- 限制：原始 run 未启用 CDP Network，缺少每次请求的 data/duration/content-range；40 次定性基于原始 206 响应全量配对，逐次媒体状态基于复跑样本。复跑 10 分钟只触发 2 次，未复现原始 40 次的切曲密度；这不改变“40/40 均为 206 预取取消”的结论。

## 附录 A：40 次失败与最近 206 响应配对

| # | 失败时刻（CST） | 文件 | 匹配 206 | 206 时刻（CST） | 间隔 ms | 最近样本 sec | 样本在播 |
|---:|---|---|---|---|---:|---:|---|
| 1 | 17:11:54.851 | bright.ogg | 206 | 17:11:54.772 | 79 | 0 | - |
| 2 | 17:12:23.638 | daily.ogg | 206 | 17:12:23.612 | 26 | 0 | - |
| 3 | 17:16:04.951 | bright.ogg | 206 | 17:16:00.604 | 4347 | 240 | daily.ogg |
| 4 | 17:16:04.978 | bright.ogg | 206 | 17:16:04.953 | 25 | 240 | daily.ogg |
| 5 | 17:16:06.003 | daily.ogg | 206 | 17:16:05.243 | 760 | 240 | daily.ogg |
| 6 | 17:16:06.034 | daily.ogg | 206 | 17:16:06.027 | 7 | 240 | daily.ogg |
| 7 | 17:16:35.220 | daily.ogg | 206 | 17:16:35.196 | 24 | 240 | daily.ogg |
| 8 | 17:16:35.989 | daily.ogg | 206 | 17:16:35.989 | 0 | 240 | daily.ogg |
| 9 | 17:16:37.961 | bright.ogg | 206 | 17:16:37.961 | 0 | 240 | daily.ogg |
| 10 | 17:16:42.332 | bright.ogg | 206 | 17:16:42.335 | 3 | 240 | daily.ogg |
| 11 | 17:17:07.989 | bright.ogg | 206 | 17:17:07.989 | 0 | 300 | daily.ogg |
| 12 | 17:17:12.236 | bright.ogg | 206 | 17:17:12.240 | 4 | 300 | daily.ogg |
| 13 | 17:17:12.554 | daily.ogg | 206 | 17:17:12.554 | 0 | 300 | daily.ogg |
| 14 | 17:17:13.319 | daily.ogg | 206 | 17:17:13.319 | 0 | 300 | daily.ogg |
| 15 | 17:17:15.271 | bright.ogg | 206 | 17:17:15.271 | 0 | 300 | daily.ogg |
| 16 | 17:17:19.568 | bright.ogg | 206 | 17:17:19.568 | 0 | 300 | daily.ogg |
| 17 | 17:17:42.585 | daily.ogg | 206 | 17:17:42.585 | 0 | 300 | daily.ogg |
| 18 | 17:17:43.302 | daily.ogg | 206 | 17:17:43.302 | 0 | 300 | daily.ogg |
| 19 | 17:17:45.267 | bright.ogg | 206 | 17:17:45.267 | 0 | 300 | daily.ogg |
| 20 | 17:17:49.596 | bright.ogg | 206 | 17:17:49.602 | 6 | 300 | daily.ogg |
| 21 | 17:18:15.109 | bright.ogg | 206 | 17:18:15.109 | 0 | 360 | daily.ogg |
| 22 | 17:18:19.351 | bright.ogg | 206 | 17:18:19.370 | 19 | 360 | daily.ogg |
| 23 | 17:18:19.635 | daily.ogg | 206 | 17:18:19.635 | 0 | 360 | daily.ogg |
| 24 | 17:18:20.407 | daily.ogg | 206 | 17:18:20.407 | 0 | 360 | daily.ogg |
| 25 | 17:18:22.394 | bright.ogg | 206 | 17:18:22.394 | 0 | 360 | daily.ogg |
| 26 | 17:18:26.680 | bright.ogg | 206 | 17:18:26.697 | 17 | 360 | daily.ogg |
| 27 | 17:19:51.921 | bright.ogg | 206 | 17:19:51.921 | 0 | 450 | daily.ogg |
| 28 | 17:19:56.230 | bright.ogg | 206 | 17:19:56.230 | 0 | 450 | daily.ogg |
| 29 | 17:19:56.543 | daily.ogg | 206 | 17:19:56.543 | 0 | 450 | daily.ogg |
| 30 | 17:19:58.044 | daily.ogg | 206 | 17:19:58.044 | 0 | 450 | daily.ogg |
| 31 | 17:20:26.581 | daily.ogg | 206 | 17:20:26.581 | 0 | 480 | daily.ogg |
| 32 | 17:20:28.004 | daily.ogg | 206 | 17:20:28.004 | 0 | 480 | daily.ogg |
| 33 | 17:20:29.954 | bright.ogg | 206 | 17:20:29.954 | 0 | 480 | daily.ogg |
| 34 | 17:20:34.456 | bright.ogg | 206 | 17:20:34.487 | 31 | 480 | daily.ogg |
| 35 | 17:20:59.969 | bright.ogg | 206 | 17:20:59.969 | 0 | 540 | daily.ogg |
| 36 | 17:21:04.374 | bright.ogg | 206 | 17:21:04.406 | 32 | 540 | daily.ogg |
| 37 | 17:21:05.431 | daily.ogg | 206 | 17:21:04.709 | 722 | 540 | daily.ogg |
| 38 | 17:21:05.464 | daily.ogg | 206 | 17:21:05.438 | 26 | 540 | daily.ogg |
| 39 | 17:21:11.876 | bright.ogg | 206 | 17:21:07.403 | 4473 | 540 | daily.ogg |
| 40 | 17:21:11.907 | bright.ogg | 206 | 17:21:11.899 | 8 | 540 | daily.ogg |

说明：表中的“匹配 206”是同一 URL、失败前后 ±5s 内最近的一条 206 响应（间隔取绝对值，最大 4502ms）；原始 run 只记录状态码，不记录 `content-range`，所以这里只能证明“40/40 都是 206”，具体 `bytes=0-` / `bytes=1638400-` 的形状由 CDP 复跑样本补齐。
