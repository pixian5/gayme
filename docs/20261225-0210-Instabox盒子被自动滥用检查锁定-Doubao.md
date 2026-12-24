# Instabox 盒子被平台自动滥用检查锁定（整站 409）· 2026-12-25 02:10

- 影响版本：v3.5.328 已推送双远端、门禁全绿，但**无法上线**；线上 v3.5.327 同时**不可访问**
- 严重度：高（玩家侧整站不可用）

## 1. 现象（实测）

```
curl -sk https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/          → HTTP 409
{"error":{"code":"machine_cooldown","message":"machine is cooling down until 2026-12-25T17:18:09Z", …}}
```

`/`、`/VERSION`、`/api/health` 全部 409，不是只剩某一路由坏，是整台盒子被平台暂停。
连续 18 次探活（间隔 12s）全部 409，`retryAfterSeconds` 从 83865 递减 —— 是一个**固定的解锁时刻**，不是抖动。

## 2. 根因（平台给出的原文）

```
machine is locked until 2026-12-25T17:18:09Z:
an automatic abuse check (network flows) paused it:
it was scanning the internet (one port across many addresses)
(swept port 3000 across 7592 destinations).
Its data is kept. To request a review, email appeals@instabox.sh
```

- 平台侧自动滥用检查判定：**盒内出站流量在扫互联网**（同一端口 3000 打到 7592 个目标）。
- 处置：暂停整机（lock），**数据保留**，解锁时间 UTC `2026-12-25T17:18:09Z`（北京时间 **2026-12-26 01:18**）。
- 申诉邮箱：`appeals@instabox.sh`。

## 3. 本仓是否自有扫描脚本（排查结论）

`tools/` 下 grep `masscan|nmap|nc -z|端口循环`：命中的 `measure_*.mjs` / `check_*.mjs` 全部是
**对本项目自身地址**的 Playwright 测量（`BASE` 指向本项目线上域名或 `127.0.0.1:8098/41799`），
没有任何对外端口扫描逻辑。因此本次判定**不应归因于本项目脚本**；
最可能是共享出网侧的其他行为，需平台复核（申诉时就按此说明）。

## 4. 现有状态与可用通道

| 项 | 状态 |
| --- | --- |
| 代码 | `main` = v3.5.328，已推 `github-ssh` 与 `gitcode`（`b3f087b` / `2aeff94` / `7773983`） |
| 门禁 | `npm test` 195/195；`npm run test:defects` 156/157 + 跳过 1、fail 0 |
| Instabox 盒子 | `m_agqxoy6u363jxgfufg2onqxbm4`，state=`stopped`，lock 到 12-26 01:18（北京） |
| 腾讯云 43.142.248.245 | 无 gayme 站点（`/var/www` 只有 forklove/html/mtsn），SSH root 需重新授权 → 不能当应急通道 |
| 全新 Instabox 盒子 | `Sandbox.create()` 可用（当前配额里只有 1 台 stopped），但**新盒子 URL 会变**，属于对外地址变更，需用户点头 |

## 5. 解锁后（或申诉成功）立即恢复的步骤

```bash
# 1) 确认解锁
curl -sk https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/VERSION

# 2) 盒内 cron 会自动拉 main（每 3 分钟），等 VERSION 变 3.5.328
for i in $(seq 1 20); do v=$(curl -sk "https://8090-…instabox.tech/VERSION?ts=$RANDOM"); echo "$i $v"; case "$v" in *3.5.328*) break;; esac; sleep 12; done

# 3) health + 五产物
curl -sk "https://…/api/health"; # 期望 version 3.5.328 + database ok
for f in css/style.min.css js/engine.bundle.js js/build-manifest.json sw.js VERSION; do
  echo "$f $(curl -sk "https://…/$f?ts=$RANDOM" | sha256sum | cut -c1-16)"; done

# 4) 线上冒烟（历史页说明 + 图鉴类型行）
QBASE=https://…/ QOUT=qa-results/hist-328-online.json node qa-results/tmp-328hist.mjs
```

## 6. 待办（新增，P0）

1. **用户侧**：向 `appeals@instabox.sh` 发申诉（模板见 `会话备份/会话记录.md` 同轮记录），说明本项目只有对自身域名的 Playwright 测量、无端口扫描。
2. **避免复发**：解锁后先跑一次 `node /home/user/instabox-run.js "ss -tunp | head -20"` 确认没有陌生出站进程；
   并把「每 5–10 分钟探活保活」从「只是防冷却」升级为「同时监控是否被 lock」。
3. **备用通道**：男项目目前只有 Instabox 单通道，盒子被 lock 即整站不可用。建议评估
   （a）腾讯云静态托管 + 反向代理；或（b）第二个 Instabox 盒子做冷备，二者都需要用户确认对外地址策略。

## 7. 盒锁守卫（本轮已落地并生效）

`tools/box_lock_watch.sh`（新增，`chmod +x`）：

- 只用**轻量 curl** 探 `$BASE/VERSION`，**不碰 SDK connect**（lock 期每次 connect 都会在平台侧留错误日志）。
- 三态 + 一兜底：`DEPLOYED`（线上 = 本地 VERSION，rc=0）／`READY_FOR_DEPLOY`（已解锁但线上落后，rc=2，此时才该发版核验）／
  `LOCKED`（http 409，rc=3，并从 body 抠出 `until …Z` 解锁时刻）／`UNREACHABLE`（000/502 等，非锁）。
- 每次一行 JSON 追加到 `logs/box-lock-watch.log`（`logs/` 已被 `.gitignore` 忽略，不入库）。
- 已装本机 crontab：`*/10 * * * * /home/user/gayme-v3470/tools/box_lock_watch.sh --quiet`
  （原先没有任何 gayme 相关 cron，`awk '!seen[$0]++'` 去重后写入，只多这一行）。

实测一次（02:07 北京）：`LOCKED | 盒子仍被平台暂停，解锁到 2026-12-25T17:18:09Z（UTC）`，rc=3，日志行
`{"state":"LOCKED","http":"409","local":"3.5.328","until":"2026-12-25T17:18:09Z"}`。

**用法**：解锁窗口到了先手跑一次 `./tools/box_lock_watch.sh`，出 `READY_FOR_DEPLOY` 再按第 5 节命令核验；
若一直是 `LOCKED` 到 17:18Z 之后，说明平台没自动放行，必须等申诉回复。

**环境注意**：本机 `cron` 服务原本是**停止**状态（`service --status-all` 显示 `[-] cron`），crontab 装了也不会跑。
本轮已 `sudo -n service cron start` 启动（现 `[+] cron`），并用一条一次性 `* * * * * /bin/true` 验证 cron 真的在调度
（`/var/log/syslog` 有 CRON 记录），随后删除测试条目，crontab 现在只剩 gayme 那一行。
云电脑重启后 cron 可能不会自启，下轮开工若发现 `box-lock-watch.log` 停止增长，先 `service cron start` 再判断盒子状态。
