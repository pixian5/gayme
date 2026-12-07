# 线上 6 MiB 待核对刷新（v3.5.47）

- 时间：2026-12-07 17:44–17:45 CST
- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`
- 版本：`3.5.47`
- 临时账号：`r636671165`（已注销）
- 结果：**22/22 PASS**
- 入口：`run.mjs`；原始输出 `run.txt`；断言 `result.json`

## 证明什么

真实主站上，本机已有一份 **9 槽 × 200 条、精确 6 MiB** 的存档；上传时服务端已经提交到 `rev2`，但客户端等待响应超时，超时后的第一次核对 `GET /api/saves` 也被掐断。此时刷新页面，启动阶段应直接用 `/api/auth/me` 带回的 `rev2 + sha256` 自动收尾：

- 不再发第二次 `PUT`；
- `revision` 保持 2，不重复前进；
- 不误弹 409 冲突；
- `gayme_upload_uncertain` 被清除；
- 本机 9 槽 / 1800 条历史不丢。

## 与旧 6 MiB 脚本的关键区别

旧脚本 `cloud-offline-reconcile-20261207/run.mjs` 的 `installPayload()` 只覆盖内存里的 `Saves.exportData`，**不写入 localStorage**。刷新后覆盖消失，`payloadContentSha256()` 算出的 `localKey` 会与刷新前不同，被判定为 `stale`，不能用于跨刷新验收。

本脚本改为调用 `Saves.importData(payload)` 真正落盘：

- 9 槽 × 200 条历史，共 1800 条；
- 云端 payload（`buildCloudPayload()` 删掉 `currentSession`、`incompleteKeys` 后）精确 **6,291,456 B**；
- `Saves.exportData()` 为 **6,293,487 B**（多出当前会话快照，约 2 KB）；
- `SavesCodec.encode()` 生成 `ZL1:` 压缩值 **19,012 字符**，刷新后可由 `SavesCodec.decode()` 还原；
- 刷新后本机仍导出 9 槽 / 1800 条，`localKey` 与刷新前一致。

> 这份 6 MiB 使用可压缩文本，目的是验证“6 MiB 传输 + 本机压缩落盘 + 跨刷新指纹稳定”。高熵 6 MiB 的配额失败路径仍由 `account-online-high-entropy-20261207/` 覆盖；本目录不主张高熵包也能落盘。

## 复现

```bash
cd /home/user/gayme-v3470
node qa-results/cloud-refresh-online-6mib-20261207/run.mjs
```

可选环境变量：

- `GAYME_BASE`：默认主站地址；
- `GAYME_QA_USER`：临时账号名，默认按时间生成；
- `CHROME_PATH`：默认 `/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome`。

脚本会自动注册临时账号；成功或失败都会尝试注销，并验证旧会话 `/api/saves=401`、同账号密码重新登录 401。注销请求必须带 `X-Requested-With: gayme-account`。

## 测试参数

- 上传超时：`TIMEOUT_MS = 8000`（6 MiB 线上历史上传约 2.6 s；8 s 给服务端提交留余量）。
- 拦截逻辑：
  1. `PUT /api/saves` 先 `route.fetch()` 让主站真实提交；
  2. 延迟 `8000 + 1600 ms` 再返回响应，让客户端先超时；
  3. 第一次核对 `GET /api/saves` 在 `committed=true` 后 `route.abort("failed")`；
  4. 确认进入待核对后解除拦截，读取服务端 `rev2`；
  5. `page.reload()`，只打开账号面板让 `AccountUI` 就绪，不点上传。

## 结果

`result.json`：`ok=true`，22/22。核心数字：

| 指标 | 结果 |
|---|---|
| 首次上传 | rev1，21,551 B，9 槽 |
| 6 MiB payload | 云端 6,291,456 B；导出 6,293,487 B；压缩 19,012 字符 |
| 本机历史 | 9 槽 / 1800 条 |
| 长断网 PUT 次数 | 1 |
| 超时后服务端 revision | 2 |
| 服务端 sha256 = 待核对 sha256 | 是（`c23bb7e8bf97…`） |
| 刷新后 PUT 次数 | 1 |
| 刷新后 revision | 2 |
| 刷新后冲突 | false |
| 刷新后待核对状态 | false / 持久化键 null |
| 刷新后本机 | 9 槽 / 1800 条 |
| 提示 | “已上传到云端（断网恢复后确认）” |
| 注销 | DELETE 200；旧会话 401；重新登录 401 |
| 页面/控制台异常 | 0 |

## 边界

- 单标签页刷新，未覆盖同一账号多标签共享 `gayme_upload_uncertain` 的覆盖风险。
- 测试超时 8 s，不是产品默认 30 s；真机、微信内置浏览器未覆盖。
- 6 MiB 为可压缩文本，经 `Saves.importData()` 落盘；不是自然游玩产生的高熵 6 MiB，也不替代高熵配额验收。
- 导入后 `dirty=false`（备份导入不置脏），但 `uploadUncertain=true`、待核对键和刷新收尾均正常；本目录不把 `dirty` 当作刷新收尾的必要条件。
