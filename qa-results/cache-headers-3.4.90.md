# 缓存头审计 3.4.90

- jsDelivr commit：`7ad3d5d`
- 目标：jsDelivr 与 GitHub Pages；缺头只告警，不阻断发布
- 缺失头：**7** 项；不可达/404 资源：**2** 个（不计入缺失头）

| 源 | 资源 | 状态 | 缺失项 |
|---|---|---:|---|
| jsDelivr | index.html | 200 | HTML no-cache、CSP |
| jsDelivr | app.chunk0.js | 200 | JS/CSS immutable |
| jsDelivr | style.css | 200 | JS/CSS immutable |
| Pages | index.html | 200 | HTML no-cache、CSP、X-Content-Type-Options |
| Pages | app.chunk0.js | 404 | 不可达/404，单列 |
| Pages | style.css | 404 | 不可达/404，单列 |

> 口径：只统计可达资源的适用检查；Pages 的 JS/CSS 若 404，单列 unavailable，不伪造响应头。
