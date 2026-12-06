# 保活审计证据快照（2026-12-06 12:36 CST）

本目录是 v3.5.51 保活失效审计的原始/派生证据，均来自 InstaBox 盒子 `instabox-sbjp`，未改数值。不要在这里放 API key、Cloudflare token 或 `box_ip_sync.sh` 全文。

| 文件 | 来源 | 说明 |
|---|---|---|
| `root-crontab.txt` | 盒内 `sudo crontab -l` | 只收录与本审计相关的 `sakura-deploy`、`edge-watch`、`edge-baseline` 三条 root 计划任务；其余无关任务未收录 |
| `watchdog-gaps.txt` | `/var/log/box_service_watchdog.log` | 1 分钟 watchdog 的 >20 分钟空窗；用于定位实际停机/恢复 |
| `deploy-gaps.txt` | `/var/log/sakura-deploy.log` | 3 分钟部署巡检的 >20 分钟空窗；与 watchdog 交叉核对 |
| `edge-watch-tail.txt` | `/var/log/sakura-edge-watch.log` | 12-05 22:50Z–12-06 04:30Z 的边缘采样尾部 |
| `machine-info.txt` | InstaBox API | 当前 state、`cooldownUntil`、tier、maxMachines；不含密钥 |

结论与四事件表见 `docs/20261206-1236-保活失效审计-v3.5.51-Doubao.md`。注意：`watchdog` 是本地 systemd 检查，不是外部 HTTP 探针；它能给出“盒子最后活着的分钟”，但不能证明站点对外可用。
