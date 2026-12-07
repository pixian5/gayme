# v3.5.52 弱网补传文案收尾验收（2026-12-07 21:16 CST）

## 结论

**PASS。** 真实主站 `3.5.52` + 真实临时账号，CDP 模拟 600ms RTT / 下行 100kbps / 上行 24kbps（`cellular3g`），两段弱网场景均通过，且场景 2 的接收标签文案已从「本机存档已变化，待上传到云端」收尾为「另一标签已上传到云端」：

1. 源标签在 5 秒防抖内关闭：接收标签自动补传 **1 次 PUT**，revision `1→2`，耗时 **24,156ms**，其中 PUT **16,120ms**，提示「已自动补传另一标签的存档」，`dirty=false`。
2. 源标签保持打开、自己上传：源标签上传 **30,840ms**（跨过 8 秒补传窗口），接收标签只等锁，没有发第二个 PUT；合计 **1 次 PUT**，revision `2→3`，`receiverAutoError=null`，`dirty=false`，接收标签最终文案为 **「另一标签已上传到云端」**。

账号注销 200，`/api/auth/me` 返回 `user=null`，pageerror/console error 0。

## 环境与数据

- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`
- `/VERSION=3.5.52`；`/api/health` 为 `ok=true/version=3.5.52/database=ok`
- 浏览器：Chromium 1169，390×844，移动视口
- 弱网：`Network.emulateNetworkConditions`，latency 600ms、download 12,800 B/s、upload 3,072 B/s、`cellular3g`
- 脏数据：快存槽 `dialogPreview` 追加 45,000 个 `x`，上传包约 45 KB
- 上传超时：脚本把 `uploadTimeoutMs` 调到 90s，避免测试超时先于上传完成
- 临时账号：`e2e_weak_649277718`（已注销）

## 结果明细

| 场景 | PUT | revision | 上传耗时 | 关键状态 |
|---|---:|---|---:|---|
| 源标签防抖内关闭，接收标签补传 | 1 | 1→2 | 16,120ms（关闭到完成 24,156ms） | `message=已自动补传另一标签的存档`、`dirty=false` |
| 源标签保持打开并自己上传 | 1（合计） | 2→3 | 30,840ms（到完成 40,072ms） | 接收标签 `message=另一标签已上传到云端`、`dirty=false`、`receiverAutoError=null` |

## 证据

- [result.json](result.json)：结构化结果
- [run.txt](run.txt)：完整运行日志，含 `WEAKNET_AUTO_CATCHUP_OK`
- [01-weaknet-catchup.png](01-weaknet-catchup.png)：补传后 rev2、45.4 KB、绿色提示「已自动补传另一标签的存档」
- [02-weaknet-source-open.png](02-weaknet-source-open.png)：源标签上传后 rev3、89.3 KB、已同步
- [03-weaknet-receiver-synced.png](03-weaknet-receiver-synced.png)：接收标签最终显示「另一标签已上传到云端」
- [run.mjs](run.mjs)：可复跑脚本

复跑：

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/weaknet-message-fix-20261207/run.mjs
```

## 边界与观察

- 这是 CDP 网络模拟，不是真机运营商链路；只跑了一轮，不是连续稳定性门禁。
- 45KB 包在 24kbps 上已经需要 16–31 秒；6 MiB 大包未在弱网重跑。
- 修复只处理「源标签已上传成功、接收标签仍在等锁」这一类残留文案；上传失败、冲突、待核对等提示不会被覆盖。
- 未覆盖 Safari/iOS、private mode、标签崩溃后的 120 秒 localStorage 租约。
