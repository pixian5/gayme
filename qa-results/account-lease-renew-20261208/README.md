# v3.5.57 localStorage 租约续租（heartbeat）专项

- 结论：**本地 9/9 PASS**，`errors=[]`，临时账号已注销（DELETE 200）。
- 验证目标：把上传拉长到超过 40s 心跳间隔，确认租约 `expires` 被续到新的 `now+120s`，而不是只靠初始 120s TTL 硬撑；任务结束后心跳停止、租约释放。
- 线上：**未跑**。2026-12-08 01:42 CST 主站仍是 `409 machine_cooldown`，平台提示 02:53:27 CST 后可唤醒；本结果只代表本地同代码 v3.5.57。

## 关键前提

产品默认 `tune.uploadTimeoutMs=30000`，小于 40s 心跳间隔，因此**默认 30s 上传超时下心跳永远不会触发**。本测试通过：

- `AccountUI._tune({ uploadTimeoutMs: 60000 })` 把 PUT 超时放宽到 60s；
- `ctx.route("**/api/saves")` 把 PUT 延迟 46s；

制造出 40s 心跳可触发的边界窗口。这是故障注入/边界验证，不是默认产品路径；不能据此声称默认 30s 上传会续租。

## 结果

| 用例 | 结果 | 关键观察 |
|---|---|---|
| `health` | PASS | `version=3.5.57 / database=ok` |
| `register` | PASS | 临时账号 `lr65435944` |
| `baseline` | PASS | rev1 |
| `heartbeat-initial` | PASS | 初始租约 `ttlLeft=119,990ms`，写入 1 次 |
| `heartbeat-renewed` | PASS | 42s 时写入 **2** 次；心跳在 **40,021ms**；`expires` 比初始值增加 **40,021ms**；owner 未变 |
| `heartbeat-finish` | PASS | 总耗时 **46,156ms**；`PUT=1`；rev2；租约删除；完成后 2s 写入数 `2→2`，心跳已停止 |
| `heartbeat-timing` | PASS | 心跳间隔 40,021ms，落在 38–46s 预期窗口 |
| `page-errors` | PASS | pageerror / console error 0 |
| `cleanup-delete` | PASS | HTTP 200 |

心跳的语义是“把 expires 重置为当前时间 + 120s”，所以在 40s 时看到 `expires` 增量约等于 40s，而不是 120s；关键是续期后租约仍然有效，并且 owner 没变。

## 仍未覆盖

- **连续两次心跳**：本轮只跑到 46s，只触发一次 40s 心跳；80s/120s 多轮续租未测。
- **默认 30s 路径**：默认超时小于心跳间隔，正常产品路径根本不会走到心跳；这是设计上的“休眠安全网”，不是当前上传的主要保障。
- **后台标签定时器节流**：本轮 `page.bringToFront()` 保持页面可见；标签切后台后 `setInterval` 可能被浏览器降频，40s 心跳不一定准时。
- **真实崩溃 + TTL**：仍未做“上传中关闭标签、等满 120s、另一标签接管”的真实时序；上一轮 `account-lease-20261208/` 只做了合成过期接管。
- Safari/iOS、private mode、账号隔离仍未覆盖。

## 复现

```sh
cd /home/user/gayme-v3470
mkdir -p /tmp/gayme-lease-renew-20261208
GAYME_ACCOUNT_PORT=19405 \
GAYME_DB_PATH=/tmp/gayme-lease-renew-20261208/test.db \
GAYME_LOG_LEVEL=warn \
node server/index.mjs > /tmp/gayme-lease-renew-20261208/server.log 2>&1 &

BASE=http://127.0.0.1:19405 \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_OUT=$PWD/qa-results/account-lease-renew-20261208 \
node qa-results/account-lease-renew-20261208/run.mjs
```

完整输出见 `run.txt`，结构化结果见 `result.json`。
