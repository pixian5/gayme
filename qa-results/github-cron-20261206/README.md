# GitHub Actions schedule 延迟证据（2026-12-06 13:35 CST）

数据源：GitHub REST API `GET /repos/pixian5/gayme/actions/runs?event=schedule&created>=2026-11-06`。仓库只有 `soak` 有历史 schedule run；`uptime-probe` 在 05:00–05:16Z 的三个 5 分钟窗口内没有 schedule run。

| 文件 | 说明 |
|---|---|
| `schedule-runs.json` | 30 天窗口内 schedule 运行原始响应（3 条） |
| `delay.tsv` | 计划时刻、实际开始、延迟分钟 |

`soak` 计划：`10 18 * * *`（每天 18:10 UTC）。计划时刻取“实际开始之前最近一次”；`delay = run_started_at - planned_at`。

分位数用 nearest-rank：`p50 = 第 ceil(0.5*n) 个`，`p90 = 第 ceil(0.9*n) 个`。n=3，所以 p90 等于 max，不能把它当 30 天稳定分位。

3 条全部超过 5 分钟；实际延迟 348.6 / 402.6 / 927.3 分钟。workflow 2026-12-03 12:59Z 才加入，30 天窗口内只有 3 个应有计划点，不是“30 天只跑 3 次”的完整样本。
