# lazy-csp 火狐回归证据（2026-12-08）

- 版本：`3.5.69`
- 构建指纹：`3.5.69-dca4eb81`
- 性质：测试-only；不改产品代码，不升版本，不部署。
- 目的：把 `tests/browser/lazy-csp.e2e.mjs` 的 17 路由 SRI/CSP 验证从 Chromium 扩到 Firefox，并纳入 CI。

## 复现命令

```bash
npm run test:lazy:csp            # Chromium
npm run test:lazy:csp:firefox    # Firefox
npm test
npm run test:syntax
```

## 结果

| 命令 | 次数 | 结果 | 耗时 |
|---|---:|---|---:|
| `npm run test:lazy:csp` | 3 | 每次 3/3 PASS | 6,119–6,137ms |
| `npm run test:lazy:csp:firefox` | 3 | 每次 3/3 PASS | 11,253–11,537ms |
| `npm test` | 1 | 95/95 PASS | 约 21s |
| `npm run test:syntax` | 1 | 1/1 PASS | 约 1.3s |

Firefox 三项输出：

```text
[firefox] LAZY_ROUTE 17/17 ok；chunk 8/8；SRI 1/4；CSP=script-src 白名单命中
[firefox] CSP_NEGATIVE ok；directive=script-src-elem
[firefox] CSP_LAZY_BLOCK ok；directive=script-src-elem,script-src-elem
```

## 关键差异

- Firefox 的动态 `import()` 被 CSP 拦截时，页面侧最先稳定出现 `[csp] 已拦截 ...（script-src-elem）`；Chromium 会走 lazy-loader 的 `[games] ... CSP 拦截（...）`。
- 测试断言要求控制台错误同时包含 `script-src` 指令，不绑定某一条中文前缀；违规事件仍必须指向 `/js/games/craft.js`，`loaded` 仍必须为 `false`。

## 文件

- `raw/chromium-1.log` 至 `raw/chromium-3.log`
- `raw/firefox-1.log` 至 `raw/firefox-3.log`
- `raw/npm-test.log`
- `raw/syntax.log`
- `summary.json`
- `firefox-support.patch`
