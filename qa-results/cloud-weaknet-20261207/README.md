# 云存档弱网/断网冒烟（v3.5.43）

- 时间：2026-12-07 12:52 CST（v3.5.43 提示上移后复跑）
- 环境：本机 Node 账号服务 + 临时 SQLite + Chromium 1169（headless，390×844，DPR 2）
- 弱网参数：CDP `Network.emulateNetworkConditions`，延迟 600ms、下行 100kbps、上行 24kbps；上传包约 5.8KB
- 结论：**4/4 PASS**；`pageErrors=0`、`consoleErrors=0`、`responseErrors=0`
- 边界：单槽，不是 9 槽/6 MiB 大包；不是线上正式账号；不是 iPhone/Android 真机

## 用例

| # | 用例 | 结果 | 关键证据 |
|---|---|---|---|
| 1 | 正常网络首次上传 | PASS | 云端 rev1；云端 1 槽；本机 1 槽 |
| 2 | 弱网手动上传 | PASS | rev2；耗时 2596ms；云端/本机均 1 槽 |
| 3 | 离线上传失败 | PASS | 面板显示“账号服务连接失败，本地存档不受影响”；提示 y=524-561 / 视口 844，首屏无需滚动；rev 保持 2；本机槽位 `prologue_19` 保留 |
| 4 | 恢复网络后重试 | PASS | rev3；云端与本机均为 1 槽 `prologue_19` |

## 截图

- `01-slow-upload.png`：弱网上传成功，“已上传到云端”紧贴云存档按钮，首屏可见
- `02-offline-upload-failed.png`：离线失败提示“账号服务连接失败，本地存档不受影响”，位于云存档按钮下方、首屏内
- `03-retry-upload-success.png`：恢复网络重试成功，提示同样在首屏

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cloud-weaknet-20261207/run.mjs
```

脚本会启动随机端口的本地账号服务与临时 SQLite，结束后删除临时库；不写线上库。

## v3.5.43 位置回归

- 旧版 `80b4095` 在 390×844 下提示 rect.y=1639.78、高 37，远在首屏外；`tests/browser/account.e2e.mjs` 的手机视口断言会直接失败。
- v3.5.43 同一断言通过：提示 rect.y=524-561，完整落在 844 视口内。
- 旧失败输出：`qa-results/account-message-move-20261207/old-position-fail.txt`；新版通过输出：`new-position-pass.txt`。

## 未覆盖

- 30 秒上传超时/长时间卡住后的自动重试；本轮离线路径是立即失败。
- 自动同步（`autoSync`）在弱网/断网下的退避与下一次存档变化重试。
- 9 槽、6 MiB 大包、页面转后台 `keepalive`、跨设备并发冲突。
- 线上正式账号注册→上传→第二设备恢复→注销闭环。
