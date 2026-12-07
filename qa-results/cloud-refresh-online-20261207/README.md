# 线上刷新自动收尾（v3.5.47）

## 结论

**20/20 PASS**。真实主站、真实临时账号，复现“服务端已提交、客户端上传超时、第一次核对 GET 也失败”后刷新页面：

- 刷新后启动阶段直接用 `/api/auth/me` 带回的 `rev2 + sha256` 自动收尾，不需要再点上传；
- `PUT` 全程仍为 **1 次**，`revision` 保持 **2**，没有重复推进；
- `conflict=false`、`uncertain=false`、`dirty=false`，`localStorage["gayme_upload_uncertain"]` 已删除；
- 本机 1 个槽位保留，提示“已上传到云端（断网恢复后确认）”；
- 临时账号注销：`DELETE` 200，旧会话 `/api/saves` 401，重新登录 401。

## 环境

- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`
- 版本：`3.5.47`（`/VERSION` 与 `/api/health` 一致，`database=ok`）
- 浏览器：Chromium 1169，390×844，移动端上下文
- 临时账号：`rf35906926`（已注销）
- 测试超时：`AccountUI._tune({ uploadTimeoutMs: 1200 })`；产品默认仍是 30s

## 复现步骤

1. 注册临时账号，首次上传得到 `rev1`。
2. 生成第二份本机存档，打开账号面板。
3. 拦截 `PUT /api/saves`：先 `route.fetch()` 让主站真实提交到 `rev2`，再延迟超过 1.2s，让浏览器客户端超时。
4. 超时后的第一次 `GET /api/saves` 用 `route.abort("failed")` 掐掉，确保进入“待核对”而不是立刻核对成功。
5. 断言 `uploadUncertain=true`、`dirty=true`、客户端 rev1、持久化键含 `username/sha256/localKey/baseRevision=1`。
6. 解除拦截，确认服务端已是 `rev2`。
7. `page.reload()` 后打开账号面板；启动阶段用 `/me` 的 rev2+sha256 自动收尾。
8. 断言 `PUT=1`、rev2、无冲突、待核对键删除、槽位保留。
9. 注销账号并验证 401。

## 证据

- `run.mjs`：可重复执行的 Playwright 脚本
- `run.txt`：原始控制台输出
- `result.json`：20 条断言明细
- `01-before-refresh-pending.png`：刷新前 rev1 + “上传超时，云端状态未确认” + 待同步
- `02-after-refresh-resolved.png`：刷新后提示“已上传到云端（断网恢复后确认）”

## 边界

- 本轮是单槽小包线上证据，不是 6 MiB 长断网刷新证据。
- 测试用 1.2s 超时，不是产品默认 30s；真机/微信内置浏览器未覆盖。
- 只验证同标签页刷新；同账号多标签共享 `gayme_upload_uncertain` 的覆盖风险未测。
