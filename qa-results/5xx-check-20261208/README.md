# 5xx 检查（2026-12-08 05:30 CST，v3.5.61）

只读检查，未改源码。

- `probe.txt`：公网连续探测结果。
- `web-status.txt`：`sakura-web` 全量/7 天/24 小时状态码统计与 4 条历史 502。
- `account-status.txt`：`sakura-account` 全量状态码统计。
- `tls-status.txt`：`sakura-tls` 7 天状态码统计。
- `result.json`：机器可读结论。

结论：**当前无 5xx；最近 7 天 0，最近 24 小时 0。** 历史仅 4 条 `/api/health` 502（2026-11-23 至 11-28 UTC），最近 7 天未复现。
