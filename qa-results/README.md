# QA 证据索引

- 整理时间：2026-12-08 04:44 CST（04:44 追加 v3.5.60 回滚 reset 失败负例 4/4 + 部署流程 242 条；04:15 追加部署兜底页 3/3 + 部署流程全绿；03:35 追加自动回滚检查 3/3；02:58 追加 v3.5.58 跨标签缓存失效专项 9/9；02:00 追加 v3.5.57 标签崩溃租约专项本地 11/11；01:44 追加 v3.5.57 租约续租专项本地 9/9；01:40 追加 v3.5.57 租约锁专项本地 14/14；00:40 追加 v3.5.57 本机包缓存 14/14；00:12 追加 v3.5.56 6 MiB 大包保守校验 11/11；23:56 追加 v3.5.56 保守校验 PASS；23:15 追加 v3.5.55 自动路径冲突重绘 PASS；22:55 追加 v3.5.54 锁后云端领先自愈注入 5/5 PASS；21:16 追加 v3.5.52 弱网补传文案收尾 2/2 PASS；20:49 追加 v3.5.51 弱网自动补传 2/2 PASS；20:01 追加 v3.5.51 跨标签自动补传线上两次 PASS；19:25 追加 v3.5.50 线上真实账号跨标签上传锁 1/1；19:09 追加本地 1/1；18:34 追加 v3.5.49 线上真实账号多标签 1/1；18:21 追加本地多标签 1/1；18:06 追加 v3.5.48 本地导入标脏 1/1；13:26 追加 v3.5.44 线上 9 槽 6 MiB 大包；14:05 追加 v3.5.45 第二设备恢复与压缩存储；14:44 追加 v3.5.45 高熵恢复失败路径；15:16 追加 6 MiB 断网/长断网验收；15:36 追加 v3.5.46 长断网自动核对；16:35 追加 v3.5.47 待核对跨刷新 5/5；17:32 追加 v3.5.47 线上刷新 20/20；17:45 追加 v3.5.47 线上 6 MiB 刷新 22/22）
- 范围：`qa-results/` 下 66 个目录；`account-e2e-stability-20261207/` 记录 v3.5.53 跨标签上传锁稳定性（原版 24 次复现 1 次超时、诊断版 3 次冲突、锁探针 PUT1/PUT2 均 `baseRevision=1`；修复后全量回归 `npm test 91/91 / account 36/36 / e2e 1/1 / cloud 7/7`；最终构建连续 20 次 e2e **20/20 PASS**，每轮 `puts=1 / maxActive=1 / skipped=1` 两路径、`AUTO_CATCHUP puts=1/rev4/dirty=false`、两标签 revision 均 2）；`weaknet-message-fix-20261207/` 记录 v3.5.52 弱网补传文案收尾（真实主站、600ms/100kbps/24kbps、45KB 包；场景 1 补传 `PUT=1/rev1→2/PUT 16,120ms`；场景 2 源标签 `PUT 30,840ms`、接收标签等锁跳过、合计 `PUT=1/rev2→3`、`dirty=false`、最终文案「另一标签已上传到云端」；注销 `user=null`、错误 0）；`weaknet-auto-catchup-20261207/` 记录 v3.5.51 弱网自动补传（真实主站、600ms/100kbps/24kbps、45KB 包；源标签防抖内关闭补传 `PUT=1/rev1→2/PUT 16,126ms`；源标签保持打开上传 `30,842ms` 时接收标签等锁跳过、合计 `PUT=1/rev2→3`、`receiverAutoError=null`、`dirty=false`；注销 `user=null`、错误 0）；`multitab-auto-catchup-20261207/` 记录 v3.5.51 跨标签自动补传（本地 e2e 1/1；线上真实临时账号两次 PASS：Web Locks 与 localStorage 降级各 `PUT=1 / maxActive=1`，源标签在 5 秒防抖内关闭后接收标签补传 `PUT=1 / rev3→4 / dirty=false`，提示「已自动补传另一标签的存档」，注销后 `user=null`，pageerror/console error 0）；`multitab-upload-lock-20261207/` 记录 v3.5.50 跨标签上传锁（本地 Web Locks 与 localStorage 降级各 `PUT=1 / maxActive=1 / skipped=1`；19:15 CST 部署后线上真实临时账号两路径各 `PUT=1 / maxActive=1 / skipped=1`、注销后 `user=null`；账号 e2e 1/1 + `test:cloud` 7/7）；`local-import-dirty-20261207/` 记录 v3.5.49 多标签待同步（本地 1/1 + 线上真实账号 1/1）+ v3.5.48 本地备份导入标脏 1/1（`dirty=true`、`gayme_cloud_dirty=1`、`dirtyGen` 前进、面板「待同步」、第二标签同步、云恢复 `dirty=false`、线上临时账号已注销）；`cloud-refresh-online-6mib-20261207/` 记录 v3.5.47 真实主站 6 MiB 刷新自动收尾 22/22；`cloud-refresh-online-20261207/` 记录同版本小包刷新 20/20；`cloud-offline-persist-20261207/` 记录同版本本地 5/5；`account-online-large-restore-20261207/` 记录 6 MiB 第二设备恢复、4 MiB 对照、配额探测、注销与 91/91 回归；`account-online-high-entropy-20261207/` 记录高熵 6 MiB 有本机数据失败 7/7 + 空设备 5/5（本地同代码证据）；`cloud-offline-reconcile-20261207/` 记录 v3.5.46 长断网自动核对 9/9×2
- 当前版本：`3.5.60`；构建指纹 `3.5.60-ab73d1ac`；部署状态见 README。本轮回滚 reset 失败负例：`test-auto-rollback` **4/4**（新增 `resetfail`：`FAIL`、`fallback=yes`、`head=坏提交`），部署流程测试 **242 条断言全过**；同一失败提交再跑退出 0、保留兜底页；04:48 CST 已部署，线上 `/VERSION=3.5.60`、health 3.5.60、首页无兜底标记。上一轮部署兜底：`test-auto-rollback` **3/3**、兜底页 3,000 B 内自包含、无外部脚本；04:27 CST 已部署，线上 `/VERSION=3.5.59`、health 3.5.59、`SELFCHECK 5/5`。上一轮跨标签缓存失效专项 **本地 9/9 + 线上 9/9 PASS**：A 改设置后 B `invalidations 0→1`、`dirtyGen 0→0`，B 重传 `payloadMiss 1→2`、云端 rev3 `textSpeed=43`；A 清空后 B `invalidations 1→6`（线上 1→5）；`test:cloud:large` 恢复 1/1。自动回滚检查 **3/3 OK**，线上 3.5.58 未被回滚。上一轮本机包缓存：6 MiB 五场景扩展为 14/14（本地/线上），hash-noop 本地 1528→852ms、线上 1986→1419ms，`payloadHit=2 / fingerprintHit=1`；`npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7。上一轮保守校验：本地/线上 GET 失败时 `putsBefore=1 / putsAfterBlocked=1 / dirty=true / 重试 rev2`；自动冲突重绘：`serverRevision=2 / autoPaused=true / forceButtonVisible=true / deleteStatus=200`；v3.5.54 锁后自愈：本地注入 40/80/160/400/1000ms 全部 `puts=1`、`revA=revB=2`；线上 160/400/1000ms 3/3 PASS；`npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；e2e 连续 20/20 PASS。上一轮 v3.5.53 锁稳定性：本地 `npm test` 91/91、`test:syntax` 1/1、`test:account` 36/36、`test:account:e2e` 1/1、`test:cloud` 7/7；最终构建连续 20 次 e2e **20/20 PASS**（每轮两路径 `puts=1/maxActive=1/skipped=1`、`AUTO_CATCHUP puts=1/rev4/dirty=false`、两标签 revision 均 2）。历史 v3.5.52 文案收尾：线上弱网 2/2（场景 2 接收标签最终「另一标签已上传到云端」、`PUT=1/rev2→3/dirty=false`、注销后 `user=null`、pageerror/console error 0）。历史：v3.5.51 跨标签自动补传本地 1/1 + 线上 2/2 + 弱网 2/2；v3.5.50 跨标签上传锁本地 1/1 + 线上 1/1、v3.5.49 多标签待同步本地 1/1 + 线上真实账号 1/1、v3.5.48 线上已部署、v3.5.47 待核对跨刷新 5/5、线上小包刷新 20/20、线上 6 MiB 刷新 22/22；6 MiB 第二设备恢复 5/5 + 4 MiB 对照 9 槽/1800 条；高熵按配额验收通过；6 MiB 断网/长断网旧版 10/10×2；v3.5.46 长断网自动核对 9/9×2（本地同代码）。
- 用法：先看“当前优先”，再按目录/文件族找原始证据；引用时写相对路径与结论，不只看截图
- 汇总报告：[20261208-0209-租约锁专项报告-v3.5.57-Doubao.md](../docs/20261208-0209-租约锁专项报告-v3.5.57-Doubao.md)（租约基础 14/14、续租 9/9、崩溃 11/11；含手动超时与心跳可达性结论）

> 证据是快照，不是当前状态。目录里的旧版本结果不能直接当今天的通过证据；`FAIL`、`BLOCKED`、`TEMPLATE` 也不能算通过。

## 1. 当前优先（v3.5.60 reset 失败负例 + v3.5.59 部署兜底 + v3.5.58 跨标签缓存失效）

| 目录/文件 | 证明什么 | 结论 | 入口 |
|---|---|---|---|
| `cache-cross-tab-invalidate-20261208/` | v3.5.58 跨标签缓存失效：A 改设置/清空本机，B 同上下文标签必须失效 payload/指纹缓存且不标脏；B 重传必须带新设置 | **本地 9/9 + 线上 9/9 PASS**；A 改 `textSpeed=43` 后 B `invalidations 0→1`、`dirtyGen 0→0`；B 重传 `payloadMiss 1→2`、云端 rev3 `textSpeed=43`；A `Saves.clearAll()` 后 B `invalidations 1→6`（线上 1→5）；注销 200、errors=[] | [README](cache-cross-tab-invalidate-20261208/README.md)、[本地 result](cache-cross-tab-invalidate-20261208/result.json)、[线上 result](cache-cross-tab-invalidate-20261208/online/result.json)、[脚本](cache-cross-tab-invalidate-20261208/run.mjs) |
| `rollback-reset-fail-20261208/` | v3.5.60 自动回滚 `git reset --hard PREV` 失败负例：假 git 只拒绝回滚目标，部署前 reset CUR 仍成功；断言坏 HEAD、failed.sha、兜底页，同一失败提交再跑直接退出 | **`test-auto-rollback` 4/4 OK**；`resetfail result=FAIL exit=1 web=3.5.35 fallback=yes`，HEAD 留坏提交；再跑退出 0、日志写“跳过自愈同步，保留线上兜底页”、兜底页仍在；部署流程 242 通过 / 0 失败；04:48 CST 线上 3.5.60，`result=OK`、`SELFCHECK 5/5` | [README](rollback-reset-fail-20261208/README.md)、[result](rollback-reset-fail-20261208/result.json)、[自动回滚](rollback-reset-fail-20261208/auto-rollback.txt)、[夹具](rollback-reset-fail-20261208/fixture.txt)、[线上](rollback-reset-fail-20261208/online.txt) |
| `rollback-fallback-20261208/` | v3.5.59 部署兜底：自动回滚三条失败线（`git reset`、回滚后同步不一致、回滚后 selfcheck 仍失败）必须写自包含静态页；同一失败提交重试不得覆盖兜底页 | **`test-auto-rollback` 3/3 OK**；`newonly fallback=no`、`always/timeout fallback=yes`；部署流程 **242 条断言通过 / 0 失败**，覆盖 timeout、主 JS 始终 404、健康回滚后仍不完整三条兜底；兜底页 2,967 B、`scripts=[]`、两个入口链接正确、`noindex` | [README](rollback-fallback-20261208/README.md)、[result](rollback-fallback-20261208/result.json)、[自动回滚](rollback-fallback-20261208/auto-rollback.txt)、[部署流程](rollback-fallback-20261208/deploy-suite.txt) |
| `rollback-check-20261208/` | 部署自动回滚三负例 + 盒内历史核对：`newonly` 必须 `ROLLED_BACK`；`always` / `timeout` 必须 `FAIL`；线上 3.5.58 不得被回滚 | **ROLLBACK TEST 3/3 OK**；`newonly result=ROLLED_BACK exit=0 web=3.5.32`；`always FAIL exit=1 web=3.5.32`；`timeout FAIL exit=1 web=3.4.62`；线上 `/VERSION=3.5.58`、health 3.5.58、首页 200；deploy-history 910 条 `OK=121/SKIP=789/ROLLED_BACK=0`；最近真实回滚仍是 2026-11-29 `a4de358→664fb4e` | [README](rollback-check-20261208/README.md)、[result](rollback-check-20261208/result.json)、[run.txt](rollback-check-20261208/run.txt) |
| `account-lease-crash-20261208/` | v3.5.57 标签崩溃租约：CDP `Page.crash` 真实崩溃持有租约的 renderer；PUT 在路由层扣住后 abort，确保服务端无半途写入；B 标签立即上传 + TTL 到期重试 | **本地 11/11 PASS**；A 租约 TTL 119,914ms；崩溃后 B 读到同 owner/同 expires、dirty=true；B 立即上传 45,146ms 超时且 PUT=0；再等 70,786ms 到 TTL，owner/expires 未变；B 重试 413ms 接管，PUT=1/rev2/lease 删除；errors=[] | [README](account-lease-crash-20261208/README.md)、[result](account-lease-crash-20261208/result.json)、[脚本](account-lease-crash-20261208/run.mjs) |
| `account-lease-renew-20261208/` | v3.5.57 localStorage 租约续租（heartbeat）：`uploadTimeoutMs=60000` + PUT 延迟 46s，让 40s 心跳可触发；记录每次租约写入的 `expires` | **本地 9/9 PASS**；初始 TTL 119,990ms；心跳 **40,021ms**、`expires` 增量 **40,021ms**、owner 不变；总耗时 46,156ms、PUT=1/rev2；结束后 lease 删除且 2s 内无新写入；默认 30s 超时下该分支不可达 | [README](account-lease-renew-20261208/README.md)、[result](account-lease-renew-20261208/result.json)、[脚本](account-lease-renew-20261208/run.mjs) |
| `account-lease-20261208/` | v3.5.57 localStorage 租约锁专项：禁用 `navigator.locks`，覆盖正常获取/释放、过期接管、未过期等待、15s 超时、旧 owner 释放保护、坏 JSON、写失败降级、双标签互斥 | **本地 14/14 PASS**；TTL 119,993ms；过期接管 PUT=1/rev3；等待 1,622ms；超时 15,169ms/PUT=0；owner guard after=new-owner；坏租约与写失败均上传成功；双标签 PUT=1/maxActive=1；线上因 409 cooldown 未跑（可唤醒 02:53:27 CST） | [README](account-lease-20261208/README.md)、[result](account-lease-20261208/result.json)、[脚本](account-lease-20261208/run.mjs) |
| `account-large-conservative-20261208/` | v3.5.57 本机包缓存 + v3.5.56 精确 6 MiB：baseline / hash-noop / cache-hit / incremental / unverified / conflict / 设置与清空失效 | **v3.5.57 本地+线上 14/14 PASS**；`6291456 B / 9 槽 / 1800 条`；hash-noop 本地 **852ms**、线上 **1419ms**；`payloadHit=2 / fingerprintHit=1`；设置只失效不标脏、清空后继续失效；v3.5.56 基线 11/11；PUT=2、注销 200、errors=[] | [README](account-large-conservative-20261208/README.md)、[v357 本地](account-large-conservative-20261208/v357-local/result.json)、[v357 线上](account-large-conservative-20261208/v357-online/result.json)、[v356 本地](account-large-conservative-20261208/local/result.json)、[脚本](account-large-conservative-20261208/run.mjs) |
| `account-lock-injection-20261207/conservative-unverified/` | v3.5.56 保守校验：拦断 `GET /api/saves` 后手动上传，必须不发 PUT、保留 dirty；解除拦截后重试成功 | **本地/线上 PASS**；`putsBefore=1 / putsAfterBlocked=1 / dirty=true / cloudRev=1 / putsAfterRetry=2 / revAfterRetry=2 / message=云端状态未确认，本次未上传；本地存档不受影响 / deleteStatus=200` | [result.json](account-lock-injection-20261207/conservative-unverified/result.json)、[脚本](account-lock-injection-20261207/conservative-unverified.mjs) |
| `account-lock-injection-20261207/auto-conflict-render/` | v3.5.55 自动路径冲突重绘：页面内直接 PUT 不同内容 rev2，再用 `Saves.save()` 触发自动同步；断言冲突按钮可见 | **PASS**；`serverRevision=2 / autoPaused=true / dirty=true / forceButtonVisible=true / errors=[] / deleteStatus=200`；证明自动上传进入冲突后整块渲染，不再只更新提示 | [result.json](account-lock-injection-20261207/auto-conflict-render/result.json)、[脚本](account-lock-injection-20261207/auto-conflict-render.mjs) |
| `account-lock-injection-20261207/` | v3.5.54 锁后云端领先自愈：真实浏览器注入 localStorage 旧 meta，把传播窗口放大到 40/80/160/400/1000ms；锁后 `GET /api/saves` 对齐 `exportedAt` 比对 sha256 | **本地 5/5 + 线上 3/3 PASS**；每轮 `puts=1`、`maxActive=1`、`revA=revB=2`、`dirtyA=false`、`dirtyB=false`、`conflict=false`、临时账号已注销；v3.5.53 基线 80/160ms 均 `puts=2` + 409，证明固定 50ms 不够 | [README](account-lock-injection-20261207/README.md)、[40ms](account-lock-injection-20261207/final-local-40/result.json)、[80ms](account-lock-injection-20261207/final-local-80/result.json)、[160ms](account-lock-injection-20261207/final-local-160/result.json)、[400ms](account-lock-injection-20261207/final-local-400/result.json)、[1000ms](account-lock-injection-20261207/final-local-1000/result.json)、[v3.5.53 80ms 失败](account-lock-injection-20261207/debug-80/result.json) |
| `account-e2e-stability-20261207/` | v3.5.53 跨标签上传锁稳定性：e2e 首跑偶发 15s 超时；锁后读到旧 `localMeta.revision` 导致第二次 PUT 撞 409；修复后锁后等 50ms + 跳过上传补刷云端版本 | **原版 24 次复现 1 次；诊断版 3 次冲突现场；锁探针 PUT1/PUT2 均 `baseRevision=1`、B 409；修复后全量回归全绿，最终构建连续 20 次 e2e 20/20 PASS**；每轮两路径 `puts=1/maxActive=1/skipped=1`、`AUTO_CATCHUP puts=1/rev4/dirty=false`、两标签 revision 均 2；**22:29 CST 线上真实临时账号 1/1**，两路径 `revA=revB`（2/2、3/3）、补传 `puts=1/rev3→4`、注销 `user=null`、errors=[] | [README](account-e2e-stability-20261207/README.md)、[原版超时](account-e2e-stability-20261207/repro/run-24.txt)、[锁探针](account-e2e-stability-20261207/repro/probe-20.txt)、[全量回归](account-e2e-stability-20261207/final/)、[20 连跑](account-e2e-stability-20261207/stable/)、[线上 result](account-e2e-stability-20261207/online/online-result.json) |
| `weaknet-message-fix-20261207/` | v3.5.52 弱网补传文案收尾：真实主站 + CDP 600ms/100kbps/24kbps；源标签先上传成功，接收标签等锁后应把残留「待上传」改为「另一标签已上传到云端」；同时回归补传与单 PUT | **2/2 PASS**；场景1 `PUT=1/rev1→2/PUT 16,120ms`、提示「已自动补传另一标签的存档」；场景2 源标签 PUT 30,840ms、接收标签等锁跳过、合计 `PUT=1/rev2→3`、`receiverAutoError=null`、`dirty=false`、最终文案「另一标签已上传到云端」；注销 `user=null`、错误 0 | [README](weaknet-message-fix-20261207/README.md)、[result](weaknet-message-fix-20261207/result.json)、[日志](weaknet-message-fix-20261207/run.txt)、[接收标签截图](weaknet-message-fix-20261207/03-weaknet-receiver-synced.png) |
| `weaknet-auto-catchup-20261207/` | v3.5.51 弱网自动补传：真实主站 + CDP 600ms/100kbps/24kbps；源标签防抖内关闭→接收标签补传；源标签保持打开上传超过 8 秒→接收标签不得发第二个 PUT | **2/2 PASS**；场景1 `PUT=1/rev1→2/PUT 16,126ms`、提示「已自动补传另一标签的存档」；场景2 源标签 PUT 30,842ms、接收标签等锁跳过、合计 `PUT=1/rev2→3`、`receiverAutoError=null`、`dirty=false`；注销 `user=null`、错误 0 | [README](weaknet-auto-catchup-20261207/README.md)、[result](weaknet-auto-catchup-20261207/result.json)、[日志](weaknet-auto-catchup-20261207/run.txt)、[补传截图](weaknet-auto-catchup-20261207/01-weaknet-catchup.png)、[源标签截图](weaknet-auto-catchup-20261207/02-weaknet-source-open.png) |
| `multitab-auto-catchup-20261207/` | v3.5.51 跨标签自动补传：接收标签在源标签 5 秒防抖后等 8 秒接手；源标签在防抖内关闭也能补传；另含 Web Locks 与降级锁回归 | **本地 1/1 + 线上 2/2 PASS**；本地 `AUTO_CATCHUP | puts=1 | revision=4 | dirty=false`；线上补传 `puts=1 / rev3→4 / dirty=false`、提示「已自动补传另一标签的存档」；注销后 `user=null`、pageerror/console error 0；`test:cloud` 7/7 | [README](multitab-auto-catchup-20261207/README.md)、[result](multitab-auto-catchup-20261207/result.json)、[本地 e2e 日志](multitab-auto-catchup-20261207/account-e2e.txt)、[线上日志](multitab-auto-catchup-20261207/online-run.txt)、[自动补传截图](multitab-auto-catchup-20261207/07-online-auto-catchup.png) |
| `multitab-upload-lock-20261207/` | v3.5.50 跨标签上传锁：同一 `BrowserContext` 两标签同时点上传；Web Locks 路径 + 禁用 `navigator.locks` 的 localStorage 降级路径 | **本地 1/1 + 线上 1/1 PASS**；本地与线上两路径均 `PUT=1`、`maxActive=1`、`skipped=1`；一个标签「已上传到云端」，另一个「本机存档已是最新，无需重复上传」；线上注销后 `user=null`、pageerror/console error 0；`test:cloud` 7/7 | [README](multitab-upload-lock-20261207/README.md)、[result](multitab-upload-lock-20261207/result.json)、[本地 e2e 日志](multitab-upload-lock-20261207/account-e2e.txt)、[线上日志](multitab-upload-lock-20261207/online-run.txt)、[Web Locks 截图 A](multitab-upload-lock-20261207/05-online-lock-web-locks-a.png)、[降级锁截图 A](multitab-upload-lock-20261207/06-online-lock-fallback-a.png) |
| `local-import-dirty-20261207/` | v3.5.49 多标签 + v3.5.48 本地导入：真实 `#cfg-import-file` 导入修改过槽位 `nodeId` 的备份；本地 e2e 同一浏览器上下文第二标签，线上真实临时账号同路径重跑 | **本地 1/1 + 线上 1/1 PASS**；A `dirty=true`、`gayme_cloud_dirty=1`、`dirtyGen` 前进、面板「待同步」；B 靠 `storage` 事件同样 `dirty=true`、`dirtyGen` 前进、面板「待同步」；第二设备恢复 `dirty=false`；线上注销 200、旧会话 `user=null`、控制台错误 0；接收标签不重复排自动上传 | [README](local-import-dirty-20261207/README.md)、[本地 result](local-import-dirty-20261207/result.json)、[线上 result](local-import-dirty-20261207/online-result.json)、[线上 B 标签截图](local-import-dirty-20261207/online-02-multitab-import-dirty.png)、[线上摘要](local-import-dirty-20261207/online-run.txt) |
| `cloud-refresh-online-6mib-20261207/` | v3.5.47 真实主站 6 MiB 刷新：`Saves.importData()` 落盘精确 6,291,456 B、9 槽/1800 条；PUT 已提交 rev2、响应超时、第一次核对 GET 被掐 | **22/22 PASS**；`PUT` 仍 1、rev2、`conflict=false`、`uncertain=false`、待核对键 null、本机 9 槽/1800 条；注销后旧会话 401、重新登录 401 | [README](cloud-refresh-online-6mib-20261207/README.md)、[result](cloud-refresh-online-6mib-20261207/result.json)、[刷新前](cloud-refresh-online-6mib-20261207/01-before-refresh-pending-6mib.png)、[刷新后](cloud-refresh-online-6mib-20261207/02-after-refresh-resolved-6mib.png) |
| `cloud-refresh-online-20261207/` | v3.5.47 真实主站刷新：PUT 已提交但响应超时 + 第一次核对 GET 被掐；刷新后启动用 `/me` rev2+sha256 自动收尾 | **20/20 PASS**；`PUT` 仍 1、rev2、`conflict=false`、`uncertain=false`、`dirty=false`、待核对键 null、本机 1 槽不丢；注销后旧会话 401、重新登录 401 | [README](cloud-refresh-online-20261207/README.md)、[result](cloud-refresh-online-20261207/result.json)、[刷新前](cloud-refresh-online-20261207/01-before-refresh-pending.png)、[刷新后](cloud-refresh-online-20261207/02-after-refresh-resolved.png) |
| `cloud-offline-persist-20261207/` | v3.5.47 待核对跨刷新：长断网后写入 localStorage，刷新启动用 `/me` rev4+sha256 自动比对；另测待核对期间本机换档 | **5/5 PASS**；刷新自动收尾 `uncertain=false`、`conflict=false`、rev4、`PUT` 仍 1；换档后 `conflict=true`、rev5、`PUT` 仍 1、旧待核对键删除 | [README](cloud-offline-persist-20261207/README.md)、[result](cloud-offline-persist-20261207/result.json)、[自动收尾截图](cloud-offline-persist-20261207/04-long-offline-resolved.png)、[换档冲突截图](cloud-offline-persist-20261207/05-stale-conflict.png) |
| `cloud-offline-reconcile-20261207/` | v3.5.46 6 MiB 长断网：服务端已提交、超时核对 GET 也失败；恢复后重试先比对 sha256 | **9/9 PASS ×2**；长断网后 rev4 保持、未再 PUT、无冲突；6 MiB 离线 rev 不动、重试 rev2、超时核对 rev3；第二设备离线 2 槽不变、联网恢复 9 槽；注销 401；`pageErrors/consoleErrors/unexpectedHttp=0`；本地同代码 | [README](cloud-offline-reconcile-20261207/README.md)、[result](cloud-offline-reconcile-20261207/result.json)、[核对截图](cloud-offline-reconcile-20261207/05-long-offline-reconcile.png) |
| `cloud-offline-large-20261207/` | v3.5.45 6 MiB 断网/超时/长断网/第二设备恢复（旧版长断网走 409，已被 v3.5.46 自动核对替代） | **10/10 PASS ×2**；6 MiB 离线 rev 不动、本机 9 槽不丢；重试 rev2；超时 sha256 核对 rev3；长断网后重试 409、rev 仍 4；force rev5；第二设备离线 2 槽不变、联网恢复 9 槽；注销 401；`pageErrors/consoleErrors/unexpectedHttp=0`；本地同代码 | [README](cloud-offline-large-20261207/README.md)、[result](cloud-offline-large-20261207/result.json)、[断网截图](cloud-offline-large-20261207/01-offline-upload-6mib.png) |
| `account-online-high-entropy-20261207/` | v3.5.45 高熵 6 MiB 恢复：接近不可压缩的随机 ASCII 包；有本机数据失败组 + 空设备对照组 | **有本机数据 7/7 PASS**：压缩后约 5.13M 字符（ratio 0.816），配额失败提示正确，本机 2 槽与 localStorage 各键长度/SHA-256 不变，云端 rev1 不变；**空设备 5/5 PASS**：同一包可恢复 9 槽/1800 条，证明单包未超 5 MiB 单键上限；**按配额验收通过**（不要求单包必然失败）；本地 Node + 临时 SQLite，非线上 | [README](account-online-high-entropy-20261207/README.md)、[失败 result](account-online-high-entropy-20261207/result.json)、[空设备 result](account-online-high-entropy-20261207/result-empty.json)、[失败截图](account-online-high-entropy-20261207/01-high-entropy-restore-failed.png) |
| `account-online-large-restore-20261207/` | v3.5.45 线上 6 MiB 第二设备恢复：配额探测→6 MiB 上传→第二设备恢复→4 MiB 对照→注销 | 5/5 PASS；4 MiB 可写、5/5.5/6 MiB `QuotaExceededError`；6 MiB 恢复 9 槽/1800 条、localStorage 29,193 B、`ZL1:`、storedLength 19,045；4 MiB 恢复 9 槽/1800 条、25,871 B；注销 401；`pageErrors/consoleErrors/httpErrors=0` | [README](account-online-large-restore-20261207/README.md)、[result](account-online-large-restore-20261207/result.json)、[6 MiB 截图](account-online-large-restore-20261207/01-second-device-restore-6mib.png) |
| `account-online-large-20261207/` | v3.5.44 线上正式账号 9 槽 6 MiB 大包：注册→精确 6 MiB 上传→云端读回→6 MiB+1 拒绝→注销 | 4/4 PASS；PUT `[200,413]`；6 MiB 上传 2645ms、rev1、6291456 bytes、9 槽/1800 条；6 MiB+1 提示 `y=497-534/844` 且云端不变；注销后 401；`pageErrors/consoleErrors/httpErrors=0` | [README](account-online-large-20261207/README.md)、[result](account-online-large-20261207/result.json)、[6 MiB 截图](account-online-large-20261207/01-9slot-6mib-upload.png) |
| `cloud-timeout-20261207/` | v3.5.44 上传超时：服务端已提交但响应丢失 → 哈希核对成功；请求未达服务端 → 未确认提示；恢复后重试 | PASS；1274ms/1258ms 两条超时；响应丢失 rev2、`conflict=false`；未确认 rev2 不动、本机 1 槽；重试 rev3；提示 `y=497-534 / 524-561`；`pageErrors/consoleErrors/httpErrors=0` | [README](cloud-timeout-20261207/README.md)、[result](cloud-timeout-20261207/result.json)、[未确认截图](cloud-timeout-20261207/02-timeout-unconfirmed.png) |
| `account-online-loop-20261207/` | v3.5.43 真实主站临时账号闭环：注册→rev1→断网失败→rev2→注销 | 5/5 PASS；提示 `y=524-561 / 视口 844`；rev 断网不前进；注销后 `/api/saves/data=401`、再登录 401；`pageErrors/consoleErrors/httpErrors=0` | [README](account-online-loop-20261207/README.md)、[result](account-online-loop-20261207/result.json)、[断网截图](account-online-loop-20261207/02-offline-upload-failed.png) |
| `account-message-move-20261207/` | v3.5.43 账号提示位置：旧版 `y=1639.78` 首屏不可见，新版 `y=524-561 / 视口 844`；手机 e2e 断言；离线失败截图 | PASS；account e2e 1/1；弱网 4/4；截图提示紧贴云存档按钮 | [README](account-message-move-20261207/README.md)、[result](account-message-move-20261207/result.json)、[截图](account-message-move-20261207/01-offline-message-visible.png) |
| `cloud-weaknet-20261207/` | v3.5.43 云存档弱网/断网：600ms/100kbps/24kbps；离线失败提示首屏可见；恢复网络重试 | 4/4 PASS；离线失败 `y=524-561`、rev 保持 2、本机槽不丢；重试 rev3；`pageErrors=0` | [README](cloud-weaknet-20261207/README.md)、[result](cloud-weaknet-20261207/result.json)、[离线截图](cloud-weaknet-20261207/02-offline-upload-failed.png) |
| `cloud-multiprocess-20261207/` | v3.5.42 双进程原子修订号：两个 Node 进程共享 SQLite，第三个连接锁写事务，强制同 base 请求重叠 | PASS；旧版 200/200 丢更新 → 新版 1×200+1×409、rev2、历史 [1]、409 方 rev2 重试 rev3；Node 22/24；临时 SQLite | [README](cloud-multiprocess-20261207/README.md)、[旧版失败](cloud-multiprocess-20261207/multiprocess-v3.5.41-old.txt)、[新版通过](cloud-multiprocess-20261207/multiprocess-v3.5.42.txt) |
| `cloud-concurrent-20261207/` | v3.5.41 云存档并发：6 同 base PUT、20 GET 一致性、双浏览器冲突、force、自动同步 | 6/6；1×200+5×409、rev2；20/20 完整 GET；rev4 冲突→rev5 force；rev6 自动同步；`pageErrors=0`；临时 SQLite | [README](cloud-concurrent-20261207/README.md)、[result](cloud-concurrent-20261207/result.json)、[截屏](cloud-concurrent-20261207/01-ui-conflict.png) |
| `cloud-empty-slot-20261207/` | v3.5.41 空槽：UI/删除/存档/读档/导入/上传/恢复 | 11/11；4/9 空位上传 rev1→恢复 4/9→删槽 rev2→恢复 3/9→全空 rev3→恢复 0/9；`pageErrors=0`；临时 SQLite | [README](cloud-empty-slot-20261207/README.md)、[result](cloud-empty-slot-20261207/result.json)、[截屏](cloud-empty-slot-20261207/01-empty-slots.png) |
| `network-background-20261207-1023/` | v3.5.41 主站弱网/后台 | 4G 6/6；首屏 5895ms、到 `prologue_1` 12114ms；后台 5 分钟存档/音频；离线 SW `sakura-v3.5.41`；`pageErrors=0` | [report](network-background-20261207-1023/report.md)、[result](network-background-20261207-1023/result.json) |
| `cloud-weaknet-20261207/` | v3.5.41 历史（当前目录已被 v3.5.43 复跑覆盖，见上方） | 旧版 4/4；5.8KB 上传 2557ms；提示需滚动；不作为 v3.5.43 当前证据 | [README](cloud-weaknet-20261207/README.md)、[result](cloud-weaknet-20261207/result.json) |
| `fallback-3.5.41-20261207/` | fallback 3.5.41 本地/线上冒烟 + 发布验证 | `verify 5/5`；本地与线上开局到 `prologue_2`；`account.js` 含 `request_too_large`；217 文件 / 22,128,544 bytes | [README](fallback-3.5.41-20261207/README.md)、[verify](fallback-3.5.41-20261207/verify-fallback.txt)、[live smoke](fallback-3.5.41-20261207/live-smoke.txt) |
| `fallback-3.5.40-20261207/` | fallback 3.5.40 本地冒烟 + 线上发布验证 | `PASS 5/5`；本地开局到第二句 | [README](fallback-3.5.40-20261207/README.md)、[verify](fallback-3.5.40-20261207/verify-fallback.txt) |
| `sw-409-auto-3.5.40-20261207/` | 409 自动 302、fallback 不可达 503、硬断回归 | 302→200；fallback `v3.5.40` 可玩；503 留在主站 | [result.json](sw-409-auto-3.5.40-20261207/result.json)、[result-nofallback.json](sw-409-auto-3.5.40-20261207/result-nofallback.json) |
| `cooldown-recovery-20261207/` | 本次真实 409 冷却基线 + 06:34 恢复核验 | 409 `machine_cooldown`；恢复 `200/3.5.40`、health 5/5、fallback 5/5、浏览器到第二句；FIRST 本地 184.8 FAIL / 主站 125.2 PASS | [README](cooldown-recovery-20261207/README.md)、[health](cooldown-recovery-20261207/recovery.health.json) |
| `full-play-20261207/` | v3.5.40 整局试玩：本地五画像 + 主站 `lazy/careful` | 本地 5/5 PASS；主站 2/2 PASS；结局 `shiyu_good/sunian_good`；控制台错误 0 | [README](full-play-20261207/README.md)、[result](full-play-20261207/result.json)、[结局截图](full-play-20261207/main-full-ending.png) |
| `true-end-20261207/` | v3.5.40 主站真结局：预置三线 GOOD/合成材料后从标题入口实跑 | `true_end` / `TRUE ENDING` / “樱 花 信 · 破 环”；15 节点；`pageerror=0`、HTTP ≥400 0；前置为夹具预置 | [README](true-end-20261207/README.md)、[result](true-end-20261207/result.json)、[结局截图](true-end-20261207/true-end.png) |
| `afterword-20261207/` | v3.5.40 主站后日谈：预置 `true_end` 后从标题入口实跑 | `afterword` / `AFTERWORD` / “樱海以后”；26 节点；5/5 玩法、2 封自由信；`pageerror=0`、HTTP ≥400 0 | [README](afterword-20261207/README.md)、[result](afterword-20261207/result.json)、[结局截图](afterword-20261207/afterword-end.png) |
| `normal-branch-20261207/` | v3.5.40 主站普通分支：只预置三线 GOOD，不合成“樱花信” | `true_unbroken` / `LOOP ENDING` / “未 破 环”；11 节点；选项仅 3 个普通项；`true_end=false`、`afterword=false`；`pageerror=0`、HTTP ≥400 0 | [README](normal-branch-20261207/README.md)、[result](normal-branch-20261207/result.json)、[结局截图](normal-branch-20261207/normal-end.png) |
| `local-build-20261207/` | v3.5.40 隔离本地构建 + 本地普通分支 | 指纹 `3.5.40-995b69b9`；构建后 `git diff` 为空；`true_unbroken` 11 节点；87/87、1/1、7/7；`pageerror=0`、HTTP ≥400 0 | [README](local-build-20261207/README.md)、[repro](local-build-20261207/repro.txt)、[result](local-build-20261207/result.json) |
| `fallback-run-20261207/` | v3.5.40 线上备用站实跑：发布面 + 普通分支 + SW/存读档 | `verify 5/5`；`true_unbroken` 11 节点；SW 首访后第 2 次刷新 `controller=true`；槽位 0 往返通过；`pageerror=0`、HTTP ≥400 0 | [README](fallback-run-20261207/README.md)、[result](fallback-run-20261207/result.json)、[save/load](fallback-run-20261207/fallback-save-load.json) |
| `cloud-save-20261207/` | v3.5.40 云存档：7 项浏览器数据安全回归 + 36 项账号 API + 线上只读 | `test:cloud` 7/7、`test:account` 36/36；health 200/3.5.40/db ok；未登录 401；账号开关 on；未写线上账号库 | [README](cloud-save-20261207/README.md)、[cloud 输出](cloud-save-20261207/test-cloud.txt)、[account 输出](cloud-save-20261207/test-account.txt) |
| `cloud-nine-slots-20261207/` | v3.5.40 云存档 9 槽全量 | `test:cloud:slots` 1/1；9 槽 rev1 → 跨设备恢复 9/9 → 逐槽读回 9/9 → 单槽更新 rev2；`pageErrors=0`；临时 SQLite | [README](cloud-nine-slots-20261207/README.md)、[原始输出](cloud-nine-slots-20261207/test-cloud-slots.txt)、[result](cloud-nine-slots-20261207/result.json) |
| `cloud-large-save-20261207/` | v3.5.40 云存档超大与请求体上限 | `test:cloud:large` 1/1；6 MiB 精确边界 200、6 MiB+1 的 `saves_too_large` 提示、约 9 MiB 请求体 `request_too_large` 413、health 200、本机配额回滚、恢复 rev3；临时 SQLite | [README](cloud-large-save-20261207/README.md)、[原始输出](cloud-large-save-20261207/test-cloud-large.txt)、[result](cloud-large-save-20261207/result.json) |
| `cloud-large-save-3.5.41-20261207/` | v3.5.41 超大存档 UI 文案 | `test:cloud:large` 1/1；9 MiB 请求体走真实上传按钮显示“上传内容过大”；`uiBodyText=true`；状态 200/200/413/413/413/200；临时 SQLite | [README](cloud-large-save-3.5.41-20261207/README.md)、[原始输出](cloud-large-save-3.5.41-20261207/test-cloud-large.txt)、[result](cloud-large-save-3.5.41-20261207/result.json) |

### 还没拿到的证据

- **v3.5.48 线上本地导入标脏**：线上已部署 `3.5.48`（`/VERSION`、`/api/health` 正常），但功能仍只有本地同代码 1/1；需用真实主站临时账号补一次“上传 → 导入备份 → 面板待同步 → 注销 401”。
- **真实线上 409 的 SW 302**：本次冷却前没有留下已接管 SW 的持久化浏览器 profile；目前只有本地模拟，不能冒充线上证据。主站已恢复 200，先新建持久化 profile 预装 SW，等下一次冷却，用 `docs/20261207-0549-三端复测流程-Doubao.md` 第 5 节执行。
- **自然三线同档**：`true-end-20261207/` 的三线 GOOD 与合成材料是 `Saves` 测试夹具预置，只证明真结局分支本身；不能证明三个 GOOD 可从零自然打出并留在同一存档。
- **自然真结局 → 后日谈**：`afterword-20261207/` 的 `true_end` 也是夹具预置，只证明后日谈入口与 26 节点链路；没有证明自然打通真结局后按钮出现、刷新后仍可进。
- **`true_unbroken` 已跑，但只覆盖普通分支第一个文案**：`normal-branch-20261207/` 只预置三线 GOOD、未合成“樱花信”，实跑 `true_unbroken`；另外两个普通文案未单独点击。后日谈明信片另外三组、落款/规则另外选项、triage/wall/proofread 的 retry 分支均未跑。
- **本地构建只跑了普通分支**：`local-build-20261207/` 证明构建与入库逐字节一致、本地普通分支到 `true_unbroken`；本地后日谈/完整整局未跑，不能写成三端通过。
- **备用站已跑普通分支与槽位 0 存读档**：`fallback-run-20261207/` 证明线上备用站 `verify 5/5`、普通分支 11 节点、SW 首访后第 2 次刷新接管、槽位 0 单次往返；备用站 `true_end`/`afterword`、完整整局、9 槽/自动存档/云存档、全部音频/CG 未覆盖。
- **云存档已覆盖 9 槽、空槽、超大隔离库与线上大包**：`cloud-save-20261207/` 的 `test:cloud` 7/7 与 `test:account` 36/36，`cloud-nine-slots-20261207/` 的 `test:cloud:slots` 1/1，`cloud-empty-slot-20261207/` 的空槽脚本 11/11，`cloud-large-save-20261207/` 与 `cloud-large-save-3.5.41-20261207/` 的 `test:cloud:large` 各 1/1（均用临时 SQLite）；线上真实账号已覆盖单槽断网/重试（`account-online-loop-20261207/` 5/5）与 9 槽 6 MiB 上传/6 MiB+1 拒绝/注销（`account-online-large-20261207/` 4/4）。仍未覆盖：线上高熵失败路径（本轮为本地同代码证据）、高熵 9 槽 localStorage 容量边界、6 MiB 自动同步长断网退避、9 槽/6 MiB 弱网、并发删除/冲突；6 MiB 手动上传断网/长断网已由 `cloud-offline-large-20261207/` 覆盖（旧版 409）；长断网恢复后自动核对已由 `cloud-offline-reconcile-20261207/` 覆盖（v3.5.46，本地同代码，9/9×2），**线上小包刷新自动收尾已由 `cloud-refresh-online-20261207/` 覆盖（v3.5.47，真实主站 20/20）；线上 6 MiB 刷新已由 `cloud-refresh-online-6mib-20261207/` 覆盖（v3.5.47，真实主站 22/22，可压缩 6 MiB 真实落盘）**。本地单槽弱网/断网/重试见 `cloud-weaknet-20261207/`；空槽的“全手动槽空且无自动进度”UI 确认、损坏导入也未覆盖；并发此前只证明单 Node 进程，`cloud-multiprocess-20261207/` 已补双进程共享 SQLite 的原子性回归，但生产仍是单 Node 进程，多容器/NFS 等不推荐部署形态未验证。
- **备用站 3.5.41 只做冒烟**：`fallback-3.5.41-20261207/` 证明发布面、本地/线上开局到第二句、`account.js` 文案；未跑完整整局、真结局/后日谈、9 槽/自动存档/云存档、全部音频/CG。
- **主站多结局/后日谈与 fallback 整局**：本轮主站只跑 `lazy` 与 `careful` 到 `shiyu_good`；`true_end` 与 `afterword` 已由夹具跑到，但完整学姐线结局、fallback 完整整局、9 槽存读档与全部音频/CG 仍未单独覆盖。

## 2. 目录索引

| 目录 | 类别 | 内容/结论 | 状态 |
|---|---|---|---|
| `weaknet-auto-catchup-20261207/` | 弱网自动补传 | v3.5.51 真实主站 + 600ms/100kbps/24kbps、45KB 包；源标签防抖内关闭补传 `PUT=1/rev1→2/PUT 16,126ms`；源标签保持打开 PUT 30,842ms 时接收标签等锁跳过、合计 `PUT=1/rev2→3`、`receiverAutoError=null`、`dirty=false`；注销 `user=null`、错误 0；2/2 | CURRENT（线上强证据） |
| `local-import-dirty-20261207/` | 本地导入 + 多标签 | v3.5.49 同一浏览器上下文第二标签靠 `storage` 事件补 `dirty=true`、`dirtyGen` 前进、面板「待同步」；v3.5.48 第一标签真实文件导入备份，`gayme_cloud_dirty=1`、云恢复 `dirty=false`；线上真实临时账号同路径 1/1 并注销；本地 1/1 + 线上 1/1 | CURRENT（本地 + 线上） |
| `cloud-refresh-online-6mib-20261207/` | 线上 6 MiB 刷新 | 真实主站：6,291,456 B、9 槽/1800 条；PUT 已提交/响应超时 + 首次核对 GET 失败；刷新后自动收尾 rev2、PUT 仍 1、无冲突、待核对键清除；22/22；注销后 401 | CURRENT（线上） |
| `cloud-refresh-online-20261207/` | 线上刷新 | 真实主站：PUT 已提交/响应超时 + 首次核对 GET 失败；刷新后自动收尾 rev2、PUT 仍 1、无冲突、待核对键清除；20/20；注销后 401 | CURRENT（线上） |
| `account-online-high-entropy-20261207/` | 高熵恢复 | 有本机数据失败 7/7（配额提示、本机摘要不变、rev1 不变）+ 空设备 5/5（9 槽/1800 条）；压缩后约 5.13M、ratio 0.816；本地 Node + 临时 SQLite；按配额验收通过 | PASS（按配额，本地同代码） |
| `account-online-large-20261207/` | 线上大包 | 真实临时账号上传 9 槽 6 MiB（6291456B、rev1、1800 条），6 MiB+1 PUT 413，注销 401；4/4 | CURRENT |
| `409-proof-20261206/` | 409 真实证据（旧） | 首访 409 平台 JSON；已接管 SW 返回 503 兜底页；硬断 200 兜底页；v3.5.35 | 历史，不能代表 3.5.40 自动 302 |
| `android-acceptance-20261202-1307-blocked/` | 移动端验收 | 模拟器被阻塞，只有 checklist/报告 | BLOCKED，不能当真机通过 |
| `android-acceptance-dry-run-template/` | 模板 | 空模板/演练 | TEMPLATE，不作验收 |
| `android-emulator-20261202-1323/` | 移动端冒烟 | 模拟器 `FAIL`，非真机 | FAIL，不能引用为通过 |
| `cooldown-recovery-20261207/` | 冷却恢复 | 本次 409 基线 + fallback 基线 | CURRENT |
| `full-play-20261207/` | 整局试玩 | 本地五画像 + 主站 `lazy/careful`；到 `shiyu_good/sunian_good`，控制台错误 0 | CURRENT |
| `true-end-20261207/` | 真结局 | 预置三线 GOOD/合成材料，从标题入口到 `true_end`；15 节点，`pageerror=0` | CURRENT（夹具） |
| `afterword-20261207/` | 后日谈 | 预置 `true_end`，从标题入口到 `afterword`；26 节点，5/5 玩法 | CURRENT（夹具） |
| `normal-branch-20261207/` | 普通分支 | 只预置三线 GOOD、不合成“樱花信”，从标题入口到 `true_unbroken`；11 节点，3 个普通项，`true_end=false` | CURRENT（夹具） |
| `local-build-20261207/` | 本地构建 | 隔离 worktree 构建与入库逐字节一致；指纹 `3.5.40-995b69b9`；本地普通分支到 `true_unbroken`；87/87、1/1、7/7 | CURRENT（夹具） |
| `fallback-run-20261207/` | 备用站实跑 | `verify 5/5`；普通分支到 `true_unbroken`；SW 首访后第 2 次刷新接管；槽位 0 存读档通过；`pageerror=0` | CURRENT（夹具） |
| `cloud-save-20261207/` | 云存档 | `test:cloud` 7/7；`test:account` 36/36；线上 health 200/3.5.40/db ok、未登录 401；临时 SQLite，无线上账号写入 | CURRENT |
| `cloud-nine-slots-20261207/` | 云存档 9 槽 | `test:cloud:slots` 1/1；9 槽 rev1、跨设备恢复 9/9、逐槽读回 9/9、单槽更新 rev2；临时 SQLite | CURRENT |
| `cloud-empty-slot-20261207/` | 云存档空槽 | v3.5.41 空槽脚本 11/11；4/9 空位上传/恢复、删槽 rev2、全空 rev3、空槽导入；`pageErrors=0`；临时 SQLite | CURRENT |
| `cloud-concurrent-20261207/` | 云存档并发 | v3.5.41 并发脚本 6/6；6 同 base PUT 1×200+5×409；20/20 GET 完整；双浏览器 1 成功 1 冲突；force rev5；auto rev6；`pageErrors=0`；单进程 | CURRENT |
| `cloud-large-save-20261207/` | 云存档超大 | `test:cloud:large` 1/1；6 MiB 边界 200、6 MiB+1 413、约 9 MiB 请求体 413、health 200、恢复 rev3；临时 SQLite | CURRENT |
| `cloud-large-save-3.5.41-20261207/` | 超大存档 UI 文案 | v3.5.41；`test:cloud:large` 1/1；9 MiB UI 显示“上传内容过大”；状态 200/200/413/413/413/200；临时 SQLite | CURRENT |
| `fallback-3.5.41-20261207/` | fallback 发布 | 3.5.41 增量 7 文件；本地/线上冒烟到 `prologue_2`；`verify 5/5`；`account.js` 含 `request_too_large` | CURRENT |
| `fallback-3.5.40-20261207/` | fallback 发布（旧） | 本地冒烟、`verify 5/5`、截图；已被 3.5.41 取代 | 历史 |
| `fallback-page-20261206/` | 409 页面 UX（旧） | 改前平台 409 透传 vs 改后站点兜底页 | 历史；当前 fallback 已是完整游戏镜像 |
| `fill-gap/` | 视觉序列 | 多个时间点截图 | 辅助，无 README，引用前先核对上下文 |
| `github-cron-20261206/` | 定时任务 | GitHub schedule 延迟原始响应与 `delay.tsv` | 历史测量 |
| `keepalive-audit-20261206/` | 保活审计 | root crontab、watchdog 空窗、机器信息 | 历史测量 |
| `lighthouse/` | 性能 | Lighthouse mobile/PWA JSON | 历史，无摘要 |
| `network-background-20261202-1454/` | 弱网/后台 | CDP 近似，4G 冷启动/后台用例 | PASS，但不是真机 |
| `network-background-20261207-1023/` | 弱网/后台（3.5.41） | 4G 6/6；后台 5 分钟；离线 SW `sakura-v3.5.41`；桌面 Chromium + CDP | PASS，非真机 |
| `cloud-weaknet-20261207/` | 云存档弱网 | 600ms/100kbps/24kbps；弱网上传 rev2、离线失败 rev 不变、重试 rev3；单槽临时 SQLite | CURRENT（单槽） |
| `offline-ux-20261206/` | 离线/硬断 | 在线、409、硬断、恢复、真离线五态；v3.5.36 | 历史 |
| `recover-auto-20261206/` | 兜底页自恢复（旧） | 静态兜底页 60 秒探活自动回跳 | 历史；不适用于当前 gh-pages 完整游戏镜像 |
| `save-compat/` | 存档兼容 | 兼容矩阵脚本、fixtures、latest | 工具/历史数据 |
| `screen-matrix-20261202-1230/` | 屏幕矩阵 | 桌面 Chromium 视口矩阵 | PASS，但不是真机 |
| `sw-302-409-20261207/` | SW 302/409（3.5.39） | 硬断 302→200；409 返回 503 不自动跳；fallback 可玩 | 历史基线 |
| `sw-409-auto-20261207/` | SW 409 自动 302（首轮） | 409→302，fallback 当时 `v3.5.39`；503 回退 | 历史；3.5.40 复测见上一节 |
| `sw-409-auto-3.5.40-20261207/` | SW 409 自动 302（3.5.40） | 409→302→fallback `v3.5.40`；硬断、503 回退 | CURRENT |
| `sw-update/` | SW 更新 | 更新 banner 截图与验证脚本 | 历史 |
| `uptime-audit-20261206/` | 可用性审计 | edge/selfcheck/probe 原始 tsv、在线健康 | 历史，样本覆盖有限 |
| `uptime-probe-20261206/` | 外部探针 | GitHub Actions 外探两轮 200、TTFB | 历史 |
| `uptime-rollup-20261206/` | 可用性汇总 | deploy/edge/probe/selfcheck/wake 汇总 | 历史 |
| `wake-loop-20261206/` | 冷却唤醒 | cron/timer/409 唤醒审计 | 历史 |

## 3. 顶层文件族

> 顶层既有 248 个文件按前缀分组（当前 251，新增 2 个 header-check 与 1 个索引）；版本号相同的 `.json`/`.md` 通常是一组（原始数据 + 摘要）。

| 文件族 | 数量 | 内容 | 入口/备注 |
|---|---:|---|---|
| `header-check-*` | 58 | 各版本缓存/安全头检查（3.4.91–3.5.40） | 最新 [header-check-3.5.40.md](header-check-3.5.40.md)（本地生成，已 `.gitignore`） |
| `soak-*` | 34 | 长稳原始样本与 summary（3.5.8–3.5.10） | 最新 [soak-3.5.10-online-10m-30s-summary.json](soak-3.5.10-online-10m-30s-summary.json) |
| `cold-connection-*` + `cold-waterfall-*` | 37 | 冷连接、瀑布图、Mac/VM 对照 | 最新 3.4.90 跨浏览器组 |
| `first-screen-*` / `first-sample-*` | 15 | 首屏、首样本、4× CPU | 版本 3.4.94–3.5.2 |
| `inp-*` | 15 | INP/交互长任务 | 最新 3.5.10 CPU4 |
| `leak-*` | 9 | listener/observer/heap 泄漏 | 3.5.7–3.5.9 |
| `4g-*` | 14 | 4G/弱网首屏与冷启动 | 历史移动端近似 |
| `cdn-probe-*` | 4 | CDN 探测历史/趋势 | [cdn-probe-trend.md](cdn-probe-trend.md) |
| `cross-browser-*` / `desktop-compat-*` | 5 | Chromium/Firefox/WebKit、桌面兼容 | 3.4.90 |
| `deploy-*` / `smoke-*` | 2 | 3.5.10 上线部署与 2 分钟冒烟 | 历史 |
| `header-control-matrix-*` / `cache-headers-*` | 4 | 缓存头可控性/矩阵 | 3.4.90–3.4.91 |
| `image-budget-*` / `static-source-ab-*` / `concurrency-*` | 3 | 图片预算、静态源 A/B、并发 | 3.4.84–3.4.96 |
| `pwa-*` | 5 | PWA 检查、离线截图、更新检查 | 历史 |
| `tmp-*` | 27 | 临时脚本/中间数据 | **不作验收依据**，引用前先确认是否已被正式证据取代 |
| 其他 | 约 20 | 账号破坏性检查、弱网、低配、屏幕矩阵脚本、旧技术报告 | 见文件本身；`技术测试报告-20261117-v3.4.47-48.md` 为历史报告 |

## 4. 引用规则

1. **优先级**：`result.json` / `summary.json` / `README.md` > 原始日志 > 截图。截图只证明“当时看到了”，不证明全链路。
2. **写全路径**：例如 `qa-results/sw-409-auto-3.5.40-20261207/result.json`，不要只写“测试通过”。
3. **状态要带**：`PASS` / `FAIL` / `BLOCKED` / `TEMPLATE` / `历史`；不能把历史 3.5.39 的结果写成当前 3.5.40 的结果。
4. **边界要带**：模拟器/桌面视口/CDP 近似不能写成真机；本地 409 模拟不能写成线上真实 409。
5. **旧结论先核对**：`409-proof-20261206`、`fallback-page-20261206`、`recover-auto-20261206` 都是旧架构证据；其中“静态兜底页 60 秒自动回跳”不适用于当前 `gh-pages/fallback/` 的完整游戏镜像。
6. **凭证不落盘**：证据目录不得放 API key、Cloudflare token、cookie、账号密码；已有目录里也不要新增。

## 5. 新增证据约定

```text
qa-results/<任务名>-<YYYYMMDD>/
  README.md        # 目标、环境、结论、边界
  result.json      # 机器可读结果
  *.png            # 关键截图
  *.log            # 原始日志（如被 .gitignore 忽略，记录生成命令）
```

- 目录名用“任务-日期”，不要用 agent id / session id。
- `README.md` 必须写：对象版本、环境、执行命令、通过/失败项、未覆盖边界。
- 新目录完成后，在本文第 2 节加一行；如果是当前版本的关键证据，同时加到第 1 节。
- 只改文档/证据不升版本；改源码才按项目规则 `+0.0.1`。

## 6. 已知缺口

- `409-proof-20261206/`、`fill-gap/`、`lighthouse/`、`network-background-20261202-1454/`、`offline-ux-20261206/`、`recover-auto-20261206/`、`save-compat/`、`screen-matrix-20261202-1230/`、`sw-update/`、`uptime-rollup-20261206/` 没有 README；引用前先补上下文，别把目录名当结论。
- `android-*` 全部是模拟器/阻塞/模板，不是真机验收。
- 真实线上 409 的 SW 302 仍缺证据；`qa-results/retest-20261207/` 尚未生成，等按三端复测流程执行后补。
