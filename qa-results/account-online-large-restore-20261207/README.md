# v3.5.45 6 MiB 大包第二设备恢复证据

- 时间：2026-12-07 14:05 CST
- 版本：`3.5.45`；构建指纹 `3.5.45-1b03897b`
- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`
- 视口：390×844；Chromium 1169；真实 Node/SQLite 生产账号服务
- 结论：**5/5 PASS**；6 MiB 恢复 9 槽 / 1800 条；4 MiB 对照恢复 9 槽 / 1800 条；临时账号已注销；`pageErrors/consoleErrors/httpErrors=0`

## 用例

| 用例 | 结果 |
|---|---|
| health | `/VERSION=3.5.45`、`/api/health version=3.5.45/database=ok` |
| upload-6mib | PUT 200，`rev1`，`bytes=6291456`，9 槽，`sha256=35eb1f28b85815da6f53e6e986ec1922cb6f9424ea6b796fcd1446eefa76e96a` |
| restore-6mib | 恢复前 0 槽；恢复后 9 槽/1800 条；`localStorageBytes=29313`；`storedPrefix=ZL1:`；`storedLength=19047`；`exportBytes≈6288794`；`rev1` 未变 |
| restore-4mib | 上传 `rev2`、`bytes=4194304`；第二设备恢复后 9 槽/1800 条；`localStorageBytes=25947`；`storedPrefix=ZL1:`；`exportBytes≈4191642` |
| delete-account | 注销确认 1 次；注销后 `/api/saves=401`；`deleted=true` |

## 根因证据

`quota-probe.txt` 是主站页面内实测（写入后立即删除）：

- 4 MiB：成功，`chars=4194304`；
- 5 MiB / 5.5 MiB / 6 MiB：全部 `QuotaExceededError`，信息为 `Setting the value of 'quota_probe_tmp' exceeded the quota.`

因此 6 MiB 存档原样写入 Chromium localStorage 必然失败，必须在写入层压缩或改用其他存储。

## 修复

- `js/save-codec.js`：超过 1 MiB 的字符串用 fflate zlib level 6 压缩，写 `ZL1:` 前缀；读取透明解压；压缩不划算或损坏时回退原串。
- `js/fflate.js`：fflate 0.8.2 UMD 浏览器构建（MIT）。
- `js/saves.js`：`_write` 编码，`_read` / `exportData` / `importData` 备份 / `_load*` 解码；`lastImportError` 保留导入失败原因。
- `js/saves-title.js`：标题页快速存档先解码。
- `js/account.js`：账号进度先解码；恢复失败按配额 / 格式分流，文案都声明“本机存档未改变”。

## 文件

- `result.json`：5 个用例、6 MiB/4 MiB 上传与恢复数字、sha256、压缩字段、错误数组。
- `run.txt`：5 条 PASS 摘要。
- `console.txt`：`pageErrors/consoleErrors/httpErrors` 为空；仅注销确认 dialog。
- `run.mjs`：可复跑脚本；真实主站临时账号；`finally` 注销。
- `quota-probe.mjs` / `quota-probe.txt`：localStorage 配额实测。
- `npm-test.txt`：`npm test 91/91`。
- `test-cloud-timeout.txt`：`test:cloud:timeout 1/1`。
- `test-account-e2e.txt`：`test:account:e2e 1/1`。
- `01-second-device-restore-6mib.png`：6 MiB 恢复后读档面板，9 个“恢复-1…恢复-9”槽位（滚动到顶部）。
- `02-second-device-restore-4mib.png`：4 MiB 对照恢复后读档面板。
- `03-account-deleted.png`：临时账号注销成功提示，本机存档仍保留。

## 复跑

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/account-online-large-restore-20261207/run.mjs
```

## 边界

- 6 MiB 是页面内构造的协议压力包，历史文本高度重复，压缩率极高（落盘 19,047 字符）；真实剧情文本压缩率会低一些。
- 没有改云端 6 MiB 上限，也没有改 IndexedDB；只是 localStorage 写入层适配。
- 不是真机 iPhone/Android/微信内置浏览器。
- `npm run test:persistence` 未纳入：Playwright 缺 `chromium_headless_shell-1248`，启动失败，属测试环境问题。
