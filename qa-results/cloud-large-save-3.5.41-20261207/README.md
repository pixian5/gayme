# 云存档超大与请求体上限测试（v3.5.41）

- 时间：2026-12-07 09:45 CST
- 结论：`LARGE SAVE | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | uiBodyText true | health 200 | localQuota false | recovery rev3 | pageErrors 0`
- 测试：`npm run test:cloud:large`（`tests/browser/cloud-large-save.e2e.mjs`）
- 结果：`tests 1 / pass 1 / fail 0`，`duration_ms 16773.337722`
- 原则：真实 Node 账号服务 + 临时 SQLite + Chromium；不创建线上账号、不写线上云存档。

## 本轮改动

- `js/account.js` 的 `ERR_TEXT` 新增 `request_too_large: "上传内容过大，无法上传"`。
- `tests/browser/cloud-large-save.e2e.mjs` 新增“9 MiB 请求体走真实上传按钮”的 UI 断言：必须显示“上传内容过大”，不能回落成“账号服务连接失败”。
- 版本升 `3.5.41`，构建指纹 `3.5.41-a68351fe`。

## 覆盖链路

1. 9 槽写入后注册临时账号，先上传一份小存档，云端 `rev1`。
2. 在页面内构造 **9 槽 × 200 条长历史**（1800 条）的导出包，精确调到 **6 MiB**；上传成功，云端 `rev2`，`bytes=6291456`，进度仍为 9 槽。
3. 构造 **6 MiB + 1 字节**：服务端返回 `413 saves_too_large`；存档面板显示“存档超过云端大小上限，无法上传”；云端仍为 `rev2`、字节数不变。
4. 构造 **9 MiB** 的请求体（`bodyBytes=9437224`）直接 `fetch`：服务端返回 `413 request_too_large`；`/api/health` 仍为 `200`，`database=ok`；云端仍为 `rev2`。
5. 同一个 9 MiB 包再走真实“上传到云端”按钮：服务端再次返回 `413`，面板显示“上传内容过大，无法上传”；云端仍为 `rev2`。
6. 模拟本机 `localStorage.setItem` 抛 `QuotaExceededError`：`Saves.save` 返回 `false`，失败后本机仍保留 9 槽。
7. 恢复小存档再上传：云端 `rev3`，证明超限拒绝没有把账号或数据库写坏。
8. 页面错误 `pageErrors=0`；请求状态顺序为 `200 / 200 / 413 / 413 / 413 / 200`。

## 证据文件

- `test-cloud-large.txt`：TAP 原始输出，含 `LARGE_SAVE_RESULT` 行与 `uiBodyText:true`。
- `result.json`：机器可读摘要。
- `README.md`：本说明。

## 边界

- 6 MiB 与 9 MiB 的 9 槽长历史包是在页面内构造后替换 `Saves.exportData` 上传，**不写入 localStorage**；这是为了绕开浏览器本机配额，专门验证云端协议与服务端上限，不代表“本机真能存下 6 MiB”。
- 本机配额只验证了 `Saves.save` 在 `QuotaExceededError` 下返回 `false` 且回滚，不等同于真实 5–10MB 浏览器配额的精确边界。
- 未覆盖：线上正式账号闭环、真实弱网/断网、上传中断重试、跨设备并发冲突、历史版本多版本回滚、云端加密与隐私审计。
