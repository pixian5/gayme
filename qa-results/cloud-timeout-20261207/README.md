# 云存档上传超时证据（v3.5.44）

- 时间：2026-12-07 13:16 CST
- 版本：`3.5.44`；构建指纹 `3.5.44-dd67122f`
- 测试：`tests/browser/cloud-timeout.e2e.mjs`（`npm run test:cloud:timeout`）
- 环境：真实 Node 账号服务 + 临时 SQLite + Chromium 1169；390×844；不碰线上库
- 测试用超时：`AccountUI._tune({ uploadTimeoutMs: 1200 })`；产品默认仍为 30s

## 结果

| 用例 | 结果 | 关键数字 |
|---|---|---|
| 服务端已提交、响应丢失 | PASS | 客户端 1274ms 超时；云端 rev2；本机 1 槽；哈希核对后按成功收尾，`conflict=false`；提示 `y=497-534 / 视口 844` |
| 请求未达服务端即超时 | PASS | 客户端 1258ms 超时；云端仍 rev2；本机 1 槽不丢；提示“上传超时，云端状态未确认”，`y=524-561 / 视口 844` |
| 恢复网络后重试 | PASS | rev3；本机 1 槽；PUT 200/200；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0` |

## 文件

- `run.txt`：完整 TAP 输出（含 3 条 `CASE` 数字）
- `result.json`：结构化结果
- `01-timeout-committed.png`：响应丢失后按成功收尾
- `02-timeout-unconfirmed.png`：超时未确认提示在首屏
- `03-timeout-retry-success.png`：恢复网络重试 rev3

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  GAYME_QA_OUT=qa-results/cloud-timeout-20261207 npm run test:cloud:timeout
```

## 边界

- 用 `_tune` 把 30s 缩短到 1.2s，验证的是同一段超时分支；未真的等 30s。
- 拦截发生在浏览器路由层，模拟“服务端已写入但响应丢失”和“请求没到服务端”；不是真机运营商网络。
- 未覆盖 9 槽/6 MiB 大包超时、自动同步超时退避、iPhone/Android 真机。
