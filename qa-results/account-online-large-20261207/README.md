# 线上正式账号 9 槽 6 MiB 大包闭环（v3.5.44）

- 运行时间：2026-12-07 13:26 CST
- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`
- 视口：390×844，Chromium 1169
- 结果：**4/4 PASS**；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`；临时账号已注销，注销后 `/api/saves=401`

## 覆盖

1. 主站版本 `3.5.44`，`/api/health` 为 `version=3.5.44/database=ok`。
2. 真实生产临时账号上传 **9 槽 × 200 条历史 = 1800 条**、精确 **6291456 bytes（6.00 MiB）**：
   耗时 **2645ms**，云端 `rev1`，`bytes=6291456`，`progress.slots=9`，`GET /api/saves/data` 读回 9 槽、每槽 200 条，`sha256=950d29…488d`。
3. 再构造 **6291457 bytes（6 MiB+1）** 上传：服务端 **PUT 413**，提示「存档超过云端大小上限，无法上传」，提示位于首屏 `y=497-534/844`；云端仍为 `rev1/6291456 bytes`，未被覆盖。
4. 注销临时账号：确认弹窗 1 次，显示「账号已注销」，云端删除，`/api/saves` 返回 401。

## 证据

- `01-9slot-6mib-upload.png`：6 MiB 上传成功，云端版本 rev1、大小 6.00 MB、本机 9/9。
- `02-6mib-plus1-rejected.png`：6 MiB+1 被拒（PUT 413），提示在云存档按钮下方首屏可见。
- `03-account-deleted.png`：临时账号注销成功，本机存档仍保留。
- `result.json`：4 个用例、PUT 状态序列 `[200,413]`、字节、revision、sha256、历史条数、提示位置、错误计数。
- `console.txt`：页面错误、控制台错误、HTTP 错误、确认弹窗与 PUT 状态序列。
- `npm-test.txt`：`npm test` 87/87；仅作无代码副作用回归，不是大包用例本身。
- `run.txt`：完整运行输出。
- `run.mjs`：可复跑脚本。

## 复跑

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/account-online-large-20261207/run.mjs
```

脚本会新建一次性生产账号并在结束时注销；若中断，需按 `result.json` 中的临时用户名人工清理。

## 边界

- 6 MiB 包在页面内构造后替换 `Saves.exportData` 上传，**不写入 localStorage**；本证据只证明线上协议、服务端上限、云端读回与提示，不代表真实 9 槽本机容量。
- 未覆盖第二设备恢复 6 MiB（本机 localStorage 可能装不下）、6 MiB 上传超时/长断网。
