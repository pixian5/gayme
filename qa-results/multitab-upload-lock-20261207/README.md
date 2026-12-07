# 跨标签上传锁验收（v3.5.50）

## 结论

两个标签在同一账号、同一浏览器上下文里同时点「上传到云端」时，只允许一个 PUT 在飞：

- Web Locks 路径：`PUT=1`、`maxActive=1`、后拿到锁的标签显示「本机存档已是最新，无需重复上传」；
- 禁用 `navigator.locks` 的 localStorage 租约锁路径：同样 `PUT=1`、`maxActive=1`、后拿到锁的标签跳过；
- 两条路径都没有出现第二个 409，也没有两个标签同时上传。
- 19:15 CST 已部署到 InstaBox 主站（`/VERSION=3.5.50`、`/api/health` 的 `ok=true/version=3.5.50/database=ok`）；19:17 CST 用真实临时账号 `e2e_lock_642235195` 在线上重跑，两条路径同样 `PUT=1 / maxActive=1 / skipped=1`，注销后 `user=null`，pageerror/console error 0。源码提交 `99ed908`，证据提交 `632f3fe`；19:25 CST 复查线上仍 `3.5.50`、首页 200。

本地 e2e 输出：

```text
MULTI_TAB_LOCK | puts=1 | maxActive=1 | skipped=1
MULTI_TAB_LOCK_FALLBACK | puts=1 | maxActive=1 | skipped=1
ok 1 - 账号注册、云存档上传、换设备恢复与退出
# pass 1
# fail 0
```

## 复现命令

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_QA_SHOT_DIR=/home/user/gayme-v3470/qa-results/multitab-upload-lock-20261207 \
npm run test:account:e2e
```

其他回归：

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome npm run test:cloud
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome npm run test:cloud:timeout
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome npm run test:cloud:slots
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome npm run test:cloud:large
npm test
npm run test:syntax
```

线上真实临时账号：

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
node qa-results/multitab-upload-lock-20261207/online-lock.mjs
```

## 文件

- `account-e2e.txt`：账号 e2e 原始输出（Web Locks + 降级锁两段，1/1 PASS）
- `online-run.txt`：线上真实临时账号原始输出（两路径各 1/1 PASS，含注销核对）
- `online-result.json`：线上结构化结果
- `online-lock.mjs`：线上验收脚本（真实主站、真实临时账号、结束注销）
- `cloud-guards.txt`：云存档数据安全 7/7 PASS
- `cloud-timeout.txt`：上传超时恢复 1/1 PASS
- `cloud-slots.txt`：9 槽全量 1/1 PASS
- `cloud-large.txt`：6 MiB / 6 MiB+1 / 9 MiB 请求体 1/1 PASS
- `npm-test.txt`：Node 单元测试 91/91 PASS
- `01-local-import-dirty.png` / `02-multitab-import-dirty.png`：导入标签与第二标签的「待同步」
- `03-multitab-lock-web-locks-a.png` / `03-multitab-lock-web-locks-b.png`：本地 Web Locks 锁下两个标签的上传结果
- `04-multitab-lock-fallback-a.png` / `04-multitab-lock-fallback-b.png`：本地 localStorage 降级锁下两个标签的上传结果
- `05-online-lock-web-locks-a.png` / `05-online-lock-web-locks-b.png`：线上 Web Locks 锁下两个标签的上传结果
- `06-online-lock-fallback-a.png` / `06-online-lock-fallback-b.png`：线上 localStorage 降级锁下两个标签的上传结果
- `result.json`：结构化结果（含本地与线上）

## 边界

- 线上证据是真实主站 + 真实临时账号；本地证据是真实 `server/index.mjs` + 临时 SQLite + Chromium 1169，390×844。
- 降级锁是通过 `Object.defineProperty(navigator, "locks", { get: () => undefined })` 强制走 localStorage 路径，不是只读代码推断。
- 线上截图顶部气泡是游戏自身的 `flashHint` 成功提示，不是截图残留；绿色行是账号面板消息。
- localStorage 完全不可写时退化为直接上传；这是降级，不是跨标签强保证。
- 客户端锁不是安全边界；服务端事务内 CAS 仍是最终兜底。
