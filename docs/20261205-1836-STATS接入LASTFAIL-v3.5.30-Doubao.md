# STATS 接入 LASTFAIL v3.5.30

- 时间：2026-12-05 18:36 CST
- 版本：3.5.30
- 模型：Doubao

## 需求

让失败现场可以从 STATS 和连续失败告警直接打开：

- `--deploy-history [N]` 的 `DEPLOY STATS` 末尾追加最近一次失败现场。
- 连续失败达到 3 次时，`ALERT` 行后追加同一 `LASTFAIL` 行。
- 没有失败记录时输出 `LASTFAIL: none`。

## 实现

`tools/box_cron_deploy.sh` 新增 `deploy_last_fail_line()`：

1. 从 `DEPLOY_FAIL_DIR` 取最近修改的 `deploy-fail-*.log`。
2. 读取行数，按 `$REPO` 前缀转成相对路径；默认显示 `logs/deploy-fail-YYYYMMDD-HHMM.log`。
3. 输出格式：`LASTFAIL: <路径> (<行数> lines)`。
4. 无文件时输出 `LASTFAIL: none`。

接入点：

- `show_deploy_history()`：`DEPLOY STATS` 之后调用；历史文件缺失时也输出 `LASTFAIL: none`。
- `deploy_summary()`：
  - 先写部署历史；
  - 再保存本轮失败现场；
  - 最后计算连续失败；`ALERT` 后打印并记录同一 `LASTFAIL` 行。
  - 顺序保证当前失败文件先落盘，告警里的 LASTFAIL 不会指向上一次。
- 连续失败仍只对 `FAIL` / `TIMEOUT` 计数，`SKIP` 不计。

## 输出样例

无失败现场：

```text
DEPLOY STATS: total=10 ok=7 fail=1 timeout=1 skip=1 last=FAIL
LASTFAIL: none
```

有失败现场：

```text
DEPLOY STATS: total=10 ok=7 fail=1 timeout=1 skip=1 last=FAIL
LASTFAIL: logs/deploy-fail-20261205-1837.log (6 lines)
```

连续失败：

```text
ALERT: 连续失败 4 次
LASTFAIL: logs/deploy-fail-20261205-1837.log (6 lines)
```

## 测试

- `bash -n tools/box_cron_deploy.sh`：通过。
- `bash tools/test_box_cron_deploy.sh`：全部通过；新增 STATS 的 `LASTFAIL: none`、连续失败告警后紧跟 `LASTFAIL` 的断言。
- `npm test`：87/87。
- `npm run test:syntax`：1/1。
- `bash tools/test_verify_release.sh`：6/6。
- 构建指纹：`3.5.30-d3d6a6be`。

## 注意

- `LASTFAIL` 选的是最近修改的现场文件，不依赖 `deploy-history.tsv` 的最后一行。
- 路径默认相对仓库；`DEPLOY_FAIL_DIR` 指到仓库外时显示绝对路径。
- 行数来自 `wc -l`，空文件显示 `(0 lines)`。
