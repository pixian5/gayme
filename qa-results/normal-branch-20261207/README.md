# 普通分支实跑（v3.5.40 / 2026-12-07 08:17 CST）

- 结论：`TRUE_UNBROKEN | id true_unbroken | type LOOP ENDING | title 未 破 环 | nodes 11 | pageerror 0 | http>=400 0`
- 主站：`https://8090-agqxoy6u363jxgfugf2onqxbm4.instabox.tech/`
- 版本：`3.5.40`（`main-version.txt`）
- 入口：标题页 `button[data-action="trueend"]`，进入 `true_end_entry`
- 路线：`true_choice` 选普通项“一个敢走进别人人生的人。”，进 `true_6 → true_7 → true_8 → true_9 → true_ending`
- 结局：`true_unbroken` / `LOOP ENDING` / “未 破 环”；结局页可见“你替她回了一封信，也写下自己；但真正的樱花信还没有合成。”

## 预置口径

仅在标题页预置三线 GOOD：

- `Saves.unlockEnding("shiyu_good")`
- `Saves.unlockEnding("xiazhi_good")`
- `Saves.unlockEnding("sunian_good")`

没有预置 `true_end`，没有合成 `樱花信`，`loopCount=0`。因此：

- `true_choice` 只显示 3 个普通选项，没有“★ 「樱花信」—— 把祭信与未寄信合在一起 ★”隐藏项；`hiddenSakuraOption=false`。
- 普通分支不依赖合成材料，也不会误入 `true_break_loop` / `true_break_4` / `true_break_ending`。

## 结果与状态

- 节点共 11 个：
  `true_end_entry → true_2 → true_3 → true_4 → true_5 → true_choice → true_6 → true_7 → true_8 → true_9 → true_ending`
- 结局页 `#ending-screen` 可见，`ending.id=true_unbroken`、`ending.type=LOOP ENDING`、`ending.title=未 破 环`。
- 结局后存档状态：`true_unbroken=true`、`true_end=false`、`afterword=false`。
- 点“返回标题”后：`button[data-action="trueend"]` 可见，`button[data-action="afterword"]` 不可见；普通分支没有误开“樱海后日谈”。
- `pageerror=0`；HTTP `>=400` 响应 0。

## 边界

- 三线 GOOD 仍是 `Saves` 测试夹具预置，不是自然三线通关。本轮证明的是“三线门槛满足后，普通选项到 `true_unbroken`”，不证明自然获取路径。
- 普通分支没有自由写信和玩法节点；本轮没有、也不需要后日谈玩法解法。
- 普通分支到 `true_unbroken` 不会把 `true_end` 设为已解锁，也不会让后日谈按钮出现；这一点由返回标题后的状态与截图复核。

## 文件

- `normal-title.png`：标题页，“★ 真结局 ★”按钮可见。
- `normal-choice.png`：`true_choice` 仅 3 个普通选项，无隐藏“樱花信”。
- `normal-end.png`：`true_ending`，`LOOP ENDING / 未 破 环`。
- `normal-return-title.png`：返回标题后，“真结局”在、“樱海后日谈”不在。
- `result.json`：完整结果、选项、节点链、状态与错误。
- `normal.txt`：运行日志。
- `normal.mjs`：可复跑脚本。
- `main-version.txt`：主站 `/VERSION`。
