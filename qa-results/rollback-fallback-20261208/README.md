# 部署兜底页验证（v3.5.59，2026-12-08）

- `auto-rollback.txt`：`bash tools/test-auto-rollback.sh` 完整输出，3/3 OK；`always` / `timeout` 的 `fallback=yes`，`newonly` 为 `no`。
- `deploy-suite.txt`：`bash tools/test_box_cron_deploy.sh` 完整输出，242 条断言通过、0 条失败；含 timeout、主 JS 始终 404、健康回滚后仍不完整三条兜底断言，以及同一失败提交重试时兜底页保留。
- `npm-test.txt`：`npm test` 91/91；账号 e2e 输出见 `account-e2e.txt`（指定现有 Chromium，1/1）。
- `online.txt`：2026-12-08 04:27 CST 线上验证；`/VERSION=3.5.59`、health 3.5.59、首页正常且无兜底标记、关键资源全 200、盒内安装脚本已含 `serve_emergency_page`。
- `result.json`：机器可读汇总；含 `FAILED_SHA == HEAD` 自愈保护口径（无新提交退出保留兜底页，有新提交跳过自愈直接部署）与线上结果。

复跑：

```bash
bash tools/test-auto-rollback.sh
bash tools/test_box_cron_deploy.sh
```
