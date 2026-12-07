# 本地备份导入标脏 + 多标签验收（v3.5.49）

## 结论

本地备份通过设置页真实文件选择导入后，账号模块会立即：

- `AccountUI.state.dirty = true`
- 写入 `localStorage["gayme_cloud_dirty"] = "1"`
- `dirtyGen` 前进
- 账号面板显示「待同步 / 本机存档有变化，尚未上传」
- 提示「备份已导入，待上传到云端」

第二个标签共享同一份 localStorage，但收不到 `sakura:saved` 内存事件；它现在通过 `storage` 事件补上 `dirty=true`、`dirtyGen` 前进，并显示「待同步 / 本机存档有变化，尚未上传」，提示「本机存档已变化，待上传到云端」。

同一用例继续换第二设备从云端恢复，恢复后 `dirty=false`，没有把云恢复误标成本地改动。

## 复现命令

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_QA_SHOT_DIR=/home/user/gayme-v3470/qa-results/local-import-dirty-20261207 \
npm run test:account:e2e
```

`run.txt` 是本次 TAP 输出；`01-local-import-dirty.png` 是导入标签重新打开账号面板的截图；`02-multitab-import-dirty.png` 是第二标签收到 storage 事件后的截图。

## 文件

- `result.json`：结构化结果（版本、指纹、断言、测试）
- `run.txt`：e2e 运行输出（1/1 PASS）
- `deploy.txt`：v3.5.49 线上部署核对（18:24 CST 已部署；线上 `account.js` 含 storage 监听）
- `01-local-import-dirty.png`：导入标签的账号面板「待同步」
- `02-multitab-import-dirty.png`：第二标签的账号面板「待同步」

## 线上

2026-12-07 18:12 CST 主站由盒子 cron 自动部署到 `3.5.48`；18:24 CST 自动部署到 `3.5.49`，`/VERSION=3.5.49`，`/api/health` 返回 `ok=true`、`version=3.5.49`、`database=ok`，线上 `js/account.js` 已包含 `window.addEventListener("storage"` 与多标签提示文案。线上真实临时账号的多标签流程仍未重跑，功能证据为本地同代码 e2e。

## 边界

- 本轮是本地同代码 + 临时 SQLite + Chromium，不是线上主站证据。
- 接收 `storage` 事件的标签只同步状态，不重复 `scheduleAutoUpload()`；导入标签已经排过一次，两个标签都排会造成并发 PUT，一个成功、另一个 409。
- 因此如果导入标签在 5 秒 debounce 内立刻关闭，第二标签不会自动补传；下次普通存档、手动上传或刷新仍会重新发现 `dirty`。
- 自动同步默认关闭；导入标签的 `sakura:saved` 会调用 `scheduleAutoUpload()`，开启自动同步时进入自动上传候选。
- 云端恢复路径仍由 `AccountUI.state.suppressSync` 跳过标脏，成功后 `clearDirty()`。
