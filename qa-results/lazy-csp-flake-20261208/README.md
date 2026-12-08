# lazy-csp 偶发失败定位（v3.5.69，测试修复）

- 时间：2026-12-08 11:40 CST
- 对象：`tests/browser/lazy-csp.e2e.mjs`，`npm run test:lazy:csp`
- 版本：`3.5.69`；**只改测试门禁，不改产品代码，不升产品版本、不部署**
- 结论：**测试误判，不是产品功能 bug**；修复后同一环境连续 **20/20 通过**

## 1. 现象

失败固定在第 1 个子测试：

```text
SRI + CSP：17 条玩法路由全部可懒加载
外链唯一 JS 应为 1，实际 2
2 !== 1
```

第 2、3 个 CSP 负例每次通过；失败耗时约 6.3–6.7s，属于第 1 项内部断言。

## 2. 对照结果（同机、同工作区、串行）

| 版本 | 次数 | 通过 | 失败 | 中位耗时 |
|---|---:|---:|---:|---:|
| 原始测试（HEAD） | 20 | 4 | **16** | 6,496ms |
| 修复后测试 | 20 | **20** | 0 | 6,636.5ms |

- 原始失败 run：1、2、4、6、7、8、9、10、11、12、13、14、17、18、19、20
- 原始通过 run：3、5、15、16
- 16 次失败全部是同一断言 `外链唯一 JS 应为 1，实际 2`
- 逐次结果：`before-20.tsv`、`after-20.tsv`；原始输出：`raw/before/`、`raw/after/`

## 3. 根因

v3.5.69 在 `js/engine-title.js` 的 `scheduleStoryPrefetch()` 里，`titleReady` 后用
`requestIdleCallback(timeout=800)` 插入：

```html
<link rel="preload" as="script"
      data-sakura-story-prefetch="1"
      data-sakura-prefetch-trigger="title"
      href=".../js/story.bundle.js?v=3.5.69-dca4eb81">
```

测试原来的运行时过滤是手工白名单：

```js
["sakuraStory", "sakuraPost", "sakuraRoute",
 "sakuraTitle", "sakuraEngine", "accountUi"]
  .some((key) => el.dataset[key] !== undefined)
```

`data-sakura-story-prefetch` 对应的 dataset 键是 `sakuraStoryPrefetch`，不在白名单里，
于是这个运行时预取被当成“HTML 静态外链”，`externalUnique` 从 1 变成 2：

```text
https://cdn.jsdelivr.net/gh/pixian5/gayme@local-3.4.93/js/main.bundle.js?v=3.5.69-dca4eb81
https://cdn.jsdelivr.net/gh/pixian5/gayme@local-3.4.93/js/story.bundle.js?v=3.5.69-dca4eb81
```

`requestIdleCallback` 的 idle 触发时机与测试 `gates` 快照竞争，所以表现为偶发：
有时预取标签已经插入，有时还没有。`js/boot-title.js` 的 `data-sakura-prefetch`
（dataset 键 `sakuraPrefetch`）同样不在旧白名单里，属于同一类潜在漏项。

## 4. 修复

`tests/browser/lazy-csp.e2e.mjs` 的 `isRuntimeChunk` 改为统一排除所有运行时标记，
不再维护 dataset 键白名单：

```js
const isRuntimeChunk = (el) => [...el.attributes].some((attr) =>
  attr.name === "data-account-ui" || attr.name.startsWith("data-sakura-")
);
```

理由：当前所有运行时注入的 story/post/title/route/engine/account UI 及其 preload
都带 `data-sakura-*` 或 `data-account-ui`；静态 main preload/script 不带这些属性。
同时把失败断言消息增强为附带实际 URL 数组，下一次若再有漏项可直接看到 URL。

## 5. 回归

| 命令 | 结果 |
|---|---|
| `node tests/browser/lazy-csp.e2e.mjs` | 3/3（单次） |
| 修复后连续 20 次 | **20/20 PASS** |
| `npm test` | **95/95** |
| `npm run test:title-prefetch` | **5/5** |
| `npm run test:syntax` | **1/1** |

修复后单次关键输出：

```text
LAZY_ROUTE 17/17 ok；chunk 8/8；SRI 1/4；CSP=script-src 白名单命中
# pass 3
# fail 0
```

## 6. 边界与风险

- 本轮没有改 `js/` 产品代码，未升版本、未部署；线上仍是 `3.5.69 / 3.5.69-dca4eb81`。
- 通用过滤的语义边界：`data-sakura-*` / `data-account-ui` 在本项目里只用于运行时注入；
  若未来把静态外链也打上这些属性，会被误排除。当前静态 main 标签没有这些属性。
- 本证据只证明该测试门禁稳定，不替代产品功能回归；功能回归见 `npm test` 与
  `test:title-prefetch` 结果。
- 浏览器环境为当前 Linux VM 的 Playwright Chromium；未覆盖 Firefox/Safari。

## 7. 复现命令

```bash
cd /home/user/gayme-v3470
node tests/browser/lazy-csp.e2e.mjs
npm test
npm run test:title-prefetch
npm run test:syntax
```

逐次对照：

```bash
# 原始测试
git show HEAD:tests/browser/lazy-csp.e2e.mjs > /tmp/lazy-csp-orig.mjs
# 放回 tests/browser/ 后运行，避免 ROOT 路径变化
```

原始测试备份：`/tmp/lazy-csp.e2e.mjs.orig`；调试 URL 证据：`debug-story-prefetch.txt`；
修复 diff：`test-fix.patch`。
