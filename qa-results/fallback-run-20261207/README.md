# 线上备用站实跑（v3.5.40）

- 目标：`https://pixian5.github.io/gayme/fallback/`
- 时间：2026-12-07 08:47 CST
- 版本：`3.5.40`；指纹 `3.5.40-995b69b9`；`gh-pages` `6888dea`
- 结论：`verify 5/5`；普通分支 11 节点到 `true_unbroken`；SW 首访后第 2 次刷新接管；槽位 0 存读档往返通过；`pageerror=0`、HTTP `>=400` 0。

## 1. 发布检查

```bash
bash tools/verify-fallback.sh --wait 3
```

结果见 `verify-fallback.txt`：base 指纹、`VERSION=3.5.40`、`sw.js` 302/409/cache、JS、图片 5 项全部 PASS。

## 2. 普通分支

```bash
PLAY_BASE_URL='https://pixian5.github.io/gayme/fallback/' \
OUT_DIR='/home/user/gayme-v3470/qa-results/fallback-run-20261207' \
node qa-results/normal-branch-20261207/normal.mjs
```

结果见 `result.json`、`normal-fallback.txt`：

- 只预置 `shiyu_good` / `xiazhi_good` / `sunian_good`，不预置 `true_end`，不合成“樱花信”。
- `true_choice` 只有 3 个普通项，无隐藏“樱花信”。
- 节点链 11 个，结局 `true_unbroken` / `LOOP ENDING` / “未 破 环”。
- 结局后 `true_end=false`、`afterword=false`；返回标题“樱海后日谈”未出现。

## 3. SW 与存读档

```bash
node qa-results/fallback-run-20261207/fallback-save-load.mjs
```

结果见 `fallback-save-load.json`、`fallback-save-load.txt`：

- 首访后第一次刷新已写入 `sakura-v3.5.40` 缓存，但 `controller=false`；第 2 次刷新 `controller=true`，SW 接管。
- 在 `prologue_2` 写入槽位 0，刷新后 `Saves.load(0).nodeId=prologue_2`，再 `loadFromSlot(0)` 回到同节点。
- `pageErrors=[]`、`consoleErrors=[]`；`ERR_ABORTED` 仅来自刷新中断字体/BGM 请求，不是 404。

## 4. 证据

- `normal-title.png` / `normal-choice.png` / `normal-end.png` / `normal-return-title.png`
- `fallback-title.png` / `fallback-play.png` / `fallback-loaded.png`
- `verify-fallback.txt`、`normal-fallback.txt`、`result.json`
- `fallback-save-load.json`、`fallback-save-load.txt`、`fallback-save-load.mjs`

## 5. 边界

- 三线 GOOD 是 `Saves` 夹具预置，不是自然三线同档。
- 只点了普通分支第一个文案；另外两个文案、后日谈、真结局、完整整局、全部音频/CG 未在本轮覆盖。
- 存读档只验槽位 0 的单次往返，不覆盖 9 槽、自动存档、云存档或跨设备。
