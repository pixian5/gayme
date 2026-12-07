# 自动回滚 reset 失败负例（v3.5.60，2026-12-08）

- `fixture.txt`：`ROLLBACK_ONLY=1 bash tools/test_box_cron_deploy.sh` 完整输出。
- `auto-rollback.txt`：`bash tools/test-auto-rollback.sh` 输出，**4/4 OK**。
- `deploy-suite.txt`：完整部署流程测试，**242 通过 / 0 失败**。
- `npm-test.txt`、`account-e2e.txt`、`cloud-large.txt`：回归输出。
- `online.txt`：04:48 CST 部署后线上 `/VERSION`、health、首页、关键资源与盒内脚本/状态验收。

本负例模拟自动回滚的 `git reset --hard PREV` 失败：部署前的 `git reset --hard CUR` 必须成功，只有回滚目标被假 git 拒绝。断言坏 `HEAD`、`failed.sha`、兜底页，以及同一失败提交再跑时直接退出、不自愈覆盖。

复跑：

```bash
bash tools/test-auto-rollback.sh
bash tools/test_box_cron_deploy.sh
```
