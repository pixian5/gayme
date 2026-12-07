# 云存档待核对跨刷新验收（v3.5.47）

- 时间：2026-12-07 16:35 CST
- 代码：`js/account.js` v3.5.47，`tests/browser/cloud-timeout.e2e.mjs`
- 环境：本地真实 Node 账号服务 + 临时 SQLite + Chromium 1169，390×844，测试超时 1.2s（产品默认 30s）
- 命令：`GAYME_QA_OUT=qa-results/cloud-offline-persist-20261207 npm run test:cloud:timeout`

## 证明什么

1. 服务端已提交、响应丢失：客户端超时后核对 sha256，rev2 收尾，不误报失败。
2. 请求未达服务端就超时：云端 rev 不动；恢复后重试成功 rev3。
3. 长断网：服务端已提交 rev4、超时后的第一次核对 GET 被掐断；`localStorage["gayme_upload_uncertain"]` 写入 `username / sha256 / localKey / baseRevision / gen`，等待刷新。
4. **刷新页面后**：启动阶段用 `/api/auth/me` 带回的 rev4 + sha256 与待核对 payload 直接比对；本机内容指纹仍是同一份，哈希一致，直接按成功收尾。`PUT` 次数仍为 1、rev 保持 4、`conflict=false`、`uncertain=false`、`dirty=false`，不需要再点上传；提示“已上传到云端（断网恢复后确认）”。
5. **待核对期间本机换档**：再制造一次 rev5 的待核对，随后把本机槽位改成另一份内容再刷新。旧 `localKey` 不匹配，待核对状态被清掉，进入冲突选择（`conflict=true`、rev5、`PUT` 仍为 1），不会静默覆盖云端。

## 结果

- `1/1 PASS`；内部 5 个用例全过：
  - `CASE timeout-commit rev=2`
  - `CASE timeout-unconfirmed 1277ms`
  - `CASE timeout-retry rev=3`
  - `CASE timeout-long-offline resolve rev=4 put=1 localSlots=1`
  - `CASE timeout-long-offline-stale conflict=true rev=5 put=1`
- 截图：`04-long-offline-resolved.png`（刷新后自动收尾、无冲突）、`05-stale-conflict.png`（本机换档后冲突）。
- 原始输出：`run.txt`。

## 边界

- 本测试是 CDP route 模拟断网，不是真机运营商；测试超时 1.2s，不是产品默认 30s。
- 只测 1 个槽位的小包；6 MiB 长断网已有 `cloud-offline-reconcile-20261207` 证据，但未在该 6 MiB 脚本里做刷新恢复。
- 稳定内容指纹忽略会随页面加载/卸载变化的 `sakura_letters_autosave_v2` 与 `sakura_letters_stats_v2`；槽位/收集/设置变化仍会使旧待核对状态作废。
- 启动自动收尾依赖 `/api/auth/me` 返回云端 `sha256`；若该元信息缺失，则保留待核对，等下次手动/自动重试时再 GET 比对。
