# WAKE LOOP 证据（2026-12-06）

- `cron-root.txt`：root crontab 中与站点/定时器相关行。
- `cron-user.txt`：用户 x 的 crontab；其中 1 分钟探针打 127.0.0.1:28964，属于 xxsy，不是 gayme。
- `systemd-timers-before.txt`：安装前没有任何 gayme/sakura/wake timer。
- `probe-inventory.txt`：站点探针频率、上次/下次触发。
- `cooldown-gap.txt`：冷却 145m35s 内盒内 cron 全部停摆。
- `wake-check-409.txt`：脚本把 409 判为 ok、退出 0。
- `wake-log.txt`：安装后 systemd timer 的首条 200 记录。
- `wake-timer.txt`：timer 安装状态与 NEXT/LAST。

结论：盒内只有 cron；cron 在 `machine_cooldown` 期间不会运行，补盒内 timer 也不能自唤醒。

附加：`wake-203-fix.txt` 记录 06:43:54 的 203/EXEC（rsync 覆盖执行位），以及改为 `/bin/bash` + 100755 后的 06:44:28 成功记录。
