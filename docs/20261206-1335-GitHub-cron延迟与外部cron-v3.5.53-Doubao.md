# GitHub cron 真实延迟与外部 cron 选型（v3.5.53）

> 2026-12-06 13:35 CST。只做测量、选型和配置文档；不注册账号、不改站点代码。
> 产品版本仍 3.5.34。

## 一、GitHub schedule 延迟

数据源：GitHub REST API，最近 30 天 `event=schedule` 的运行；仓库只有 `soak` 有历史 schedule。`soak` 计划 `10 18 * * *`（每天 18:10 UTC）；延迟 = `run_started_at - 实际开始前最近一次计划时刻`。

| run | 计划 UTC | 实际开始 UTC | 延迟 |
|---|---|---|---:|
| `47308232253` | 12-03 18:10 | 12-04 09:37:18 | **927.3m** |
| `47457514018` | 12-04 18:10 | 12-05 00:52:37 | **402.6m** |
| `47585240193` | 12-05 18:10 | 12-05 23:58:36 | **348.6m** |

`n=3`，nearest-rank、分钟四舍五入：p50 **403m**、p90 **927m**、max **927m**、超 5 分钟 **3/3=100%**。n=3 时 p90 等于 max，不是 30 天稳定分位；workflow 2026-12-03 12:59Z 才加入，30 天窗口内只有 3 个应有计划点。

`uptime-probe` 的 `*/5` 在 05:00–05:16Z 三个窗口内 **0 个 schedule run**，只有手动 run。结论：GitHub schedule 是“尽力而为”队列，不能当 5 分钟保活；`5 分钟` 只是 cron 字段，不是实际节拍。

## 二、三个免费外部 cron 对比

| 服务 | 最小间隔 | 信用卡 | 免费额度 | GET + 判状态码 | 失败重试 / 告警 |
|---|---|---|---|---|---|
| cron-job.org | **1 分钟** | 否（免费，无需付款） | job 数无硬上限（fair use）；每 job 60 次/小时；30s 超时 | GET；HTTP 非成功状态记为失败 | 失败次数阈值可设 1；邮件/webhook/Slack 等；无自动重试 |
| Cloudflare Worker Cron | **1 分钟** | 否 | 5 个 Cron Trigger/账户；10 万请求/天；10ms CPU/请求 | 需自己写 Worker `fetch()` 并读 `response.status` | **无内置重试/告警**；要自己接邮件/IM，成本在代码 |
| UptimeRobot | **5 分钟** | 否 | 50 monitors；5 分钟检查；5 个集成 | HTTP(S) GET；可自定义 `Up HTTP Status Codes`（设为仅 200） | 自动重试 3 次（连接类间隔 20s、应用类 10s）；邮件告警；可设延迟/重复 |

## 三、选型

`CRON REALITY | runs 3 | delay-p50 403m | delay-p90 927m | delay-max 927m | over5m 100% | pick uptimerobot | path docs/external-cron-setup.md`

选 **UptimeRobot**，不选另外两个：

- cron-job.org 能做到 1 分钟，但它的“失败通知”是 job 失败计数，不是 HTTP 监控的“连续失败才 Down”；没有 UptimeRobot 那种 3 次自动重试，409 期间容易单次抖动就发信。
- Cloudflare Worker Cron 最灵活，但要自己写代码、自己接告警；免费 Cron 没有内置失败重试/邮件，等于把“外部探针”变成“再维护一个 Worker”。
- UptimeRobot 只需邮箱注册、5 分钟、免费、无信用卡；HTTP GET 可直接判 200/409，自动重试 3 次后邮件告警。它仍然**不能阻止** 409，只能在冷却到期后的下一次检查把盒子叫醒；5 分钟检查意味着唤醒最多再晚约 5 分钟，但比 GitHub 的小时级可靠。

## 四、配置

完整“注册后 3 步粘贴”的字段在 [`docs/external-cron-setup.md`](external-cron-setup.md)。核心：

- URL：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/api/health?probe=uptimerobot`
- Method：`GET`
- Interval：`5 minutes`
- Timeout：`20 seconds`
- Up HTTP Status Codes：只留 `200`
- Alert：注册邮箱；Notification Delay `0`；Repeat `0`
- 失败重试：平台自动 3 次，连接类 20s 间隔、应用类 10s 间隔；不需要手填
- 409/4xx/5xx/000/超时：全部判 Down，触发邮件

## 五、边界

- UptimeRobot 免费版检查间隔是 5 分钟，不是“第 0/5/10 分钟精确触发”；仍有平台调度抖动。
- 409 是 InstaBox `machine_cooldown`，UptimeRobot 只能在到期后叫醒，不能阻止冷却。
- 邮件告警依赖 UptimeRobot 账户邮箱；文档不写个人邮箱，注册后自己填。
- 免费版 50 monitors、5 个集成；一个 monitor 够用，不要把 50 个额度当 SLA。
- 需要“5 分钟内发现 + 1 分钟内叫醒”时，UptimeRobot 免费版不够；只能上付费 1 分钟或 Cloudflare Worker + 自建告警。

## 六、证据

- `qa-results/github-cron-20261206/schedule-runs.json`：30 天 schedule 原始响应
- `qa-results/github-cron-20261206/delay.tsv`：计划/实际/延迟
- `qa-results/github-cron-20261206/README.md`：口径与限制
