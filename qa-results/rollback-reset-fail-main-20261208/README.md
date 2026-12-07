# reset 失败负例并入主流程（v3.5.61，2026-12-08）

- `deploy-suite.txt`：`bash tools/test_box_cron_deploy.sh` 全量主流程，**254 通过 / 0 失败**；情形 25 覆盖 reset 失败。
- `auto-rollback.txt`：`bash tools/test-auto-rollback.sh`，**4/4 OK**，保留快跑回归。
- `npm-test.txt`、`account.txt`、`account-e2e.txt`、`cloud.txt`、`cloud-large.txt`：回归输出。
- `online.txt`：05:15 CST 部署后线上版本、health、首页、关键资源与盒内状态验收。

情形 25 在 C19 正常回滚到 `3.5.32` 后创建 `3.5.35` 坏提交，假 git 只拒绝 `git reset --hard 3.5.32`；断言坏 HEAD、`failed.sha`、兜底页与同一失败提交跳过自愈。默认全量测试不再依赖 `ROLLBACK_ONLY=1` 才能覆盖这条路径。

复跑：

```bash
bash tools/test_box_cron_deploy.sh
bash tools/test-auto-rollback.sh
```
