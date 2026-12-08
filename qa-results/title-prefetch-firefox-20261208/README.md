# title-prefetch 火狐回归证据（2026-12-08）

- 版本：`3.5.69`
- 构建指纹：`3.5.69-dca4eb81`
- 性质：测试-only；不改产品代码，不升版本，不部署。
- 目的：把 `tests/browser/title-prefetch.e2e.mjs` 的首帧/剧情预取 5 条验证从 Chromium 扩到 Firefox，并纳入 CI。

## 复现命令

```bash
npm run test:title-prefetch            # Chromium
npm run test:title-prefetch:firefox    # Firefox
npm test
npm run test:syntax
```

## 结果

| 命令 | 次数 | 结果 | 单次 TAP 耗时 |
|---|---:|---|---:|
| `npm run test:title-prefetch` | 3 | 每次 5/5 PASS | 6,262–6,397ms |
| `npm run test:title-prefetch:firefox` | 3 | 每次 5/5 PASS | 14,961–15,193ms |
| `npm test` | 1 | 95/95 PASS | 约 21s |
| `npm run test:syntax` | 1 | 1/1 PASS | 约 1.35s |

Firefox 五项输出（每次相同结构）：

```text
[firefox] TITLE_PREFETCH | post=1 | engine=1 | trigger=first-frame | cssBefore=print | engineReadyBefore=false | postReadyBefore=false | prefetchMark=true | storyStarted=true
[firefox] TITLE_PREFETCH_EARLY | post=1 | engine=1 | storyStarted=true
[firefox] TITLE_PREFETCH_FIRST_FRAME | post=1 | engine=1 | titleReadyBefore=false | cssBefore=print | storyStarted=true
[firefox] STORY_PREFETCH | story=1 | trigger=title | cssBefore=print | engineReadyBefore=false | storyReadyBefore=false | storyStarted=true
[firefox] STORY_PREFETCH_OFF | story=1 | preload=0 | storyStarted=true
```

## 关键差异

- 本轮不需要改断言：Firefox 下 `link[data-sakura-prefetch]`、`link[data-sakura-story-prefetch]`、`performance.mark`、请求复用都按同一套语义通过。
- 仍按内核分开启动参数：Chromium 的 `--no-sandbox` / `--disable-dev-shm-usage` 不传给 Firefox。
- Firefox 的启动与 5 条用例总耗时约为 Chromium 的 2.4 倍；CI 的 `firefox` job 仍有 25 分钟上限，余量足够。

## 文件

- `raw/chromium-1.txt` 至 `raw/chromium-3.txt`
- `raw/firefox-1.txt` 至 `raw/firefox-3.txt`
- `raw/npm-test.txt`
- `raw/syntax.txt`
- `summary.json`
- `firefox-support.patch`
