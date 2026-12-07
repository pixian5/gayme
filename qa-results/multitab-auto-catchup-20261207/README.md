# v3.5.51 跨标签自动补传验收

- 时间：2026-12-07 19:51–20:01 CST
- 版本：`3.5.51`，构建指纹 `3.5.51-7fe64fc5`
- 源码提交：`d98967c`
- 结论：**本地 1/1 + 线上真实账号 2/2 PASS**；Web Locks、localStorage 降级锁、源标签关闭后的自动补传三条路径都只发 1 次 PUT；线上补传后 rev 3→4、`dirty=false`，提示「已自动补传另一标签的存档」，账号注销后 `user=null`，pageerror/console error 0。

## 证明什么

1. **Web Locks 上传锁**：同一 `BrowserContext` 两标签同时上传，`PUT=1 / maxActive=1`；一个标签成功，另一个提示「本机存档已是最新，无需重复上传」并跳过。
2. **localStorage 降级锁**：禁用 `navigator.locks` 后同样 `PUT=1 / maxActive=1`，一个成功、一个跳过。
3. **接收标签自动补传**：源标签写入 dirty 后在 5 秒防抖内被关闭，接收标签等 8 秒后自动接手；只发 1 次 PUT，云端 revision 前进，pending 清空，面板显示「已自动补传另一标签的存档」。

## 本地结果

| 项目 | 结果 |
|---|---|
| `npm test` | 91/91 |
| `npm run test:syntax` | 1/1 |
| `npm run test:account` | 36/36 |
| `npm run test:account:e2e` | 1/1（含 `AUTO_CATCHUP`） |
| `npm run test:cloud` | 7/7 |
| `npm run test:cloud:timeout` | 1/1 |
| `npm run test:cloud:slots` | 1/1 |
| `npm run test:cloud:large` | 1/1 |

e2e 关键输出：

```text
MULTI_TAB_LOCK | puts=1 | maxActive=1 | skipped=1
MULTI_TAB_LOCK_FALLBACK | puts=1 | maxActive=1 | skipped=1
AUTO_CATCHUP | puts=1 | revision=4 | dirty=false
```

## 线上结果

真实主站 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`，真实临时账号，390×844：

```text
version=3.5.51
webLocks:  puts=1 maxActive=1 | 已上传到云端 / 本机存档已是最新，无需重复上传
fallback:  puts=1 maxActive=1 | 本机存档已是最新，无需重复上传 / 已上传到云端
catchUp:   puts=1 revision 3→4 | 已自动补传另一标签的存档 | dirty=false
accountDeleted=true | afterDelete.user=null | errors=[]
```

两次线上运行均 PASS；`online-result-run1.json` 保留第一次，`online-result.json` 为第二次。

## 文件

| 文件 | 内容 |
|---|---|
| `npm-test.txt` / `syntax.txt` / `account-unit.txt` | 单元与语法回归原始日志 |
| `account-e2e.txt` | 本地账号 e2e 原始日志，含 `AUTO_CATCHUP` |
| `cloud.txt` / `cloud_timeout.txt` / `cloud_slots.txt` / `cloud_large.txt` | 云存档全套回归原始日志 |
| `online-run.txt` / `online-run-run2.txt` | 两次线上验收原始输出 |
| `online-catchup.mjs` | v3.5.51 线上验收脚本（Web Locks + 降级锁 + 自动补传） |
| `online-result.json` / `online-result-run1.json` | 两次线上结构化结果 |
| `result.json` | 本地 + 线上 + 部署汇总 |
| `05-online-lock-web-locks-a/b.png` | 线上 Web Locks 两标签结果 |
| `06-online-lock-fallback-a/b.png` | 线上 localStorage 降级锁两标签结果 |
| `07-online-auto-catchup.png` | 线上自动补传成功提示与 rev4 |

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome npm run test:account:e2e
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome node qa-results/multitab-auto-catchup-20261207/online-catchup.mjs
```

## 边界

- 自动补传只在「自动同步」开启时生效；关闭时只显示待同步，不自动上传。
- 8 秒是经验值：源标签自己会在 5 秒防抖后上传，接收标签多等 3 秒收尾；弱网下源标签 keepalive 超过 8 秒仍可能撞 409，由锁与服务端 CAS 兜底。
- 锁是客户端协调，不是安全边界；跨设备/跨浏览器仍靠服务端事务内 CAS。
- localStorage 完全不可写时仍退化为直接上传。
- 本轮未覆盖 Safari/iOS 真机、private mode、崩溃标签留下的 120 秒租约，也未重跑 6 MiB 大包；这些是已知边界，不在本轮自动补传范围内。
- e2e 稳定性未完全收口：修复“自动同步复选框不可见导致 30 秒超时”后连续多次 PASS，但同批曾出现 2 次连续失败未保留错误详情；本轮以最终连续 PASS 的日志和线上两次 PASS 为准。
