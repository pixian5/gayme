#!/usr/bin/env node
/* v3.5.64 标题包预加载 A/B：同一线上站点、同一轮网络条件下，
   只在 Playwright 返回的 HTML 里删掉 title preload，比较 before/after。
   运行：CHROME_PATH=/usr/local/bin/chromium node qa-results/title-preload-20261208/ab-live.mjs
*/
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.TARGET_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const RUNS = Number(process.env.RUNS || 3);
const VARIANTS = (process.env.VARIANTS || "before,after").split(",").map((s) => s.trim()).filter(Boolean);
const OUT = new URL(process.env.OUT || "./ab-result.json", import.meta.url);

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "/usr/local/bin/chromium",
});

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function runOne(variant) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.route(BASE, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    if (variant === "before") {
      const before = body;
      body = body.replace(/\n<link rel="preload" href="js\/title\.bundle\.js[^>]*>/, "");
      if (body === before) throw new Error("没有找到 title preload，无法构造 before");
    } else if (variant === "after-low") {
      const before = body;
      body = body.replace(
        /(<link rel="preload" href="js\/title\.bundle\.js[^>]*?)>/,
        '$1 fetchpriority="low">',
      );
      if (body === before) throw new Error("没有找到 title preload，无法构造 after-low");
    }
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__bootHidden = null;
    window.__titleReadyAt = null;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__lcp = Math.max(window.__lcp, entry.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
    const tick = () => {
      const boot = document.getElementById("boot-screen");
      if (boot && boot.classList.contains("is-done") && window.__bootHidden === null) {
        window.__bootHidden = performance.now();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const checkTitle = () => {
      if (window.Engine && window.Engine._titleReady && window.__titleReadyAt === null) {
        window.__titleReadyAt = performance.now();
        return;
      }
      requestAnimationFrame(checkTitle);
    };
    requestAnimationFrame(checkTitle);
  });

  const wallStart = Date.now();
  await page.goto(BASE, { waitUntil: "load", timeout: 45000 });
  await page.waitForFunction(() => window.__titleReadyAt !== null, null, { timeout: 20000 });
  await page.waitForTimeout(600);
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] || {};
    const resources = performance.getEntriesByType("resource").map((r) => ({
      name: r.name,
      start: r.startTime,
      end: r.responseEnd,
      duration: r.duration,
      transfer: r.transferSize,
    }));
    const title = resources.filter((r) => r.name.includes("title.bundle.js"));
    const mark = (name) => performance.getEntriesByName(`gayme:${name}`)[0]?.startTime ?? null;
    return {
      ttfb: nav.responseStart,
      domContentLoaded: nav.domContentLoadedEventEnd,
      load: nav.loadEventEnd,
      lcp: window.__lcp,
      bootHidden: window.__bootHidden,
      titleReadyAt: window.__titleReadyAt,
      marks: {
        mainStart: mark("main-start"),
        firstScreenJs: mark("first-screen-js"),
        interactive: mark("interactive"),
        engineStart: mark("engine-start"),
      },
      titleCount: title.length,
      titleResources: title,
      resourceCount: resources.length,
    };
  });
  await context.close();
  return { variant, wall: Date.now() - wallStart, ...data };
}

const runs = [];
try {
  for (let i = 0; i < RUNS; i += 1) {
    // 交替顺序，避免网络漂移总是偏向同一个版本。
    const order = i % 2 === 0 ? VARIANTS : [...VARIANTS].reverse();
    for (const variant of order) {
      const row = await runOne(variant);
      runs.push(row);
      console.log(
        `AB | ${variant} | ttfb ${Math.round(row.ttfb)} | boot ${Math.round(row.bootHidden)} | ` +
        `titleReady ${Math.round(row.titleReadyAt)} | titleStart ${Math.round(row.titleResources[0]?.start || 0)} | ` +
        `titleEnd ${Math.round(row.titleResources[0]?.end || 0)} | count ${row.titleCount}`,
      );
    }
  }
} finally {
  await browser.close();
}

const summary = {};
for (const variant of VARIANTS) {
  const rows = runs.filter((row) => row.variant === variant);
  summary[variant] = {
    runs: rows.length,
    ttfbMedian: median(rows.map((row) => row.ttfb)),
    bootHiddenMedian: median(rows.map((row) => row.bootHidden)),
    titleStartMedian: median(rows.map((row) => row.titleResources[0]?.start || 0)),
    titleEndMedian: median(rows.map((row) => row.titleResources[0]?.end || 0)),
    titleReadyMedian: median(rows.map((row) => row.titleReadyAt)),
    bootOffsetMedian: median(rows.map((row) => row.bootHidden - row.ttfb)),
    titleAfterBootMedian: median(rows.map((row) => row.titleReadyAt - row.bootHidden)),
    titleCounts: rows.map((row) => row.titleCount),
  };
}
summary.delta = summary.before && summary.after ? {
  titleStartMs: summary.before.titleStartMedian - summary.after.titleStartMedian,
  titleEndMs: summary.before.titleEndMedian - summary.after.titleEndMedian,
  titleReadyMs: summary.before.titleReadyMedian - summary.after.titleReadyMedian,
  bootHiddenMs: summary.before.bootHiddenMedian - summary.after.bootHiddenMedian,
  bootOffsetMs: summary.before.bootOffsetMedian - summary.after.bootOffsetMedian,
  titleAfterBootMs: summary.before.titleAfterBootMedian - summary.after.titleAfterBootMedian,
} : null;
fs.writeFileSync(OUT, JSON.stringify({ base: BASE, runs, summary }, null, 2) + "\n");
console.log(`AB SUMMARY | ${JSON.stringify(summary)}`);
