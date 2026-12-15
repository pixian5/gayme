/* 首帧预取 e2e（v3.5.68）
   验证三件事：
   1. 标题可点后，post/engine 的 prefetch 请求确实发出；
   2. 预取阶段不执行 post/engine，也不把完整 CSS 从 media=print 切到 all；
   3. 点击“开始新游戏”后，正式脚本复用同一份缓存，不产生第二次网络下载。
   用法：node tests/browser/title-prefetch.e2e.mjs
*/
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { browserLaunchOptions } from "./browser-paths.mjs";
import { createServer } from "node:http";
import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41791;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json",
  ".ogg": "audio/ogg", ".webp": "image/webp",
};

const server = createServer(async (req, res) => {
  const pathname = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(pathname)));
    const ext = extname(pathname);
    // 模拟线上 nginx 的一年 immutable；HTML 不缓存，避免测试读到旧页。
    const cache = ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable";
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream", "cache-control": cache });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));

const { chromium, firefox } = await import("playwright");
// 与 lazy-csp 回归保持一致：默认 Chromium，BROWSER=firefox 切 Firefox。
const engineName = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const engine = engineName === "firefox" ? firefox : chromium;

// Chromium 允许显式指定本机可执行文件；Firefox 走下面的缓存回退。
// v3.5.149：统一走 browser-paths（Firefox 回退顺序 + Chromium 专用参数隔离）。
const LAUNCH_OPTS = browserLaunchOptions(engineName, { firefox });

let browser = null;
test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
});

test(`首帧预取 post/engine，点击复用缓存（${engineName}）`, { timeout: TEST_TIMEOUT.m1 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });

  // 记录真正走网络的 bundle 请求；缓存命中不会触发 request 事件。
  const seen = [];
  page.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.endsWith("/js/post.bundle.js") || pathname.endsWith("/js/engine.bundle.js")) {
      seen.push({ name: pathname.endsWith("/post.bundle.js") ? "post" : "engine", type: req.resourceType(), url: req.url() });
    }
  });

  const postResponse = page.waitForResponse((r) =>
    new URL(r.url()).pathname.endsWith("/js/post.bundle.js") && r.status() === 200,
  { timeout: 15_000 });
  const engineResponse = page.waitForResponse((r) =>
    new URL(r.url()).pathname.endsWith("/js/engine.bundle.js") && r.status() === 200,
  { timeout: 15_000 });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  const [postRes, engineRes] = await Promise.all([postResponse, engineResponse]);
  // waitForResponse 只等到响应头；必须等 body 完全落盘，否则点击时预取还在下载，
  // 浏览器会为 script 再发一次请求，测试会把“在途”误判成“不支持复用”。
  await Promise.all([postRes.finished(), engineRes.finished()]);

  // 预取链接已挂上，且此时还没有执行 post/engine、没有切完整 CSS。
  const before = await page.evaluate(() => ({
    prefetchLinks: document.querySelectorAll('link[data-sakura-prefetch]').length,
    prefetchPost: !!document.querySelector('link[data-sakura-prefetch="post"]'),
    prefetchEngine: !!document.querySelector('link[data-sakura-prefetch="engine"]'),
    prefetchTrigger: document.querySelector('link[data-sakura-prefetch="post"]')?.dataset.sakuraPrefetchTrigger || "",
    postScript: !!document.querySelector('script[data-sakura-post]'),
    engineScript: !!document.querySelector('script[data-sakura-engine]'),
    engineReady: !!window.Engine.ready,
    postReady: !!window.__SAKURA_POST_READY__,
    cssMedia: document.querySelector('link[data-async-css]')?.media || "",
    prefetchMark: !!performance.getEntriesByName("gayme:prefetch-game")[0],
  }));
  assert.equal(before.prefetchLinks, 2, "应挂 2 个 prefetch 链接");
  assert.equal(before.prefetchPost, true, "缺少 post prefetch");
  assert.equal(before.prefetchEngine, true, "缺少 engine prefetch");
  assert.equal(before.prefetchTrigger, "first-frame", "预取必须由首帧触发，而不是 titleReady");
  assert.equal(before.postScript, false, "预取阶段不得插入 post script");
  assert.equal(before.engineScript, false, "预取阶段不得插入 engine script");
  assert.equal(before.engineReady, false, "预取阶段 Engine 不应 ready");
  assert.equal(before.postReady, false, "预取阶段 post 不应执行");
  assert.equal(before.cssMedia, "print", "预取阶段完整 CSS 必须保持 media=print");
  assert.equal(before.prefetchMark, true, "缺少 prefetch-game 计时标记");

  const beforeCounts = { post: seen.filter((x) => x.name === "post").length, engine: seen.filter((x) => x.name === "engine").length };
  assert.equal(beforeCounts.post, 1, `post 预取网络请求应为 1，实际 ${beforeCounts.post}`);
  assert.equal(beforeCounts.engine, 1, `engine 预取网络请求应为 1，实际 ${beforeCounts.engine}`);

  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });

  const afterCounts = { post: seen.filter((x) => x.name === "post").length, engine: seen.filter((x) => x.name === "engine").length };
  assert.equal(afterCounts.post, 1, `点击后 post 不应重复走网络，实际 ${afterCounts.post}`);
  assert.equal(afterCounts.engine, 1, `点击后 engine 不应重复走网络，实际 ${afterCounts.engine}`);
  assert.equal(errors.length, 0, errors.join("\n"));

  console.log(`[${engineName}] TITLE_PREFETCH | post=${afterCounts.post} | engine=${afterCounts.engine} | trigger=${before.prefetchTrigger} | cssBefore=${before.cssMedia} | engineReadyBefore=${before.engineReady} | postReadyBefore=${before.postReady} | prefetchMark=${before.prefetchMark} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});

test(`预取在途时立即点击也不重复下载（${engineName}）`, { timeout: TEST_TIMEOUT.m1 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const seen = [];
  page.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.endsWith("/js/post.bundle.js") || pathname.endsWith("/js/engine.bundle.js")) {
      seen.push(pathname.endsWith("/post.bundle.js") ? "post" : "engine");
    }
  });
  // 人为把两个 bundle 的响应拖慢 300ms，制造“preload 还在路上就点击”的窗口。
  await page.route("**/js/post.bundle.js*", async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.continue();
  });
  await page.route("**/js/engine.bundle.js*", async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.continue();
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.waitForSelector('link[data-sakura-prefetch="post"]', { state: "attached", timeout: 5_000 });
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });

  const counts = { post: seen.filter((x) => x === "post").length, engine: seen.filter((x) => x === "engine").length };
  assert.equal(counts.post, 1, `预取在途时 post 不应重复下载，实际 ${counts.post}`);
  assert.equal(counts.engine, 1, `预取在途时 engine 不应重复下载，实际 ${counts.engine}`);
  console.log(`[${engineName}] TITLE_PREFETCH_EARLY | post=${counts.post} | engine=${counts.engine} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});


test(`首帧预取在 titleReady 之前启动（${engineName}）`, { timeout: TEST_TIMEOUT.m1 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const seen = [];
  page.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.endsWith("/js/post.bundle.js") || pathname.endsWith("/js/engine.bundle.js")) {
      seen.push(pathname.endsWith("/post.bundle.js") ? "post" : "engine");
    }
  });
  // 把 title 包人为拖慢 500ms，模拟弱网下 titleReady 晚于首帧；
  // 若预取仍要等 titleReady，这段测试会看到 titleReady=true，断言失败。
  await page.route("**/js/title.bundle.js*", async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('link[data-sakura-prefetch="post"]', { state: "attached", timeout: 5_000 });
  const early = await page.evaluate(() => ({
    titleReady: !!(window.Engine && window.Engine._titleReady),
    trigger: document.querySelector('link[data-sakura-prefetch="post"]')?.dataset.sakuraPrefetchTrigger || "",
    engineReady: !!(window.Engine && window.Engine.ready),
    cssMedia: document.querySelector('link[data-async-css]')?.media || "",
  }));
  assert.equal(early.trigger, "first-frame", "预取触发阶段应为 first-frame");
  assert.equal(early.titleReady, false, "标题包尚未就绪时就应该开始预取");
  assert.equal(early.engineReady, false, "预取阶段不应提前建引擎");
  assert.equal(early.cssMedia, "print", "预取阶段完整 CSS 必须仍为 print");

  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });
  const counts = { post: seen.filter((x) => x === "post").length, engine: seen.filter((x) => x === "engine").length };
  assert.equal(counts.post, 1, `首帧预取后 post 不应重复下载，实际 ${counts.post}`);
  assert.equal(counts.engine, 1, `首帧预取后 engine 不应重复下载，实际 ${counts.engine}`);
  console.log(`[${engineName}] TITLE_PREFETCH_FIRST_FRAME | post=${counts.post} | engine=${counts.engine} | titleReadyBefore=false | cssBefore=${early.cssMedia} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});


test(`titleReady 后预取剧情包字节，点击复用缓存（${engineName}）`, { timeout: TEST_TIMEOUT.m1 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  // 关掉 load+900ms 自动预热，避免它在断言前把 story 正式注入；只测 titleReady 的 preload 壳。
  await page.addInitScript(() => {
    const orig = window.setTimeout;
    window.setTimeout = function (fn, delay, ...args) {
      try {
        if (delay === 900 && typeof fn === "function" && /ensureGame|catch/.test(String(fn))) return 0;
      } catch (e) { /* 忽略 */ }
      return orig.call(this, fn, delay, ...args);
    };
  });
  const storyRequests = [];
  page.on("request", (req) => {
    if (new URL(req.url()).pathname.endsWith("/js/story.bundle.js")) storyRequests.push(req.url());
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.waitForSelector("link[data-sakura-story-prefetch]", { state: "attached", timeout: 5_000 });
  await page.waitForFunction(() => !!performance.getEntriesByName("gayme:story-prefetch")[0], null, { timeout: 10_000 });

  const before = await page.evaluate(() => {
    const link = document.querySelector("link[data-sakura-story-prefetch]");
    return {
      rel: link?.rel || "",
      as: link?.as || "",
      crossOrigin: link?.crossOrigin || "",
      fetchpriority: link?.getAttribute("fetchpriority") || "",
      href: link?.getAttribute("href") || "",
      buildVersion: window.__SAKURA_BUILD_VERSION || "",
      trigger: link?.getAttribute("data-sakura-prefetch-trigger") || "",
      storyScript: !!document.querySelector("script[data-sakura-story]"),
      engineReady: !!(window.Engine && window.Engine.ready),
      storyReady: window.__SAKURA_STORY__ === true,
      cssMedia: document.querySelector("link[data-async-css]")?.media || "",
    };
  });
  assert.equal(before.rel, "preload", "剧情包必须用 preload");
  assert.equal(before.as, "script", "剧情包 preload 必须 as=script");
  assert.equal(before.crossOrigin, "anonymous", "crossorigin 必须与动态脚本一致");
  assert.equal(before.fetchpriority, "low", "剧情包预取必须低优先级");
  assert.ok(before.buildVersion, "页面必须暴露构建指纹");
  assert.equal(new URL(before.href, "http://localhost").searchParams.get("v"), before.buildVersion, "剧情 URL 必须用构建指纹命中 SW 预缓存");
  assert.equal(before.trigger, "title", "剧情包预取应由 titleReady 触发");
  assert.equal(before.storyScript, false, "预取阶段不得插入 story script");
  assert.equal(before.engineReady, false, "预取阶段 Engine 不应 ready");
  assert.equal(before.storyReady, false, "预取阶段不得执行剧本");
  assert.equal(before.cssMedia, "print", "预取阶段完整 CSS 必须保持 media=print");
  assert.equal(storyRequests.length, 1, `剧情包网络请求应为 1，实际 ${storyRequests.length}`);

  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });
  assert.equal(storyRequests.length, 1, `点击后剧情包不应重复下载，实际 ${storyRequests.length}`);
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(`[${engineName}] STORY_PREFETCH | story=${storyRequests.length} | trigger=${before.trigger} | cssBefore=${before.cssMedia} | engineReadyBefore=${before.engineReady} | storyReadyBefore=${before.storyReady} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});

test(`?storyprefetch=off 不预取剧情包，点击仍能加载（${engineName}）`, { timeout: TEST_TIMEOUT.m1 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const orig = window.setTimeout;
    window.setTimeout = function (fn, delay, ...args) {
      try {
        if (delay === 900 && typeof fn === "function" && /ensureGame|catch/.test(String(fn))) return 0;
      } catch (e) { /* 忽略 */ }
      return orig.call(this, fn, delay, ...args);
    };
  });
  const storyRequests = [];
  page.on("request", (req) => {
    if (new URL(req.url()).pathname.endsWith("/js/story.bundle.js")) storyRequests.push(req.url());
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  await page.goto(`http://localhost:${PORT}/?storyprefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.waitForTimeout(300);
  assert.equal(await page.locator("link[data-sakura-story-prefetch]").count(), 0, "off 模式不得插剧情 preload");
  assert.equal(storyRequests.length, 0, "off 模式点击前不得请求剧情包");

  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });
  assert.equal(storyRequests.length, 1, `off 模式点击后应正常请求 1 次，实际 ${storyRequests.length}`);
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(`[${engineName}] STORY_PREFETCH_OFF | story=${storyRequests.length} | preload=0 | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});

// v3.5.153：开局第一个脚本（engine.bundle）原来一次失败就 reject，标题页只弹
// 「游戏模块加载失败，请检查网络后重试」。托管偶发 503 时，玩家点几次全凭运气。
test(`engine.bundle 偶发 503 也要重试后进游戏（${engineName}）`, { timeout: TEST_TIMEOUT.m1_5 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const attempts = [];
  await page.route("**/js/engine.bundle.js*", async (route) => {
    // 只统计 <script> 请求：?prefetch=off 之外，首帧预取还会用 <link rel=preload>
    // 拉同一个地址（不算 script），把它算进来会让重试序列看起来像 ["0","0","1"]。
    if (route.request().resourceType() !== "script") {
      await route.continue();
      return;
    }
    const url = new URL(route.request().url());
    attempts.push(url.searchParams.get("retry") || "0");
    if (attempts.length <= 2) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
      return;
    }
    await route.continue();
  });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push("pageerror: " + e.message));

  // ?prefetch=off 关掉首帧 <link rel=preload>，否则预取先命中 503 或先缓存成功，
  // 都让「脚本重试」这件事没法单独观察。
  await page.goto(`http://localhost:${PORT}/?prefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20_000 });

  assert.deepEqual(attempts, ["0", "1", "2"], `engine 应重试到第 3 次，实际 ${JSON.stringify(attempts)}`);
  const stats = await page.evaluate(() => Object.assign({}, window.__SCRIPT_LOAD__));
  assert.equal(stats.failures, 2, `应记 2 次失败，实际 ${JSON.stringify(stats)}`);
  assert.deepEqual(pageErrors, [], `重试期间不应有 pageerror：${pageErrors.join(" | ")}`);
  console.log(`[${engineName}] ENGINE_RETRY ok；engine 请求 ${attempts.length} 次（2 次 503 后成功）`);
  await context.close();
  await browser.close();
  browser = null;
});

// v3.5.155：v3.5.153 给标题壳脚本加了重试，但重试只接得住 reject。engine.bundle
// 请求挂着时 <script> 既不 onload 也不 onerror，点击后标题页永远停在「正在展开信笺…」，
// 既不重试也没有终点——和剧本包 v3.5.154 修的是同一个洞，只是更早一层。
test(`engine.bundle 挂住不返回（${engineName}）：先提示在等，到点收手并能再点`, { timeout: TEST_TIMEOUT.m1_5 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  let hits = 0;
  // 什么都不 fulfill：模拟「请求挂住」（abort 会走 onerror，测不到看护）
  await page.route("**/js/engine.bundle.js*", async () => { hits += 1; });
  await page.addInitScript(() => {
    window.__SCRIPT_TIMEOUTS__ = { slow: 200, attempt: 700, giveUp: 1600 };
  });

  await page.goto(`http://localhost:${PORT}/?prefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 15_000 });
  await page.click('#title-screen button[data-action="new"]');

  // 先出现「正在加载」这类反馈，最终落到失败提示——不能静默。
  await page.waitForFunction(
    () => /游戏资源正在加载|游戏模块加载失败/.test(document.getElementById("flash-hint")?.textContent || ""),
    null,
    { timeout: 15_000 },
  );
  await page.waitForFunction(
    () => (document.getElementById("flash-hint")?.textContent || "").includes("游戏模块加载失败"),
    null,
    { timeout: 20_000 },
  );
  const stats = await page.evaluate(() => Object.assign({}, window.__SCRIPT_LOAD__));
  assert.ok(stats.timeouts >= 1, `必须记下超时，实际 ${JSON.stringify(stats)}`);
  assert.ok(stats.attempts >= 2, `超时后仍要继续尝试其它次数，实际 ${JSON.stringify(stats)}`);
  assert.ok(hits >= 2, `应发出至少 2 次请求，实际 ${hits} 次`);

  // 失败后 g 必须被清空：再点一次要重新发起，而不是拿到同一个 rejected promise。
  const before = stats.attempts;
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction((n) => window.__SCRIPT_LOAD__.attempts > n, before, { timeout: 20_000 });
  console.log(`[${engineName}] SCRIPT_WATCHDOG ok；${hits} 次请求 / ${stats.timeouts} 次超时后收手，再点重新发起`);
  await context.close();
  await browser.close();
  browser = null;
});

// v3.5.157：标题包是整条加载链的第一包，原来一次 onerror 只 flash 一句、不重试。
test(`title.bundle 偶发 503（${engineName}）：退避重试后标题页照常就绪`, { timeout: TEST_TIMEOUT.m1_5 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const attempts = [];
  await page.route("**/js/title.bundle.js*", async (route) => {
    if (route.request().resourceType() !== "script") { await route.continue(); return; }
    const url = new URL(route.request().url());
    attempts.push(url.searchParams.get("retry") || "0");
    if (attempts.length <= 2) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
      return;
    }
    await route.continue();
  });

  await page.goto(`http://localhost:${PORT}/?prefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady === true, null, { timeout: 25_000 });
  // Firefox 在 503 之后会自己把同一 URL 再打一次（没有 retry 参数），
  // 所以请求序列可能是 ["0","0","1"]；只要去重后是从 0 递增、且确实出现了重试参数即可。
  const unique = [...new Set(attempts)];
  assert.equal(unique[0], "0", `首次请求不应带 retry 参数：${JSON.stringify(attempts)}`);
  assert.ok(unique.length >= 2, `必须出现重试请求：${JSON.stringify(attempts)}`);
  assert.deepEqual(unique, unique.slice().sort((a, b) => Number(a) - Number(b)),
    `retry 参数必须递增：${JSON.stringify(attempts)}`);
  const stats = await page.evaluate(() => Object.assign({}, window.__BOOT_LOAD__));
  assert.ok(stats.failures >= 1, `应记下失败次数，实际 ${JSON.stringify(stats)}`);
  assert.equal(await page.evaluate(() => window.__BOOT_LOAD__.attempts), unique.length,
    `我们自己的尝试次数应与去重后的 retry 数一致：${JSON.stringify(attempts)} / ${JSON.stringify(stats)}`);
  const startVisible = await page.locator('#title-screen button[data-action="new"]').isVisible();
  assert.equal(startVisible, true, "标题页按钮必须可见可点");
  console.log(`[${engineName}] BOOT_RETRY ok；title 请求 ${attempts.length} 次（2 次 503 后成功）`);
  await context.close();
  await browser.close();
  browser = null;
});

// 挂住时连 onerror 都没有：点击后只会永远停在「正在展开信笺…」。
test(`title.bundle 挂住不返回（${engineName}）：先提示在等，到点收手并能再点`, { timeout: TEST_TIMEOUT.m1_5 }, async () => {
  browser = await engine.launch(LAUNCH_OPTS);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  let hits = 0;
  await page.route("**/js/title.bundle.js*", async () => { hits += 1; });
  await page.addInitScript(() => {
    window.__BOOT_TIMEOUTS__ = { slow: 200, attempt: 700, giveUp: 1600 };
  });

  await page.goto(`http://localhost:${PORT}/?prefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => /标题资源正在加载|标题模块加载/.test(document.getElementById("flash-hint")?.textContent || ""),
    null,
    { timeout: 15_000 },
  );
  await page.waitForFunction(
    () => (document.getElementById("flash-hint")?.textContent || "").includes("标题模块加载超时"),
    null,
    { timeout: 20_000 },
  );
  const stats = await page.evaluate(() => Object.assign({}, window.__BOOT_LOAD__));
  assert.ok(stats.timeouts >= 1, `必须记下超时，实际 ${JSON.stringify(stats)}`);
  assert.ok(stats.attempts >= 2, `超时后仍要继续尝试，实际 ${JSON.stringify(stats)}`);
  assert.ok(hits >= 2, `应发出至少 2 次请求，实际 ${hits}`);

  const before = stats.attempts;
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction((n) => window.__BOOT_LOAD__.attempts > n, before, { timeout: 20_000 });
  console.log(`[${engineName}] BOOT_WATCHDOG ok；${hits} 次请求 / ${stats.timeouts} 次超时后收手，再点重新发起`);
  await context.close();
  await browser.close();
  browser = null;
});
