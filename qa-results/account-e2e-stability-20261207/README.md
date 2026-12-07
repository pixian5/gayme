# 跨标签上传锁稳定性验收（v3.5.53）

- 日期：2026-12-07 22:18 CST
- 版本：`3.5.53`，构建指纹 `3.5.53-7429605c`
- 目标：消除 `test:account:e2e` 跨标签同时上传段“首跑偶发 15s 超时”，并验证锁后读到旧 `revision` 的竞态已修复。

## 结论

| 项目 | 结果 |
| --- | --- |
| 原版复现 | 24 次出现 1 次 `Timeout 15000ms` |
| 诊断版复现 | 3 次抓到 409 冲突现场 |
| 锁探针 | PUT1/PUT2 均 `baseRevision=1`，B 收到 409 |
| 修复后全量回归 | `npm test 91/91`、`test:syntax 1/1`、`test:account 36/36`、`test:account:e2e 1/1`、`test:cloud 7/7` |
| 修复后连续 e2e | **20/20 PASS**，0 失败 |
| 每轮锁断言 | `puts=1 / maxActive=1 / skipped=1`（Web Locks 与降级锁各一次） |
| 每轮补传断言 | `AUTO_CATCHUP | puts=1 | revision=4 | dirty=false` |
| 每轮面板 revision | 两标签均为 `2`，跳过标签不再显示旧 rev |
| 线上真实账号 | 1/1 PASS；Web Locks `revA=revB=2`、降级锁 `revA=revB=3`，均 `puts=1/maxActive=1`；补传 `puts=1/rev3→4/dirty=false`；注销 `user=null`、errors=[] |

## 目录

```text
repro/
  run-24.txt     原版第 24 次超时（只有 Timeout，无现场）
  debug-3.txt    诊断版首次抓到冲突现场
  probe-20.txt   锁探针：PUT1/PUT2 均 baseRevision=1，B 409
  meta-1.txt     正常场景 saveMeta / refresh 日志
final/
  npm-test.txt、syntax.txt、account.txt、account-e2e.txt、cloud.txt
stable/
  stable-1..20.txt  最终构建连续 20 次 e2e
online/
  online-result.json、run.txt  真实主站 3.5.53 + 临时账号 e2e_lock_653730893
  05..07 五张截图           Web Locks A/B、降级锁 A/B、自动补传
```

## 复跑命令

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  npm run test:account:e2e
```

连续 20 次时逐轮保存输出，检查每份都含：

```text
MULTI_TAB_LOCK | puts=1 | maxActive=1 | skipped=1
MULTI_TAB_LOCK_FALLBACK | puts=1 | maxActive=1 | skipped=1
AUTO_CATCHUP | puts=1 | revision=4 | dirty=false
# pass 1
# fail 0
```

## 根因摘要

`localStorage` 跨渲染进程同步存在传播窗口：A 标签写完新 `revision` 并释放锁，B 标签立即拿锁、读共享 `localMeta` 仍可能拿到旧值，于是用旧 `baseRevision` 再发 PUT，云端返回 409，测试等到冲突文案后 15s 超时。修复是拿到锁后等 50ms 再读共享状态，并在跳过上传时补刷云端元信息。

## 边界

- 50ms 是经验窗口，未做故障注入和跨浏览器证明。
- 锁是客户端协调，不是安全边界；多设备并发仍靠服务端 CAS。
- `final/` 与 `stable/` 是本地 Node 账号服务 + 临时 SQLite + Chromium 1169 的证据；`online/` 是真实主站 3.5.53 + 真实临时账号的复验，账号已注销。
