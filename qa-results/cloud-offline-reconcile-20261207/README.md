# 6 MiB 云存档长断网自动核对（v3.5.46）

## 结论

- **9/9 PASS，连续 2 次**；`pageErrors=0`、`consoleErrors=0`、`unexpectedHttp=0`。
- 长断网后重试**不再直接撞 409**：客户端记住待核对上传的 sha256，恢复网络后先拉 `GET /api/saves`，一致则按成功收尾；不重复 PUT，不推进 revision。
- 6 MiB 包仍能安全失败：断网上传 rev 不动、本机 9 槽不丢；第二设备断网恢复旧档不变，联网后恢复 9 槽。
- 本轮为本地同代码证据：`server/index.mjs` + 临时 SQLite + Chromium 1169；主站仍在 Instabox `machine_cooldown`，不是线上证据。

## 运行

```bash
node qa-results/cloud-offline-reconcile-20261207/run.mjs
```

## 用例

| # | 用例 | 结果 |
|---|---|---|
| 1 | 前置小存档 rev1 | PASS |
| 2 | 构造精确 6 MiB 高熵包（9 槽 × 200 条 = 1800 条） | PASS |
| 3 | 6 MiB 断网上传：提示网络失败、rev1、本机 9 槽 | PASS |
| 4 | 恢复网络重试：rev1→2、6,291,456 B、sha256 一致 | PASS |
| 5 | 服务端已提交但响应拖过 5s 测试超时：GET + sha256 核对成功，rev3 | PASS |
| 6 | 长断网：服务端已 rev4、客户端提示未确认；恢复后重试先比对 sha256，rev 保持 4、未再 PUT、无冲突 | PASS |
| 7 | 第二设备断网恢复失败：本机 2 个旧槽不变 | PASS |
| 8 | 联网恢复 6 MiB：2 槽→9 槽 | PASS |
| 9 | 临时账号注销：`/api/saves=401`、`deleted=true` | PASS |

## 两次关键数字

| 运行 | payload sha256 | 超时核对 | 长断网核对 | 结果 |
|---|---|---|---|---|
| run1 | `9a971a56d69e…` | 5,713ms，rev3，sha `ee18390352f2…` | 5,406ms，rev4，不重复 PUT | 9/9 |
| run2 | `bf544b31e865…` | 5,636ms，rev3，sha `e20dabed0359…` | 5,474ms，rev4，不重复 PUT | 9/9 |

## 文件

- `run.mjs`：验收脚本；`TIMEOUT_MS=5000`，精确 `6291456 B`。
- `result.json`：第 2 次运行结果；`result-run1.json`、`result-run2.json`：两次快照。
- `run.txt`、`run-2.txt`：两次完整输出。
- `01-offline-upload-6mib.png`：6 MiB 断网上传失败。
- `02-online-retry-6mib.png`：恢复网络重试成功。
- `03-timeout-reconcile-6mib.png`：响应丢失超时后哈希核对成功。
- `04-long-offline-uncertain.png`：长断网后待核对状态。
- `05-long-offline-reconcile.png`：恢复后自动比对成功，rev 不重复。
- `06-offline-restore-6mib.png`：第二设备断网恢复旧档不变。
- `07-online-restore-6mib.png`：联网恢复 9 槽。
- `08-account-deleted.png`：临时账号注销。

## 边界

- CDP/route 模拟断网，不是真机运营商网络。
- 测试超时为 5s（产品默认 30s）；只验证状态机，不替代 30s 真机实测。
- 只覆盖同一页面内的长断网；刷新/换页会丢失内存中的待核对状态，下一次上传仍按 409 冲突处理（数据安全，不静默覆盖）。
- 主站冷却至 `2026-12-07T08:46:38Z`（16:46 CST），本轮未重新部署。
