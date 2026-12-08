# 首屏耗时拆分（v3.5.66，2026-12-08 08:40 CST）

## 目的

把“首屏 1.8–2.0s”拆成可归因的阶段：DNS/TCP/TLS、边缘首字节、HTML、主包、CSS/字体、boot 隐藏、LCP、标题真正可点，以及点“开始新游戏”到剧情开始。

**结论：首屏的主瓶颈是跨太平洋连接与每请求边缘等待，不是 CSS、字体或图片；标题可见后还有约 0.2s 的“不可点”窗口，点开始到剧情另有约 1.67s。**

## 条件

- 线上：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 版本：`3.5.66`
- 浏览器：Chromium headless，390×844，`serviceWorkers: "block"`，每次新 browser/context（冷缓存）
- 网络：不节流；测试机在北京（VM），不是总输g本机/家庭宽带
- 采样：标题可点 10 次、真实 boot 5 次、LCP 残差 5 次、点击到剧情 3 次
- 注意：这是“标题页首屏”，不是“首张 CG/立绘”的完整开局；后者见 `click-start` 的剧情开始点

## 中位数与范围

| 指标 | 中位 | 范围 | 说明 |
|---|---:|---:|---|
| TTFB | **1408ms** | 1253–1621 | HTML 首字节 |
| TCP+TLS | 869ms | 731–1094 | `connectEnd - connectStart`，TLS 包含在内 |
| — TLS 部分 | 663ms | 537–896 | TLS 2-RTT（HRR），不是独立相加项 |
| — 边缘等待 | 520ms | 511–560 | `responseStart - requestStart` |
| HTML 下载 | 9ms | 6–12 | 6,494B |
| FCP | **1520ms** | 1376–1744 | 首帧是 boot 屏的“樱时信笺” |
| boot 隐藏 / 标题可见 | **1884ms** | 1685–2134 | `#boot-screen.is-done` 与 `#title-screen` 同帧 |
| LCP | **1900ms** | 1708–2160 | LCP 元素是 `#title-screen`，不是图片 |
| 标题真正可点 | **2129ms** | 1864–2368 | `Engine._titleReady === true` |
| 可见→可点 | **196ms**（中位差约 245ms） | 128–613 | 16KB `title.bundle.js` 的低优先级等待 |
| 点击→剧情开始 | **1665ms** | 1631–1715 | 从 `_titleReady` 点击“开始新游戏”到 `story-start` |
| 打开→剧情开始 | **约 3.8s** | 3.63–3.99s | 标题可点 + 点击→剧情 |

## 单次代表链（run 4，接近中位）

```
0        DNS ~0
0–941    TCP+TLS（TLS 742ms，HRR 2-RTT）
941–1465 边缘等待 518ms → TTFB 1465ms
1465–1474 HTML 9ms
1474–1534 资源调度 60ms
1534–1880 main.bundle.js 首字节 346ms（文件只有 2,003B）
1880–1886 main 下载 6ms
1886–1932 main 执行 + boot 隐藏 46ms
1932     标题页可见
1932–1956 LCP 约 +24ms
1956–2128 title.bundle.js 16,122B 低优先级等待 + 执行 → 标题真正可点
2128–3793 点击“开始新游戏”→ story-start 约 1.67s
```

## 关键资源

| 资源 | 大小 | 首字节/完成 | 是否卡首屏 |
|---|---:|---|---|
| `index.html` | 6,494B | TTFB 1408ms / 1417ms | 是，TTFB 占首屏约 75% |
| `js/main.bundle.js` | 2,003B | 354ms 等待 / 359ms 完成 | 是；2KB 仍等 354ms，说明不是体积问题 |
| `css/style.min.css` | 8,916B | 约 1.91s 完成 | 否，`media="print"` 异步，非阻塞 |
| `js/title.bundle.js` | 16,122B | 约 2.11s 完成 | 是，决定“可点”而非“可见” |
| `fonts/NotoSerifSC-Regular.woff2` | 55,784B | 约 4.1–4.7s | 否，`font-display: swap`，首屏用回退字体 |
| `js/post.bundle.js` | 67,536B | 3.0–3.6s | 否，点开始后才加载 |
| `js/engine.bundle.js` | 36,113B | 3.5–4.1s | 否，点开始后才加载 |
| `js/story.bundle.js` | 87,700B | 4.0–4.8s | 否，点开始后才加载 |

## 主要归因

1. **TTFB 1.41s 是最大单项**：TCP+TLS 0.87s + 边缘等待 0.52s。TLS 中约 0.19s 来自 HRR（浏览器发 X25519、服务端要 P-256，2-RTT）；`hrr-probe.sh` 实测默认 380.9ms、强制 P-256 188.7ms。客户端改不了首包 key_share，**只有换边缘/TLS 栈或让服务端接受 X25519 才能省**。
2. **2KB 的 main 仍花 359ms**：首字节等待 354ms、下载 5ms。再次证明瓶颈是每请求边缘延迟，不是文件大小；继续压 JS/CSS 收益很小。
3. **CSS/字体不是首屏瓶颈**：`style.min.css` 非阻塞，字体 55KB 在标题后 4s 才下载；LCP 元素是标题页背景，不是图片或字体。
4. **“可见”不等于“可点”**：标题页 1.88s 可见，但 `title.bundle.js` 16KB 低优先级，直到 2.13s 才 `_titleReady`；这 0.2s 是用户点击会排队的窗口。
5. **点开始后还有 1.67s**：`post.bundle.js` 67KB + `engine.bundle.js` 36KB + `story.bundle.js` 88KB 仍按需加载；打开页面到剧情开始约 3.8s。首屏指标好看，不代表开局快。

## 可优化方向（未改代码，待拍板）

1. **先上边缘/CDN**（见 `docs/20261208-0835-边缘方案调研-Doubao.md`）：TTFB 从 1.4s 降到 0.2–0.4s，首屏可望进入 0.8–1.1s；这是最大杠杆。
2. **title 与 main 合并或改变优先级**：把 16KB title 并进 2KB main（或内联/高优先级）可减少一次首字节等待，但会让 boot 等更大的主包；必须 A/B，不能直接改。
3. **title 可见后预取 post/engine**：在 `requestIdleCallback` 里提前拉 `post.bundle`/`engine.bundle`（不拉 story），把点击后的 1.67s 压到约 0.8–1.0s；要测是否抢 title/CSS 带宽。
4. **不要先动字体/CSS**：它们不在 LCP 关键路径；先动 edge、title、post/engine 三段。

## 文件

- `summary.json`：10/5/5/3 次采样的中位数与范围
- `measure-title-ready.mjs`：标题可见 vs `Engine._titleReady` vs LCP
- `measure-click-start.mjs`：点击“开始新游戏”到 `story-start`
- `raw/title-ready-1..10.json`：标题可点 10 次原始数据
- `raw/real-1..5.json`：真实 boot 5 次（含 `REAL BOOT` 汇总行在同名 `.txt`）
- `raw/residual-1..5.json`：LCP 残差 5 次
- `raw/click-start-1..3.json`：点击到剧情 3 次

## 复现

```bash
cd /home/user/gayme-v3470
TARGET_URL='https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/' \
CHROME_PATH=/usr/local/bin/chromium \
node qa-results/first-screen-decomp-20261208/measure-title-ready.mjs
```

```bash
TARGET_URL='https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/' \
CHROME_PATH=/usr/local/bin/chromium \
node qa-results/first-screen-decomp-20261208/measure-click-start.mjs
```
