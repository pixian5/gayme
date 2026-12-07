# 云存档空槽验收（v3.5.41，2026-12-07 10:54 CST）

## 结论

`EMPTY SLOT | ui 11/11 | holes 4/9 rev1 | restore 4/9 | delete rev2 3/9 | all-empty rev3 0/9 | pageErrors 0`

- 9 个手动槽中出现 4 个空槽时，存档、读档、导入、删除、上传、跨设备恢复均只影响目标槽；空位没有被压紧或串位。
- 删除中间槽后上传，云端仍保留 9 个位置；第二设备恢复后该槽为空，其余已填槽内容不变。
- 全部手动槽清空、但自动进度仍存在时，上传成功（`progress.slots=0`、`hasAutosave=true`、`rev3`）；第二设备恢复为 9 个空位。
- 产品源码未改，版本仍 `3.5.41`；本轮只新增 QA 脚本、证据与文档。

## 环境与运行

- 项目：`/home/user/gayme-v3470`，`main`，v3.5.41。
- 账号服务：真实 Node 服务 `server/index.mjs` + 临时 SQLite，随机端口，不写线上库。
- 浏览器：Chromium 1169，390×844，`isMobile=true`、`hasTouch=true`。
- 运行：

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cloud-empty-slot-20261207/run.mjs
```

- 结果：`result.json` 的 `ok=true`、`passed=11`、`total=11`、`pageErrors=[]`。
- 回归：`npm test` 87/87、`npm run test:syntax` 1/1（见 `npm-test.txt`、`test-syntax.txt`）。

## 用例

| # | 用例 | 结果 | 关键断言 |
|---|---|---|---|
| 1 | 空槽显示与按钮 | PASS | 9 行；空槽 2/4/6/8 显示“空槽位 / — 空 —”，无删除/导出按钮；已填槽有删除/导出 |
| 2 | 空槽存档只填目标槽 | PASS | 在空槽 2 点“存档”，已填 6/9；槽 2 节点为当前 `prologue_1`；其余 3/5/7 仍空 |
| 3 | UI 删除中间槽只清空目标 | PASS | 删除槽 5 后已填 4/9；槽 5 为空；槽 1/3/7/9 名称保持 |
| 4 | 空槽读档提示且不改节点 | PASS | `loadFromSlot(1)` 前后均为 `prologue_1`；提示“该槽位为空”；`Saves.exportSlot(1)=null` |
| 5 | 带空槽上传保持 9 个位置 | PASS | rev1；云端 9 个位置；空槽 2/4/5/6/8 为 `null`；槽 1/3/7/9 名称保持；`progress.slots=4` |
| 6 | 第二设备恢复空槽不压紧 | PASS | 本机 4/9；空槽仍为 2/4/5/6/8；已填槽内容一致 |
| 7 | 删除已填槽后上传 rev2 | PASS | rev2；槽 1 为空；槽 3/7/9 保持 |
| 8 | 第二设备恢复 rev2 槽 1 清空 | PASS | 本机 3/9；槽 1 为空；槽 3/7/9 保持 |
| 9 | 全部手动槽为空仍可上传 | PASS | 自动进度存在；rev3；云端 9 个空位；`progress.slots=0`、`hasAutosave=true` |
| 10 | 第二设备恢复全空槽 | PASS | 本机 0/9；9 个位置均为 `null`；恢复成功 toast 已出现后才判定 |
| 11 | 空槽导入只填目标槽 | PASS | 从空槽 5 导入合法 JSON；本机 1/9；槽 5=`导入空槽/prologue_2`；其余 8 槽仍空 |

## 关键代码事实

- `Saves.deleteSave(slot)` 会把目标槽置 `null`；删的是 `lastSlot` 时一并清空，写入失败回滚旧槽和 `lastSlot`。
- `Saves.exportData()` 原样导出 9 项 `slots`，空槽是 `null`；服务端 `progressOf()` 只统计非空对象，所以不会把 `null` 当成存档。
- 云端上传不压缩 `slots`：9 项中的 `null` 保持在原下标；跨设备恢复用整包导入，空位不会前移。
- 云存档 `empty_overwrite` 只在“云端有进度且本机完全无进度”时拦截；全部手动槽为空但自动存档仍在时，`hasProgress=true`，因此上传是允许的。这是本轮实测行为，未改产品。
- 空槽导入走 `Saves.importSlot()`，要求 `nodeId` 为非空字符串；本轮使用合法 JSON，未覆盖损坏文件/非法结构。

## 证据

- `result.json`：机器结果（11/11、pageErrors）。
- `console.txt`：完整运行输出。
- `run.txt`：逐项 PASS/FAIL 摘要。
- `01-empty-slots.png`：保存面板中的空槽与“空槽位”文案。
- `02-restored-empty.png`：第二设备恢复全空槽后的读档面板。
- `03-import-empty.png`：空槽 5 导入成功，其余槽仍空。
- `npm-test.txt`、`test-syntax.txt`：回归输出。
- `run.mjs`：可复跑脚本。

## 未覆盖与边界

- 未测“9 个手动槽全空且没有任何自动进度”时的 `empty_overwrite` UI 确认路径；服务端已有 `empty_overwrite` 用例，本轮没有重跑账号 API 套件。
- 未测损坏/非法 JSON 导入空槽、导入超大文件、导入后立即上传。
- 未测 9 槽/6 MiB 大包在弱网下的空槽上传与超时；空槽包体很小，不代表大包。
- 未测线上正式账号、跨设备并发删除/冲突、真实 iPhone/Android 真机。
- 390×844 桌面 Chromium 模拟，不是真机；截图只证明当时 UI，不替代 `result.json`。
