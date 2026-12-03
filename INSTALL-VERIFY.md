# INSTALL-VERIFY.md

**版本：v3.4.94（提交 `8e8e2e1`，构建 `8a7e1be`，指纹 `3.4.94-a4bf7ec5`）**
**线上地址：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/**
**验收时间：2026-12-03 09:10–09:20（CST）**

> **模拟器验证，无真机。**
> 本文的 Android/iOS 结果来自 Chromium（Playwright）设备描述符与视口模拟，不是 Android 真机，也不是 iPhone/iPad 真机；iOS 部分没有运行 Safari，不能替代“分享 → 添加到主屏幕”的真机验证。截图只证明页面布局，不冒充系统安装 UI。

## 1. 结论

| 项目 | 结果 | 说明 |
|---|---|---|
| 线上 `/VERSION` | **3.4.94** | 线上已返回 200，默认静态源仍为 jsDelivr |
| `verify_release` 核心项 | **20/20** | 版本、账号、响应头、缓存标记、敏感路径全部通过 |
| Android 安装性（Chromium CDP） | **0 个 installability 错误** | `Page.getAppManifest` 无错误，SW 已接管 |
| iOS 图标/启动图尺寸 | **24/24 + 5/5** | 24 张启动图与 5 个图标逐项核对通过 |
| 真机安装 | **未执行** | 无 Android/iPhone 真机，不能写成“真机通过” |

## 2. Android Chrome（Chromium 模拟）

**环境**：Chromium 156（Playwright），Pixel 7 描述符，PWA 整屏视口 **412×915**，DPR **2.625**；线上 v3.4.94。

![Android Pixel 7 标题页](docs/install-verify/android-pixel7-title.png)

截图：`docs/install-verify/android-pixel7-title.png`（1082×2402，整页）。

本轮实际核到的项：

- `manifest.webmanifest` 可解析，`Page.getAppManifest` 错误数 **0**。
- `Page.getInstallabilityErrors` 返回 **0 条**。
- `start_url="./index.html"`、`scope="./"`、`display="standalone"`、`id="./"` 均在 manifest 中。
- 图标：192/512 的 `any` 与 `maskable` 四张均存在。
- 3 条 shortcuts：`?action=new`、`?action=continue`、`?action=load`。
- Service Worker 已接管：`navigator.serviceWorker.controller === true`。
- 本轮的截图是 Chromium 的移动视口；**没有点击 Chrome 的“安装应用”按钮**，因此不能写成“已安装到 Android 桌面”。

真机执行步骤（留给 Android 真机复验）：

1. Chrome 打开线上地址，等标题页出现。
2. 右上角 `⋮` → “安装应用”或“添加到主屏幕”。
3. 确认名称与图标，安装后在桌面启动。
4. 启动后确认无地址栏（standalone），再断网重开一次，确认能进入标题页。

## 3. iOS Safari（仅 Chromium 视口模拟）

**环境**：Chromium + iPhone 13 描述符，PWA 竖屏视口 **390×844**，DPR **3**；线上 v3.4.94。

![iPhone 13 标题页](docs/install-verify/ios-iphone13-title.png)

截图：`docs/install-verify/ios-iphone13-title.png`（1170×2532，整页；与 390×844@3 的启动图 `splash-1170x2532.png` 像素尺寸一致）。

本轮实际核到的项：

- `<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon-180.png">` 存在，文件实际 **180×180**。
- 24 条 `apple-touch-startup-image` 全部存在，竖屏 12 张、横屏 12 张。
- 每条 `media` 的 `device-width × device-height × device-pixel-ratio` 换算值，与文件名、PNG 实际尺寸三者一致。
- `navigator.serviceWorker.controller === true`。
- **没有运行 Safari**，也没有执行“分享 → 添加到主屏幕”；Chromium 无法验证 iOS 的安装 UI、图标裁切和启动图实际选择逻辑。

真机执行步骤（留给 iPhone/iPad 复验）：

1. Safari 打开线上地址，等标题页出现。
2. 点“分享” → “添加到主屏幕”，确认名称后添加。
3. 从主屏幕图标启动，观察启动图是否出现、是否无 Safari 地址栏。
4. 断网后再从主屏幕启动一次，确认能进入标题页。

## 4. iOS 启动图逐项核对

规则：`期望像素 = device-width × device-pixel-ratio` 与 `device-height × device-pixel-ratio`；再与文件名、PNG 的 IHDR 实际尺寸比对。**24/24 全部一致。**

| 设备 CSS 宽×高 | DPR | 竖屏：文件 / 实际像素 / 体积 | 横屏：文件 / 实际像素 / 体积 | 结果 |
|---|---:|---|---|---|
| 430×932 | 3 | `splash-1290x2796.png` / 1290×2796 / 113,284 B | `splash-2796x1290.png` / 2796×1290 / 127,242 B | 通过 |
| 393×852 | 3 | `splash-1179x2556.png` / 1179×2556 / 103,420 B | `splash-2556x1179.png` / 2556×1179 / 111,775 B | 通过 |
| 390×844 | 3 | `splash-1170x2532.png` / 1170×2532 / 102,664 B | `splash-2532x1170.png` / 2532×1170 / 111,213 B | 通过 |
| 428×926 | 3 | `splash-1284x2778.png` / 1284×2778 / 113,094 B | `splash-2778x1284.png` / 2778×1284 / 126,135 B | 通过 |
| 375×812 | 3 | `splash-1125x2436.png` / 1125×2436 / 99,204 B | `splash-2436x1125.png` / 2436×1125 / 106,172 B | 通过 |
| 414×896 | 3 | `splash-1242x2688.png` / 1242×2688 / 109,415 B | `splash-2688x1242.png` / 2688×1242 / 117,828 B | 通过 |
| 414×896 | 2 | `splash-828x1792.png` / 828×1792 / 68,300 B | `splash-1792x828.png` / 1792×828 / 75,355 B | 通过 |
| 375×667 | 2 | `splash-750x1334.png` / 750×1334 / 58,187 B | `splash-1334x750.png` / 1334×750 / 58,444 B | 通过 |
| 1024×1366 | 2 | `splash-2048x2732.png` / 2048×2732 / 188,407 B | `splash-2732x2048.png` / 2732×2048 / 178,955 B | 通过 |
| 834×1194 | 2 | `splash-1668x2388.png` / 1668×2388 / 149,431 B | `splash-2388x1668.png` / 2388×1668 / 141,509 B | 通过 |
| 810×1080 | 2 | `splash-1620x2160.png` / 1620×2160 / 141,433 B | `splash-2160x1620.png` / 2160×1620 / 134,706 B | 通过 |
| 768×1024 | 2 | `splash-1536x2048.png` / 1536×2048 / 131,912 B | `splash-2048x1536.png` / 2048×1536 / 126,701 B | 通过 |

合计：**24 张，2,794,786 B（约 2.66 MiB）**；其中单张 ≥100KB 的有 **19 张**，合计 **2,435,296 B**。iOS 启动时只会匹配并加载当前设备/方向的一张，不会把 24 张全部下载；但打包体积和缓存占用仍需在后续版本压缩。

## 5. 图标尺寸核对

| 文件 | 实际尺寸 | 体积 | 结果 |
|---|---:|---:|---|
| `icons/apple-touch-icon-180.png` | 180×180 | 6,667 B | 通过 |
| `icons/icon-192.png` | 192×192 | 10,086 B | 通过 |
| `icons/icon-512.png` | 512×512 | 28,301 B | 通过 |
| `icons/icon-maskable-192.png` | 192×192 | 7,850 B | 通过 |
| `icons/icon-maskable-512.png` | 512×512 | 22,727 B | 通过 |

## 6. 证据文件

- `docs/install-verify/android-pixel7-title.png`
- `docs/install-verify/ios-iphone13-title.png`
- `docs/install-verify/install-check.json`（manifest 错误、installability 错误、UA、视口、SW 状态）
- `docs/install-verify/ios-assets-check.json`（24 张启动图与 5 个图标的逐项尺寸）
- 生成脚本：`tools/install_verify.mjs`
- 线上复跑命令（需要 Playwright Chromium）：
  `GAYME_BASE=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/ node tools/install_verify.mjs`

## 7. 未完成/边界

- **没有真机**：Android 与 iOS 的安装按钮、桌面图标、启动图实际显示、系统状态栏，都未在真机上确认。
- **没有 Safari**：iOS 结果只覆盖 Chromium 的 iPhone 视口与静态标签/尺寸，不能证明 Safari 的安装行为。
- **没有点击安装 UI**：Chromium headless 不提供可点击的 Chrome 安装弹窗；`installabilityErrors=[]` 只代表安装性检查通过，不等于已安装。
- 因此 v3.4.94 的结论是“**模拟器安装性通过，待真机复验**”，不是“真机安装通过”。
