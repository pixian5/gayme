# Android 验收报告（dry-run 模板）

> **模板：dry-run 未连接设备、未启动浏览器；所有项目均为 NOT_RUN，不能当验收通过。**

- 时间：2026-12-02 14:49:19 +08
- 站点：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
- 设备：dry-run（未连接设备）
- 型号：未知
- Android：未知（API 未知，未知）
- adb：未找到

## 自动项结果

| # | 项目 | 自动化级别 | 结果 | 说明 |
|---|---|---|---|---|
| 1 | 首次打开 | AUTO+肉眼 | **NOT_RUN** | dry-run 模板：真机接入后执行冷启动与首屏截图 |
| 2 | 返回键 | AUTO+肉眼 | **NOT_RUN** | dry-run 模板：真机接入后注入 BACK 并截图 |
| 3 | 多任务 10 分钟 | SEMI | **NOT_RUN** | dry-run 模板：Home 10 分钟后回前台；可用 --skip-long 冒烟 |
| 4 | PWA 安装 | SEMI | **NOT_RUN** | dry-run 模板：真机 Chrome 菜单安装并全屏启动 |
| 5 | 离线冷启动 | MANUAL | **NOT_RUN** | dry-run 模板：飞行模式冷启动已安装 PWA |
| 6 | 存储紧张 | SEMI | **NOT_RUN** | dry-run 模板：/data <500MB 场景需人工构造 |
| 7 | 横屏 | AUTO+肉眼 | **NOT_RUN** | dry-run 模板：真机接入后旋转并截图 |
| 8 | 省电模式 10 分钟 | MANUAL | **NOT_RUN** | dry-run 模板：人工开省电模式玩 10 分钟 |

**DRY_RUN 模板**：以上 8 项全部 NOT_RUN；真机接入后去掉 `--dry-run`，按同一批项目执行。

## 边界

- `PASS` 只代表脚本执行的自动检查通过；`SEMI` 仍需肉眼/人工补判；`MANUAL` 未执行，不能算通过。
- PWA 安装、离线冷启动、省电模式、多任务恢复必须人工在设备上完成。

## 证据

- 无截图

## 人工清单

见 `manual-checklist.md`；脚本不会把人工项写成通过。
