# 后日谈实跑证据（v3.5.40，2026-12-07 08:10 CST）

## 结论

- 基址：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/`
- 入口：标题页“樱海后日谈”按钮（`data-action="afterword"`）
- 结果：`afterword`，`AFTERWORD`，标题“樱海以后”，结局页可见“后日谈结束 · 故事交还给今天”。
- 节点链 26 步：`afterword_entry → … → afterword_ending`。
- 5 个后日谈玩法全部实际交互并成功结算：明信片印记、时间线排序、回信分拣、留言墙、校刊校对。
- 2 个自由写信节点、2 个选项节点均实际填写/选择。
- `pageerror` 0；HTTP `>=400` 响应 0。

## 前置条件

- 先解锁 `true_end`（真结局），刷新标题页后“樱海后日谈”按钮可见。
- 本次没有重新跑真结局，也没有从零打三线 GOOD；只验证“真结局已解锁后的后日谈”这一段。
- `loopCount=0`，后日谈使用初周文本。

## 实际交互

| 节点 | 交互 |
|---|---|
| `afterword_postcard` | 选“写下”“起跑”两枚印记，点“寄出明信片” |
| `afterword_signature` | 选“写下「下次见」” |
| `afterword_reply` | 自由信填入“下次见。等你回来，也等我们各自走到想去的地方。”，点“寄出” |
| `afterword_timeline` | 按“樱花祭之夜 → 三天后 → 一周后 → 今天”排序，点“确认顺序” |
| `afterword_mailbox_reply` | 自由信填入“你可以先留在这里，慢一点也没关系。今天不用急着证明自己。”，点“寄出” |
| `afterword_mailbox_rules` | 选“先问对方需要什么，再给建议。” |
| `afterword_mailbox_triage` | 三封来信分别匹配“给她一点空间 / 把路缩成一步 / 先问她愿不愿意被听” |
| `afterword_wall` | 四张留言分别放到“公开回应 / 交还本人 / 暂不张贴 / 暂不张贴” |
| `afterword_proofread` | 六句稿件分别校对为“已有依据 / 只能推测 / 已有依据 / 只能推测 / 交还本人 / 只能推测” |

## 文件

| 文件 | 内容 |
|---|---|
| `afterword-title.png` | 标题页“樱海后日谈”入口 |
| `afterword-postcard.png` | 明信片两枚印记选择 |
| `afterword-timeline.png` | 四件事时间线排序 |
| `afterword-triage.png` | 回信分拣 |
| `afterword-wall.png` | 留言墙 |
| `afterword-proofread.png` | 校刊校对 |
| `afterword-end.png` | `AFTERWORD / 樱海以后` 结局页 |
| `result.json` | 基址、预置、结局对象、26 步节点链、错误与截图清单 |
| `afterword.txt` | 终端原始日志（SEED、标题入口、节点、SOLVE、LETTER、CHOICE、结果） |
| `afterword.mjs` | 本轮一次性 Playwright 脚本，可用 `PLAY_BASE_URL` / `OUT_DIR` 覆盖 |
| `main-version.txt` | 跑完后主站 `/VERSION` 仍为 `3.5.40` |

## 边界

- 只证明“`true_end` 已解锁后，后日谈入口与 26 节点链路可用”；不证明真结局的自然获取路径，也不证明后日谈的自然解锁路径。
- 未跑 `true_unbroken` 普通分支、本地构建、fallback 镜像。
- 产品源码未改，版本仍 `3.5.40`。
