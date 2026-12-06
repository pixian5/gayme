#!/usr/bin/env node
// 真实线上 boot 分解：不注入任何延迟，直接打开 TARGET_URL，记录 navigation/resource/LCP/boot。
// 用法：TARGET_URL=https://... CHROME_PATH=/path/to/chrome node tools/test-real-boot.mjs
import { chromium } from 'playwright';

const URL = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const responses = [];
page.on('response', async res => {
  const u = res.url();
  if (u === URL || u.includes('main.bundle.js') || u.includes('style.min.css')) {
    const h = res.headers();
    responses.push({ url: u.replace(URL, '/'), status: res.status(), server: h['server'] || null, age: h['age'] || null, cache: h['x-cache'] || h['cf-cache-status'] || null, via: h['via'] || null });
  }
});
await page.addInitScript(() => {
  window.__lcp = 0; window.__bootHidden = null;
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = Math.max(window.__lcp, e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
  const tick = () => {
    const b = document.getElementById('boot-screen');
    if (b && b.classList.contains('is-done') && window.__bootHidden === null) { window.__bootHidden = performance.now(); try { performance.mark('test:boot-hidden'); } catch {} return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 45000 });
await page.waitForTimeout(3500);
const d = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const resources = performance.getEntriesByType('resource').map(r => ({ name: r.name, start: r.startTime, end: r.responseEnd, duration: r.duration, transfer: r.transferSize, encoded: r.encodedBodySize, protocol: r.nextHopProtocol }));
  const main = resources.find(r => r.name.includes('main.bundle.js')) || {};
  const mark = n => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
  return {
    nav: { start: nav.startTime, fetchStart: nav.fetchStart, domainLookupStart: nav.domainLookupStart, domainLookupEnd: nav.domainLookupEnd, connectStart: nav.connectStart, connectEnd: nav.connectEnd, secureConnectionStart: nav.secureConnectionStart, requestStart: nav.requestStart, responseStart: nav.responseStart, responseEnd: nav.responseEnd, domContentLoaded: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, transfer: nav.transferSize, encoded: nav.encodedBodySize },
    main,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    lcp: window.__lcp || null,
    bootHidden: window.__bootHidden,
    marks: { mainStart: mark('main-start'), firstScreenJs: mark('first-screen-js'), interactive: mark('interactive'), engineStart: mark('engine-start'), initEnd: mark('init-end') },
    resourceCount: resources.length,
    resources,
  };
});
await browser.close();
const ttfb = d.nav.responseStart;
const html = d.nav.responseEnd - d.nav.responseStart;
const js = d.main.duration || 0;
const source = (ttfb > 200 && ttfb > 4 * 0.6) ? (process.env.SOURCE_HINT || 'edge') : 'origin';
console.log(JSON.stringify({ url: URL, wall: Date.now() - t0, ttfb, html, js, ...d, responses }, null, 2));
console.log(`REAL BOOT | ttfb ${Math.round(ttfb)} | html ${Math.round(html)} | js ${Math.round(js)} | lcp ${Math.round(d.lcp || 0)} | source ${source}`);
