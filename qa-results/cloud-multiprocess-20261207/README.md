# 云存档多进程原子修订号（v3.5.42，2026-12-07 12:33 CST）

## 结论

`CONCURRENCY FIX | atomic CAS | old 200/200 → new 1×200 + 1×409 | account 36/36 | cloud 7/7 | concurrent 6/6 | npm 87/87`

- 旧版 `259184f`：两个 Node 进程共享 SQLite，同 `baseRevision=1` 的 PUT 同时卡在 `BEGIN IMMEDIATE`，释放锁后 **两个都返回 200**，后写覆盖先写。
- 新版 `3.5.42`：同一测试为 **1×200 + 1×409 `save_conflict`**，云端 rev2，历史版本仅 `[1]`，409 方用 rev2 重试成功到 rev3。
- 修复在 `server/db.mjs` 的 `replaceSaveAtomic()`：重读 revision、比对 base、重跑覆盖保护、归档旧版、写 `currentRevision+1`、裁剪历史，全在同一 `BEGIN IMMEDIATE` 事务。
- `force` 只豁免修订号冲突，不豁免 `empty_overwrite` / `progress_shrink`。

## 测试方法

`tests/server/cloud-multiprocess.test.mjs`：

1. 启动两个真实 `server/index.mjs`，共享一个临时 SQLite；
2. 注册并上传 rev1；
3. 用第三个 `DatabaseSync` 连接 `BEGIN IMMEDIATE` 锁住写事务；
4. 同时向两个进程发同一个 `baseRevision=1` 的 PUT，两边都卡在 `replaceSaveAtomic()` 的 `BEGIN IMMEDIATE`；
5. 释放锁，断言 1×200 + 1×409、rev2、内容为唯一成功者、历史 `[1]`、409 方 rev2 重试 rev3。

## 文件

- `multiprocess-v3.5.41-old.txt`：旧版失败现场，`实际 200/200`。
- `multiprocess-v3.5.42.txt`：新版 `PASS`。
- `npm-test.txt`：`npm test` 87/87。
- `test-account.txt`：`test:account` 36/36。
- `test-cloud.txt`：`test:cloud` 7/7。
- `test-account-e2e.txt`：`test:account:e2e` 1/1。
- `old-concurrent-qa-v3.5.42.txt`：单进程并发验收复跑 6/6，`pageErrors=0`。

## 运行

```bash
cd /home/user/gayme-v3470
npm run test:cloud:multiprocess
```

单进程并发验收：

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cloud-concurrent-20261207/run.mjs
```

## 边界

- 只验证两个 Node 进程共享同一个本地 SQLite；没有验证多容器/NFS 共享库等不推荐形态。
- 生产当前仍是单 Node 进程；本轮没有改变部署形态。
- 未对线上生产库做并发写测试，避免制造测试账号和云存档垃圾；线上只读核对 `/VERSION` 与 `/api/health`。
