# 火狐 lazy-csp 回归（v3.5.69，测试-only）

- 时间：2026-12-08 12:02 CST
- 版本：`3.5.69`（未升版）
- 构建指纹：`3.5.69-dca4eb81`
- 目标：在 11:41 修复 `test:lazy:csp` 偶发失败后，把同一套 SRI/CSP 17 路由验证补到 Firefox，并纳入持续集成。

## 改动

### 1. `tests/browser/lazy-csp.e2e.mjs`

- 增加 `BROWSER=firefox` 选择：默认 Chromium，设置后切 Firefox。
- Chromium 的 `--no-sandbox`、`--disable-dev-shm-usage` 只传给 Chromium；Firefox 不接收这些参数。
- Firefox 可执行文件按以下顺序解析：
  1. `GAYME_FIREFOX`；
  2. 当前 Playwright 的 `firefox.executablePath()`；
  3. `~/.cache/ms-playwright/<revision>/firefox/firefox`；
  4. 已安装的 `firefox-*` 目录兜底。
- 新增 `withApp()`：每个子测试独立启动静态站与浏览器，启动或断言失败时都在 `finally` 关闭 context、browser、server，避免“浏览器缺失”把 Node 进程挂住。
- 第 3 条 CSP 负例的断言兼容两种控制台消息：
  - Chromium：`[games] ... 玩法资源加载失败：CSP 拦截（script-src-elem）`；
  - Firefox：`[csp] 已拦截 ...（script-src-elem）`。
  - 两者都必须包含具体的 `script-src` 指令，不能只报笼统的网络错误。

### 2. `package.json`

新增：

```bash
npm run test:lazy:csp:firefox
```

实际命令为 `BROWSER=firefox node tests/browser/lazy-csp.e2e.mjs`；原 `test:lazy:csp` 保持 Chromium 默认行为。

### 3. `.github/workflows/test.yml`

在 `firefox` job 的引擎回归、全图走查之后增加：

```yaml
- name: 17 路由 SRI/CSP 懒加载（Firefox）
  run: npm run test:lazy:csp:firefox
```

`npm test` 的“持续集成跑全部测试套件”静态契约会检查这个脚本确实出现在 workflow 中。

## 验证

同机串行，最终代码、无并发跑：

| 命令 | 次数 | 结果 | 单次耗时 |
|---|---:|---|---:|
| `npm run test:lazy:csp`（Chromium） | 3 | 每次 **3/3 PASS** | 6,119–6,137ms |
| `npm run test:lazy:csp:firefox` | 3 | 每次 **3/3 PASS** | 11,253–11,537ms |
| `npm test` | 1 | **95/95 PASS** | 约 21s |
| `npm run test:syntax` | 1 | **1/1 PASS** | 约 1.3s |

Firefox 单次关键输出：

```text
[firefox] LAZY_ROUTE 17/17 ok；chunk 8/8；SRI 1/4；CSP=script-src 白名单命中
[firefox] CSP_NEGATIVE ok；directive=script-src-elem
[firefox] CSP_LAZY_BLOCK ok；directive=script-src-elem,script-src-elem
```

Chromium 单次同样为 `LAZY_ROUTE 17/17`、`CSP_NEGATIVE`、`CSP_LAZY_BLOCK` 三项通过。

## 与 Chromium 的差异

- Firefox 对动态 `import()` 的 CSP 拦截，控制台最先稳定出现的是 `securitypolicyviolation` 监听器输出的 `[csp] 已拦截 ...`；Chromium 还会出现 lazy-loader 的 `[games] ... CSP 拦截（...）`。
- 这是控制台消息来源差异，不是产品行为差异；测试仍要求 `violations` 指向 `/js/games/craft.js`，且 `loaded` 保持 `false`。
- Firefox 解析/执行时间约 11.3s，比 Chromium 约 6.1s 慢，属于内核启动与页面解析差异；未做性能门槛。

## 边界

- 只改测试、`package.json` 脚本、CI，以及回归脚本中的说明注释；不改 `js/` 产品代码。
- 版本仍为 `3.5.69`，构建指纹仍为 `3.5.69-dca4eb81`，不做产品部署。
- 本机 Firefox 为 `firefox-1555`（Playwright 缓存）；CI 由 `npx playwright install --with-deps firefox` 安装自己的 revision。
- 本轮补的是 **lazy-csp 的 Firefox 回归**；`test:title-prefetch` 的 Firefox 用例仍未新增，下一步文档第 10 条继续保留。

## 证据

- `qa-results/lazy-csp-firefox-20261208/README.md`
- `qa-results/lazy-csp-firefox-20261208/summary.json`
- `qa-results/lazy-csp-firefox-20261208/raw/chromium-1..3.log`
- `qa-results/lazy-csp-firefox-20261208/raw/firefox-1..3.log`
- `qa-results/lazy-csp-firefox-20261208/raw/npm-test.log`
- `qa-results/lazy-csp-firefox-20261208/raw/syntax.log`
- `qa-results/lazy-csp-firefox-20261208/firefox-support.patch`
