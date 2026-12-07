# 本地构建验证（v3.5.40 / 2026-12-07 08:29 CST）

- 结论：`LOCAL BUILD | version 3.5.40 | fingerprint 3.5.40-995b69b9 | tracked-diff 0 | normal true_unbroken 11 | pageerror 0 | http>=400 0`
- 构建源：`5c4d42e`（`main`，与三远端一致）
- 构建目录：`/tmp/gayme-local-build-test`（`git worktree` 隔离，不污染工作区）
- 本地服务：`http://127.0.0.1:41837/`（Python `http.server`，相对资源基址）
- 浏览器：Playwright headless Chromium，390×844，全新持久化 profile

## 构建结果

按项目规定的顺序执行：

```bash
python3 tools/build_bundles.py
python3 tools/bump_version.py 3.5.40
```

- 构建版本 `3.5.40`，指纹 `3.5.40-995b69b9`
- `assetBase=(relative)`，首屏关键请求 3（HTML + main + 异步 style.css）
- 构建 + bump 后对 HEAD 的 `git diff` 为空：`tracked_diff_status 0`，说明产物与入库的 v3.5.40 逐字节一致
- 构建目录仅多出 `node_modules` 软链（未跟踪，用于复用主工作区依赖）
- 关键产物：`main.bundle.js` 3,749 B / br 1,415；`story.bundle.js` 302,832 B / br 69,564；`post.bundle.js` 180,795 B / br 43,170；`engine.bundle.js` 94,101 B / br 28,161
- 本地 HTTP：`/VERSION` 200，`/js/build-manifest.json` 200，`/js/main.bundle.js` 200，`/js/story.bundle.js` 200，`/sw.js` 200

## 本地普通分支实跑

只预置三线 GOOD，不预置 `true_end`，不合成“樱花信”，`loopCount=0`。

- 标题“★ 真结局 ★”可见，进入 `true_end_entry`
- `true_choice` 仅 3 个普通选项，无隐藏“樱花信”
- 实际选择“一个敢走进别人人生的人。”
- 节点链 11 个：
  `true_end_entry → true_2 → true_3 → true_4 → true_5 → true_choice → true_6 → true_7 → true_8 → true_9 → true_ending`
- 结局：`true_unbroken` / `LOOP ENDING` / “未 破 环”，结局页可见
- 结局后：`true_unbroken=true`、`true_end=false`、`afterword=false`
- 返回标题：“★ 真结局 ★”仍在、“樱海后日谈”不在
- `pageerror=0`；HTTP `>=400` 响应 0

## 回归

- `npm test`：87/87
- `npm run test:syntax`：1/1
- `npm run test:e2e`：7/7（含“真结局破环链”和“学姐线入口与结局”）
- 三项命令合并退出码 0，原始日志见 `checks.txt`

## 边界

- 三线 GOOD 仍是 `Saves` 测试夹具预置，不是自然三线通关。
- 只跑普通分支第一个文案；另外两个文案、后日谈其余组合/retry、自然真结局均未在本地构建重跑。
- 没有跑 fallback 镜像，也没有跑本地完整整局五画像。
- 产品源码未改，版本仍 `3.5.40`；本地构建产物与入库产物一致，没有产生需要提交的构建差异。

## 文件

- `repro.txt`：构建版本/指纹、`git diff` 状态、manifest、HTTP 状态、关键产物 SHA-256。
- `build.txt`：`tools/build_bundles.py` 原始输出。
- `bump.txt`：`tools/bump_version.py 3.5.40` 原始输出。
- `checks.txt`：`npm test`、`test:syntax`、`test:e2e` 原始日志。
- `result.json`：本地普通分支完整结果、选项、节点链与状态。
- `local.txt`：浏览器运行日志。
- `server.txt`：本地静态服务访问日志。
- `local-build.mjs`：本轮复跑脚本（与 `normal-branch-20261207/normal.mjs` 同源）。
- `build-manifest.json`：本地构建清单副本。
- `VERSION`：本地 `/VERSION` 响应。
- `normal-title.png`、`normal-choice.png`、`normal-end.png`、`normal-return-title.png`：标题、选项、结局、返回标题截图。
