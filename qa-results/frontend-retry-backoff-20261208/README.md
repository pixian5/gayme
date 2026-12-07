# 前端按 429 Retry-After 退避（v3.5.63，2026-12-08 06:39 CST）

## 目的

证明浏览器端收到 429 时不再继续打服务器：优先读标准 `Retry-After`，缺失时回退 JSON `error.data.retryAfter`，退避期间禁用提交按钮并显示动态倒计时，自动上传顺延。

## 实现要点

- `js/account.js` 新增 `parseRetryAfter()` / `responseRetryAfter()`：支持纯秒数与 HTTP 日期；标准头优先，JSON 兜底；统一上限 `RETRY_MAX_SECONDS = 900`，完全没有退避信息时保守 60 秒。
- 退避按作用域分开：`login`、`login:<username>`、`register`、`recover`、`account`、`upload`；登录锁定不会连坐注册，上传限流不会误伤改资料。
- 登录/注册/找回按钮、账号操作按钮、上传按钮在对应作用域退避期内 `disabled`；提示每秒刷新，到期自动清空并恢复。
- `setBusy()` 不再因访客表单 `setBusy(true)` 重绘，避免发请求前清空刚输入的用户名/密码；用户名输入变化会重新计算锁定状态。
- `handleAutoFailure()` 读取 `e.retryAfter`，写入 `state.backoffs.upload`，`scheduleAutoUpload()` 把下一次自动上传排到退避结束后；页面隐藏时若仍在退避，放弃本次 keepalive 上传。

## e2e 结果

`CHROME_PATH=/usr/local/bin/chromium npm run test:account:e2e`

```text
FRONTEND_BACKOFF | header=3 | jsonFallback=2 | buttonDisabled=true | countdown=ok | inputsKept=true
# tests 2
# pass 2
# fail 0
# duration_ms 35474.043385
```

第一段：第一次 429 同时给 `Retry-After: 3` 和 JSON `retryAfter: 99`，前端显示“请 3 秒后再试”，证明标准头优先；按钮禁用、用户名/密码未被清空、倒计时递减，到期后按钮恢复、提示清空。
第二段：第二次 429 不带标准头，只给 JSON `retryAfter: 2`，前端仍退避并恢复，证明 JSON 兜底可用。

## 回归

| 命令 | 结果 |
|---|---|
| `npm test` | 91 passed / 0 failed |
| `npm run test:account` | 36 passed / 0 failed |
| `npm run test:syntax` | 1 passed / 0 failed |
| `npm run test:account:e2e` | 2 passed / 0 failed |
| `npm run test:cloud` | 7 passed / 0 failed |
| `npm run test:cloud:large` | 1 passed / 0 failed |

## 部署与线上

- 源码提交 `af45427`，06:37:31 CST 提交；06:38:53 CST 盒内 `result=OK`、`SELFCHECK 5/5`。
- 线上 `/VERSION=3.5.63`，health `3.5.63/database ok`，`js/account.js` 命中 5 处 `RETRY_MAX_SECONDS`。
- 部署日志在 `deploy.txt`；盒内 HEAD 为 `af45427`，见 `box-head.txt`。
- 说明：06:37:44 CST 的线上检查仍为 3.5.62，是提交后 13 秒、cron 尚未跑到的正常窗口；06:38:53 已部署成功。22:39:03 UTC 的 `SKIP` 是部署后的下一轮巡检，没有新提交，属预期。

## 文件

- `result.json`：结构化结论
- `e2e.txt`：前端退避 e2e 原始输出
- `npm-test.txt` / `syntax.txt` / `account.txt` / `cloud.txt`：回归原始输出
- `deploy.txt`：盒内部署日志尾部
- `online-version.txt` / `online-health.json` / `online-account-markers.txt`：线上版本、健康与前端标记
- `box-head.txt`：盒内部署仓库 HEAD
