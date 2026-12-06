# 外部探针验证快照（2026-12-06 13:02 CST）

本目录是 v3.5.52 GitHub Actions 外部探针首次手动验证的证据。探针从 GitHub 托管 runner（盒外）打公网 `/VERSION`，不是盒内 cron。

| 项 | 值 |
|---|---|
| workflow | `.github/workflows/uptime-probe.yml`；workflow id 442664229；state active |
| 运行 1 | 47611035400；workflow_dispatch；conclusion success；`200 ok`；TTFB 0.250087s |
| 运行 2 | 47611060511；workflow_dispatch；conclusion success；`200 ok`；TTFB 0.234749s |
| 最终 tsv | `uptime-probe.tsv`，2 行数据；第 2 轮 `RESTORE | run 47611035400 | rows 1`，证明 artifact 追加生效 |
| artifact | 名称 `uptime-probe`，保留 90 天；每次运行包含当时完整历史 |
| schedule | 05:00–05:16Z 三个 5m 窗口无 `event=schedule`；同仓库旧 `soak` 计划晚 5h48m–15h27m |

## 取回历史

```bash
gh run download <run-id> -R pixian5/gayme -n uptime-probe -D ./probe
cat ./probe/uptime-probe.tsv
```

## 边界

- GitHub 计划任务最短 5 分钟，但平台可能延后；它保证“盒外视角 + 409 到期后继续请求”，不保证精确 5 分钟节拍。
- 409 冷却时 workflow 连续两次非 200 会失败并触发 GitHub 通知；冷却期间仍按计划继续请求，到期后的请求就是唤醒请求。
- artifact 只保留 90 天；超过 90 天的历史需另存到对象存储或日志服务。
