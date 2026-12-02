# 缓存头与安全头检查 3.4.91

- 主站：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech
- jsDelivr commit：`e061199`
- 可控头：6/6 通过；平台限制：7 项（缺失 7）
- 结论：pass

## 可控头（缺失 fail）

| 源 | 资源 | 状态 | 头 | 实际值 | 结果 |
|---|---|---:|---|---|---|
| self | / | 200 | cache-control | no-store | present |
| self | / | 200 | content-security-policy | frame-ancestors 'self' | present |
| self | / | 200 | strict-transport-security | max-age=31536000; includeSubDomains | present |
| self | / | 200 | x-content-type-options | nosniff | present |
| self | / | 200 | referrer-policy | strict-origin-when-cross-origin | present |
| Pages | _headers | 200 | 文件内容 | 关键声明齐全 | present |

## 平台限制（缺失只 warn）

| 源 | 资源 | 状态 | 头 | 实际值 | 结果 |
|---|---|---:|---|---|---|
| jsDelivr | index.html | 301 | cache-control | public, max-age=604800 | missing |
| jsDelivr | index.html | 301 | content-security-policy | （缺失） | missing |
| jsDelivr | app.chunk0.js | 200 | cache-control | public, max-age=604800, s-maxage=43200 | missing |
| jsDelivr | style.css | 200 | cache-control | public, max-age=604800, s-maxage=43200 | missing |
| Pages | index.html | 200 | cache-control | max-age=600 | missing |
| Pages | index.html | 200 | content-security-policy | （缺失） | missing |
| Pages | index.html | 200 | x-content-type-options | （缺失） | missing |

> Pages `_headers` 声明文件：可取到且包含关键声明（200）。
> GitHub Pages 不读取 `_headers`；文件可取到不等于响应头生效，不能把平台限制写成已修复。
