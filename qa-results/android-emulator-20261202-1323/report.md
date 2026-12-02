# Android 模拟器冒烟报告

> **设备类型：Android 模拟器，非真机。本报告不能替代 Android 真机验收。**

- 生成时间：2026-12-02T05:23:30.783Z
- 测试站：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
- 设备：未知 / 未知 / Android ?（API ?）
- 判定：**FAIL**
- 标题页：DOC 溢出 未执行，最大越界 未执行
- prologue_1：未执行，DOC 溢出 未执行，最大越界 未执行
- 控制台错误：0

## 截图

- 无

## 错误

```
没有 online 的 Android 设备；先启动模拟器并等 boot_completed=1。
List of devices attached
emulator-5554          offline transport_id:5
```

## 边界

- 这是 Android 模拟器（QEMU/TCG），不是物理 Android 手机；GPU、内存、触控、音频与真机不同。
- 只跑标题页到 prologue_1；PWA 安装、离线冷启动、多任务、省电模式仍需真机人工。
- 真机脚本见 `scripts/android-acceptance.sh`。
