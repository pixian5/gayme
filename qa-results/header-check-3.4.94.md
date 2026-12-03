# 缓存头与安全头检查 3.4.94

- 主站：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech
- jsDelivr commit：`0acb3f1`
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
| jsDelivr | index.html | 200 | cache-control | public, max-age=604800, s-maxage=43200 | missing |
| jsDelivr | index.html | 200 | content-security-policy | （缺失） | missing |
| jsDelivr | app.chunk0.js | 200 | cache-control | public, max-age=604800, s-maxage=43200 | missing |
| jsDelivr | style.css | 200 | cache-control | public, max-age=604800, s-maxage=43200 | missing |
| Pages | index.html | 200 | cache-control | max-age=600 | missing |
| Pages | index.html | 200 | content-security-policy | （缺失） | missing |
| Pages | index.html | 200 | x-content-type-options | （缺失） | missing |

## SRI（外链 JS/CSS，缺失/哈希不符 fail）

- 覆盖：4/4；缺 integrity：0；哈希不符：0；问题：0
- integrity.json：integrity.json

| 文件 | 标签数 | sha384 | 结果 |
|---|---:|---|---|
| js/app.chunk0.js | 2 | `sha384-lEdzzqtTxz7VJqlPxLXH0lxkhik8iogK9uyB1j/d3R2wGI7O+bz1x3Op5VgFvhhf` | ok |
| js/app.chunk1.js | 2 | `sha384-0ARlhJvPu/X6uraiPITbOlkBQQCuzLKMXYPyimO1ttq1L2i14LevT6oy80tR3OU7` | ok |
| js/app.chunk2.js | 2 | `sha384-pYuWcVCOv7XgzDoQnMwGnQzPQYMzlGN9hDrWf7kVinbKuUdZyQ1BpQekZGvTSREo` | ok |
| js/vendor.bundle.js | 2 | `sha384-Ilt5Pn5QgF2aiJ3F0xbQzc1rws6rHTmgGEqstkNPOte1A86X+iWkbRrfZVkzwfiw` | ok |

## CSP（meta 缺指令 fail）

- 指令数：12；要求六条：default-src / script-src / style-src / img-src / connect-src / font-src
- 缺失：无；过宽来源：无
- frame-ancestors 写进 meta 不生效；只能由 nginx 响应头承担（meta 中未写）。

> Pages `_headers` 声明文件：可取到且包含关键声明（200）。
> GitHub Pages 不读取 `_headers`；文件可取到不等于响应头生效，不能把平台限制写成已修复。
