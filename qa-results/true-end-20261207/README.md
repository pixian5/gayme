# 真结局实跑证据（v3.5.40，2026-12-07 08:00 CST）

## 结论

- 基址：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 结果：`true_end`，`TRUE ENDING`，标题“樱 花 信 · 破 环”，结局页可见。
- 节点链共 15 步：`true_end_entry → true_2 → true_3 → true_4 → true_5 → true_choice → true_break_loop → true_break_2 → true_break_3 → true_break_4 → true_break_5a → true_break_6 → true_break_7 → true_break_8 → true_break_ending`
- 在 `true_choice` 实际选中隐藏项：`★ 「樱花信」—— 把祭信与未寄信合在一起 ★`
- 在 `true_break_4` 实际填写自由信并点“寄出”。
- `pageerror` 0；HTTP `>=400` 响应 0。

## 前置条件（测试夹具，必须和“自然三线通关”区分）

本次不是从零重打三条 GOOD 线，而是在同一浏览器 profile 里先用存档 API 预置：

1. 解锁 `shiyu_good`、`xiazhi_good`、`sunian_good`；
2. 写入合成结果 `祭信`、`未寄信`、`樱花信`；
3. 设置 `loopCount=1`，满足 `true_choice` 隐藏项的 `minLoop: 1`。

随后刷新页面，标题页出现“★ 真结局 ★”，点击该按钮进入 `true_end_entry`，后续全部用真实点击/填写/提交完成。

这意味着：

- 能证明真结局入口判定、合成隐藏项、自由写信、`true_end` 结局页在 v3.5.40 线上可用；
- 不能证明“三个 GOOD 结局可以从零自然打出并同时留在同一存档”，也不能证明标题按钮在自然存档下一定出现；
- 预置只做前置门槛，没有跳过真结局分支本身。

## 文件

| 文件 | 内容 |
|---|---|
| `true-end-title.png` | 刷新后标题页，`★ 真结局 ★` 按钮可见 |
| `true-choice.png` | `true_choice`，隐藏项“樱花信——把祭信与未寄信合在一起”可见并已选中 |
| `true-letter.png` | `true_break_4` 自由写信节点，文本框、“寄出”按钮与 0/200 计数 |
| `true-end.png` | `true_break_ending`，`TRUE ENDING / 樱 花 信 · 破 环` |
| `result.json` | 基址、预置结果、结局对象、15 步节点链、错误与截图清单 |
| `true-end.txt` | 终端原始日志（SEED、标题按钮可见、节点链、CHOICE、LETTER、结果 JSON） |
| `trueend.mjs` | 本轮一次性 Playwright 脚本；默认主站，可用 `PLAY_BASE_URL` / `OUT_DIR` 覆盖；只作证据复现，不是 `npm test` 门禁 |

## 边界

- 未跑 `true_unbroken` 普通分支；后日谈已在 `qa-results/afterword-20261207/` 单独实跑（`true_end` 为夹具预置），但不是本轮真结局后自然续跑；本地构建与 fallback 未跑。
- 未把预置存档伪装成自然三线通关。
- 产品源码未改，版本仍 `3.5.40`；本目录只新增 QA 证据与文档。
