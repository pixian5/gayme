# 线上可用性审计快照（2026-12-06 12:00 CST）

本目录是 v3.5.50 可用性审计的原始证据，均从 InstaBox 盒子 `/data/home/gayme-deploy/logs/` 原样拉取，未改数值。

| 文件 | 来源 | 说明 |
|---|---|---|
| `edge-ttfb.tsv` | `logs/edge-ttfb.tsv` | 27 个有效边缘样本，2026-12-06 05:49–11:50 CST；列为 time/dns/tcp/tls/ttfb/total，单位 ms |
| `selfcheck-history.tsv` | `logs/selfcheck-history.tsv` | 34 次部署自检，2026-12-05 17:24–12-06 11:51 CST；全部 200/OK |
| `probe-history.tsv` | `logs/probe-history.tsv` | 41 次外部探针，2026-12-05 15:18–12-06 11:51 CST；全部 PROBE OK |
| `online-health-now.txt` | 本机 `tools/online-health.sh` | 2026-12-06 12:00 CST 的 5 项巡检；5/5，p95 1,496ms |

结论与完整事件表见 `docs/20261206-1200-线上可用性7天审计-v3.5.50-Doubao.md`。注意：请求窗口是 7 天，但实际日志只覆盖 20.6h；盒内巡检与站点同盒，409 冷却时会出现空窗而不是失败行，不能把 `fail 0` 当作 7 天 100% 可用。
