# SW 409 / 主站硬断 302 验证（2026-12-07 03:37 CST）

对象：v3.5.39 本地主站 + 线上 GitHub Pages fallback。

运行：

```bash
cd /home/user/gayme-v3470
node qa-results/sw-302-409-20261207/sw-302-409.mjs
```

结果 `result.json` 关键字段：

- `cooldown409.status=503`、`fromServiceWorker=true`、`autoRedirectedToFallback=false`；页面有“重新打开”“打开备用页”。
- `hardDown.navResponses`：本地 `/` 返回 `302`（`fromServiceWorker=true`，`Location=https://pixian5.github.io/gayme/fallback/`），随后 fallback `200`（`fromServiceWorker=false`）；`fallback302=true`、`redirectCount=1`。
- 409 手动 fallback 与硬断 302 fallback：`started=true`、`advanced=true`。
- `pageErrors=[]`；控制台只有预期的 503 和本地测试服务器 favicon 404；无头环境 BGM 偶发 `ERR_ABORTED`。

截图：

- `409-cooldown.png`：409 的 503 冷却页。
- `409-fallback-play.png`：点“打开备用页”后 fallback 开局。
- `harddown-302.png`：硬断 302 后落到 fallback 的标题页。
- `harddown-fallback-play.png`：硬断后 fallback 开局。

边界：主站是本地 Node 静态服务器，fallback 是真实线上页；未触发真实 InstaBox 409，未做整局通关/存档/音频实测。
