# fallback 3.5.40 本地冒烟与发布验证

- 本地镜像：`dist/mirror-c/`，按 `/fallback/` 子路径由 Node 静态服务器提供。
- 线上 fallback：`https://pixian5.github.io/gayme/fallback/`，`gh-pages` 提交 `6888dea`。

## 本地冒烟

```bash
cd /home/user/gayme-v3470
node qa-results/fallback-3.5.40-20261207/local-smoke.mjs
```

结果：`smoke.json`；标题 `樱时信笺 · Sakura Letters`、`meta gayme-version=3.5.40`、页面 `v3.5.40 · Demo`；开局并推进到第二句；`pageErrors=[]`、`consoleErrors=[]`、`failedRequests=[]`。截图 `local-title.png`、`local-play.png`。

## 发布验证

```bash
bash tools/verify-fallback.sh --wait 12
```

结果：`verify-fallback.txt`，`PASS 5/5`（base 指纹 / VERSION / sw.js 302+409+cache / js / image）。

## 说明

- 首次验证脚本仍硬编码 3.5.39，出现 `2/5 FAIL`；修复脚本后通过，不是 Pages 发布失败。
- `run.log` 等日志被 `.gitignore` 的 `*.log` 忽略，未入库。
