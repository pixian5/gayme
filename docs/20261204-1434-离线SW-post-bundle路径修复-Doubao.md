# 离线 SW `post bundle` 加载失败修复（2026-12-04 14:34 CST）

## 1. 现象

GitHub Actions `test` 的 Chromium 引擎 job，第 14 步「离线与 SW 更新（4 条离线 + 3 条更新）」稳定失败：

```text
not ok 1 - 离线 1/4：断网首屏不白屏（CDN 跨源 bundle）
  离线首屏出现 pageerror：post bundle 加载失败
```

上一提交 `4522cdd` 同样失败；本地可复现，不是 runner 偶发。

## 2. 根因：路径/缓存 origin 不一致，不是 SW 激活时序

测试里的 `withCdn()` 负责把相对构建改写成「第二个 origin 模拟 jsDelivr」的 CDN 形态。原正则只覆盖：

```text
vendor.bundle / app.bundle / main.bundle / app.chunk0-2
```

漏了 `js/post.bundle.js`、`js/story.bundle.js`、`js/ui/about-route.js`。

结果：

- 页面运行时 `window.__SAKURA_ASSET_BASE` 从 CDN 的 `main.bundle.js` 推导，`post.bundle.js` 请求发往 **CDN origin**。
- 测试 SW 的 `PRECACHE` 里 `post.bundle.js` 仍是 **同源 URL**。
- SW 的 `EXTERNAL_ASSET_PATHS` 由 `PRECACHE` 生成，因此不包含 CDN origin 的 `post.bundle.js`；fetch 处理器直接放行，不调用 `respondExternalAsset()`。
- 断网后请求变成 `net::ERR_INTERNET_DISCONNECTED`，`<script onerror>` 抛 `post bundle 加载失败`。

复现日志（修复前）：

```text
OFFLINE_POST_DIAG
cache=http://127.0.0.1:38143/js/post.bundle.js?v=3.4.93-16a75e2c
responses=200 sw=false http://127.0.0.1:33349/gh/pixian5/gayme@test/js/post.bundle.js?v=3.5.9
failures=net::ERR_INTERNET_DISCONNECTED http://127.0.0.1:33349/gh/pixian5/gayme@test/js/post.bundle.js?v=3.5.9
```

缓存键是同源，请求是 CDN origin，`sw=false`，直接证明是测试 CDN 改写漏项，不是「SW 还没激活就发起请求」。

## 3. 改法：只改测试

文件：`tests/browser/offline-sw.e2e.mjs`

1. `RELATIVE_BUNDLE` 改为 `RELATIVE_CDN_ASSET`，与 `tools/build_bundles.py` 的 `all_urls` 对齐：
   - `main.bundle.js`
   - `post.bundle.js`
   - `story.bundle.js`
   - `ui/about-route.js`
   - 保留原有 `vendor/app/app.chunk` 兼容项
   - CSS 与 `js/games/*` 仍走同源，和生产构建一致
2. 增加常驻诊断日志 `OFFLINE_POST_DIAG`：
   - `cache=` 打印 post bundle 实际缓存 URL
   - `responses=` 打印状态码与 `fromServiceWorker`
   - `failures=` 打印 `requestfailed` 的网络错误
3. 增加一条断言：SW 缓存里必须有 CDN origin 的 `/js/post.bundle.js`，防止再次漏改写。
4. 未改产品运行时、`sw.js`、`js/engine.js`；`VERSION` 保持 `3.5.9`。

修复后同一日志：

```text
OFFLINE_POST_DIAG
cache=http://127.0.0.1:44975/gh/pixian5/gayme@test/js/post.bundle.js?v=3.4.93-16a75e2c
responses=200 sw=false http://127.0.0.1:44975/gh/pixian5/gayme@test/js/post.bundle.js?v=3.5.9,
          200 sw=true  http://127.0.0.1:44975/gh/pixian5/gayme@test/js/post.bundle.js?v=3.5.9,
          200 sw=true  http://127.0.0.1:44975/gh/pixian5/gayme@test/js/post.bundle.js?v=3.5.9
failures=(none)
```

`cache` 已在 CDN origin，离线请求由 SW 回放（`sw=true`），无网络失败。

## 4. 验证

- `npm run test:offline`：**1/1 pass**
- `npm run test:offline:sw`：**7/7 pass**（离线 1/4 转绿，2/4–4/4 与更新 1/3–3/3 不回退）
- `npm test`：**86/86 pass**
- `npm run test:soak-gate`：**7/7 pass**
- 仅测试文件改动，产品代码与 `VERSION=3.5.9` 未动。

## 5. 接入与提交

- 该用例本来就在 `.github/workflows/test.yml` 的 Chromium `engine` job 第 14 步；修复后随现有 CI 生效，无需新增 step。
- 提交信息：`test(offline): 补齐 CDN 改写，修 post bundle 离线加载失败`（具体 hash 见本轮回执）。
