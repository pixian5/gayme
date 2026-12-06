# 冷却恢复证据（2026-12-07）

- 用途：保存 InstaBox 免费盒 `machine_cooldown` 的冷却期基线，以及恢复后主站/fallback 的核验结果。
- 冷却期：`until=2026-12-06T22:34:16Z`（2026-12-07 06:34:16 CST）；05:29 实测 `retry-after: 3869`。
- 清单：`docs/20261207-0529-冷却恢复清单-Doubao.md`。

## 文件

| 文件 | 内容 |
|---|---|
| `pre-cooldown-at.txt` | 基线采样时间 |
| `pre-cooldown.code.txt` | 主站 `/VERSION` HTTP 码，期望 409 |
| `pre-cooldown.headers.txt` | 409 响应头，含 `retry-after` |
| `pre-cooldown.body.json` | 409 JSON，含 `machine_cooldown` / `until` |
| `fallback-before.txt` | 冷却期 fallback `verify-fallback.sh` 结果，`PASS 5/5` |
| `recovery.*` | 恢复后补充的版本、健康、发布门禁、fallback 结果 |
| `main-*.png` / `fallback-*.png` | 恢复后的浏览器截图（补测时添加） |

> 恢复前不要运行 `verify_release.sh`；409 是平台拒绝，不是发布失败。真实 409 的 SW 302 证据需要冷却前已接管 SW 的浏览器 profile，不能用本地模拟替代。
