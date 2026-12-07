# v3.5.57 标签崩溃后的 localStorage 租约专项

- 结论：**本地 11/11 PASS**，`errors=[]`，临时账号已注销（DELETE 200）。
- 场景：A 标签拿到 localStorage 租约、PUT 已在路由层被扣住时，用 CDP `Page.crash` 真实崩溃渲染进程；B 标签在同一浏览器上下文打开，验证租约是否残留、立即上传是否超时、120s TTL 到期后能否接管。
- 线上：**未跑**。2026-12-08 01:56 CST 主站仍是 `409 machine_cooldown`，平台提示 02:53:27 CST 后可唤醒；本结果只代表本地同代码 v3.5.57。

## 方法

- PUT 在 Playwright 路由层被扣住，不发给服务端；崩溃后主动 `abort`，所以服务端不会收到半途请求，云端 revision 保持 1。
- A、B 都禁用 `navigator.locks`，强制走 localStorage 租约；自动同步关闭。
- A 的本地存档在崩溃前已标脏，B 打开后应看到 `dirty=true`。
- B 立即手动上传使用默认 `uploadTimeoutMs=30000`，锁等待上限为 `max(15000, 30000+15000)=45000ms`；这小于 120s 的租约 TTL。
- B 第二次上传在租约 `expires` 到期后发起。

## 结果

| 用例 | 结果 | 关键观察 |
|---|---|---|
| `health` | PASS | `version=3.5.57 / database=ok` |
| `register` | PASS | 临时账号 `lc66281410` |
| `baseline` | PASS | rev1 |
| `crash-lease-acquired` | PASS | A 已发 PUT（路由扣住 `puts=1 / held=1`）；租约 owner `357bbe21`；`ttlLeft=119,914ms` |
| `crash-event` | PASS | CDP `Page.crash` 触发 `crashed=true` |
| `crash-lease-survives` | PASS | B 读到同一 owner、同一 `expires`；`dirty=true`；崩溃未执行 finally 释放租约 |
| `crash-immediate-timeout` | PASS | B 立即上传等待 **45,146ms** 后提示「另一个标签正在上传」；`PUT=0`；租约仍归崩溃标签 |
| `crash-no-heartbeat` | PASS | 再等 **70,786ms** 到 TTL；owner 与 `expires` 均未变，确认崩溃标签不会续租 |
| `crash-takeover` | PASS | TTL 到期后 B 重试 **413ms** 成功接管；`PUT=1`；租约删除；rev1→rev2 |
| `page-errors` | PASS | pageerror / console error 0 |
| `cleanup-delete` | PASS | HTTP 200 |

## 结论与边界

- **租约没有在崩溃时泄漏成永久锁**：TTL 到期后新标签能接管，云端只多一个 revision，没有重复 PUT。
- **崩溃后立即手动上传会失败一次**：默认锁等待上限 45s，小于 120s TTL，所以 B 在 45s 时放弃；用户需要再等约 70s 后重试。自动同步若开启，会按 3s 间隔重试，理论上可在 TTL 到期后自动接管，但本轮未跑自动路径。
- **崩溃标签不会续租**：`expires` 在崩溃后保持不变；只有存活标签的 40s 心跳才会续租。
- **这是渲染进程崩溃**：CDP `Page.crash` 崩溃的是标签 renderer，不是整个浏览器进程；localStorage 仍由浏览器进程保存，符合“单标签崩溃”场景。整机断电/浏览器强杀未覆盖。
- 未覆盖：自动同步重试接管、连续多次崩溃、Safari/iOS、private mode、账号隔离。

## 复现

```sh
cd /home/user/gayme-v3470
mkdir -p /tmp/gayme-lease-crash-20261208
GAYME_ACCOUNT_PORT=19406 \
GAYME_DB_PATH=/tmp/gayme-lease-crash-20261208/test.db \
GAYME_LOG_LEVEL=warn \
node server/index.mjs > /tmp/gayme-lease-crash-20261208/server.log 2>&1 &

BASE=http://127.0.0.1:19406 \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_OUT=$PWD/qa-results/account-lease-crash-20261208 \
node qa-results/account-lease-crash-20261208/run.mjs
```

完整输出见 `run.txt`，结构化结果见 `result.json`。
