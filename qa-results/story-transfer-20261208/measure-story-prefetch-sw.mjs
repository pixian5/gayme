#!/usr/bin/env node
// v3.5.69 Service Worker 命中验证：同一构建指纹下，第二次加载的 title preload
// 应由 SW 的 PRECACHE 直接回放，story 资源不再走网络；点击仍只保留 1 条记录。
import { chromium } from 'playwright';
const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 3);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const rows = [];
for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  // 第一次加载：安装 SW，等缓存仓就绪。
  await page.goto(BASE, { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const cacheState = await page.evaluate(async () => {
    const keys = await caches.keys();
    return { keys, controlled: !!navigator.serviceWorker.controller };
  });

  // 第二次加载：SW 控制下，观察 title preload 是否命中缓存。
  const storyRequests = [];
  page.on('request', (r) => { if (/\/js\/story\.bundle\.js/.test(new URL(r.url()).pathname)) storyRequests.push(r.url()); });
  await page.reload({ waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
  await page.waitForSelector('link[data-sakura-story-prefetch]', { state: 'attached', timeout: 8000 });
  await page.waitForFunction(() => !!performance.getEntriesByName('gayme:story-prefetch')[0], null, { timeout: 10000 });
  const before = await page.evaluate(async () => {
    const s = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
    const link = document.querySelector('link[data-sakura-story-prefetch]');
    const url = link?.href || '';
    let cached = false;
    try {
      const hit = await caches.match(url);
      cached = !!hit;
    } catch (e) { /* 忽略 */ }
    return {
      href: url,
      cached,
      transfer: s?.transferSize ?? null,
      encoded: s?.encodedBodySize ?? null,
      decoded: s?.decodedBodySize ?? null,
      initiatorType: s?.initiatorType || null,
      controlled: !!navigator.serviceWorker.controller,
    };
  });
  const clickAt = await page.evaluate(() => performance.now());
  await page.click('#title-screen button[data-action="new"]');
  await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
  const after = await page.evaluate(() => {
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
    return { storyStart: mark('story-start') };
  });
  rows.push({ run: i + 1, cacheState, before, storyRequests: storyRequests.length, clickToStory: +(after.storyStart - clickAt).toFixed(1), errors });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ url: BASE, rows }, null, 2));
