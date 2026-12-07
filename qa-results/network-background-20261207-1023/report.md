# 弱网 / 后台近似验收报告

- 生成时间：2026-12-07T02:23:41.623Z
- 测试站：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
- 视口：390×844（桌面 Chromium + CDP 近似）
- 后台冻结：300000ms（默认 300000 = 5 分钟）
- 边界：**CDP 近似，不是 iPhone/Android 真机；不能替代真机验收。**

| # | 用例 | 结果 | 证据 |
|---|---|---|---|
| 1 | 4G 冷启动到 prologue_1 | **PASS** | 版本 v3.5.41 · Demo；节点 prologue_1；首屏 5895ms；全流程 12114ms；致命错误 0 |
| 2 | 4G 自动存档落盘 | **PASS** | 自动存档 prologue_1；savedAt 1796610228966 |
| 3 | 后台 5 分钟存档不丢 | **PASS** | 切前 prologue_1；切后 prologue_1；当前节点 prologue_1 |
| 4 | 后台 5 分钟回前台音频恢复 | **PASS** | 强制暂停 1 条；活动 BGM 1；play 1→2；resume 0→0 |
| 5 | 4G reload 续玩到 prologue_1 | **PASS** | 继续按钮 可见；续玩节点 prologue_1 |
| 6 | 离线 reload 冷启动到 prologue_1 | **PASS** | SW 接管 true；缓存 sakura-v3.5.41；离线节点 prologue_1；致命错误 0 |

合计：**6/6 PASS**。

## 关键字段

- 4G 首屏：5895ms；到 prologue_1 全流程：12114ms
- 4G 自动存档：prologue_1
- 后台前存档：prologue_1；后台后：prologue_1
- 后台后活动 BGM：1；强制暂停：1；play 次数：1→2
- 4G reload 继续按钮：可见；节点：prologue_1
- 离线冷启动节点：prologue_1
- 离线网络噪声（ERR_INTERNET_DISCONNECTED）：0 条

## 截图

- `screenshots/01-4g-title.png`
- `screenshots/02-4g-prologue_1.png`
- `screenshots/03-after-background.png`
- `screenshots/04-4g-continue.png`
- `screenshots/05-offline-title.png`
- `screenshots/06-offline-prologue_1.png`

## 说明

- 4G 参数：下行 4Mbps、上行 3Mbps、延迟 80ms；离线为 CDP `offline:true`。
- 后台用 `Page.setWebLifecycleState=frozen` + `visibilitychange` 双触发；真实等待 5 分钟后恢复。
- 音频通过页面侧 `HTMLMediaElement.play/pause` 与 `AudioContext.resume` 探针判断，不改产品逻辑；为测试放行自动播放。
- 离线阶段只忽略 `ERR_INTERNET_DISCONNECTED`；页面异常与其它控制台错误仍计失败。
- 这不是 iOS Safari / Android Chrome 真机结果；真机命令见 `scripts/ios-acceptance.sh`、`scripts/android-acceptance.sh`。
