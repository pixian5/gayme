# lazy-csp 偶发失败定位（v3.5.69 测试修复）

- 时间：2026-12-08 11:41 CST
- 版本：`3.5.69`（**只改测试，不改产品代码；版本不变、不部署**）
- 测试：`npm run test:lazy:csp`（`tests/browser/lazy-csp.e2e.mjs`）
- 结论：**测试门禁误判，不是产品功能 bug**；修复后连续 **20/20 通过**

## 现象

v3.5.69 首跑遗留：`test:lazy:csp` 第 1 个子测试
`SRI + CSP：17 条玩法路由全部可懒加载` 偶发失败，复跑 3/3，根因未定位。

同机串行复跑原始测试 20 次：

- 通过：run 3、5、15、16（4 次）
- 失败：其余 16 次
- 失败断言全部为 `外链唯一 JS 应为 1，实际 2` / `2 !== 1`
- 第 2、3 个 CSP 负例每次通过

> 注：早前一轮记录为 12/20 失败；本轮同机复跑为 16/20，说明它受 idle 调度影响，
> 比例会波动，但失败签名一致。

## 根因

v3.5.69 在 `js/engine-title.js` 的 `scheduleStoryPrefetch()` 里，`titleReady` 后
用 `requestIdleCallback(timeout=800)` 插入剧情包预取：

```html
<link rel="preload" as="script"
      data-sakura-story-prefetch="1"
      data-sakura-prefetch-trigger="title"
      href=".../js/story.bundle.js?v=3.5.69-dca4eb81">
```

测试原来的“运行时 chunk”过滤是手工 dataset 白名单：

```js
["sakuraStory", "sakuraPost", "sakuraRoute",
 "sakuraTitle", "sakuraEngine", "accountUi"]
  .some((key) => el.dataset[key] !== undefined)
```

`data-sakura-story-prefetch` 的 dataset 键是 `sakuraStoryPrefetch`，不在白名单；
标签被误算成“HTML 静态外链”，`externalUnique` 从 1 变 2：

```text
.../js/main.bundle.js?v=3.5.69-dca4eb81
.../js/story.bundle.js?v=3.5.69-dca4eb81
```

`requestIdleCallback` 的 idle 时机与测试 `gates` 快照竞争：预取标签已插入就失败，
尚未插入就通过。`js/boot-title.js` 的 `data-sakura-prefetch`（dataset 键
`sakuraPrefetch`）同样不在旧白名单，是同类潜在漏项。

## 修复

`tests/browser/lazy-csp.e2e.mjs` 的 `isRuntimeChunk` 改为统一排除运行时标记：

```js
const isRuntimeChunk = (el) => [...el.attributes].some((attr) =>
  attr.name === "data-account-ui" || attr.name.startsWith("data-sakura-")
);
```

当前所有运行时注入的 story/post/title/route/engine/account UI 及其 preload 都带
`data-sakura-*` 或 `data-account-ui`，静态 main preload/script 不带；这样新增预取属性
不会再次漂移。失败断言同时附带实际 URL 数组，便于下次直接定位。

## 验证

| 项目 | 结果 |
|---|---|
| 原始测试 20 次 | 4 通过 / **16 失败** |
| 修复后测试 20 次 | **20 通过 / 0 失败** |
| `npm test` | **95/95** |
| `npm run test:title-prefetch` | **5/5** |
| `npm run test:syntax` | **1/1** |
| 修复后单次 lazy-csp | **3/3**，`LAZY_ROUTE 17/17 ok；chunk 8/8` |

## 边界与风险

- 未改 `js/` 产品代码，线上仍为 `3.5.69 / 3.5.69-dca4eb81`；不回滚、不重新部署。
- 通用过滤依赖“`data-sakura-*` 只用于运行时注入”这一项目约定；若未来静态标签也带该属性，
  会被误排除。当前静态 main 标签无此属性。
- 只验证了当前 Linux VM 的 Playwright Chromium；未覆盖 Firefox/Safari。
- 这是测试门禁修复，不代表产品功能新增回归；功能回归看 `npm test` 与 `test:title-prefetch`。

## 证据与复现

- 证据目录：[qa-results/lazy-csp-flake-20261208/README.md](../qa-results/lazy-csp-flake-20261208/README.md)
- 逐次结果：`before-20.tsv`、`after-20.tsv`
- 原始输出：`raw/before/`、`raw/after/`
- 带 URL 的失败样本：`debug-story-prefetch.txt`
- 修复 diff：`test-fix.patch`
- 复现：`node tests/browser/lazy-csp.e2e.mjs`；全量：`npm test`

原始测试备份在 `/tmp/lazy-csp.e2e.mjs.orig`（临时文件，不入库）。
