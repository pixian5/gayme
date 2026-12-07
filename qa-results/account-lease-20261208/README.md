# v3.5.57 localStorage 租约锁专项验收

- 结论：**本地 14/14 PASS**，`errors=[]`，临时账号已注销（DELETE 200）。
- 范围：禁用 `navigator.locks`，强制走 localStorage 租约；覆盖获取/释放、过期接管、未过期等待、等待超时、旧 owner 释放保护、损坏租约、写失败降级、双标签互斥。
- 线上：**未跑**。2026-12-08 01:34 CST 访问主站返回 `409 machine_cooldown`，平台提示可唤醒时间 `2026-12-07T18:53:27Z`（02:53:27 CST）；本结果只代表本地同代码 v3.5.57。

## 环境

- 代码：`/home/user/gayme-v3470`，`VERSION=3.5.57`。
- 服务：本地 Node 账号服务 + 临时 SQLite，`http://127.0.0.1:19404`，`/api/health` 为 `ok=true / version=3.5.57 / database=ok`。
- 浏览器：Playwright Chromium，390×844，`isMobile=true`。
- 账号：临时账号 `lg64924505`，测试结束已删除。

## 用例结果

| # | 用例 | 结果 | 关键观察 |
|---|---|---|---|
| 1 | `lease-normal` | PASS | 上传中 lease `ttlLeft=119993ms`；owner 为随机串；成功后 lease 删除；PUT=1 |
| 2 | `lease-normal-rev` | PASS | rev1→rev2 |
| 3 | `lease-expired-takeover` | PASS | 注入 `dead-tab / expires=now-1000`，下一次上传接管为新 owner，成功后删除；PUT=1；rev3 |
| 4 | `lease-wait-expiry` | PASS | 注入 `slow-tab / expires=now+1100ms`，实际等待 **1622ms** 后接管；PUT=1；rev4 |
| 5 | `lease-timeout` | PASS | 注入 `held-tab / expires=now+60000ms`，`uploadTimeoutMs=0` 使等待上限为 15000ms；**15169ms** 后提示「另一个标签正在上传」，PUT=0，租约仍归 `held-tab` |
| 6 | `lease-release-owner-guard` | PASS | PUT 开始后把 lease 改为 `new-owner`；任务结束没有删除新租约，`after=new-owner`；PUT=1；rev5 |
| 7 | `lease-corrupt` | PASS | lease 写成 `"{bad-json"`，按无锁处理，上传成功并释放；PUT=1；rev6 |
| 8 | `lease-write-fallback` | PASS | 让 `Storage.prototype.setItem` 对租约键抛 `QuotaExceededError`，上传仍完成；PUT=1；rev7 |
| 9 | `lease-two-tabs` | PASS | 两标签同时点上传，`PUT=1 / maxActive=1`；一个「已上传到云端」，另一个「本机存档已是最新，无需重复上传」；lease 删除 |
| 10 | `page-errors` | PASS | pageerror / console error 均为 0 |

完整原始输出见 `run.txt`，结构化结果见 `result.json`。

## 说明与边界

- **不是实际等待 120 秒崩溃**：过期接管用 `expires=now-1000` 合成，验证的是租约到期后的判断与接管；真实标签崩溃要等满 TTL，未在本轮耗时验证。
- **心跳未单独触发**：默认上传超时 30s，小于 120s TTL，正常路径不会走到 40s 心跳；本轮没有制造超过 TTL 的上传，因此 40s 续租分支未被实测。
- **Safari/iOS、private mode 未覆盖**：仍是 Chromium 本地服务；这些环境里 `localStorage` 同步时序、配额与写失败行为可能不同。
- **账号隔离未单独覆盖**：租约 key 带账号名，代码上账号 A 的锁不会阻塞账号 B；本轮未另建第二账号验证。
- **双标签互斥是同时争抢**：证明同一时刻只有一个 PUT；没有覆盖“先到标签上传到一半崩溃、后到标签等 TTL 接管”的真实跨进程时序。

## 复现

```sh
cd /home/user/gayme-v3470
mkdir -p /tmp/gayme-lease-20261208
GAYME_ACCOUNT_PORT=19404 \
GAYME_DB_PATH=/tmp/gayme-lease-20261208/test.db \
GAYME_LOG_LEVEL=warn \
node server/index.mjs > /tmp/gayme-lease-20261208/server.log 2>&1 &

BASE=http://127.0.0.1:19404 \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_OUT=$PWD/qa-results/account-lease-20261208 \
node qa-results/account-lease-20261208/run.mjs
```

另复跑现有 `npm run test:account:e2e`（带 `CHROME_PATH`）为 **1/1 PASS**，日志在 `account-e2e.txt`；两路径仍为 `puts=1 / maxActive=1 / skipped=1`，`AUTO_CATCHUP puts=1/rev4/dirty=false`。
