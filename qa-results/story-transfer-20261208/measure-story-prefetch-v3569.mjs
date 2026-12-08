#!/usr/bin/env node
// v3.5.69 线上剧情预取 A/B：
// - off：?storyprefetch=off，点击后 engine→loadStory 才发 story.bundle；
// - on ：默认 titleReady 后 idle preload story.bundle，点击复用同一 URL。
// 两臂都压掉 load+900ms 自动预热，在 interactive+800ms 点击，隔离“点击→剧情启动”。
import { chromium } from 'playwright';

const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 6);
const CLICK_DELAY = Number(process.env.CLICK_DELAY_MS || 800);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const runs = [];

const median = (xs) => {
  const a = xs.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  return a.length % 2 ? a[(a.length - 1) / 2] : +((a[a.length / 2 - 1] + a[a.length / 2]) / 2).toFixed(1);
};

for (let i = 0; i < RUNS; i++) {
  for (const arm of ['off', 'on']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    // 关闭 load+900ms 自动预热，确保两臂都走“点击才正式加载”的路径。
    await page.addInitScript(() => {
      const orig = window.setTimeout;
      window.setTimeout = function (fn, delay, ...args) {
        try {
          if (delay === 900 && typeof fn === 'function' && /ensureGame|catch/.test(String(fn))) return 0;
        } catch (e) { /* 忽略 */ }
        return orig.call(this, fn, delay, ...args);
      };
    });
    const storyRequests = [];
    page.on('request', (r) => { if (/\/js\/story\.bundle\.js/.test(new URL(r.url()).pathname)) storyRequests.push(r.url()); });
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.goto(BASE + (arm === 'off' ? '?storyprefetch=off' : ''), { waitUntil: 'load', timeout: 45000 });
    await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
    const interactiveAt = await page.evaluate(() => performance.getEntriesByName('gayme:interactive')[0]?.startTime ?? performance.now());
    const target = Math.max(await page.evaluate(() => performance.now()), interactiveAt + CLICK_DELAY);
    await page.waitForTimeout(Math.max(0, target - await page.evaluate(() => performance.now())));

    const beforeClick = await page.evaluate(() => {
      const s = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
      const link = document.querySelector('link[data-sakura-story-prefetch]');
      return {
        storyEntry: s ? { start: +s.startTime.toFixed(1), end: +s.responseEnd.toFixed(1), duration: +s.duration.toFixed(1), transfer: s.transferSize, encoded: s.encodedBodySize, decoded: s.decodedBodySize, initiatorType: s.initiatorType } : null,
        preloadLink: !!link,
        preloadDone: !!s && s.responseEnd > 0,
        preloadHref: link?.href || null,
        buildVersion: window.__SAKURA_BUILD_VERSION || null,
        engineReady: !!(window.Engine && window.Engine.ready),
        storyReady: window.__SAKURA_STORY__ === true,
        css: document.querySelector('link[data-async-css]')?.media || '',
      };
    });
    const clickAt = await page.evaluate(() => performance.now());
    await page.click('#title-screen button[data-action="new"]');
    await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
    const after = await page.evaluate(() => {
      const s = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
      const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
      return {
        story: s ? { start: +s.startTime.toFixed(1), end: +s.responseEnd.toFixed(1), duration: +s.duration.toFixed(1), transfer: s.transferSize, encoded: s.encodedBodySize, decoded: s.decodedBodySize, initiatorType: s.initiatorType } : null,
        storyStart: mark('story-start'),
      };
    });
    const clickToStory = after.storyStart != null ? +(after.storyStart - clickAt).toFixed(1) : null;
    const storyEndToStart = after.story && after.storyStart != null ? +(after.storyStart - after.story.end).toFixed(1) : null;
    runs.push({
      pair: i + 1, arm,
      clickAt: +clickAt.toFixed(1), interactiveAt: +interactiveAt.toFixed(1),
      beforeClick, storyRequests: storyRequests.length, storyStart: after.storyStart,
      clickToStory, storyEndToStart, story: after.story, errors,
    });
    await ctx.close();
  }
}
await browser.close();

const pick = (arm, key) => runs.filter((r) => r.arm === arm).map((r) => r[key]);
const summarize = (arm) => {
  const rows = runs.filter((r) => r.arm === arm);
  return {
    n: rows.length,
    clickToStoryMedian: median(pick(arm, 'clickToStory')),
    clickToStoryAll: pick(arm, 'clickToStory'),
    storyRequestMedian: median(pick(arm, 'storyRequests')),
    storyRequestsAll: pick(arm, 'storyRequests'),
    preloadDoneBeforeClick: rows.filter((r) => r.beforeClick.preloadDone).length,
    preloadLinkBeforeClick: rows.filter((r) => r.beforeClick.preloadLink).length,
    initiatorTypes: rows.map((r) => r.story?.initiatorType || null),
    transferMedian: median(rows.map((r) => r.story?.transfer)),
    errors: rows.flatMap((r) => r.errors),
  };
};
const off = summarize('off');
const on = summarize('on');
const delta = off.clickToStoryMedian != null && on.clickToStoryMedian != null
  ? +(on.clickToStoryMedian - off.clickToStoryMedian).toFixed(1) : null;
const pct = off.clickToStoryMedian ? +((delta / off.clickToStoryMedian) * 100).toFixed(2) : null;
console.log(JSON.stringify({ url: BASE, runs: runs.length / 2, off, on, deltaMs: delta, deltaPct: pct, raw: runs }, null, 2));
