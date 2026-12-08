/* 标题可见后预取 e2e（v3.5.67）
   验证三件事：
   1. 标题可点后，post/engine 的 prefetch 请求确实发出；
   2. 预取阶段不执行 post/engine，也不把完整 CSS 从 media=print 切到 all；
   3. 点击“开始新游戏”后，正式脚本复用同一份缓存，不产生第二次网络下载。
   用法：node tests/browser/title-prefetch.e2e.mjs
*/
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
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

const { chromium } = await import("playwright");
const LOCAL_CHROMIUM = process.env.GAYME_CHROMIUM || process.env.CHROME_PATH || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));
const LAUNCH_OPTS = LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {};

let browser = null;
test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
});

test("标题可见后预取 post/engine，点击复用缓存（chromium）", { timeout: 60_000 }, async () => {
  browser = await chromium.launch(LAUNCH_OPTS);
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

  console.log(`TITLE_PREFETCH | post=${afterCounts.post} | engine=${afterCounts.engine} | cssBefore=${before.cssMedia} | engineReadyBefore=${before.engineReady} | postReadyBefore=${before.postReady} | prefetchMark=${before.prefetchMark} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});

test("预取在途时立即点击也不重复下载（chromium）", { timeout: 60_000 }, async () => {
  browser = await chromium.launch(LAUNCH_OPTS);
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
  console.log(`TITLE_PREFETCH_EARLY | post=${counts.post} | engine=${counts.engine} | storyStarted=true`);
  await context.close();
  await browser.close();
  browser = null;
});
