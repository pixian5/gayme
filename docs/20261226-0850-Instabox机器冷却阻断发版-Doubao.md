# Instabox 盒子进入 machine_cooldown，v3.5.360 发版被阻断（2026-12-26 08:47 北京）

## 现象

v3.5.360 代码完成、`npm test` 269/269、`defects-360.log` ok 1 / fail 0（2439266ms ≈ 40.7 分钟）后，
`bash tools/deploy_sdk.sh` 在「盒内 clone 指定提交并校验」一步失败：

```
status: 409, code: 'machine_cooldown', retryable: true
requestId: 'req_3sikm4jyiojvgushb2kpw5qzge'
```

直接访问线上也返回同一个错误（**站点此刻不可访问**）：

```
GET https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/VERSION
{"error":{"code":"machine_cooldown",
  "message":"machine is cooling down until 2026-12-27T00:07:45Z",
  "retryAfterSeconds":84030,"retryable":true}}
```

## 时间与影响

| 项 | 值 |
| --- | --- |
| 发现时间 | 2026-12-26 08:47 北京（00:47 UTC） |
| 冷却结束 | **2026-12-27 00:07:45 UTC = 北京 2026-12-27 08:07** |
| 剩余 | ≈ 23.3 小时（`retryAfterSeconds` 84030） |
| 影响 | 线上 `/`、`/VERSION`、`/api/health` 全 409；`deploy_sdk.sh` 无法 clone 也无法 rsync |
| 已上线版本 | **v3.5.359**（最后一次成功发版 07:5x，verify 25/0） |

## 与 12-25 那次不是同一类

12-25 那次是「出站扫互联网被自动滥用检查判定」并整机暂停（lock 到固定时刻），当时也加了
`tools/box_lock_watch.sh` 每 10 分钟探活。这次是 `machine_cooldown`（免费箱长时间无活动进入冷却），
`retryable: true` 但 `retryAfterSeconds` 给到 8.4 万秒 —— 期间任何连接都失败，**探活也救不回来**，
只能等冷却时间到。

## 本轮已做

1. v3.5.360 的代码、契约（269/269）、defects（ok 1 / fail 0）全部完成并已推双远端；
2. 发版尝试 3 次（`deploy_sdk.sh` ×3 + `instabox-run.js` 直连 ×2），均返回 `machine_cooldown`；
3. 站点可用性实测：`/VERSION`、`/api/health` 均 409，确认不是单条命令的问题；
4. 本文件 + README 运维提示 + handoff + `会话记录.md` 全部回填。

## 恢复后的动作（不需要重新决策）

冷却结束后按既有闭环执行，不需要再问：

```
cd /home/user/gayme-v3470
bash tools/deploy_sdk.sh            # 健康检查应为 线上 3.5.360 / 本地 3.5.360
bash tools/verify_release.sh > qa-results/verify-360.log 2>&1   # 期望 exit 0、25 项过
# 线上冒烟：教程层 Tab ×5 全在层内、梦境层、迷你玩法层（脚本见 qa-results/tmp-360verify.mjs / tmp-360mg.mjs）
```

若冷却结束时间被平台再次顺延，重复上面第三步即可；**不要**在冷却期内反复重试（每次都是 409，
只会白白消耗 API 调用）。

## 长期建议（需用户决定）

免费箱 23.3 小时冷却意味着「一天只能保活一次就够」这条假设不成立 —— 当前没有任何保活脚本在跑
（`box_lock_watch.sh` 只处理 12-25 那种 lock，不处理 cooldown，且冷却期探活本身也会失败）。
可选方向：

1. **加长周期保活**：冷却判定的是「长时间无活动」，可在 `box_lock_watch.sh` 里每 10 分钟做一次
   轻量 `GET /api/health`（成功即算活动）—— 但本轮冷却说明这条以前没生效或没在跑；
2. **准备第二通道**：把站点同步部署到腾讯云 `43.142.248.245`（另一项目在用），冷却期切流；
3. **接受现状**：冷却期间站点不可用，等恢复。

这三条都要花钱或改架构，**由用户拍板**，本轮不动。
