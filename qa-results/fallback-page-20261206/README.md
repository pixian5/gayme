# 409 冷却兜底页证据（2026-12-06）

`FALLBACK PAGE | page-ok y | 409-ux text | url https://pixian5.github.io/gayme/fallback/ | path /home/user/gayme-v3470/fallback/index.html`

## 文件

- `before-platform-409.png`：改前本地 409 模拟，SW 原样透传平台页（标题 `InstaBox 409`，正文 `machine_cooldown`）。
- `after-site-409.png`：改后同一模拟，站点兜底页（标题 `樱时信笺 · 稍后再会`，正文含“服务暂时休息，最多几小时回来。”与预计恢复时间）。
- `static-fallback-live.png`：线上 `https://pixian5.github.io/gayme/fallback/?until=2026-12-06T09:01:00Z`，390×844。
- `fallback-headers.txt`：线上响应头，HTTP/2 200，GitHub Pages。
- `main-status.txt`：验证时主站状态，`code=200`（未处于 409，所以无法直接触发真实平台 409）。
- `live-deploy.txt`：推送后核对，主站 `/VERSION=3.5.35`、线上 `sw.js` 含 `COOLDOWN_PAGE` 与 409 分支、Pages 兜底页 200。

## 复现方式

本地 `fallback-409` 模拟脚本：先用 200 返回 `index.html` 让 SW 安装并接管；随后对 HTML 导航返回 `409` + `Retry-After: 7200` + 平台样式 body；Playwright 390×844 重新加载，读取标题/正文并截图。脚本为临时测试脚本，未入库；产物截图与本文留档。

## 线上静态页

- `curl -I`：200；文档加载只有 1 个网络请求（文档本身），无 API/字体/图片子请求。
- 页面无 `fetch`、`XMLHttpRequest`、外部 `<script>`/`<link>`/`<img>`；`?until` 由本地 JS 解析。
- `noindex`，不参与搜索收录。

## 结论边界

- SW 只覆盖已安装/已激活的复访用户；首访仍会看到平台 409，平台若空白则首访仍可能空白。
- 静态页依赖 GitHub Pages 可达；页面本身无接口依赖。
- 真实线上 409 未复现；本轮为等价本地模拟。主站当前 200。
