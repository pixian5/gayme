# 整局试玩证据（v3.5.40，2026-12-07）

- 目标：从头到尾走通剧情、选项、玩法、结局面，确认不是“只到第二句”或“只过节点图”。
- 版本：`3.5.40`；指纹 `3.5.40-995b69b9`；`CACHE_VERSION=sakura-v3.5.40`。
- 本地：`http://localhost:41792`（`tests/browser/playtest.e2e.mjs` 自带静态服务）。
- 主站：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`；07:19 复核 `/VERSION=3.5.40`、`/api/health` 为 `ok=true / database=ok / version=3.5.40`。
- 执行：headless Chromium 1169，390×844，真实点击/拖动，最大 1200 步；每个画像独立 context。

## 结论

`FULL PLAY | local 5/5 PASS | main lazy PASS | main careful PASS | endings shiyu_good/sunian_good | console errors 0`

- 本地五画像全部到达结局：`lazy=shiyu_good`、`careful=shiyu_good`、`explore=sunian_good`、`fast=shiyu_good`、`loop=shiyu_good`；快通自动收尾 32 次，学姐线入口已进入，控制台错误 0。
- 主站 `lazy` 整局：`shiyu_good`，299 步 / 49.1s，跳过 85 个玩法，控制台错误 0。
- 主站 `careful` 整局：`shiyu_good`，338 步 / 166.3s，完成 45 个玩法、兜底 40 个，控制台错误 0；这条覆盖了主站的玩法点击链路。
- 另跑一条独立主站整局脚本：300 次循环 / 209 个节点步，结局页可见，正文为“GOOD ENDING 回头 她终于敢回头，看见自己开始活下去。”，`pageerror=0`、HTTP ≥400 响应 0。

## 测试竞态修复

第一次五画像虽然都到结局，但整体失败：

```text
快通画像结局时 skipMode 被关掉——“已读快通”覆盖不成立
```

根因在测试启动顺序，不在产品剧情：`setup()` 调 `newGame()` 后只等 150ms 就点教程并开 `#btn-skip`；此时 story 尚未就绪，`newGame()` 异步加载完成后再次进入 `startNewGameState()`，把 `skipMode` 重置为 `false`。修复只改 `tests/browser/playtest.e2e.mjs`：

- `setup()` 先等 `window.__game.state.currentNode` 非空、`body` 退出 `title-mode`，再点教程/注入已读节点/开快进。
- 新增 `PLAY_BASE_URL`，默认仍跑本地 `http://localhost:41792`；可对主站/fallback 复用同一套点击逻辑。
- 产品源码未改，版本保持 `3.5.40`。

## 结果表

| 环境 | 画像 | 结局 | 步数/耗时 | 玩法 | 控制台错误 |
|---|---|---|---:|---|---:|
| 本地 | `fast` | `shiyu_good` | 135 / 80.2s | 快通 32，兜底 2 | 0 |
| 本地 | `lazy` | `shiyu_good` | 261 / 84.2s | 跳过 85 | 0 |
| 本地 | `loop` | `shiyu_good` | 289 / 90.0s | 跳过 84，学姐线已进入 | 0 |
| 本地 | `careful` | `shiyu_good` | 297 / 208.5s | 完成 45，兜底 40 | 0 |
| 本地 | `explore` | `sunian_good` | 312 / 215.7s | 完成 45，兜底 40 | 0 |
| 主站 | `lazy` | `shiyu_good` | 299 / 49.1s | 跳过 85 | 0 |
| 主站 | `careful` | `shiyu_good` | 338 / 166.3s | 完成 45，兜底 40 | 0 |

## 证据文件

| 文件 | 内容 |
|---|---|
| `local-five-after-fix.txt` | 本地五画像修复后完整日志（全部 PASS） |
| `local-five-before-fix.txt` | 修复前日志（五画像均到结局，但 fast 的 `skipMode` 断言失败） |
| `local-fast-after-fix.txt` | 修复后 fast 单跑 |
| `local-fast-after-base-url.txt` | 加 `PLAY_BASE_URL` 后本地 fast 回归 |
| `main-lazy-play.txt` | 主站 lazy 整局日志 |
| `main-careful-play.txt` | 主站 careful 整局日志（45 个玩法完成） |
| `main-full-play.json` | 独立主站整局脚本结果（300 次循环 / 209 节点步 / 结局页可见） |
| `main-full-ending.png` | 主站 GOOD ENDING 结局页截图 |
| `main-version.txt` / `main-health.json` | 07:19 主站版本与健康 |
| `npm-test-after-play.txt` | `npm test` 87/87 |
| `syntax-after-play.txt` | `npm run test:syntax` 1/1 |

## 未覆盖边界

1. 本轮主站只跑 `lazy` 与 `careful` 两条；主站 `explore/loop/fast` 未单跑。
2. 五画像只到 `shiyu_good` 与 `sunian_good`；`true_end`、后日谈、完整学姐线结局、存档写入/读取、全部音频/CG 未单独覆盖。
3. `fallback` 整局未重跑，沿用 04:44 的第二句级证据。
4. `playtest` 是真人点击模拟，不是真人主观体验；不能替代视觉/文本审校。
