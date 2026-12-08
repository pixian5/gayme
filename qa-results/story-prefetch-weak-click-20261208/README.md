# 弱网点击竞争测量（v3.5.69，本地同代码）

> 目的：回答“弱网下用户在 `titleReady` 后 200ms 或 `interactive+800ms` 点击开始，剧情预取与 `Engine.ready` 谁先谁后、是否互相拖慢”。
> 结论：**48/48 次点击都发生在 `Engine.ready` 之前**；剧情预取对 `click→story` 是净收益，但早期点击会让在途 story 与 post/engine 抢带宽，`Engine.ready` 被延后；没有发现功能错误或重复请求。

## 生产环境限制（必读）

2026-12-08 11:07 CST，Instabox 主站返回 `409 machine_cooldown`，冷却到 **12:53:47 CST**；4G 前几轮后页面开始超时，**本轮不采用生产数据**。

因此测量改为：

- 同一工作区、同一 `VERSION=3.5.69`、同一构建指纹 `3.5.69-dca4eb81`；
- 本地 `qa-results/static-gzip-server.mjs`，`http://127.0.0.1:8100/`，按线上 nginx 行为对 JS/CSS 做 gzip；story gzip **86,557B**（线上 87,700B）；
- Chromium headless + CDP 限速，网络参数与线上弱网测量相同。

本地没有边缘/TLS/TTFB，绝对毫秒数不能与线上首屏直接对比；本报告只用于判断**点击时序、Engine.ready 先后、story 是否在途/完成、请求是否重复**这些相对关系。主站冷却结束后可原样复跑，脚本见文末。

## 方法

- 视口 390×844、DPR2、mobile/touch；每次新建 context；禁 SW；CDP `Network.setCacheDisabled`；CPU 不降频。
- 网络：
  - 4G：4Mbps 下行 / 3Mbps 上行 / RTT 20ms；
  - Fast 3G：1.6Mbps 下行 / 750kbps 上行 / RTT 150ms。
- 两臂：默认 titleReady 剧情预取 / `?storyprefetch=off`。
- 两种点击时机：
  - `title+200`：`Engine._titleReady` 后 200ms；
  - `interactive+800`：`gayme:interactive` 后 800ms。
- **压制 `load+900ms` 的 `ensureGame` 自动预热**，让点击成为 post/engine 的唯一触发器；否则 off 臂可能先被自动预热加载出 engine，无法隔离点击竞争。
- 点击在页面内按目标 `performance.now()` 定时触发 DOM click，记录真实 click 事件时间；不是 Playwright 的 actionability 点击，避免弱网下被拖到目标后 300–500ms。
- 每档 4 格 × 6 次 = 24 次；4G + Fast 3G 共 **48 次**。
- 自然对照：Fast 3G 关闭预热压制 2 次/格（8 次），验证没有把自动预热误当点击。

## 结果

### 4G（中位数，ms）

| cell | n | click 距 title | click→Engine | click→story | Engine→story | story 请求早于点击 | 点击时在途 | 点击前完成 | 单请求 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| off-title+200 | 6 | 200.9 | 45.6 | 730.0 | 684.5 | 0/6 | 0/6 | 0/6 | 6/6 |
| on-title+200 | 6 | 203.9 | 160.9 | 220.0 | 59.0 | 6/6 | 6/6 | 0/6 | 6/6 |
| off-interactive+800 | 6 | 760.3 | 21.8 | 707.1 | 685.3 | 0/6 | 0/6 | 0/6 | 6/6 |
| on-interactive+800 | 6 | 759.3 | 16.0 | 25.5 | 8.0 | 6/6 | 0/6 | 6/6 | 6/6 |

- `title+200`：`click→story` **730.0→220.0ms（-510.0ms，-69.86%）**；但 on 臂 `click→Engine` **45.6→160.9ms（+115.3ms）**，story 在途与 post/engine 抢带宽。
- `interactive+800`：story 6/6 已在点击前完成，`click→story` **707.1→25.5ms（-681.6ms，-96.39%）**；Engine 没有明显被拖慢（21.8→16.0ms）。

### Fast 3G（中位数，ms）

| cell | n | click 距 title | click→Engine | click→story | Engine→story | story 请求早于点击 | 点击时在途 | 点击前完成 | 单请求 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| off-title+200 | 6 | 200.9 | 395.7 | 2130.2 | 1733.4 | 0/6 | 0/6 | 0/6 | 6/6 |
| on-title+200 | 6 | 204.2 | 663.9 | 803.6 | 134.3 | 6/6 | 6/6 | 0/6 | 6/6 |
| off-interactive+800 | 6 | 690.9 | 20.7 | 1754.2 | 1733.3 | 0/6 | 0/6 | 0/6 | 6/6 |
| on-interactive+800 | 6 | 695.8 | 185.1 | 318.9 | 133.8 | 6/6 | 6/6 | 0/6 | 6/6 |

- `title+200`：`click→story` **2130.2→803.6ms（-1326.6ms，-62.28%）**；on 臂 `click→Engine` **395.7→663.9ms（+268.2ms）**，story 在途的带宽竞争更明显。
- `interactive+800`：story 仍在途 6/6；`click→story` **1754.2→318.9ms（-1435.3ms，-81.82%）**，其中 Engine 185.1ms、Engine 后 story 余量 133.8ms。

### 结构性计数（48 次）

| 项目 | 结果 |
|---|---:|
| 点击早于 `Engine.ready` | **48/48** |
| post/engine 请求在点击前已发出 | **48/48** |
| story 请求在点击前已发出 | 24/48（全部为 on 臂） |
| 点击时 story 在途 | 18/48 |
| 点击前 story 已完成 | 6/48（4G on-interactive+800） |
| story 网络请求恰好 1 条 | **48/48** |
| pageerror / console error | **0 / 0** |

- on 臂 24/24 的 `preloadLinkBeforeClick=true`；off 0/24。
- 4G on-title+200 虽然 story 已在途，但 200ms 时还没完成；4G on-interactive+800 时已完成。
- Fast 3G on-interactive+800 时 story 已提前 694ms 发出，但仍未完成；这解释了 `click→story=318.9ms` 而不是接近 0。

### 自然对照

Fast 3G 关闭预热压制，2 次/格，共 8 次：`Engine.readyBeforeClick=0/8`，`click→story` 与压制组同向（title+200 2070.1→799.8ms，interactive+800 1752.0→322.4ms）。说明压制 `load+900ms` 没有改变结论，只是把“点击是唯一触发器”这件事固定下来。

## 解释

1. 预取的收益不是“让 story 立刻可用”，而是把 87.7KB 的下载窗口提前到 titleReady 后。点击后仍要等 post/engine（`Engine.ready`）；因此早期点击的 `click→story` 里，Engine 占大头。
2. 早期点击的代价是带宽竞争：on 臂 story 在途时，post/engine 的完成被延后。4G +115.3ms、Fast 3G +268.2ms。这个方向与“同一链路并发”一致，但本轮只有 on/off 两臂，不能把全部差值单独归因给 story。
3. 晚期点击（`interactive+800`）4G story 已完成，预取几乎直接兑现（25.5ms）；Fast 3G 仍在下行，预取只兑现了“已经提前发出 694ms”的部分，剩余 133.8ms 仍要等下载完成。
4. 所有组 story 都只有 1 条网络请求，说明 `loadStory()` 与 preload 的 URL 复用有效；没有因为点击产生第二次下载。

## 结论

- **没有功能回归**：点击、Engine、story 均正常启动，48/48 单请求、0 页面错误。
- **预取对净 `click→story` 是正收益**：四格分别减少 510.0 / 681.6 / 1326.6 / 1435.3ms。
- **早期点击有 Engine 竞争**：`titleReady+200ms` 在 Fast 3G 下 on 臂 Engine 比 off 晚 268.2ms；这是预取在途的代价，但净 story 启动仍快 1326.6ms。
- 本轮不改代码，不调整 `requestIdleCallback` timeout；是否要为“早期点击优先 Engine”增加取消/降速 story 预取的策略，需要线上复测和用户拍板。

## 复现

```bash
# 本地同代码 gzip 站
node qa-results/static-gzip-server.mjs 8100

# 4G + Fast 3G，各 6 次/格
BASE_URL=http://127.0.0.1:8100/ RUNS=6 PROFILES=4g,fast3g \
  OUT=qa-results/story-prefetch-weak-click-20261208/raw/weak-click-local.json \
  node qa-results/story-prefetch-weak-click-20261208/measure-weak-click-race.mjs

# 主站冷却结束后，去掉 BASE_URL 即可复跑线上
RUNS=6 PROFILES=4g,fast3g \
  OUT=qa-results/story-prefetch-weak-click-20261208/raw/weak-click-online.json \
  node qa-results/story-prefetch-weak-click-20261208/measure-weak-click-race.mjs
```

可选环境变量：`SUPPRESS_WARM=0` 关闭自动预热压制；`RUNS`、`PROFILES`、`OUT`、`BASE_URL`。

## 限制

- 本地 static gzip 站，无 Instabox 边缘/TLS/TTFB；绝对时间只用于相对比较。
- 只测 Chromium headless、北京 VM、CDP 限速；Safari/iOS、Firefox、真实运营商 4G/5G、SW 首访安装未测。
- 点击为页面内定时 DOM click，不是真实手指触点；`Engine.ready` 与网络时序是主要变量，UI 命中测试未单独测量。
- 生产主站当前 `machine_cooldown`，线上复跑待 12:53:47 CST 后。
