/* 首屏 JS/CSS 传输测量（v3.4.82）
 * 口径：从页面导航到「标题屏可交互」（window.__game.newGame 可调用且开始按钮有尺寸），
 *      只统计同源 .js/.css 的 Resource Timing；同一 URL 的 preload/script 去重。
 *      SW 屏蔽、HTTP 缓存禁用，避免旧缓存或预缓存把首屏传输算小。
 * 运行：
 *   PLAYWRIGHT_BROWSERS_PATH=... BASE_URL=http://127.0.0.1:8100/ node qa-results/first-screen-transfer.mjs
 * 输出：JSON 一行 + qa-results/first-screen-transfer-latest.json
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.BASE_URL || "http://127.0.0.1:8100/";

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  serviceWorkers: "block",
});
const page = await context.newPage();
await page.addInitScript(() => {
  try { performance.setResourceTimingBufferSize(1000); } catch (_) {}
});
const cdp = await context.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

const startedAt = Date.now();
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => {
  const title = document.querySelector("#title-screen");
  const start = document.querySelector('[data-action="new"]');
  return !!window.__game
    && typeof window.__game.newGame === "function"
    && !!title
    && getComputedStyle(title).display !== "none"
    && !!start
    && start.getBoundingClientRect().width > 0;
}, null, { timeout: 60000 });
const interactiveMs = Date.now() - startedAt;
await page.waitForTimeout(300);

const result = await page.evaluate(() => {
  const entries = performance.getEntriesByType("resource")
    .filter((e) => {
      try {
        const u = new URL(e.name);
        return u.origin === location.origin && /\.(?:js|css)$/.test(u.pathname);
      } catch (_) { return false; }
    });
  const byPath = new Map();
  for (const e of entries) {
    const u = new URL(e.name);
    const old = byPath.get(u.pathname);
    // preload 与 script 同 URL：保留 transferSize 较大的一条，避免重复计数
    if (!old || (e.transferSize || 0) > (old.transferSize || 0)) {
      byPath.set(u.pathname, {
        path: u.pathname,
        transferSize: e.transferSize || 0,
        encodedBodySize: e.encodedBodySize || 0,
        initiatorType: e.initiatorType,
      });
    }
  }
  const files = [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
  return {
    files,
    jsCssRequests: files.length,
    jsCssTransferBytes: files.reduce((n, f) => n + f.transferSize, 0),
    jsCssEncodedBytes: files.reduce((n, f) => n + f.encodedBodySize, 0),
  };
});

await browser.close();
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  interactiveMs,
  scope: "同源 JS/CSS，导航到标题屏可交互，SW 屏蔽 + HTTP 缓存禁用，按 pathname 去重",
  ...result,
  jsCssTransferKB: Math.round(result.jsCssTransferBytes / 1024 * 10) / 10,
  jsCssEncodedKB: Math.round(result.jsCssEncodedBytes / 1024 * 10) / 10,
};
fs.writeFileSync(path.join(ROOT, "qa-results", "first-screen-transfer-latest.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary));
