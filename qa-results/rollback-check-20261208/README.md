# 自动回滚检查（2026-12-08 03:35 CST）

- 版本：`3.5.58`；线上 `/VERSION=3.5.58`、health `version=3.5.58`、首页 200。
- 命令：`bash tools/test-auto-rollback.sh`（离线夹具，不碰线上文件/容器/cron）。
- 结论：**ROLLBACK TEST 3/3 OK**；线上一轮 3.5.58 部署为 `OK`，没有新的 `ROLLED_BACK`。

## 三条负例

| 用例 | 结果 | 说明 |
|---|---|---|
| `newonly` | `ROLLED_BACK` exit 0 | 仅新版本主 JS 404，自动滚回上一提交；`failed=bf7a695`、`head=a3fd441`、`web=3.5.32` |
| `always` | `FAIL` exit 1 | 新旧版本都坏，回滚后仍失败；保留现场，`failed=aab8b6e`、`web=3.5.32` |
| `timeout` | `FAIL` exit 1 | selfcheck 超时同样进入失败收尾；`failed=fb2f60c`、`web=3.4.62` |

原始输出见 `run.txt`，机器结果见 `result.json`。

## 盒内现状

- `deploy-history.tsv` 共 910 条数据：`OK=121`、`SKIP=789`、`FAIL=0`、`TIMEOUT=0`、`ROLLED_BACK=0`；最后一条为 `2026-12-07 19:33:04 UTC 3.5.58 SKIPPED`。
- 最近一次部署 `3.5.58` 于 `19:00:20 UTC`、`19:03:22 UTC`、`19:09:21 UTC` 均为 `OK`，自检 `5/5`。
- `/var/lib/sakura-deploy` 下没有 `failed.sha`、没有 `incomplete`；不存在被坏提交卡住的部署。

## 最近一次真实回滚（历史）

- 时间：`2026-11-29 07:51:05 UTC`（15:51 CST）。
- 提交 `a4de358` 因 `index.html` 里账号开关 meta 找到 2 处（应为 1 处），健康检查失败，自动回滚到 `664fb4e`。
- 同一天 `08:03:05 UTC` 提交 `8ba7706`（v3.4.74）部署成功，故障已闭环。
- `/var/lib/sakura-deploy/alert-rollback-a4de358` 是这次回滚的一次性告警去重标记，不是当前回滚状态；本轮未删除。

## 结论

自动回滚链路可用：能滚回上一提交的 `ROLLED_BACK`；回滚后仍坏或超时会明确 `FAIL` 并保留证据。当前 3.5.58 没有被回滚。
