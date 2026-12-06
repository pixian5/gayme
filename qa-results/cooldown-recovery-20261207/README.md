# 冷却恢复证据（2026-12-07）

- 用途：保存 InstaBox 免费盒 `machine_cooldown` 的冷却期基线，以及 06:34:16 恢复后主站/fallback 的核验结果。
- 冷却期：`until=2026-12-06T22:34:16Z`（2026-12-07 06:34:16 CST）；05:29 实测 `retry-after: 3869`；06:28:47 实测 `retryAfterSeconds=329`。
- 恢复结果：主站 `200 / 3.5.40`；`/api/health` `ok=true / database=ok`；`online-health 5/5 / fail 0`；fallback `PASS 5/5`；浏览器开局并推进到第二句；SW 第三次加载已接管，缓存 `sakura-v3.5.40`。
- 性能口径：默认本地 8098 的 FIRST P95 `184.8ms > 180ms`，`verify_release` 整体 exit 1；首样本基址切到主站的同一自检 FIRST `125.2ms` PASS，整体 exit 0；单独主站 3 次 P95 `141.1ms` PASS。
- 报告：`docs/20261207-0642-冷却后主站恢复实测-Doubao.md`。

## 文件

| 文件 | 内容 |
|---|---|
| `pre-cooldown-at.txt` | 冷却基线采样时间 |
| `pre-cooldown.code.txt` / `pre-cooldown.headers.txt` / `pre-cooldown.body.json` | 冷却期 409、`retry-after`、`machine_cooldown` / `until` |
| `fallback-before.txt` | 冷却期 fallback `PASS 5/5` |
| `recovery.version.code.txt` / `.body` / `.headers.txt` | 恢复后 `/VERSION` 的 HTTP 码、正文、响应头 |
| `recovery.health.json` | `/api/health` 原始 JSON |
| `recovery.online-health.txt` | 5 项在线健康 |
| `recovery.verify-release.txt` | 首轮发布自检（本地 8098 未启动，FIRST 连接失败） |
| `recovery.verify-release-full.txt` | 本地 8098 启动后的完整自检（核心 20/20；FIRST 246.7ms FAIL） |
| `recovery.verify-release-main-first.txt` | 首样本基址切到主站后的完整自检（核心 20/20；FIRST 125.2ms PASS；exit 0） |
| `recovery.first-sample-full.json` / `recovery.first-sample.json` | 本地首轮 FIRST 原始数据 / 单独 5 次复测（P95 184.8ms） |
| `recovery.first-sample-main.json` / `recovery.first-sample-main-full.json` | 主站单独 3 次（P95 141.1ms）/ 主站口径完整自检 FIRST（125.2ms） |
| `recovery.inp.json` / `recovery.inp-main.json` | 本地 INP 88ms / 主站 INP 112ms |
| `recovery.fallback.txt` | fallback `PASS 5/5` |
| `recovery-browser.json` / `recovery-browser-play.json` | 首页/标题/开局/第二句；SW 接管与缓存 |
| `recovery-sw-control.json` | 三次加载的 SW 注册、激活、接管记录 |
| `recovery-main-title.png` / `recovery-main-play.png` | 标题页 / 第二句截图 |

> `verify_release` 整体未通过是 FIRST 首样本硬门，不是版本、健康、响应头或敏感路径失败。真实线上 409 的 SW 302 仍需下一次冷却的持久化 profile，不能用本地模拟替代。
