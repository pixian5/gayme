# 静态站外置可行性：A/B/C 三方案（2026-12-06）

- 结论行：`MIRROR FEAS | A $0 | B $0 | C $0 | zero-cost-today y`
- 结论：**C（把现有 `gh-pages/fallback/` 升级为完整静态游戏）改动面最小、当天可落地**；A 适合要一个稳定根路径镜像；B 带宽与响应头最好，但多一个 Cloudflare 项目。
- 基线：当前可发布静态文件 **217 个 / 21.06 MiB**（按 `tools/box_cron_deploy.sh` 的排除表；不含 docs/tests/tools/server/dist/zip）。现有 Pages 已在线：根 `/gayme/` 是旧跳转页，`/gayme/fallback/` 是 7.5 KiB 状态页。

## 1. 三方案逐项

| 维度 | A：GitHub Pages 全量根镜像 | B：Cloudflare Pages 全量镜像 | C：升级现有兜底页 |
|---|---|---|---|
| 要改什么 | 把 217 个运行时文件发布到 `gh-pages` 根（替换现在的旧跳转 `index.html`）；保留 `.nojekyll`；将 `sw.js` 的 `COOLDOWN_PAGE` 指向根镜像；把 `fallbackDocument()` 从“取回别源 HTML 直接返回”改为 302 跳转 | 新建 Pages 项目；直接上传同一批 217 个文件（或接 Git 构建）；`_headers` 可用；将 `COOLDOWN_PAGE` 指向 `*.pages.dev`/自定义域；同样改 `fallbackDocument()` 为跳转 | 把同一批文件复制到 `gh-pages/fallback/`；用完整游戏 `index.html` 替换现有状态页；`COOLDOWN_PAGE` 保持不动（已经指向它）；只改 `fallbackDocument()` 为跳转；移除原 60 秒自动回跳 |
| 构建/路径 | 不需要重新构建；沿用仓库内已构建产物。项目路径 `/gayme/`，现有 HTML/JS/CSS/SW 都是相对路径；`sw.js` 注册 scope 为 `/gayme/` | 不需要重新构建（直接上传）；若接 Git 自动构建，需在 Pages 里装 Python brotli + esbuild，或改为上传预构建目录；根路径 `/` | 不需要重新构建；复制到 `/gayme/fallback/`，相对路径全部落到 fallback 下；SW scope 变成 `/gayme/fallback/` |
| SW/域名 | GitHub Pages 不读取 `_headers`，没有自定义 CSP/缓存头；`sw.js` 自带缓存。根 SW 会覆盖 `/gayme/fallback/`，保留旧兜底页时需验证 | `_headers` 会生效（当前文件就是为 Cloudflare Pages/Netlify 写的）；可用 `*.pages.dev` 或自定义域；新 origin，无根/fallback scope 冲突 | GitHub Pages 同样不读 `_headers`；不新增域名；fallback 是独立 origin 路径，和主站 SW 不同源/不同 scope；PWA 会以 fallback 为独立安装范围 |
| 成本 | **$0**。GitHub Pages：公开仓库可用；站点 ≤1 GB、软带宽 100 GB/月、软限制 10 次构建/小时；当前 21 MiB/217 文件远低于上限 | **$0**。Cloudflare Pages Free：500 次构建/月、20,000 文件/站点、单文件 25 MiB；当前 217 文件/21.06 MiB，单文件最大约 1.87 MiB | **$0**。复用现有 GitHub Pages，额度同 A；不新增托管商 |
| 冷却期实际能玩什么 | 打开根镜像可玩完整静态游戏；**本地存档是新的/独立的**，主站旧 localStorage 不会带过来；若事先导出 JSON，可在镜像导入 | 同 A；Cloudflare 边缘带宽更宽裕，`_headers` 可加安全/缓存头；静态游戏可玩 | 同 A；现有 409 页的「打开备用页」已经指向 fallback，命中率最高；但 PWA/本地存档是 fallback origin 的独立副本 |
| 仍然不能 | 账号登录/注册、云存档/历史版本、任何盒内 API；主站与镜像的 localStorage 不同源，不能无缝续档；镜像不会自动跟主站更新，需每次发版重发 | 同 A；另加：新托管商依赖、Pages 项目权限/构建配置；账号 API 仍需同源代理或额外 CORS/Cookie 改造 | 同 A；根路径 `/gayme/` 仍是旧跳转，只有 fallback 可玩；fallback PWA 与主站 PWA 是两个安装；不自动回主站 |
| 当天上线估计 | 30–60 分钟：复制 21 MiB、替换根 index、保留 fallback、改 2 处 SW、线上 smoke（首页/JS/SW/VERSION） | 45–90 分钟：建项目、上传/连接、域名可选、改 2 处 SW、smoke；若现有 Cloudflare token 没有 Pages 权限，需先在 Dashboard 建项目 | **30–60 分钟**：复制 21 MiB 到 fallback、替换 index、改 1 处 SW、smoke；无新账号/新域名 |
| 代码量（估算） | 0 行游戏逻辑；约 2 处 SW 改动（`COOLDOWN_PAGE` 1 行 + `fallbackDocument()` 约 5 行）+ 发布脚本 | 0 行游戏逻辑；约 2 处 SW 改动 + Pages 配置/上传脚本 | 0 行游戏逻辑；约 1 处 SW 改动（`fallbackDocument()` 约 5 行）+ 替换静态页；无主站 `COOLDOWN_PAGE` 改动 |

## 2. 必须先说清的三个硬约束

### 2.1 本地存档不会跟着镜像走

主站是 `https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`，三个镜像分别是 `pixian5.github.io`、`*.pages.dev` 或 `pixian5.github.io/gayme/fallback/`；**origin 不同，localStorage/IndexedDB 完全隔离**。所以：

- 冷却期在镜像里能“玩”，但不是主站那份本地进度；没导出 JSON 就是从零开始。
- 主站恢复后，镜像里的新进度也不会自动回主站；需要导出/导入。
- 兜底页文案“你的本地存档不会丢失”对主站 origin 成立，但对镜像 origin 不成立；上线前要改文案，避免误导。

### 2.2 账号/云存档不是“静态镜像”能解决的

- 仓库默认 `meta[name="gayme-account-api"] content="off"`；复制静态站就是账号关闭，设置页不显示账号区块。这是正确默认值。
- 若在镜像里打开账号，需要同时满足：CSP `connect-src` 加入盒子 origin、服务端 `GAYME_ALLOWED_ORIGIN` 加镜像 origin、Cookie 从 `SameSite=Lax` 改为跨站可用（`None; Secure`），并处理 CSRF/Origin；这是服务端+安全改造，不属于“只搬静态文件”。
- 因此 A/B/C 的“仍然不能”都包括账号、云存档、历史版本、任何 `/api/*`。

### 2.3 `fallbackDocument()` 不能直接返回别源完整 HTML

现有 `sw.js` 的 `fallbackDocument()` 会 `fetch(COOLDOWN_PAGE)` 后把 HTML 作为主站导航响应返回。状态页是自包含 HTML，所以没问题；完整游戏 HTML 含相对 `js/`、`css/`、`assets/`，一旦以主站 origin 返回，浏览器会去已停的主站取资源，白屏。A/B/C 都必须把它改成 **302/跳转** 到镜像 origin，或改为只返回一个带绝对地址的跳转壳。

## 3. “改动面最小、收益最大”的判断依据

只列事实：

- **谁在冷却期能玩**：A 需要改 `COOLDOWN_PAGE` 后，409 页才自动进根镜像；B 同样要改常量，否则只是独立新站；C 的 `COOLDOWN_PAGE` 已经指向 fallback，409 页无需改主站就能进完整静态游戏。
- **要写多少代码**：A 约 2 处 SW + 发布脚本；B 约 2 处 SW + Pages 配置；C 约 1 处 SW（`fallbackDocument()` 跳转）+ 替换静态页；主站 `COOLDOWN_PAGE` 0 行。
- **多久能上**：C 30–60 分钟；A 30–60 分钟；B 45–90 分钟（取决于 Pages 项目权限）。
- **收益边界**：三者都只能保证“静态页面/游戏可开”，都不能保证主站本地存档续档或账号/云存档；C 的收益是现有 409 链路直接命中，A 的收益是稳定根路径，B 的收益是带宽/响应头。

**判断：C 是“改动面最小、当天落地”的首选；A 是“根路径长期结构”首选；B 只在需要 Cloudflare 带宽/`_headers` 时选。**

## 4. 零成本且当天能落地吗

**有，C。** 现有 `pixian5.github.io/gayme/fallback/` 已在线，复制 217 个文件/21.06 MiB、替换 index、改 1 处 SW 跳转即可；不新增账号、域名或托管商，成本 $0，30–60 分钟可 smoke 上线。

A 也满足 $0/当天，但要动根路径和 2 处 SW；B 也 $0，但新建 Pages 项目/权限可能把时间推到 45–90 分钟，且需要额外的托管商配置。

## 5. 来源与边界

- GitHub Pages 限制（公开仓库、1 GB 站点、100 GB/月软带宽、10 次构建/小时）：https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Cloudflare Pages 限制（Free：500 次构建/月、20,000 文件、单文件 25 MiB）：https://developers.cloudflare.com/pages/platform/limits/
- 本地基线：`git ls-files` + `tools/box_cron_deploy.sh` 排除表；临时目录实测 217 文件、22,078,167 bytes（21.06 MiB），33 个本地引用 0 缺失，SW 22 条预缓存 0 缺失。本次只做静态路径校验，未跑完整浏览器 e2e；上线前需补首页/JS/SW/VERSION smoke。
- 现有 Pages：`https://pixian5.github.io/gayme/` 200（旧跳转），`https://pixian5.github.io/gayme/fallback/` 200（7,566 bytes 状态页），`/VERSION` 404。
- 成本均为托管标价，不含域名（如用自定义域）、税费和人工；Cloudflare token 已验证有效，但未验证是否具备 Pages 项目权限。
