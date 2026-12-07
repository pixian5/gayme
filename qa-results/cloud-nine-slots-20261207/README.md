# 云存档 9 槽测试（v3.5.40）

- 时间：2026-12-07 09:09 CST
- 结论：`NINE SLOTS | slots 9 | upload rev1 | restore 9/9 | load 9/9 | single-slot rev2 | pageErrors 0`
- 测试：`npm run test:cloud:slots`（`tests/browser/cloud-nine-slots.e2e.mjs`）
- 结果：`tests 1 / pass 1 / fail 0`，`duration_ms 15111.465178`
- 原则：真实 Node 账号服务 + 临时 SQLite + Chromium；不创建线上账号、不写线上云存档。

## 覆盖链路

1. 本机写入 9 个槽位（slot 0–8），每槽不同节点、不同名称；断言 `lastSlot=8`，`Saves.data.slots` 9/9。
2. 打开存档面板：渲染 9 行，序号 1–9，标题逐槽对应（slot 0 带“快存”）。
3. 注册临时账号并手动上传：云端 `rev1`，9 个槽位完整、顺序一致、名称一致。
4. 新浏览器上下文登录并“从云端恢复”：本机 9/9，节点与名称逐槽一致。
5. 打开读档面板：渲染 9 行；逐槽调用 `loadFromSlot(i)`，9/9 回到各自节点。
6. 只改第 5 槽（slot 4）后再次上传：云端 `rev2`，第 5 槽更新，其余 8 槽节点与名称不变。
7. 原设备重新取回 `rev2`：第 5 槽更新，其余 8 槽保持。
8. 两个浏览器上下文 `pageErrors=0`。

## 证据文件

- `test-cloud-slots.txt`：TAP 原始输出，含 `NINE_SLOTS_RESULT` 行。
- `result.json`：机器可读摘要。
- `README.md`：本说明。

## 边界

- 9 槽数据通过 `Saves.save`/`Saves.renameSave` 写入（与槽位存档共用同一存储函数），不是逐槽点击 9 次存档按钮；存档面板渲染 9 行与读档面板 9 行已单独断言。
- 使用临时 SQLite 与随机端口；未在线上正式库注册账号、上传或删除云存档。
- 未覆盖：真实弱网/断网、超大存档/配额、跨设备并发冲突、云端历史版本在 9 槽下的多版本回滚、线上生产账号闭环。
