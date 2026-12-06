# 外部 cron 配置（UptimeRobot，5 分钟，免费）

> 目标：在盒外每 5 分钟 GET 公网 `/api/health`，200 算正常，409/其他状态算 Down；邮件告警，冷却到期后的下一次请求负责唤醒盒子。
> 本文件只写配置，不包含账号密码或个人邮箱。选型依据见 [`docs/20261206-1335-GitHub-cron延迟与外部cron-v3.5.53-Doubao.md`](20261206-1335-GitHub-cron延迟与外部cron-v3.5.53-Doubao.md)。

## 一、注册后 3 步粘贴

### 第 1 步：注册并验证邮箱

打开 `https://uptimerobot.com/`，用邮箱注册，点验证邮件里的链接，登录 Dashboard。免费版不需要信用卡。

### 第 2 步：Add New Monitor（HTTP(s)）

在 Dashboard 点 **Add New Monitor**，按下面逐项填：

| 字段 | 值 |
|---|---|
| Monitor Type | `HTTP(s)` |
| Friendly Name | `gayme-api-health` |
| URL | `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/api/health?probe=uptimerobot` |
| Monitoring Interval | `5 minutes` |
| HTTP Method | `GET` |
| Request Timeout | `20 seconds` |

URL 用 `/api/health` 而不是 `/VERSION`：前者响应头是 `cache-control: no-store`，且正文包含 `"database":"ok"`；`/VERSION` 可能被 CDN 缓存，缓存 200 会掩盖源站问题。`?probe=uptimerobot` 只是给这次监控一个稳定标识，避免和其他探测混在一起。

### 第 3 步：Advanced + 告警

在同一 Monitor 的 **Advanced Settings** 里：

| 字段 | 值 |
|---|---|
| Up HTTP Status Codes | 只保留 `200`；删除默认的 2xx/3xx（如 UI 不允许删，至少确认 409 不在列表） |
| Alert Contacts | 勾选你的注册邮箱；不要只留 SMS/App |
| Notification Delay | `0`（立即告警；若 UI 要求最小值，用默认值） |
| Repeat | `0`（Down 只发一次；若 UI 要求最小值，用 `1`） |
| Monitoring Region | 默认/Global 即可；免费版不承诺多区域 |

保存后点 **Test Notification**（在 Alert Contacts 里）确认邮件能到；再回 Dashboard 确认 Monitor 状态是 **Up**。

## 二、失败重试与判定

- UptimeRobot 不是“一次失败就 Down”：连接类失败（超时/DNS/拒绝/TLS）自动重试 **3 次，间隔 20s**；应用类失败（HTTP 状态不在 Up 列表、keyword 不匹配）自动重试 **3 次，间隔 10s**。全部失败才翻 Down，然后发邮件。
- 默认请求超时 30s；本配置改成 **20s**，允许范围 1–60s。
- 默认 2xx/3xx 都算 Up；本配置把 Up 列表收成 **只 200**，所以：
  - `200` → Up；
  - `409`（InstaBox 冷却）→ Down；
  - `4xx/5xx/000/超时` → Down。
- Down 后每 5 分钟继续检查；冷却到期后的第一次 200 会恢复 Up，并发恢复邮件。409 期间不会“每 5 分钟发一封”，只在状态翻转时发。

## 三、验证清单

1. Dashboard 显示 `gayme-api-health` 为 **Up**，Last Check 在 5 分钟内。
2. 点 Test Notification，注册邮箱收到测试邮件。
3. 本机 `curl -sS -o /dev/null -w '%{http_code}\n' 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/api/health?probe=uptimerobot'` 应为 `200`。
4. 下一次真实 409 时核对：UptimeRobot 是否在 3 次重试后翻 Down、邮件是否到、冷却到期后第一次 200 的时间与 `cooldownUntil` 的差。
5. 不要把“Monitor Up”当成“409 已解决”；它只证明外部能发现和叫醒。

## 四、免费额度与限制

- 免费版：50 monitors、5 分钟检查、5 个集成、基础状态页；不需要信用卡。
- 5 分钟是平台检查间隔，不是精确到秒的 cron；实际触发仍有抖动。
- 409 是 InstaBox `machine_cooldown`，UptimeRobot 只能在到期后叫醒，不能阻止冷却。
- 邮件到达依赖 UptimeRobot 账户邮箱和邮件服务；关键业务建议再加一个独立通道（如 Bark/Telegram），不要把单一邮件当唯一告警。

## 参考

- UptimeRobot 定价：`https://uptimerobot.com/pricing/`
- UptimeRobot 高级设置（超时、Up HTTP Status Codes）：`https://help.uptimerobot.com/en/articles/11360863-uptimerobot-advanced-settings-customize-your-monitor-configuration`
- UptimeRobot Down 判定与重试：`https://help.uptimerobot.com/en/articles/11358466-how-to-debug-a-monitor-showing-as-down-in-uptimerobot`
- UptimeRobot 免费版 5 分钟/50 monitors：`https://uptimerobot.com/monitoring-for-devops/`
