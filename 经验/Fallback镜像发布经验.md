# Fallback 镜像发布经验

## 发布前

- `gh-pages` 的 `fallback/` 是独立目录，根 `index.html`、`_headers`、`.nojekyll`、`ab-3.4.84/` 不要动；只替换 `fallback/`。
- 用临时 worktree 从 `origin/gh-pages` 或本地 `gh-pages` 建，`rsync -a --delete dist/mirror-c/ fallback/`，再 `git add -A -- fallback`；用 `git diff --cached --name-only` 确认非 `fallback/` 路径为 0。
- `/tmp` 可能被环境清理，worktree 记录会变 `prunable`；重进前先 `git worktree prune`，再从本地 `gh-pages` 分支 `git worktree add`。
- 发布包版本、指纹、`CACHE_VERSION`、SW 302、预取门要一起核对；内容指纹变了但 `CACHE_VERSION` 不变，老客户端不会拿新 engine。
- `tools/verify-fallback.sh` 现在从仓库 `VERSION` 与 `index.html` 的 `?v=<VERSION>-<指纹>` 读取期望值；不要再手改脚本里的版本。曾因脚本硬编码 3.5.39，3.5.40 发布后首轮误报 `2/5 FAIL`，实际 Pages 已是 3.5.40。

## 推送与验证

- `git push --dry-run origin gh-pages` 先确认 fast-forward；真实推送是 `624542e..51733c1` 这类普通快进，不需要 force。
- GitHub Pages 构建有延迟：推完立即请求常常还是旧页，`VERSION`/`sw.js`/资源 404 是正常过渡，不是发布失败。
- Pages 边缘还可能短时新旧混合（同一时刻 `/VERSION` 新、首页指纹旧，或反过来）；用 `?t=<时间戳>` 再取一次，或等 15 秒后重试，不要用单次旧响应判失败。
- 用 `tools/verify-fallback.sh --wait N` 轮询：首次失败后再等 15 秒，PASS 即退出；不要拿首轮 404 写失败结论。
- 验证脚本只查 HTTP 与关键字符串，不等于真实浏览器里的 SW 302 硬断链路；后者要单独模拟连接拒绝/中止与 409。

## 回滚

- 先记录推送前的 `gh-pages` SHA（本次 `624542e`）。
- 回滚用 `git push origin <old_sha>:gh-pages --force-with-lease=gh-pages:<new_sha>`，lease 必须指向当前远端新 SHA，避免覆盖别人后续提交。

## SW 302 / 409 验证

- 本地模拟主站：Node 静态服务器分三阶段 `ok` / `cooldown`（HTML 导航 409 JSON + `retry-after`）/ `down`（`req.socket.destroy()` 销毁导航连接）；先在线安装 SW，确认 `navigator.serviceWorker.controller=true` 再切阶段。
- **409 自 v3.5.40 起优先 302**：`sw.js` 的 409 分支先 `fallbackDocument()` HEAD 探活；可达返回 302 跳 fallback，不可达才回退 `cooldownDocument(res)` 的 503 冷却页。改 409 行为时必须同时验证“fallback 可达”和“fallback 不可达”两条路径，不能只测硬断。
- CDP 抓 SW 302：`Network.responseReceived` 的 `Document` 有时只看到最终 200；`Network.requestWillBeSent.redirectResponse` 才是 SW 生成的 302 证据。同时把同源/兜底页的 3xx 纳入采集，记录 `fromServiceWorker`、`Location`、`redirectCount`。
- 硬断链断言：302 的 `Location` 指向 fallback，随后 fallback 200，链长 2、无循环；不要只断言最终 URL。
- fallback 首次开局有教程层：点“开始新游戏”后要等 `button.tutorial-ok`（“开始故事”）可见并点击，再点对话框；否则第二句不会出现。标题按钮偶尔只获焦点，坐标点击或 Enter 更稳。
- 判定 fallback 标题页时不要等连续字符串 `Sakura Letters`：实际 body 是 `Sakura · Letters`，中间有点号；等“开始新游戏”更稳。
- 验证“409 但 fallback 不可达”时，可在测试进程内把 `sw.js` 的 `COOLDOWN_PAGE` 替换成本地 404 路径再注册 SW；不要改仓库源文件，也不要依赖 `route.abort()` 一定拦得到 SW 的 HEAD。
- 测试脚本/结果/截图落在 `qa-results/<任务日期>/`，不要只放 `/tmp`；本文环境会清理 `/tmp`，事后无法复核。

## 冷却恢复与证据边界

- 免费盒 `machine_cooldown` 到期前，公网、SSH、exec 全部 409；探测按 2–5 分钟一次，循环猛打不会缩短冷却。恢复先看 `/VERSION` 与 `/api/health`，不要只看首页 200。
- 线上 `gh-pages/fallback/` 是完整游戏镜像，不是仓库 `fallback/index.html` 那个静态“稍后再会”页；完整镜像目前没有 60 秒 `/VERSION` 自动回跳，旧文档该条不可当恢复判据。
- 真实 409 的 SW 302 证据必须在冷却前已有“已接管 SW”的浏览器 profile；冷启动首访没有 SW，只会看到平台 409。没有这样的 profile 就明确写“本次未完成，待下一次冷却”，不能用本地 409 模拟冒充线上证据。
- 恢复后若要为下一次冷却留证：用持久化 Chromium profile 打开主站，等 `navigator.serviceWorker.controller === true`，记录 `sakura-v<版本>` 缓存后再关闭；不要每次都用全新无痕窗口。
- 复测顺序固定为：本地静态/单元回归 → 本地 409/硬断模拟 → 主站版本与健康 → fallback `5/5` 与开局 → 真实线上 409。真实 409 放最后，因为它依赖冷却窗口与既有 SW profile，不能为了它阻塞前三项。

## 备用站实跑（2026-12-07）

- 线上 fallback 可直接用 `PLAY_BASE_URL=https://pixian5.github.io/gayme/fallback/` 复用主站脚本跑普通分支，不必另写一套；`Saves`、`__game` 与剧情链在子路径下都正常。
- 登录/账号/云存档不是 fallback 的必测前提：本轮只验证本地存档；账号 API 在静态镜像不可用，不要因账号不可达判 fallback 失败。
- SW 接管不要只看首访：首访后第 1 次刷新可能已写入 `sakura-v3.5.40` 缓存但 `navigator.serviceWorker.controller === false`，第 2 次刷新才变 `true`。测试要循环到 `controller=true` 或明确记录“第 N 次刷新才接管”，不能把首个 `false` 写成“SW 未生效”。
- `page.on('requestfailed')` 在刷新/导航时会把 `story.bundle.js`、字体、BGM 记成 `ERR_ABORTED`；这不是 404，也不等于资源缺失。判定资源缺失看 HTTP 状态与 `verify-fallback.sh`，不要把导航中断计入失败。
- `window.__game.saveToSlot(slot)` 依赖存档面板已渲染；面板未打开时直接调用会在 `renderSaveSlots` 里空引用。测试写档用 `Saves.save(slot, window.__game.snapshot())`，或先打开存档面板再点槽位；这是调试接口的调用前提，不是玩家路径 bug。
- 存读档最小闭环：在 `prologue_2` 写槽位 0 → 刷新（标题态、`inGame=false`）→ `Saves.load(0).nodeId` 仍为 `prologue_2` → `loadFromSlot(0)` 回到同节点。只证明单槽往返，不要写成 9 槽/自动存档/云存档已覆盖。
- fallback 的 `manifest.webmanifest`、图标在 GitHub Pages 子路径下用相对地址；偶发 `ERR_ABORTED`/SSL 断点先重试，不要用一次失败判资源缺失。

## 3.5.41 增量发布（2026-12-07）

- 3.5.41 只改前端文案，fallback 只同步 7 个文件：`VERSION`、`index.html`、`sw.js`、`js/account.js`、`js/engine.js`、`js/engine.bundle.js`、`js/build-manifest.json`；不要整目录覆盖，根跳转页、`_headers`、`.nojekyll`、`ab-3.4.84/` 不属于 fallback。
- `js/account.js` 也属于 fallback 镜像，即使账号 API 默认关闭；补 `request_too_large` 时漏同步它，备用站仍会显示旧网络错误文案。
- 本次镜像 217 文件 / 22,128,544 bytes；`index.html` 33 个本地引用 0 缺失，`sw.js` 25 个本地 `PRECACHE` 0 缺失。
- Pages 发布过渡比 3.5.40 更明显：attempt 1 `2/5`、attempt 2 `4/5`（`VERSION` 瞬时 HTTP 000）、attempt 3 `5/5`；`verify-fallback.sh --wait 6` 的重试是必要的，不能拿首轮失败写发布失败。
- 本地与线上都跑同一条开局冒烟：标题 `v3.5.41 · Demo` → 开始新游戏 → 教程层 → `prologue_2` 第二句“我，沈屿……”；两条都 `pageErrors=[]`、`consoleErrors=[]`、`failedRequests=[]`。
- `gh-pages` 只改 `fallback/` 7 文件，提交 `eb77c60`；三远端 `origin`/`github-ssh`/`gitcode` 同步。根跳转页、`_headers`、`.nojekyll` 不动。
