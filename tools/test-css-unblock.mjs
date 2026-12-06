#!/usr/bin/env node
// CSS 非阻塞 A/B：blocking（普通 link）vs async（media=print + critical CSS）。
// 需要先在本机起静态站：python3 -m http.server 8123 --bind 127.0.0.1
// 用法：CHROME_PATH=/path/to/chrome node tools/test-css-unblock.js
import { chromium } from 'playwright';

const BASE = process.env.CSS_TEST_URL || 'http://127.0.0.1:8123/index.html';
const CSS_DELAY = Number(process.env.CSS_DELAY || 65);
const RUNS = Number(process.env.RUNS || 3);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run(browser, mode) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__fcpFont = null;
    window.__cls = 0;
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        if (e.name === 'first-contentful-paint') {
          const el = document.querySelector('.title-cn');
          if (el) window.__fcpFont = getComputedStyle(el).fontSize;
        }
      }
    }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) window.__lcp = Math.max(window.__lcp, e.startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });

  // 用 65ms 模拟一个边缘 RTT，让 blocking 的代价可见。
  await page.route('**/css/style.min.css*', async route => {
    await sleep(CSS_DELAY);
    await route.continue();
  });

  if (mode === 'blocking') {
    await page.route('**/index.html*', async route => {
      const resp = await route.fetch();
      let body = await resp.text();
      const cssMatch = body.match(/css\/style\.min\.css(\?v=[^"]+)/);
      const query = cssMatch ? cssMatch[1] : '';
      body = body.replace(
        /<!-- build:css:start -->[\s\S]*?<!-- build:css:end -->/,
        `<link rel="stylesheet" href="css/style.min.css${query}">`,
      );
      await route.fulfill({
        response: resp,
        body,
        headers: { ...resp.headers(), 'content-type': 'text/html; charset=utf-8' },
      });
    });
  }

  await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2200);
  const d = await page.evaluate(() => ({
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    lcp: window.__lcp || null,
    interactive: performance.getEntriesByName('gayme:interactive')[0]?.startTime || null,
    fcpFont: window.__fcpFont,
    nowFont: getComputedStyle(document.querySelector('.title-cn')).fontSize,
    cls: window.__cls,
  }));
  await ctx.close();
  return d;
}

const median = values => {
  const a = values.filter(v => typeof v === 'number').sort((x, y) => x - y);
  if (!a.length) return null;
  return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
};

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  });
  const all = {};
  for (const mode of ['blocking', 'async']) {
    all[mode] = [];
    for (let i = 0; i < RUNS; i++) all[mode].push(await run(browser, mode));
  }
  await browser.close();

  const out = {};
  for (const mode of ['blocking', 'async']) {
    out[mode] = {
      fcp: median(all[mode].map(x => x.fcp)),
      lcp: median(all[mode].map(x => x.lcp)),
      interactive: median(all[mode].map(x => x.interactive)),
      fcpFont: all[mode][0].fcpFont,
      nowFont: all[mode][0].nowFont,
      cls: median(all[mode].map(x => x.cls)),
    };
  }
  const fouc = out.async.fcpFont !== out.async.nowFont;
  const save = out.blocking.lcp - out.async.lcp;
  console.log(`CSS UNBLOCK TEST | fcp ${out.blocking.fcp.toFixed(0)}ms→${out.async.fcp.toFixed(0)}ms | ` +
    `lcp ${out.blocking.lcp.toFixed(0)}ms→${out.async.lcp.toFixed(0)}ms | ` +
    `interactive ${out.blocking.interactive.toFixed(0)}ms→${out.async.interactive.toFixed(0)}ms | ` +
    `fouc ${fouc ? 'y' : 'n'} | cls ${out.async.cls.toFixed(4)} | save ${save.toFixed(0)}ms`);
  console.log('DETAIL', JSON.stringify({ out, runs: RUNS, css_delay_ms: CSS_DELAY }));
})();
