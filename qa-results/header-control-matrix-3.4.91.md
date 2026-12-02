# v3.4.91 缓存头控制矩阵

- 资产 commit：`7ad3d5d`（v3.4.90 最终资产）
- 目的：逐项测试查询参数/端点能否改变响应头；不能改变的一律列平台限制。

| 组 | 变体 | 最终状态 | cache-control | CSP | immutable | XCTO | Referrer-Policy |
|---|---|---:|---|---|---|---|---|
| jsDelivr HTML | jsd-html-base | 200 | `max-age=300` | 有 | 无 | 有 | `—` |
| jsDelivr HTML | jsd-html-v=3.4.91 | 200 | `max-age=300` | 有 | 无 | 有 | `—` |
| jsDelivr HTML | jsd-html-immutable 裸参数 | 200 | `max-age=300` | 有 | 无 | 有 | `—` |
| jsDelivr HTML | jsd-html-immutable=1 | 200 | `max-age=300` | 有 | 无 | 有 | `—` |
| jsDelivr HTML | jsd-html-cache-control=no-cache | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr HTML | jsd-html-headers=csp | 200 | `max-age=300` | 有 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-base | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-v=3.4.91 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-immutable 裸参数 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-immutable=1 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-cache-control=immutable | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-headers=immutable | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr JS | jsd-js-no-cache=1 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr CSS | jsd-css-base | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr CSS | jsd-css-v=3.4.91 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr CSS | jsd-css-immutable 裸参数 | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr CSS | jsd-css-cache-control=immutable | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| jsDelivr 端点 | jsd-combine-js | 200 | `public, max-age=604800, s-maxage=43200` | 无 | 无 | 有 | `—` |
| Pages HTML | pages-html | 200 | `max-age=600` | 无 | 无 | 无 | `—` |
| Pages _headers 文件 | pages-headers-file | 200 | `max-age=600` | 无 | 无 | 无 | `—` |
| Pages JS | pages-js | 404 | `—` | 有 | 无 | 无 | `—` |
| Pages CSS | pages-css | 404 | `—` | 有 | 无 | 无 | `—` |

> 说明：HTML 的 301→raw.githubusercontent.com 会带一段沙箱 CSP，但那是跳转目标的头，不是 jsDelivr 可配置的 HTML 响应头；直接 200 的 jsDelivr HTML 没有 CSP。查询参数既不能注入 CSP，也不能注入 no-cache。
