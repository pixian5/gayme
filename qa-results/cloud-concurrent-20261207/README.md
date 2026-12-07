> **后续（v3.5.42）**：本文“风险（未改产品）”列出的多进程丢更新已修复，见 [cloud-multiprocess-20261207](../cloud-multiprocess-20261207/README.md) 与 [修并发报告](../../docs/20261207-1233-修并发原子修订号-v3.5.42-Doubao.md)。本文保留 v3.5.41 单进程验收现场。

# 云存档并发验收（v3.5.41，2026-12-07 11:09 CST）

## 结论

`CONCURRENCY | cases 6/6 | api 1×200 + 5×409 | read 20/20 | ui 1 win 1 conflict | force rev5 | auto rev6 | pageErrors 0`

- 6 个客户端用同一个 `baseRevision=1` 同时 PUT：只有 1 个 200、5 个 409 `save_conflict`，云端只前进到 rev2，没有丢更新。
- 1 个 PUT 与 20 个 GET 并发：20 个 GET 都拿到完整的 rev2 或 rev3，没有半个包、没有串槽，最终 rev3。
- 两台真实浏览器同时手动上传：1 台成功、1 台冲突；冲突方显式点“用本机覆盖云端”后 rev4→rev5，最终内容为覆盖方。
- 两台设备自动同步同时触发：只有 1 台推进 rev6，另一台 `autoPaused=true`、出现冲突选择，不静默覆盖。
- `pageErrors=0`；产品源码未改，版本仍 `3.5.41`。

## 环境与运行

- 项目：`/home/user/gayme-v3470`，`main`，v3.5.41。
- 账号服务：真实 Node `server/index.mjs` + 临时 SQLite，随机端口，不写线上库。
- 浏览器：Chromium 1169，390×844，`isMobile=true`、`hasTouch=true`。
- 命令：

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cloud-concurrent-20261207/run.mjs
```

- 结果：`result.json` 的 `ok=true`、`passed=6`、`total=6`、`pageErrors=[]`。
- 回归：`npm test` 87/87、`npm run test:syntax` 1/1（`npm-test.txt`、`test-syntax.txt`）。

## 用例（初始化 1 + 并发 5）

| # | 用例 | 结果 | 关键数据 |
|---|---|---|---|
| 1 | 初始化 rev1 与单槽 | PASS | rev1；槽 1=`并发-base`；9 个位置 |
| 2 | 6 并发同 `baseRevision` 的 PUT | PASS | 200=1、409=5；rev2；胜者 `并发-0`；历史版本仅 rev1 |
| 3 | PUT 与 20 个 GET 并发 | PASS | PUT 200→rev3；20/20 GET 都是完整 rev2 或 rev3；无半包 |
| 4 | 两台浏览器同时手动上传 | PASS | C 成功、D 冲突；云端 rev4=`双设备-C` |
| 5 | 冲突方显式覆盖 | PASS | rev4→rev5；内容=`双设备-D`；成功提示可见 |
| 6 | 两台设备自动同步同时触发 | PASS | rev6=`自动-E`；E 未暂停；F `autoPaused=true`、conflict=true |

## 并发实现核对

- `server/api.mjs` 先 `store.saveByUser()` 读当前修订号，再 `store.replaceSave()`；`replaceSave()` 内是 `BEGIN IMMEDIATE` 事务，旧版本归档、新版本写入、历史裁剪三步原子完成。
- 单 Node 进程内，`readJson()` 之后到 `replaceSave()` 之间没有 `await`，事件循环不会插入另一个请求；因此本轮 6 个同 base PUT 只成功 1 个。
- `force=true` 只豁免修订号冲突，不豁免 `empty_overwrite` / `progress_shrink`；UI 冲突块必须点“用本机覆盖云端”，本轮覆盖路径通过。
- 自动同步冲突走 `handleAutoFailure()`：设置 `conflict` 与 `autoPaused=true`，消息为“自动同步暂停：云端已被其它设备更新，请选择保留哪一份”，不会继续自动上传。

## 风险（未改产品）

- **当前并发安全依赖单 Node 进程**。`saveByUser()` 在 `replaceSave()` 的 `BEGIN IMMEDIATE` 之前，如果以后改成多 worker / 多容器共享同一个 SQLite，两个进程可能都读到 revN，然后都写 revN+1；修订号不会冲突，后写者覆盖先写者。
- 若要多进程，需把“读当前 revision + 比对 baseRevision”移进同一个 `BEGIN IMMEDIATE` 事务，或用 `UPDATE ... WHERE user_id=? AND revision=?` 的条件更新并在影响行数为 0 时返回 409。
- 当前部署仍是单进程，本轮 6/6 只证明单进程 + 本地 SQLite；不能把结论外推到多进程/多实例。

## 未覆盖与边界

- 多 Node 进程/多容器共享同一 SQLite 的并发；本轮只在代码层标注风险，未做双进程实验。
- 两台设备同时 `force=true` 的 last-write-wins；本轮只测“一方先失败、再显式 force”。
- 9 槽/6 MiB 大包并发、弱网下并发上传、30 秒超时与重试。
- 8 个以上并发压力、长时间 soak、线上正式账号、真实 iPhone/Android 真机。
- `GET` 一致性只测 20 个并发读；不是数据库一致性证明。

## 证据

- `result.json`：机器结果（6/6、pageErrors）。
- `console.txt`、`run.txt`：运行输出与逐项摘要。
- `01-ui-conflict.png`：两台浏览器同时上传后的冲突选择。
- `02-ui-force.png`：冲突方显式覆盖后 rev5。
- `03-auto-conflict.png`：自动同步冲突后 `autoPaused` 与冲突块。
- `run.mjs`：可复跑脚本。
- `npm-test.txt`、`test-syntax.txt`：回归输出。
