# 跨标签上传锁故障注入（2026-12-07）

## 目的

v3.5.53 用固定 `UPLOAD_LOCK_SETTLE_MS=50` 等 localStorage 跨渲染进程传播。本目录用真实浏览器人为放大传播窗口，验证 50ms 到底能覆盖多大延迟，并为 v3.5.54 的锁后云端比对提供对照证据。

## 方法

`run.mjs` 对真实主站（或 `GAYME_ONLINE_BASE` 指定的本地同代码服务）注册临时账号：

1. A 标签先上传初始存档 rev1。
2. B 标签在同一 `BrowserContext` 打开，共享 localStorage，确认初始 `dirty=false`。
3. 在 B 标签注入：
   - 包 `navigator.locks.request`，锁授予时记录 `performance.now()` 并设置 `__injectStaleUntil = now + INJECT_MS`；
   - 包 `Storage.prototype.getItem`，在注入窗口内读取 `gayme_cloud_meta:*` 时返回上传前捕获的旧 meta（rev1）。
4. A 先点上传，100ms 后 B 再点，确保 A 先拿锁；`ctx.route("**/api/saves")` 给 PUT 延迟 700ms，保证 B 拿锁时 A 的 PUT 仍在飞。
5. 点击前清空两标签 `state.message`，避免旧提示造成假阳性；记录 `puts/maxActive/msgA/msgB/revA/revB/dirtyA/dirtyB/conflict/errors`，注销临时账号。

## 结果

### v3.5.53 基线（修复前）

| 目录 | 注入窗口 | PUT | B 结果 | 判定 |
|---|---|---|---|---|
| `before-40/` | 40ms | 1 | 另一标签已上传到云端，`revB=1` | 50ms 覆盖 |
| `before-80/` | 80ms | 1 | 旧提示未清，假阴性，**无效样本** | 不能作证据 |
| `debug-80/` | 80ms | 2 | 冲突，`revB=1`，`dirtyB=true` | 超出窗口 |
| `before-160/` | 160ms | 2 | 冲突，`revB=1`，`dirtyB=true` | 超出窗口 |

### v3.5.54（锁后 GET + sha256 自愈）

| 目录 | 注入窗口 | PUT | B 结果 | `revA/revB` | 判定 |
|---|---|---|---|---|---|
| `final-local-40/` | 40ms | 1 | 本机存档已是最新 | 2/2 | PASS |
| `final-local-80/` | 80ms | 1 | 同上 | 2/2 | PASS |
| `final-local-160/` | 160ms | 1 | 同上 | 2/2 | PASS |
| `final-local-400/` | 400ms | 1 | 同上 | 2/2 | PASS |
| `final-local-1000/` | 1000ms | 1 | 同上 | 2/2 | PASS |

### 线上 v3.5.54 / v3.5.55

| 目录 | 注入窗口 | PUT | B 结果 | `revA/revB` | 判定 |
|---|---|---|---|---|---|
| `online-160/` | 160ms | 1 | 本机存档已是最新 | 2/2 | PASS |
| `online-400/` | 400ms | 1 | 同上 | 2/2 | PASS |
| `online-1000/` | 1000ms | 1 | 同上 | 2/2 | PASS |

真实主站 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`；v3.5.54 跑 160/400/1000ms，v3.5.55 复跑 160/400ms（`online-v355-160/`、`online-v355-400/`），均 PASS；每轮 `maxActive=1`、`conflict=false`、`dirtyA=dirtyB=false`、账号已注销、errors=[]。

## 运行

```bash
INJECT_MS=160 EXPECT_PUTS=1 \
GAYME_ONLINE_BASE=http://127.0.0.1:19401 \
GAYME_ONLINE_VERSION=3.5.55 \
GAYME_INJECT_OUT=/tmp/inj-160 \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
node qa-results/account-lock-injection-20261207/run.mjs
```

## 保守校验（v3.5.56）

`conservative-unverified.mjs` 验证锁后 GET 失败时本次不 PUT：

1. 注册临时账号并上传 rev1。
2. `page.route("**/api/saves")` 只 abort GET，PUT 放行。
3. 本地 `Saves.save()` 写一槽，点手动上传。
4. 断言提示「云端状态未确认，本次未上传；本地存档不受影响」、PUT 计数仍为 1、`dirty=true`、云端仍 rev1。
5. 解除拦截再上传，PUT=2、rev2，证明不是永久卡死。

本地与线上结果：`putsBefore=1 / putsAfterBlocked=1 / dirty=true / cloudRev=1 / putsAfterRetry=2 / revAfterRetry=2 / deleteStatus=200`。

`EXPECT_PUTS` 不填时按旧规则：`INJECT_MS<=50` 期望 1，否则期望 2。验证修复后必须显式传 `EXPECT_PUTS=1`。
