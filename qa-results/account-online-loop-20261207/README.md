# 线上正式账号闭环（v3.5.43）

- 时间：2026-12-07 13:01-13:02 CST
- 环境：主站真实账号服务 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`，真实 SQLite；不是临时库
- 视口：390×844，DPR 2，Chromium 1169 headless
- 临时账号：`loop19695430`（结束后已注销，云端数据已删）
- 结果：**5/5 PASS**；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`、`deleted=true`

## 用例

| # | 用例 | 结果 | 关键证据 |
|---|---|---|---|
| 1 | 主站健康与版本 | PASS | `/VERSION=3.5.43`、`/api/health version=3.5.43`、`database=ok` |
| 2 | 真实账号首次上传 | PASS | rev1；云端 1 槽；本机 1 槽 |
| 3 | 断网后上传失败、提示首屏可见 | PASS | 提示“账号服务连接失败，本地存档不受影响”；rev 保持 1；本机槽 `prologue_19` 保留；提示 `y=524-561 / 视口 844`，无需滚动 |
| 4 | 恢复网络后重试 | PASS | rev2；云端与本机均为 1 槽 `prologue_19` |
| 5 | 注销临时账号并清云端 | PASS | 删除后 `/api/saves/data=401`；注销后再次登录返回 `401 invalid_credentials` |

## 截图与原始输出

- `01-register-upload-success.png`：真实账号首次上传成功、rev1
- `02-offline-upload-failed.png`：断网上传失败，提示在云存档按钮下方、首屏内
- `03-retry-upload-success.png`：恢复网络重试成功、rev2，提示同样在首屏
- `04-account-deleted.png`：注销成功，“账号已注销，本机存档仍保留”
- `result.json`：5 项结果与位置坐标
- `run.txt`、`console.txt`：原始运行输出
- `deleted-login-check.txt`：注销后账号无法登录的 401 复核

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/account-online-loop-20261207/run.mjs
```

脚本会新建一次性账号，结束时自动注销；如果中途异常，`finally` 会尽力恢复网络并注销临时账号。不要把它指向已有账号或正式用户库跑压力。

## 边界

- 断网用 CDP `Network.emulateNetworkConditions` 模拟，不是真机运营商断网。
- 只跑 1 个存档槽、小包；不代表 9 槽/6 MiB 大包/真机。
- 平台边缘/账号服务真实状态会随时间变化；本文件是 13:02 CST 的快照。
