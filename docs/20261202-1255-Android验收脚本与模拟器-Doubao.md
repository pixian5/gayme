# Android 验收脚本与模拟器实测（2026-12-02 12:55）

## 结论

- Android SDK、AVD、真机脚本已备好；**Android 真机 8 项 0/8，未执行**。
- 云主机无 `/dev/kvm`，只能 TCG 软件模拟；AVD 能 boot，但 `adb` 持续 `offline`，因此 **Android 模拟器冒烟未完成**，不写 PASS。
- 所有 Android 模拟器产物必须标「**Android 模拟器，非真机**」，不能替代真机验收。

## SDK 与 AVD

| 项 | 值 |
|---|---|
| SDK 根 | `/home/user/android-sdk`（约 4.0G） |
| platform-tools | 37.0.3 |
| emulator | 37.3.10 |
| platform | Android 30 |
| system image | `system-images;android-30;google_apis_playstore;x86_64` |
| Java | `/usr/lib/jvm/java-17-openjdk-amd64`（系统默认 Java 11 跑不了 sdkmanager） |
| AVD | `gayme_tcg`，目录 `/tmp/avd/gayme_tcg.avd` |
| 加速 | **无 KVM**（`/dev/kvm` 不存在），`ANDROID_I_WANT_MY_TCG=yes` + `-accel off` |
| 宿主资源 | 2 核 / 3.9GB RAM |

### 为什么 AVD 放 /tmp

`/home/user` 是 hpvs 网络盘。AVD 放 `/home/user/.config/.android/avd` 时 QEMU 报：

```text
qemu-system-x86_64-headless: Failed to get "write" lock
WARNING | QEMU main loop exits abnormally with code 1
```

把 AVD 建到 `/tmp/avd` 后不再报镜像锁，能正常 boot；首轮 `Boot completed in 393783 ms`（约 6 分 34 秒）。

## adb offline 排查记录

| 尝试 | 结果 |
|---|---|
| 默认启动 + 等 boot | `Boot completed`，`adb devices` 仍 `emulator-5554 offline` |
| `adb reconnect offline` | 设备从列表消失，重连仍 offline |
| `adb kill-server` / `start-server` | 仍 offline |
| `-skip-adb-auth` | 仍 offline |
| `-no-direct-adb` + 先起 adb server | 仍 offline |
| 重建 AVD 到 `/tmp` | 解决镜像锁，未解决 adb offline |
| `-prop persist.sys.usb.config=adb -prop sys.usb.config=adb -prop ro.adb.secure=0` | `Boot completed in 217103 ms`，仍 offline |
| `-wipe-data` 清数据冷启动，等 10 分钟 | `Boot completed in 367558 ms`，`adbd` 仍不可达，`adb` 仍 offline |
| Mac ARM64 备选（Hypervisor.Framework） | `HV_DENIED`：`failed to initialize HVF: Invalid argument`，本机也跑不了；未改用桌面 UA 冒充 |

结论：无 KVM 的 TCG 环境可以 boot，但当前 emulator 37.3.10 / platform-tools 37.0.3 组合下 adb 直连未建立；Mac ARM64 模拟器又被沙箱拒绝 HVF。Android 模拟器冒烟 **0 项执行**，不再用 Playwright Android UA 或桌面 Chromium 冒充。

## 真机脚本 `scripts/android-acceptance.sh`

用法：

```bash
# 物理 Android 真机（默认拒绝模拟器）
bash scripts/android-acceptance.sh --serial <序列号>

# 仅模拟器冒烟；报告首行会写「Android 模拟器，非真机」
bash scripts/android-acceptance.sh --allow-emulator --skip-long
```

行为：

- 预检：找 adb、列 online 设备、读 `ro.product.model` / `ro.build.version.release` / `ro.build.version.sdk` / `ro.kernel.qemu` / `ro.build.characteristics`。
- 模拟器判定：`ro.kernel.qemu=1` 或 characteristics 含 emulator；默认 BLOCKED，必须 `--allow-emulator`。
- 自动项：首次打开（冷启动 + 截图）、返回键（注入 BACK + 前后台 Activity + 截图）、横屏（切 `user_rotation` + 截图 + 恢复）、manifest 契约、`/data` 剩余空间、电池状态。
- 人工项：多任务 10 分钟、PWA 安装、离线冷启动、存储紧张构造、省电模式 10 分钟；脚本标 `SEMI`/`MANUAL`/`NOT_RUN`，不写 PASS。
- 输出：`report.md`、`preflight.md`、`items.tsv`、`screenshots/`、`failures/`、`manual-checklist.md`。

## 8 项口径

| # | 项目 | 脚本级别 | 说明 |
|---|---|---|---|
| 1 | 首次打开 | AUTO+肉眼 | 冷启动 + 截图；白屏/3 秒可点需肉眼 |
| 2 | 返回键 | AUTO+肉眼 | 注入 BACK + 截图；业务是否正确需肉眼 |
| 3 | 多任务 10 分钟 | SEMI | Home 600 秒再回前台 + 截图；进度/音频需人判 |
| 4 | PWA 安装 | SEMI | manifest 契约自动；安装到桌面必须人工 |
| 5 | 离线冷启动 | MANUAL | 脚本不改设备网络 |
| 6 | 存储紧张 | SEMI | 读 `/data`；<500MB 场景需人工构造 |
| 7 | 横屏 | AUTO+肉眼 | 自动旋转 + 截图；遮挡需肉眼 |
| 8 | 省电模式 10 分钟 | MANUAL | 需人工开省电模式玩 10 分钟 |

## 模拟器冒烟脚本

`qa-results/android-smoke.mjs`：要求 `adb devices` 为 `device` 且 `com.android.chrome` 存在，连 Chrome CDP 跑标题页 → `prologue_1`，截图并记录横向溢出/控制台错误；报告首行固定「Android 模拟器，非真机」。当前 adb offline，未执行。

## 版本

- 不改产品源代码，线上保持 **v3.4.78**。
