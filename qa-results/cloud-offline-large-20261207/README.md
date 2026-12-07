# 6 MiB 云存档断网/长断网验收（v3.5.45）

- 时间：2026-12-07 15:16 CST（连续跑 2 次）
- 环境：本地同代码 `server/index.mjs` + 临时 SQLite + Chromium 1169；390×844、DPR 2；不碰线上库
- 包体：9 槽 × 200 条历史，精确 `6291456 B`；93 个可打印 ASCII 字符随机生成，压缩后仍是高熵
- 测试超时：`AccountUI._tune({ uploadTimeoutMs: 5000 })`；产品默认仍是 30s
- 结果：**10/10 PASS ×2 次**；`pageErrors=0`、`consoleErrors=0`、`unexpectedHttp=0`
- 边界：CDP `Network.emulateNetworkConditions` 模拟断网，不是真机运营商链路；主站仍在 Instabox `machine_cooldown`（至 16:46 CST），本轮不是线上证据

## 用例

| # | 用例 | 结果 | 关键证据 |
|---|---|---|---|
| 1 | 小存档前置 rev1 | PASS | 云端 rev1、9 槽、21,337 B |
| 2 | 构造精确 6 MiB 高熵包 | PASS | 6,291,456 B；9 槽/1800 条；sha256 每次运行不同 |
| 3 | 6 MiB 断网上传 | PASS | 提示“账号服务连接失败，本地存档不受影响” `y=497-534 / 844`；state rev 保持 1；本机仍 9 槽 |
| 4 | 恢复网络重试 | PASS | rev 1→2；`6291456 B`；9 槽；sha256 与上传包一致；本机 9 槽 |
| 5 | 服务端已提交、响应拖过客户端超时 | PASS | 客户端 5.6s 超时后 `GET /api/saves` + sha256 核对成功；rev3；提示“已上传到云端（超时后确认）” `y=497-534 / 844` |
| 6 | 长断网（服务端已 rev4，客户端未确认） | PASS | 提示“上传超时，云端状态未确认；本地存档不受影响”；本机 9 槽；重试得到 409 冲突，rev 仍 4，未静默重复推进 |
| 7 | 冲突后“用本机覆盖云端” | PASS | rev5；`6291456 B`；9 槽；sha256 与 payload 一致 |
| 8 | 第二设备断网恢复 | PASS | 本机 2 槽旧档 `local_keep_1/2` 前后不变；提示“账号服务连接失败，本地存档不受影响” |
| 9 | 联网后恢复 6 MiB | PASS | 本机 2 槽 → 9 槽；节点 `prologue_1…prologue_10`；提示“云端存档已恢复，请点「继续游戏」” |
| 10 | 临时账号注销 | PASS | 注销后 `/api/saves=401`；`deleted=true`；确认弹窗 1 次 |

## 关键结论

- **短断网 / 离线上传安全失败**：请求未到服务端，云端修订号不动，本机 9 槽不丢，提示在首屏内。
- **6 MiB 响应丢失可核对**：服务端已提交但客户端超时，`GET /api/saves` + payload `sha256` 能在 6 MiB 包上正确确认，revision 只前进一次。
- **长断网后不会静默重复推进**：如果服务端已提交、客户端在超时核对时仍断网，恢复网络后直接重试会得到 409 冲突；本机存档保持，需玩家显式选择“用本机覆盖云端”后才 rev5。数据安全，但同一份包不会自动识别为“已经上传成功”——这是可选优化点，不是当前验收失败。
- **第二设备断网恢复不覆盖旧档**：请求失败发生在 `Saves.importData()` 之前，2 个旧槽逐字节保留；联网后恢复 9 槽。

## 文件

- `run.mjs`：验收脚本
- `result.json`：第 2 次运行结果；`result-run1.json` / `result-run2.json`：两次运行快照
- `run.txt`：第 1 次完整输出；`run-2.txt`：第 2 次完整输出
- `01-offline-upload-6mib.png`：6 MiB 断网上传失败，提示首屏可见
- `02-online-retry-6mib.png`：恢复网络重试 rev2
- `03-timeout-reconcile-6mib.png`：超时后哈希核对成功
- `04-long-offline-conflict.png`：长断网后重试进入冲突选择
- `05-offline-restore-6mib.png`：第二设备断网恢复，旧档不变
- `06-online-restore-6mib.png`：联网恢复 9 槽
- `07-account-deleted.png`：临时账号注销

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cloud-offline-large-20261207/run.mjs
```

脚本自动启动随机端口本地账号服务与临时 SQLite，结束后注销临时账号并删除临时库。

## 未覆盖

- 真机 iPhone/Android/微信内置浏览器与真实运营商断网。
- 自动同步（`autoSync`）在 6 MiB 下的长断网退避与恢复策略；本轮用手动上传。
- 30s 产品默认超时；测试用 5s 缩短同一段超时分支。
- 线上复跑；主站冷却结束后可另补。
