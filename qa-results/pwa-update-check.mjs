/* 樱时信笺 · P1 PWA 更新检查（内部技术测试）
 * 模拟发版：同一服务器在运行中切换 sw.js 的缓存名与 engine.js 的一个标记，
 * 验证 旧缓存 → 安装新 SW → 接管 → 刷新后新版本生效、旧核心缓存被清、媒体缓存保留。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/pwa-update-check.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 42510 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};
const NEW_CACHE = "sakura-v9.9.9-update-test";

let phase = "A";
const server = createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  try {
    let body = await readFile(join(ROOT, decodeURIComponent(pathname)));
    const ext = extname(pathname);
    const headers = { "content-type": MIME[ext] || "application/octet-stream" };
    if (pathname === "/sw.js" || pathname.startsWith("/js/")) headers["cache-control"] = "no-store";
    if (phase === "B" && pathname === "/sw.js") {
      body = Buffer.from(String(body).replace(/const CACHE_VERSION = "[^"]+";/, `const CACHE_VERSION = "${NEW_CACHE}";`));
    }
    if (phase === "B" && pathname === "/js/engine.js") {
      body = Buffer.concat([body, Buffer.from('\nwindow.__SW_UPDATE_MARKER = "B";\n')]);
    }
    res.writeHead(200, headers);
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(PORT, resolve));

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });

  await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
  const before = await page.evaluate(async () => ({
    keys: await caches.keys(),
    controller: !!navigator.serviceWorker.controller,
  }));
  assert.ok(before.controller, "首访后 SW 未接管");
  const oldCache = before.keys.find((k) => /^sakura-v\d/.test(k));
  assert.ok(oldCache, `未找到核心缓存：${JSON.stringify(before.keys)}`);
  console.log(`[pwa] 旧版接管，核心缓存 ${oldCache}；当前缓存 ${before.keys.length} 个`);

  // 更新前先往媒体层写一条，验证发版清理不会误删
  await page.evaluate(async () => {
    const cache = await caches.open("sakura-media");
    await cache.put("/assets/pwa-test.txt", new Response("keep-me"));
  });

  // 发版：切换 sw.js 与 engine.js
  phase = "B";
  const controllerChanged = page.evaluate(() => new Promise((resolve) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => resolve(true), { once: true });
    setTimeout(() => resolve(false), 20000);
  }));
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) throw new Error("没有 registration");
    await reg.update();
  });
  assert.equal(await controllerChanged, true, "20 秒内没有 controllerchange，新 SW 未接管");
  console.log("[pwa] 新 SW 已接管（controllerchange）");

  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => window.__SW_UPDATE_MARKER === "B", null, { timeout: 30000 });
  const after = await page.evaluate(async () => ({
    keys: await caches.keys(),
    marker: window.__SW_UPDATE_MARKER,
  }));
  assert.ok(after.keys.includes(NEW_CACHE), `新缓存不存在：${JSON.stringify(after.keys)}`);
  assert.equal(after.keys.includes(oldCache), false, `旧核心缓存未清理：${oldCache}`);
  assert.equal(after.marker, "B", "刷新后仍是旧脚本");
  console.log(`[pwa] 刷新后新版本生效：缓存 ${after.keys.join(", ")}；旧缓存 ${oldCache} 已清`);

  // 媒体缓存跨版本保留（更新前写入，更新后仍在）
  const mediaKept = await page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open("sakura-media");
    const hit = await cache.match("/assets/pwa-test.txt");
    return { hasMedia: keys.includes("sakura-media"), body: hit ? await hit.text() : null };
  });
  assert.equal(mediaKept.hasMedia, true, "媒体缓存消失了");
  assert.equal(mediaKept.body, "keep-me", "媒体缓存内容丢失");
  console.log("[pwa] 媒体缓存 sakura-media 保留");

  assert.deepEqual(errors, [], `控制台错误：${errors.slice(0, 3).join(" | ")}`);
  console.log("[pwa] 通过：旧缓存→新 SW 接管→刷新生效→旧核心缓存清理→媒体缓存保留");
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
