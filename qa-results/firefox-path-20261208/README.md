# 火狐路径回退证据（2026-12-08）

- 版本：`3.5.69`
- 构建指纹：`3.5.69-dca4eb81`
- 性质：测试-only；不改产品代码，不升版本，不部署。
- 目的：修掉 `test:e2e:firefox` 与 `test:graph:firefox` 在本机误报缺内核的问题；同时恢复 `test:graph` 的 Chromium 可执行文件回退。

## 复现命令

```bash
npm run test:e2e                # Chromium 基线
npm run test:graph              # Chromium 基线
npm run test:e2e:firefox        # 修复前失败，修复后通过
npm run test:graph:firefox      # 修复前失败，修复后通过
npm test
npm run test:syntax
```

## 结果

| 命令 | 次数 | 结果 | 单次 TAP 耗时 |
|---|---:|---|---:|
| `npm run test:e2e` | 1 | 1/1 PASS | 14,864.7ms |
| `npm run test:graph` | 1 | 1/1 PASS（441 节点） | 5,708.7ms |
| `npm run test:e2e:firefox` | 3 | 每次 1/1 PASS | 17,896–18,137ms |
| `npm run test:graph:firefox` | 3 | 每次 1/1 PASS（441 节点） | 8,389–8,914ms |
| `npm test` | 1 | 95/95 PASS | 约 21s |
| `npm run test:syntax` | 1 | 1/1 PASS | 约 1.32s |

## 修复前失败签名

```text
browserType.launch: Executable doesn't exist at /opt/vm/preinstall/ms-playwright/firefox-1555/firefox/firefox
```

实际 Firefox 在：

```text
/home/user/.cache/ms-playwright/firefox-1555/firefox/firefox
```

`test:graph` 还额外暴露了 Chromium 的同类问题：

```text
browserType.launch: Executable doesn't exist at /opt/vm/preinstall/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell
```

## 修复内容

- `tests/browser/engine.e2e.mjs`：新增 `findFirefoxExecutable()`，按 `GAYME_FIREFOX` → `firefox.executablePath()` → `~/.cache/ms-playwright/<revision>` → `/opt/vm/preinstall/ms-playwright/<revision>` → 任意 `firefox-*` 回退。
- `tests/browser/graph.e2e.mjs`：同一套 Firefox 回退；Chromium 显式回退到本机可用 `/opt/.../chromium-1169/chrome-linux/chrome`；Chromium 的 `--no-sandbox` / `--disable-dev-shm-usage` 不再传给 Firefox。
- 两个测试都只在测试文件内改启动路径，不碰 `js/` 产品代码。

## 文件

- `raw/e2e-chromium.txt`、`raw/graph-chromium.txt`
- `raw/e2e-firefox-1.txt` 至 `raw/e2e-firefox-3.txt`
- `raw/graph-firefox-1.txt` 至 `raw/graph-firefox-3.txt`
- `raw/npm-test.txt`
- `raw/syntax.txt`
- `summary.json`
- `firefox-path.patch`
