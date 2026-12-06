#!/usr/bin/env node
// 首屏 FCP→LCP 帧分析：延迟 main.bundle.js，模拟慢首访，按 200–300ms 抓帧并判定“干净标题页”时刻。
// 用法：CHROME_PATH=/path/to/chrome MAIN_DELAY=2300 node tools/test-fill-gap.mjs
// 产物：qa-results/fill-gap/f-<ms>.png + 控制台逐帧状态。
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.FILL_GAP_URL || 'http://127.0.0.1:8123/index.html';
const MAIN_DELAY = Number(process.env.MAIN_DELAY || 2300);
const TIMES = (process.env.TIMES || '100,300,500,800,1100,1400,1700,2000,2300,2500,2800').split(',').map(Number);
const OUT = path.join(process.cwd(), 'qa-results', 'fill-gap');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.addInitScript(() => {
  window.__lcpEntries = [];
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) window.__lcpEntries.push({ startTime: entry.startTime, element: entry.element, size: entry.size });
  }).observe({ type: 'largest-contentful-paint', buffered: true });
});
await page.route('**/js/main.bundle.js*', async route => {
  await new Promise(r => setTimeout(r, MAIN_DELAY));
  await route.continue();
});
if (process.env.NO_FIX === '1') {
  await page.route('**/index.html*', async route => {
    const resp = await route.fetch();
    const body = (await resp.text()).replace('visibility:hidden', 'visible');
    await route.fulfill({ response: resp, body, headers: { ...resp.headers(), 'content-type': 'text/html; charset=utf-8' } });
  });
}

const t0 = Date.now();
const nav = page.goto(URL, { waitUntil: 'load', timeout: 30000 });
let cleanAt = null;
for (const ms of TIMES) {
  const wait = ms - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  const state = await page.evaluate(() => {
    const boot = document.querySelector('#boot-screen');
    const title = document.querySelector('#title-screen');
    const bcs = boot ? getComputedStyle(boot) : null;
    const tcs = title ? getComputedStyle(title) : null;
    const lcp = window.__lcpEntries?.slice(-1)[0] || null;
    return {
      body: document.body.className,
      boot: !!boot,
      bootVisibility: bcs ? bcs.visibility : 'removed',
      bootOpacity: bcs ? Number(bcs.opacity) : 0,
      titleDisplay: tcs ? tcs.display : 'removed',
      titleRect: title ? Math.round(title.getBoundingClientRect().width) : 0,
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
      lcp: lcp ? { t: Math.round(lcp.startTime), el: lcp.element ? lcp.element.className || lcp.element.tagName : '' } : null,
      interactive: performance.getEntriesByName('gayme:interactive')[0]?.startTime || null,
    };
  });
  const clean = state.titleDisplay !== 'none' && state.titleRect > 0 && (!state.boot || state.bootVisibility === 'hidden' || state.bootOpacity === 0);
  if (clean && cleanAt === null) cleanAt = ms;
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, `f-${String(ms).padStart(4, '0')}.png`), Buffer.from(shot.data, 'base64'));
  console.log(JSON.stringify({ ms, clean, ...state }));
}
await nav.catch(() => {});
const final = await page.evaluate(() => ({
  fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
  lcp: window.__lcpEntries?.slice(-1)[0]?.startTime || null,
}));
await browser.close();
console.log(`CLEAN_AT ${cleanAt === null ? 'never' : cleanAt + 'ms'}`);
console.log(`MEASURED | fcp ${final.fcp ? Math.round(final.fcp) : 'n/a'} | lcp ${final.lcp ? Math.round(final.lcp) : 'n/a'} | clean ${cleanAt === null ? 'never' : cleanAt + 'ms'}`);
const baseFcp = process.env.FCP_BASELINE ? Number(process.env.FCP_BASELINE) : (final.fcp || null);
const baseLcp = process.env.LCP_BASELINE ? Number(process.env.LCP_BASELINE) : (final.lcp || null);
console.log(`FILL GAP | fcp ${baseFcp ? Math.round(baseFcp) : 'n/a'} | lcp ${baseLcp ? Math.round(baseLcp) : 'n/a'} | blank ${baseFcp && baseLcp ? Math.round(baseLcp - baseFcp) : 'n/a'}ms | worst-missing clean-title-menu | fix instant-hide-boot`);
