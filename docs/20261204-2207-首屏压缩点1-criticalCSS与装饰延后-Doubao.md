# 首屏压缩点 #1：critical CSS 与装饰层延后（v3.5.11）

- 日期：2026-12-04 22:07 CST
- 版本：3.5.11
- 构建指纹：`3.5.11-0c86466f`
- 范围：只做首屏压缩点 #1（标题页首帧布局/样式）；不改启动脚本解析/执行、粒子 Canvas 参数、上下文初始化等其他压缩点。
- 部署：未部署，只本地验证。

## 1. 改了什么

### 1.1 critical CSS 补齐首帧布局基线

`index.html` 的内联 critical CSS 在完整 `css/style.min.css` 异步切回 `all` 之前生效。原内联 CSS 没有 `.hidden`，导致带 `class="hidden"` 的对话框、选项、浮层、结局层在首帧仍按普通块参与布局；`#top-bar` 虽 `opacity:0`，14 个按钮也参与首次布局。本次补：

- `.hidden{display:none!important}`：隐藏层首帧不参与布局。
- `#top-bar:not(.show){display:none}`：未进入游戏时不排 14 个顶栏按钮；进入游戏 `.show` 后恢复。
- `*{margin:0;padding:0;box-sizing:border-box}`、`html,body{...}`、`#game{...}`、`.screen{...}`：把完整 CSS 中会影响标题首帧的基础规则镜像到内联 CSS，避免异步 CSS 切回 `all` 时整页重排。
- 390px 下的标题 mobile 规则（`.title-main` 间距、`.title-menu` gap、按钮 padding/min-height、版本号定位）同步进 critical CSS，避免完整 CSS 生效时二次改布局。
- `body.title-mode` 下隐藏 `#bg-layer`、`#bg-overlay`、`#char-layer`、`#clue-layer`、`#day-bar`、`#heart-bar`；标题页有自己完全不透明的渐变背景，这些游戏态层首帧本来就被遮住，不应参与布局/绘制。

### 1.2 通用菜单浮层移出首帧 DOM

`#overlay`（存档/读档/设置/历史/图鉴/CG/关键词/流程图/关于）原来始终在初始 HTML 里，只靠 `.hidden` 隐藏。本次改为：

- 浮层 HTML 放进 `<script type="text/html" id="tpl-overlay">` 数据块，不建成初始 DOM。
- `ensureOverlay()` 在第一次 `openOverlay()` 时克隆进文档，并绑定关闭、遮罩点击、Tab 焦点陷阱。
- `closeOverlay()` 未创建时直接返回；`isAnyOverlayOpen` 对空引用做了保护。
- 首屏“关于”等入口仍可点；第一次打开时再创建浮层。已实测 about/存档/关闭/返回标题。

### 1.3 装饰动画延后到标题可交互之后

- `updateParticles("cherry_full")` 从 `first-screen-js` 后的下一帧，改为 `markInteractive` 确认标题页 `new` 按钮真实可见后，再走 `requestIdleCallback`（超时 800ms）启动。
- 首屏只预取剧本，不启动粒子 Canvas。
- `#title-menu button` 的 `transition: all` 收窄为 `background-color / border-color / color / transform / box-shadow`，避免无关属性变化触发样式重算。

### 1.4 未改动的边界

- 标题文字、`继续游戏`、`开始新游戏`、读取存档、图鉴、关于等 9 个可见入口均保留，没有用隐藏标题/继续按钮换指标。
- 启动脚本 `main.bundle.js` 的拆分、解析、执行策略未改；`sw-register.js` 的字体调度未改；粒子数量/绘制参数未改；GPU 探测、上下文初始化未改。
- 版本 3.5.11；未部署，线上仍是 3.5.10。

## 2. 本地 3 次首屏结果

测试条件：390×844、DPR 1、Chromium 1169、Playwright、4× CPU、4G（下行 1.6Mbps / 上行 750Kbps / RTT 150ms）；窗口 `navigationStart → loadEventEnd + 600ms`。本地静态服务 `http://127.0.0.1:8098/`。

### 2.1 v3.5.11 三次 top3

| 运行 | 最长首屏任务 | top2 | top3 | 首个任务内 `Layout` | 首个任务内解析等待 |
|---|---:|---:|---:|---:|---:|
| run1 | **223.0ms** | 166.0ms | 159.0ms | 98.7ms | 61.6ms |
| run2 | **156.0ms** | 147.0ms | 143.0ms | 97.7ms | 26.0ms |
| run3 | **206.0ms** | 142.0ms | 99.0ms | 79.4ms | 54.2ms |

三次最长首屏任务：`223.0 / 156.0 / 206.0ms`，**三次均未低于 150ms**。最大的是 run1 的 **223.0ms**，距目标 **+73.0ms**；最接近的是 run2 的 **156.0ms**，距目标 **+6.0ms**；run3 距目标 **+56.0ms**。

### 2.2 与指定基线 top3 对比

指定基线（线上 3.5.10，代表 run2）：`206.1 / 156.3 / 144.3ms`。

| 运行 | v3.5.11 top3 | 对基线 run2 top3 的变化 |
|---|---|---|
| run1 | 223.0 / 166.0 / 159.0 | 最长 +16.9ms；第二 +9.7ms；第三 +14.7ms |
| run2 | 156.0 / 147.0 / 143.0 | 最长 -50.1ms；第二 -9.3ms；第三 -1.3ms |
| run3 | 206.0 / 142.0 / 99.0 | 最长 -0.1ms；第二 -14.3ms；第三 -45.3ms |

不能把 run1 的 223.0ms 全部归因于本轮样式改动：本地 3.5.10 基线同一脚本三次最长任务为 `331.1 / 210.1 / 237.0ms`，冷启动 run1 同样显著高于后续运行；本轮三次相对本地基线分别下降 **108.1 / 54.1 / 31.0ms**。

### 2.3 布局对象与 `Layout` 事件

- 首帧 `Layout` 参数：基线 `dirtyObjects=125, totalObjects=125` → 本轮 `dirtyObjects=42, totalObjects=42`，布局对象减少 **83 个（-66.4%）**。
- 首任务内 `LocalFrameView::performLayout`：基线代表 run2 为 **142.1ms**；本轮三次为 **98.7 / 97.7 / 79.4ms**，单看布局段下降约 **43–63ms**。
- 但首任务还包含 `v8.parseOnBackgroundWaiting`（本轮 61.6 / 26.0 / 54.2ms）与 `RunTask` 等启动脚本解析/执行开销；这些属于压缩点 #2，本轮按要求未动。它们在冷启动 run1 与首次布局叠加，导致总任务仍超过 150ms。

## 3. 验证

- `node --check js/engine.js`：通过。
- `python3 tools/build_bundles.py`：通过；首屏关键请求仍 3（HTML + main + style.css）。
- `npm test`：**87/87** 通过。
- `npm run test:e2e`：**7/7** 通过（含浮层面板开关、快存读档、真结局链、学姐线入口）。
- 手动 UI 检查：标题文字可见、`继续游戏`/`开始新游戏`可见可点；9 个标题入口未被隐藏；`关于`首次打开会创建浮层并可关闭；存档浮层可打开/关闭；返回标题后 `title-mode` 恢复、背景层隐藏。
- 未部署；线上 `/VERSION` 仍为 3.5.10。

## 4. 结论

- 本轮把“隐藏层/顶栏/游戏态背景参与首帧布局”这个 #1 根因收掉了：布局对象 `125 → 42`，`Layout` 段下降约 40–58ms。
- 目标“3 次最长首屏任务均 <150ms”**未达到**：三次为 `223.0 / 156.0 / 206.0ms`，最差差 **73.0ms**；最接近的 run2 仍差 **6.0ms**，三次均未达标。
- 剩余差距主要来自首任务内启动脚本后台解析等待（`v8.parseOnBackgroundWaiting`）与执行，不属于 #1；要继续压必须动压缩点 #2（启动脚本解析/执行）或改变测量冷启动条件，本轮未做。
