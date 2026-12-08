#!/usr/bin/env node
// v3.5.68 剧情包“只预取字节”原型 A/B：
// - baseline：点击后 engine→loadStory 才发 story.bundle 请求；
// - preload：标题首帧可交互后插 <link rel=preload as=script>，只下载不执行；
// 两臂都在 interactive+800ms 点击，并拦掉 load+900ms 自动预热，隔离点击路径。
import { chromium } from 'playwright';

const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 6);
const PRELOAD_AT = process.env.PRELOAD_AT || 'interactive';
const STORY = '/js/story.bundle.js?v=3.5.68';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const out = [];
for (let i = 0; i < RUNS; i++) {
  for (const arm of ['baseline', 'preload']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const orig = window.setTimeout;
      window.setTimeout = function (fn, delay, ...args) {
        try {
          if (delay === 900 && typeof fn === 'function' && /ensureGame|catch/.test(String(fn))) return 0;
        } catch (e) { /* 忽略 */ }
        return orig.call(this, fn, delay, ...args);
      };
    });
    const requests = [];
    page.on('request', (r) => { if (/\/js\/story\.bundle\.js/.test(new URL(r.url()).pathname)) requests.push(r.url()); });
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(BASE, { waitUntil: 'load', timeout: 45000 });
    await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
    const interactiveAt = await page.evaluate(() => performance.getEntriesByName('gayme:interactive')[0]?.startTime ?? performance.now());
    let preloadAt = null;
    if (arm === 'preload' && PRELOAD_AT === 'title') {
      await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
    }
    if (arm === 'preload') {
      preloadAt = await page.evaluate((href) => {
        const l = document.createElement('link');
        l.rel = 'preload';
        l.as = 'script';
        l.href = href;
        l.crossOrigin = 'anonymous';
        l.setAttribute('fetchpriority', 'low');
        l.dataset.sakuraStoryPreloadTest = '1';
        document.head.appendChild(l);
        return performance.now();
      }, STORY);
    }
    const target = Math.max(await page.evaluate(() => performance.now()), interactiveAt + 800);
    await page.waitForTimeout(Math.max(0, target - await page.evaluate(() => performance.now())));
    const beforeClick = await page.evaluate(() => {
      const s = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
      return {
        storyEntry: s ? { start: +s.startTime.toFixed(1), end: +s.responseEnd.toFixed(1), transfer: s.transferSize, encoded: s.encodedBodySize } : null,
        engineReady: !!(window.Engine && window.Engine.ready),
        css: [...document.styleSheets].map((x) => x.media?.mediaText).filter(Boolean),
        links: [...document.querySelectorAll('link[data-sakura-story-preload-test]')].length,
      };
    });
    const clickAt = await page.evaluate(() => performance.now());
    await page.click('#title-screen button[data-action="new"]');
    await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const s = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
      const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
      return {
        story: s ? { start: +s.startTime.toFixed(1), end: +s.responseEnd.toFixed(1), duration: +s.duration.toFixed(1), transfer: s.transferSize, encoded: s.encodedBodySize, decoded: s.decodedBodySize, initiatorType: s.initiatorType } : null,
        storyStart: mark('story-start'),
        clickToStory: mark('story-start') != null ? +(mark('story-start') - performance.getEntriesByName('gayme:interactive')[0].startTime).toFixed(1) : null,
      };
    });
    out.push({ pair: i + 1, arm, interactiveAt: +interactiveAt.toFixed(1), preloadAt: preloadAt && +preloadAt.toFixed(1), beforeClick, clickAt: +clickAt.toFixed(1), storyRequests: requests.length, ...after, errors });
    await ctx.close();
  }
}
await browser.close();
console.log(JSON.stringify({ url: BASE, story: STORY, runs: out }, null, 2));
