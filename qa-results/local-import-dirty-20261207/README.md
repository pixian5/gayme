# 本地备份导入标脏验收（v3.5.48）

## 结论

本地备份通过设置页真实文件选择导入后，账号模块会立即：

- `AccountUI.state.dirty = true`
- 写入 `localStorage["gayme_cloud_dirty"] = "1"`
- `dirtyGen` 前进
- 账号面板显示「待同步 / 本机存档有变化，尚未上传」
- 提示「备份已导入，待上传到云端」

同一用例继续换第二设备从云端恢复，恢复后 `dirty=false`，没有把云恢复误标成本地改动。

## 复现命令

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_QA_SHOT_DIR=/home/user/gayme-v3470/qa-results/local-import-dirty-20261207 \
npm run test:account:e2e
```

`run.txt` 是本次 TAP 输出，`01-local-import-dirty.png` 是导入后重新打开账号面板的截图。

## 文件

- `result.json`：结构化结果（版本、指纹、断言、测试）
- `run.txt`：e2e 运行输出（1/1 PASS）
- `deploy.txt`：线上部署核对（`/VERSION=3.5.48`、`/api/health` 的 `version=3.5.48`、`database=ok`）
- `01-local-import-dirty.png`：账号面板「待同步」与导入提示

## 线上

2026-12-07 18:12 CST 主站已由盒子 cron 自动部署到 `3.5.48`；`/VERSION=3.5.48`，`/api/health` 返回 `ok=true`、`version=3.5.48`、`database=ok`，且线上 `js/account.js` 已包含 `detail?.imported` 与「备份已导入，待上传到云端」。本轮尚未用线上真实临时账号重跑完整导入流程，只有本地同代码 1/1。

## 边界

- 本轮是本地同代码 + 临时 SQLite + Chromium，不是线上主站证据。
- 自动同步默认关闭；导入事件会调用 `scheduleAutoUpload()`。开启自动同步时，导入内容会进入自动上传候选，并可能在退避窗口后自动上传。
- 云端恢复路径仍由 `AccountUI.state.suppressSync` 跳过标脏，成功后 `clearDirty()`。
