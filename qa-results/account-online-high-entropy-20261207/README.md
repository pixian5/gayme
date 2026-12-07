# 高熵 6 MiB 第二设备恢复失败路径（v3.5.45）

- 时间：2026-12-07 14:40 CST
- 对象版本：`3.5.45`（产品代码未改，仅补验收）
- 环境：本地 `server/index.mjs`（Node 22 + 临时 SQLite）+ Chromium 1169；390×844 移动视口；两个独立 browser context 模拟两台设备
- 执行：`node qa-results/account-online-high-entropy-20261207/run-local.mjs`
- 结果：**有本机数据 7/7 PASS；空设备对照 5/5 PASS**，两组 `pageErrors=0`、`consoleErrors=0`、`httpErrors=0`
- 验收口径：**按配额（2026-12-07 14:58 总输g拍板）**。只要求配额不足时安全失败、旧档不丢、提示正确；不要求任何 6 MiB 包必然失败，不引入 IndexedDB/分片。

## 为什么用本地服务

线上 Instabox 盒子在上一轮线上高熵尝试后进入 `machine_cooldown`（至 `2026-12-07T08:46:38Z`，16:46 CST），`/VERSION` 与 `/api/health` 都返回 409，无法继续线上操作。本轮改用同一份产品代码 + 真实 Node 账号服务 + 临时 SQLite 验收；产品静态页、压缩、`localStorage` 配额与恢复逻辑均与线上一致，但不宣称是线上证据。

## 构造与关键数字

- 第一设备：真实注册临时账号 → 生成 9 槽 × 200 条历史，精确 `6291456 B`；历史文本由 93 个可打印 ASCII 字符随机生成（排除 `"` 与 `\`，避免 JSON 转义改变字节口径），接近不可压缩。
- 存档 JSON 原始 `6290882 B`；`SavesCodec.encode` 后约 `5,132,700 chars`（多次运行 5,132,649–5,132,908），压缩率 **0.816**，前缀 `ZL1:`；上传成功 rev1、`6291456 bytes`、9 槽。
- 第二设备（失败组）：全新 context 先写入 2 个本机旧槽（各 3000 条历史，localStorage 摘要 `1569453 B`，其中自动进度键 `478977` 字符）+ 一份 3000 条本机自动进度；再登录并点「从云端恢复」。
- 第二设备（空设备对照）：全新 context 不写任何本机存档，直接登录恢复同一高熵包。

## 用例

| 用例 | 结果 | 证据 |
|---|---|---|
| 高熵包构造 | PASS | 6,291,456 B；压缩后约 5,132,700 chars；ratio 0.816 |
| 第一设备上传 | PASS | rev1；6,291,456 bytes；9 槽；sha256 `9d4483653e73…`（失败组最终跑） |
| 第二设备恢复触发配额失败 | PASS | `Saves.lastImportError=sakura_letters_saves_v2/QuotaExceededError`；`AccountUI.state.message` 为「本机存储空间不足，无法恢复云端存档；本机存档未改变」 |
| 失败后本机存档不变 | PASS | 2 槽 → 2 槽；本地各键长度 + SHA-256 前后完全一致；云端 rev1 → rev1 |
| 提示可见 | PASS | 390×844 视口内提示框 `y=739.7 height=58`，底部可见 |
| 空设备恢复高熵包 | PASS | 0 槽 → 9 槽；1800 条；`localStorageBytes` 116 B → 7,726,041 B |
| 临时账号注销 | PASS | 注销后 `/api/saves` 返回 401；本机存档保留 |

## 关键边界（不要误读）

- 高熵包压缩后约 **5,132,700 字符 < 5 MiB（5,242,880）单键上限**。空设备对照已经实测：**能成功写入并恢复 9 槽/1800 条**，`localStorageBytes` 是 7,726,041 B（UTF-8 计法，不是配额字符数）。因此本组失败来自“第二设备已有约 1.57 MB 本机存档 + 自动进度”，合并后超过配额。它验证的是**已有本机数据时的安全失败**，不是“6 MiB 高熵包单包必然超配额”。
- **口径已拍板：按配额。** 即只要求“配额不足时必须安全失败、旧档不丢、提示正确”，本组满足；不要求“任何 6 MiB 包都必须失败”，因此空设备能恢复不算失败项，也不做 IndexedDB/分片改造。
- `localStorageBytes` 是 `new Blob([key,value]).size` 的 UTF-8 字节数，不是浏览器配额字符数；不能用它单独判断是否超配额。
- 本机旧槽 `saves` 键会被导入时整体替换，旧槽本身不会额外占配额；真正占配额的是不会被主存档替换的自动进度键 `sakura_letters_autosave_v2`（本用例写入 3000 条）和本机其它键。
- 线上曾尝试的高熵包（5,132,982 字符）在只有 2 个本机旧槽、没有大自动进度时恢复成功；失败需要额外占用配额的数据，本轮已补上。

## 文件

- `run.mjs`：主验收脚本（支持 `PROD_BASE`、`CHROME_PATH`）
- `run-local.mjs`：本地 Node + 临时 SQLite 包装
- `result.json`：有本机数据失败组 7/7（只存 localStorage 每键长度+SHA-256，不存原始大字符串）
- `result-empty.json`：空设备恢复组 5/5
- `run.txt` / `console.txt`：失败组用例与浏览器错误日志
- `run-empty.txt` / `console-empty.txt`：空设备组用例与日志
- `01-high-entropy-restore-failed.png`：第二设备配额失败提示
- `02-account-deleted.png`：临时账号注销成功
- `03-empty-device-restore.png`：空设备恢复后账号面板显示 9/9、云端 6.00 MB

## 未完成

- 线上临时账号 `rnd25228122` 因盒子冷却未能注销；待 16:46 CST 后清理。
- 尚未在线上复跑；线上盒子冷却结束后应补一次真实环境失败路径，或明确接受本地同代码证据。
