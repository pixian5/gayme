# 备用站 3.5.41 发布与冒烟（2026-12-07 10:09 CST）

- 结论：`FALLBACK LIVE | gh-pages 6888dea→eb77c60 | files 217 | bytes 22128544 | verify 5/5 | local play y | live play y`
- 版本：`3.5.41`；指纹 `3.5.41-a68351fe`；`CACHE_VERSION=sakura-v3.5.41`
- 地址：https://pixian5.github.io/gayme/fallback/
- 原则：只同步 3.5.41 增量文件；根跳转页、`_headers`、`.nojekyll`、`ab-3.4.84/` 未动。

## 改动

`gh-pages/fallback/` 只改 7 个文件：

- `VERSION`
- `index.html`
- `sw.js`
- `js/account.js`
- `js/engine.js`
- `js/engine.bundle.js`
- `js/build-manifest.json`

镜像 217 文件 / 22,128,544 bytes；`index.html` 33 个本地引用 0 缺失；`sw.js` 25 个本地 `PRECACHE` 0 缺失；`account.js` 含 `request_too_large: "上传内容过大，无法上传"`。

## 验证

- `tools/verify-fallback.sh --wait 6`：attempt 1 `2/5`、attempt 2 `4/5`（`VERSION` 瞬时 HTTP 000）、attempt 3 `5/5 PASS`；见 `verify-fallback.txt`。
- 本地镜像：标题 `v3.5.41 · Demo`，开局到 `prologue_2`，出现“我，沈屿……”；`pageErrors=[]`、`consoleErrors=[]`、`failedRequests=[]`；见 `smoke.json`、`smoke.txt`、`local-title.png`、`local-play.png`。
- 线上备用站：同样到 `prologue_2`，无页面/控制台错误；见 `live-smoke.txt`、`live/smoke.json`、`live/local-title.png`、`live/local-play.png`。
- 线上只读：`VERSION=3.5.41`、`meta=3.5.41`、指纹 `3.5.41-a68351fe`、`account.js` 新文案、`sw.js` 缓存 `sakura-v3.5.41`。

## 边界

- 未跑完整整局、真结局/后日谈、9 槽存读档、全部音频/CG。
- 备用站账号 API 默认关闭，云存档/登录不作为 fallback 必测前提。
- 真实线上 409 的 SW 302 未复测，需要已接管 SW 的持久化 profile 与下一次冷却窗口。
