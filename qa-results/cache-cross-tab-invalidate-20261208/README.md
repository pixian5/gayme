# 跨标签缓存失效专项（v3.5.58）

- 时间：2026-12-08 02:58 CST
- 版本：`3.5.58`，构建指纹 `3.5.58-9f601cdf`
- 环境：真实 Node 账号服务 + 临时 SQLite + Playwright Chromium 1169，390×844
- 结论：**本地 9/9 PASS、线上 9/9 PASS**，`errors=[]`，临时账号均 `DELETE 200`

## 证明什么

v3.5.57 的包缓存只在同一标签监听 `sakura:local-changed`；A 标签改设置、图鉴、旗标或 `Saves.clearAll()` 时，B 标签可能继续拿旧 payload 上传。本专项验证 v3.5.58 的 `Saves.isCloudRecordKey()` + 账号模块 `storage` 监听能让 B 失效，同时不把设置变化误标成“待上传存档”。

## 结果

| 用例 | 结果 |
|---|---|
| baseline-upload | A 首传 rev1 |
| b-cache-warm | B 完整上传后 `payloadMiss=1`，缓存已热 |
| cross-tab-invalidate | A 改 `textSpeed=43`，B `invalidations 0→1` |
| cross-tab-not-dirty | B `dirtyGen 0→0`、`dirty=false` |
| rebuild-after-invalidate | B 再传 `payloadMiss 1→2`，确实重新打包 |
| remote-settings-updated | 云端 rev3、`textSpeed=43` |
| cross-tab-clear-invalidate | A `Saves.clearAll()`，B `invalidations 1→6`（线上 1→5） |
| cleanup-delete | 临时账号注销 200 |
| page-errors | 0 |

## 文件

- `run.mjs`：专项脚本，自带临时服务与账号清理；`BASE` 可指向线上
- `result.json` / `run.txt`：本地结果与日志
- `online/result.json` / `online-run.txt`：2026-12-08 03:01 CST 线上主站复跑结果

## 复跑

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/cache-cross-tab-invalidate-20261208/run.mjs
```

## 边界

- 只覆盖 Chromium 同源双标签；Safari/iOS、private mode、整机断电未测。
- 跨标签改设置不自动上传，是 v3.5.57 的既定语义；本专项只保证下一次上传不丢设置。
