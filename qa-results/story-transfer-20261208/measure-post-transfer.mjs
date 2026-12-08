#!/usr/bin/env node
// v3.5.68 剧情包（post.bundle.js）传输测量：
// 冷 context、禁 SW、390×844，等首帧预取的 post 资源完成，记录 Resource Timing
// 的 TTFB（responseStart-requestStart）、下载（responseEnd-responseStart）与压缩体积。
import { chromium } from 'playwright';

const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 10);
const url = new URL(BASE);
url.searchParams.set('prefetch', 'first-frame');

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const out = [];
for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  // 只测预取传输：拦掉 engine-title 在 load+900ms 的自动预热，避免它提前 ensureGame、
  // 把 post 从 preload 变成正式脚本并切换完整 CSS。仅测量脚本使用，不影响线上代码。
  await page.addInitScript(() => {
    const orig = window.setTimeout;
    window.setTimeout = function (fn, delay, ...args) {
      try {
        if (delay === 900 && typeof fn === 'function' && /ensureGame|catch/.test(String(fn))) {
          window.__SAKURA_SKIP_AUTO_WARM__ = true;
          return 0;
        }
      } catch (e) { /* 忽略 */ }
      return orig.call(this, fn, delay, ...args);
    };
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const wall0 = Date.now();
  await page.goto(url.href, { waitUntil: 'load', timeout: 45000 });
  let waitError = null;
  try {
    await page.waitForFunction(() => {
      const e = performance.getEntriesByType('resource').find((r) => /\/js\/post\.bundle\.js/.test(r.name));
      return !!(e && e.responseEnd > 0);
    }, null, { timeout: 15000 });
  } catch (e) { waitError = String(e && e.message || e); }
  await page.waitForTimeout(300);
  const data = await page.evaluate(() => {
    const pick = (r) => ({
      name: r.name.replace(location.origin, ''),
      initiatorType: r.initiatorType,
      startTime: +r.startTime.toFixed(1),
      requestStart: +r.requestStart.toFixed(1),
      responseStart: +r.responseStart.toFixed(1),
      responseEnd: +r.responseEnd.toFixed(1),
      duration: +r.duration.toFixed(1),
      transferSize: r.transferSize,
      encodedBodySize: r.encodedBodySize,
      decodedBodySize: r.decodedBodySize,
      nextHopProtocol: r.nextHopProtocol,
      workerStart: +r.workerStart.toFixed(1),
      fetchStart: +r.fetchStart.toFixed(1),
      domainLookupStart: +r.domainLookupStart.toFixed(1),
      connectStart: +r.connectStart.toFixed(1),
      secureConnectionStart: +r.secureConnectionStart.toFixed(1),
      connectEnd: +r.connectEnd.toFixed(1),
      responseStatus: r.responseStatus,
    });
    const resources = performance.getEntriesByType('resource')
      .filter((r) => /\/js\/(post|engine|main|title)\.bundle\.js/.test(r.name))
      .map(pick);
    const post = resources.find((r) => /\/js\/post\.bundle\.js/.test(r.name)) || null;
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
    const link = document.querySelector('link[data-sakura-prefetch="post"]');
    return {
      now: +performance.now().toFixed(1),
      readyState: document.readyState,
      ua: navigator.userAgent,
      connection: navigator.connection ? {
        effectiveType: navigator.connection.effectiveType,
        downlink: navigator.connection.downlink,
        rtt: navigator.connection.rtt,
        saveData: navigator.connection.saveData,
      } : null,
      prefetchTrigger: link?.dataset.sakuraPrefetchTrigger || null,
      prefetchLinks: document.querySelectorAll('link[data-sakura-prefetch]').length,
      engineReady: !!(window.Engine && window.Engine.ready),
      postReady: window.__SAKURA_POST_READY__ === true,
      cssMedia: [...document.styleSheets].map((s) => s.media?.mediaText).filter(Boolean),
      marks: Object.fromEntries(['interactive', 'prefetch-game', 'prefetch-post', 'prefetch-engine', 'title-ready'].map((n) => [n, mark(n)])),
      post,
      resources,
    };
  });
  out.push({ run: i + 1, wallToPostDoneMs: Date.now() - wall0, waitError, errors, ...data });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ url: url.href, runs: out }, null, 2));
