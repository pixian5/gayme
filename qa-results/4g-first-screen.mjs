/* 4G 首屏冷启动测量（内部技术测试）
 * 口径：1.6Mbps 下行 / 750kbps 上行 / RTT 150ms，禁用 SW 与 HTTP 缓存，
 *      从导航开始到 window.__game 可调用、标题页「开始新游戏」可见可点。
 * 运行：
 *   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
 *   BASE_URL=http://127.0.0.1:8099/ RUNS=3 node qa-results/4g-first-screen.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.BASE_URL || "http://127.0.0.1:8099/";
const RUNS = Number(process.env.RUNS || 3);
const LABEL = process.env.LABEL || "current";
const OUT = path.join(ROOT, "qa-results", "4g-first-screen-" + LABEL + ".json");
const DOWN = 1.6 * 1024 * 1024 / 8;   // 1.6Mbps -> bytes/s
const UP = 750 * 1024 / 8;            // 750kbps -> bytes/s
const results = [];

for (let i = 0; i < RUNS; i++) {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: DOWN,
    uploadThroughput: UP,
    connectionType: "cellular4g",
  });
  const startedAt = Date.now();
  let error = null;
  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => {
      const title = document.querySelector("#title-screen");
      const start = document.querySelector('[data-action="new"]');
      return !!window.__game && typeof window.__game.newGame === "function"
        && !!title && getComputedStyle(title).display !== "none"
        && !!start && start.getBoundingClientRect().width > 0;
    }, null, { timeout: 60000 });
  } catch (e) {
    error = String(e).slice(0, 300);
  }
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const paints = Object.fromEntries(performance.getEntriesByType("paint").map((p) => [p.name, Math.round(p.startTime)]));
    return {
      now: Math.round(performance.now()),
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      load: nav ? Math.round(nav.loadEventEnd) : null,
      firstPaint: paints["first-paint"] || null,
      firstContentfulPaint: paints["first-contentful-paint"] || null,
    };
  }).catch(() => ({}));
  const record = {
    run: i + 1,
    wallMs: Date.now() - startedAt,
    interactiveMs: metrics.now ?? null,
    domContentLoaded: metrics.domContentLoaded ?? null,
    load: metrics.load ?? null,
    firstPaint: metrics.firstPaint ?? null,
    firstContentfulPaint: metrics.firstContentfulPaint ?? null,
    error,
  };
  results.push(record);
  console.log("RUN " + JSON.stringify(record));
  await browser.close();
}

const ok = results.filter((r) => !r.error && r.interactiveMs);
const sorted = ok.map((r) => r.interactiveMs).sort((a, b) => a - b);
const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
const summary = {
  base: BASE,
  label: LABEL,
  network: { downMbps: 1.6, upKbps: 750, rttMs: 150, cache: "disabled", serviceWorkers: "blocked" },
  runs: results,
  passed: ok.length,
  total: RUNS,
  medianInteractiveMs: median,
  medianInteractiveSec: median == null ? null : +(median / 1000).toFixed(2),
  maxInteractiveMs: sorted.length ? sorted[sorted.length - 1] : null,
};
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2) + "\n");
console.log("SUMMARY " + JSON.stringify(summary));
