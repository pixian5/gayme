# 429 退避头（v3.5.62，2026-12-08 05:54 CST）

只改账号服务 429 响应：在 JSON `retryAfter` 之外补标准 HTTP `Retry-After`（秒）。未改玩法、限流阈值或存储。

## 结论

- 本地第 6 次错误密码：`429 locked_out`、`Retry-After: 900`、JSON `retryAfter=900`。
- 线上第 6 次错误密码：`429 locked_out`、`Retry-After: 899`、JSON `retryAfter=899`。
- 非 429 不加该头；两个 429 用例都断言响应头与 JSON 同值。

## 回归

| 命令 | 结果 |
|---|---:|
| `npm run test:account` | **36 / 0** |
| `npm test` | **91 / 0** |
| `npm run test:syntax` | **1 / 0** |
| `npm run test:account:e2e` | **1 / 0** |
| `npm run test:cloud` | **7 / 0** |
| `npm run test:cloud:large` | **1 / 0** |

## 部署

`1dd32db` 已推送 GitHub/GitCode；05:57 CST 盒内 cron 部署，`DEPLOY SUMMARY | version 3.5.62 | selfcheck OK | elapsed 22s | result OK`，`SELFCHECK 5/5`；线上 `/VERSION=3.5.62`、health `3.5.62/database ok`、首页 200。

## 文件

- `header-smoke.txt`：本地 5 次错误密码后第 6 次响应头与响应体。
- `online.txt`：线上同样路径，含 `VALIDATION=ONLINE_HEADER_MATCH`。
- `account.txt` / `npm-test.txt` / `syntax.txt` / `account-e2e.txt` / `cloud.txt` / `cloud-large.txt`：回归原始输出。
- `deploy.txt`：盒内部署摘要。
- `result.json`：机器可读结论。
