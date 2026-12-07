# 云存档测试（v3.5.40）

- 时间：2026-12-07 08:58 CST
- 版本：`3.5.40`
- 结论：`CLOUD SAVE | test:cloud 7/7 | account 36/36 | health 200/3.5.40/db ok | unauth 401 | account flag on | no production data`
- 原则：只跑隔离临时 SQLite，不创建线上账号、不写线上云存档。

## 1. 云存档浏览器回归

```bash
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  npm run test:cloud
```

真实 Node 账号服务 + 临时 SQLite + Chromium，7 项全部通过，耗时 163,429 ms：

1. 新设备只勾「自动同步」：云端存档不被清空，并提示先从云端恢复。
2. 共用设备换账号：不会自动把上一个人的存档传进新账号，由玩家决定。
3. 清空本地后重新开局：不会覆盖云端存档，自动同步暂停并说明原因。
4. 退出登录可以一并清除本机存档（公用电脑）。
5. 历史版本：被替换的云端存档可以恢复到本机，云端不受影响。
6. 自动同步：没有变化不上传；撞到限流时界面必须提示。
7. 自动同步：两次上传之间至少间隔 60 秒（默认节奏）。

原始输出见 `test-cloud.txt`：`1..7`、`pass 7`、`fail 0`、`skipped 0`。

## 2. 账号 API 支撑回归

```bash
npm run test:account
```

`36 passed, 0 failed`，覆盖健康检查、注册/登录、云存档 rev1、409 冲突、force 覆盖 rev2、双设备、改密踢设备、找回码、导出、注销清档、空覆盖/进度回退保护、历史版本、限流分账号、413、老库迁移、账号开关、权限与备份等。输出见 `test-account.txt`。

## 3. 线上只读核对

```bash
BASE='https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech'
curl "$BASE/api/health"
curl "$BASE/api/saves"          # 未登录
curl "$BASE/" | grep 'gayme-account-api'
```

- `/api/health`：`ok=true`、`service=gayme-account`、`version=3.5.40`、`database=ok`。
- `/api/saves` 未登录：HTTP `401`，`{"code":"unauthenticated","message":"请先登录"}`。
- 首页账号开关：`<meta name="gayme-account-api" content="">`，即账号功能已开启。
- 本轮没有在线上注册账号或写云存档。

原始响应见 `live-readonly.txt`、`live-saves-body.json`、`live-saves-headers.txt`、`live-index.html`。

## 4. 边界

- `test:cloud` 使用临时 SQLite 与随机端口，不触碰线上账号库；它证明代码路径，不等于线上真实账号已完成一轮上传/下载。
- 未覆盖：线上临时账号注册→上传→第二设备下载→注销的真实闭环、超大存档/配额、真实弱网与断网、跨设备并发冲突、云存档加密与隐私审计。
- 本轮未改产品源码，版本仍 `3.5.40`；未按“改源码 +0.0.1”升版本。
