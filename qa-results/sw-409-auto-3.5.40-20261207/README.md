# SW 409 自动 302 复测（fallback 3.5.40）

- 目标：确认主站 3.5.40 的 409 自动 302 落到 fallback 3.5.40，fallback 能开局；顺带回归主站硬断 302。
- 主站模拟：本地 Node 静态服务器；`ok` 200、`cooldown` 导航 409 JSON、`down` 销毁导航连接。
- fallback：真实 `https://pixian5.github.io/gayme/fallback/`，测试时 `v3.5.40 · Demo`。

## 运行

```bash
cd /home/user/gayme-v3470
node qa-results/sw-409-auto-3.5.40-20261207/sw-409-auto.mjs
node qa-results/sw-409-auto-3.5.40-20261207/sw-409-nofallback.mjs
```

`sw-409-nofallback.mjs` 只在本进程内把 `sw.js` 的 `COOLDOWN_PAGE` 替换为本地 `/missing-fallback/`（404），不改仓库源文件。

## 结果

- `result.json`：409 自动 302→fallback 200（`v3.5.40 · Demo`），fallback 开局/推进；硬断 302→200、`redirectCount=1`。
- `result-nofallback.json`：409 返回 503、留在主站、标题“樱时信笺 · 稍后再会”、无 fallback 跳转。
- 截图：`online.png`、`409-auto-fallback.png`、`409-auto-fallback-play.png`、`harddown-302.png`、`harddown-fallback-play.png`、`409-fallback-unavailable-503.png`。
- `run.log` / `run-nofallback.log` 被 `.gitignore` 的 `*.log` 忽略，未入库。

## 边界

- 真实 InstaBox 409 未复现；首访没有 SW 时仍看到平台 409。
- 无头 Chromium 下 BGM/CG 偶发 `net::ERR_ABORTED`，不影响开局与对白推进。
