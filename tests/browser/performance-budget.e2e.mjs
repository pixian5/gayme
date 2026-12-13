/* 首屏性能预算（v3.4.94）
   - 4G：Chrome DevTools mobileSlow4G（150ms RTT / 1.6Mbps 下行 / 750kbps 上行）
   - 首屏可交互：performance mark gayme:interactive ≤ 5000ms
   - JS heap 峰值：Performance.getMetrics 的 JSHeapUsedSize ≤ 120MB
     （覆盖首屏、点新游戏后 2.5 秒，不只看空标题页）

   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/performance-budget.e2e.mjs
*/
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
};

let site;
let browser;
test.before(async () => {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = await readFile(join(ROOT, decodeURIComponent(pathname)));
      res.writeHead(200, {
        "content-type": MIME[extname(pathname)] || "application/octet-stream",
        "cache-control": "no-cache",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("not found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  site = {
    server,
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((done) => {
      server.closeAllConnections?.();
      server.close(() => done());
    }),
  };
  browser = await chromium.launch({ ...chromiumLaunchOptions(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
  });
});
test.after(async () => {
  await browser?.close();
  await site?.close();
});

test("PERF 4G：首屏可交互 ≤5s，JS heap 峰值 ≤120MB", { timeout: TEST_TIMEOUT.m2 }, async () => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block", // 首次访问：不拿 SW 缓存作弊
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 1.6 * 1024 * 1024 / 8,
    uploadThroughput: 750 * 1024 / 8,
    connectionType: "cellular4g",
  });
  await cdp.send("Performance.enable");

  let peakHeap = 0;
  let polling = true;
  const poll = async () => {
    while (polling) {
      try {
        const { metrics } = await cdp.send("Performance.getMetrics");
        const heap = metrics.find((item) => item.name === "JSHeapUsedSize")?.value || 0;
        peakHeap = Math.max(peakHeap, heap);
      } catch { /* 导航中指标偶发不可用，忽略单次 */ }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  };
  const pollingTask = poll();

  try {
    const started = Date.now();
    await page.goto(site.base + "/", { waitUntil: "domcontentloaded", timeout: 30_000 });
    await page.waitForFunction(() => {
      const entry = performance.getEntriesByName("gayme:interactive")[0];
      return !!entry;
    }, null, { timeout: 20_000 });
    const interactive = await page.evaluate(() => performance.getEntriesByName("gayme:interactive")[0].startTime);
    const wall = Date.now() - started;

    // 再进入首局并停留 2.5s，覆盖标题页之外的真实首个交互状态。
    await page.locator('#title-screen [data-action="new"]').click();
    await page.waitForFunction(() => window.__game?.state?.inGame === true, null, { timeout: 10_000 });
    await page.waitForTimeout(2500);

    const mb = Math.round(peakHeap / 1024 / 1024 * 10) / 10;
    assert.ok(interactive <= 5000, `4G 首屏可交互 ${interactive.toFixed(0)}ms > 5000ms（wall ${wall}ms）`);
    assert.ok(peakHeap <= 120 * 1024 * 1024, `JS heap 峰值 ${mb}MB > 120MB`);
    console.log(`PERF_4G ok：interactive=${interactive.toFixed(0)}ms（wall ${wall}ms），JS heap peak=${mb}MB`);
  } finally {
    polling = false;
    await pollingTask;
    await context.close();
  }
});
