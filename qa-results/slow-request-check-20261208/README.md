# 慢请求检查（v3.5.63，2026-12-08 07:04 CST）

## 目的

只读排查线上 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech` 的慢请求出现在哪一层：账号接口、静态源站、InstaBox 边缘，还是北京到美西的网络链路。本轮不改产品源码、不升版本、不重启容器。

## 结论

**账号应用与源站静态文件都不慢；用户看到的慢，主要是跨太平洋 RTT 与 InstaBox 边缘固定开销。**

| 层 | 关键数字 | 判断 |
|---|---|---|
| 账号应用（24h，1450 条） | p50 **1ms**、p95 **47ms**、p99 **82ms**、max **313ms**；`>=500ms` **0 条** | 不是慢请求来源 |
| 盒内源站（12 次 × 6 路径） | `/` p50 **0.5ms**、`/VERSION` **0.2ms**、`/api/health` **0.5ms**、`account.js` **1.9ms**、`engine.bundle.js` **1.9ms**、CG **0.2ms** | 不是慢请求来源 |
| 盒内盒子唤醒 | n=379，p50 **0.61ms**、p95 **1.6ms**、max **4.51ms** | 不是慢请求来源 |
| 盒内→公网边缘 | TCP **0.2ms**、TLS **189.9ms**、TTFB p50 **259.8ms** / p95 **771.4ms** / max **900.2ms**；total p50 **508.7ms** / p95 **1037.2ms** | 边缘有一层固定开销与长尾 |
| 北京→线上（10 次 × 7 路径，直连） | TCP 约 **0.21s**、TLS 增量约 **0.43s**、TTFB p50 **0.98–1.11s**；首页 total **0.981s** | 跨太平洋链路主导 |
| 真实浏览器首屏（3 次） | TTFB **1074–1199ms**、JS **354–360ms**、LCP **1548–1680ms** | 首屏约 1.5–1.7s，不是接口慢 |

## 关键证据

### 1. 账号 24 小时日志

原始文件 `account-24h.txt`，共 1454 行，成功解析 1450 条请求。

- 状态：`200=1342 / 201=59 / 401=36 / 403=6 / 413=2 / 404=2 / 409=2 / 429=1`
- 方法：`GET=1158 / PUT=129 / POST=100 / DELETE=62 / HEAD=1`
- 最慢 10 条：

| 时间（UTC） | 请求 | 状态 | 耗时 |
|---|---|---|---:|
| 2026-12-07T09:43:12.302Z | `PUT /api/saves` | 200 | **313ms** |
| 2026-12-07T09:32:02.822Z | `POST /api/auth/register` | 201 | 176ms |
| 2026-12-07T16:37:34.669Z | `PUT /api/saves` | 200 | 152ms |
| 2026-12-07T16:10:34.907Z | `PUT /api/saves` | 200 | 150ms |
| 2026-12-07T16:11:55.763Z | `PUT /api/saves` | 200 | 140ms |
| 2026-12-07T06:00:55.634Z | `PUT /api/saves` | 200 | 139ms |
| 2026-12-07T16:10:28.094Z | `PUT /api/saves` | 200 | 134ms |
| 2026-12-07T21:57:30.935Z | `POST /api/auth/login` | 401 | 130ms |
| 2026-12-07T06:00:40.115Z | `PUT /api/saves` | 200 | 117ms |
| 2026-12-07T16:37:41.211Z | `PUT /api/saves` | 200 | 103ms |

`PUT /api/saves` 本身 n=129，p50 3ms、p95 117ms、max 313ms；这是 SQLite 写入/WAL 提交的正常长尾，仍低于 500ms。并没有用户可感知的接口级慢请求。

### 2. 北京直连与代理口径

当前 VM 默认有 `HTTPS_PROXY`，直接跑 curl 会走代理，首页 TTFB 被放大到 **1.32s**；本轮所有结论使用 `curl --noproxy '*'` 直连。

直连 10 次 p50：

| 路径 | TTFB | total | 体积 |
|---|---:|---:|---:|
| `/` | 0.979s | 0.981s | 6,158B |
| `/VERSION` | 0.986s | 0.986s | 7B |
| `/api/health` | 1.029s | 1.029s | 106B |
| `/js/account.js` | 1.108s | 1.309s | 32,874B |
| `/js/engine.bundle.js` | 1.110s | 1.268s | 35,455B |
| `/assets/cg/cg_festival-800.webp` | 1.107s | 1.550s | 83,730B |
| `/assets/cg/cg_festival-1600.webp` | 1.086s | 1.807s | 241,072B |

单次连接 `54.244.18.208:443`：`connect≈0.205s`、`appconnect≈0.633s`、`TTFB≈0.974s`；即 TCP 约 1 个 RTT，TLS 再约 2 个 RTT，首字节前还有约 1–1.7 个 RTT 的请求/边缘开销。TLS 1.3 / `TLS_AES_128_GCM_SHA256`，证书 `*.instabox.tech`。

`54.244.18.208` 与 `44.225.133.123` 反查均为 `ec2-*.us-west-2.compute.amazonaws.com`。

### 3. 真实浏览器首屏

`node tools/test-real-boot.mjs` 3 次：

```text
REAL BOOT | ttfb 1199 | html 4 | js 360 | lcp 1680 | source edge
REAL BOOT | ttfb 1074 | html 4 | js 354 | lcp 1548 | source edge
REAL BOOT | ttfb 1103 | html 4 | js 354 | lcp 1576 | source edge
```

完整 JSON 一次：TTFB **1038ms**、HTML **6ms**、主 JS **335ms**、LCP **1496ms**、`bootHidden=1474ms`、资源 **10** 个。

首屏时间线：

| 资源 | 开始 | 耗时 | 传输 |
|---|---:|---:|---:|
| `main.bundle.js` | 1103.5ms | 334.7ms | 2,003B |
| `style.min.css` | 1108.7ms | 341.4ms | 8,916B |
| `title.bundle.js` | 1474.9ms | 397.2ms | 16,122B |
| `favicon.svg` | 1479.2ms | 337.2ms | 694B |
| `post.bundle.js` | 2784.7ms | 664.8ms | 67,355B |
| `engine.bundle.js` | 3459.5ms | 527.2ms | 35,755B |
| `story.bundle.js` | 3998.2ms | 475.3ms | 87,700B |

- 首屏链路：HTML TTFB ~1.04s → main/CSS 并行 ~340ms → 标题页可交互 ~1.47s → LCP ~1.50s。
- `post/engine/story` 在 2.8–4.0s 才加载，是首屏后预取或交互资源，不是 LCP 主因。
- 10 个资源全部同源，**没有 jsDelivr 请求**。

### 4. 历史边缘长尾

`edge-ttfb.tsv` 235 条（2026-12-05 21:49Z–2026-12-07 23:00Z）：

- DNS p50 30.8ms、p95 68.9ms；TCP p50 0.2ms；TLS p50 189.9ms、p95 212.2ms。
- TTFB p50 **259.8ms**、p95 **771.4ms**、max **900.2ms**；total p50 508.7ms、p95 1037.2ms、max 1191.8ms。
- 15 条 TTFB ≥720ms，集中在 12-06 14:40–16:50Z 与 12-07 10:20/13:50/22:20Z；同一时刻盒内本机 p95 仅 1.6ms，说明长尾在边缘/链路，不在应用。

`probe-history.tsv` 146 条全部 `PROBE OK`，TTFB p50 435.2ms、p95 492.3ms、max 524.5ms；没有 >800ms 的部署探针劣化。

### 5. 大对象下载

BGM `active.ogg` 1,960,338B、`bright.ogg` 1,705,684B，均 `cache-control: immutable`。北京直连首次下载：

```text
active.ogg   ttfb 1.06s  total 2.31–2.47s
bright.ogg   ttfb 1.04–1.33s  total 2.25–2.75s
```

这是首屏之后才加载的音频，不影响 LCP；但在跨太平洋链路上首次播放会等 2–3 秒。如果用户说的“慢”是点开后音乐迟迟不响，这一条就是可解释的来源。

## 发现的配置现象（未改）

1. `index.html` 第 72–73 行仍有 `preconnect` / `dns-prefetch` 到 `https://cdn.jsdelivr.net`，但真实浏览器 10 个资源没有请求 jsDelivr；这是一个无效预连接，浪费一次 DNS/TLS 预热机会，但不是首屏慢的主因。
2. `index.html` 第 243 行实际加载同源 `js/main.bundle.js`；README 中“首屏 JS 走 jsDelivr 固定 commit”的描述与当前构建不一致。当前证据只能证明“现在没有走 jsDelivr”，不能推断历史版本。
3. 最近 5000 行 Web 访问日志（12:30–23:03Z，4972 条）只有 1 个 502：`2026-12-07T21:57:09Z GET /api/health 502`，同时 nginx error 记录 `recv() failed (104: Connection reset by peer)`，发生在上游账号容器重启窗口；不是慢请求，也不是当前 3.5.63 的持续故障。

## 判断

- **不是账号接口慢**：1450 条请求最大 313ms，500ms 以上 0 条。
- **不是源站静态文件慢**：盒内本机 p50 0.2–1.9ms。
- **不是盒子唤醒慢**：盒内唤醒 p95 1.6ms。
- **是网络与边缘的固定成本**：北京到美西 TCP 约 0.21s、TLS 约 0.43s、首字节约 1.0s；同一区域盒内到边缘 TLS 也要 190ms、TTFB p50 260ms。
- **首屏 1.5s 属于该链路下的正常值**；真正的“慢请求”长尾来自边缘 TTFB 偶发 700–900ms，以及 2MB BGM 首次下载 2–3s。

## 复算

```bash
cd qa-results/slow-request-check-20261208
python3 analyze.py
```

输出 `analysis.txt` 与 `summary.json`；数字均由本目录原始日志现算，不复用报告里的手写值。

## 文件

- `account-24h.txt`：账号服务 24h 原始日志
- `direct.csv`：北京直连 10 次 × 7 路径原始采样
- `raw.csv`：默认代理路径采样（仅作对照，不作为结论）
- `box-local.txt`：盒内本机 12 次 × 6 路径
- `online-latency.txt`：盒内 `online-latency.sh` 输出
- `edge-ttfb.tsv` / `probe-history.tsv` / `selfcheck-history.tsv` / `wake.txt` / `deploy-history.tsv`：盒内历史探针与部署旁证（后两者未用于结论）
- `web-summary.json`：最近 5000 行 Web 访问日志的脱敏摘要（原始日志含客户端 IP，不入库）
- `real-boot.txt` / `real-boot.json`：真实 Chromium 首屏
- `bgm-direct.txt`：BGM 首次下载
- `analyze.py` / `analysis.txt` / `summary.json`：复算脚本与结构化摘要
- `result.json`：结论与关键数字
