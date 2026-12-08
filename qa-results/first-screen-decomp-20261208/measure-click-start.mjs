#!/usr/bin/env node
// 标题可点后，点击“开始新游戏”到剧情真正开始的耗时。
// 用法：TARGET_URL=https://... CHROME_PATH=/usr/local/bin/chromium node qa-results/first-screen-decomp-20261208/measure-click-start.mjs
import { chromium } from 'playwright';

const URL = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(URL, { waitUntil: 'load', timeout: 45000 });
await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
const before = await page.evaluate(() => ({
  now: performance.now(),
  marks: Object.fromEntries(['boot', 'dcl', 'first-screen-js', 'interactive', 'engine-start', 'init-end', 'story-start'].map(n => {
    const e = performance.getEntriesByName('gayme:' + n)[0];
    return [n, e ? e.startTime : null];
  })),
}));
const t0 = Date.now();
await page.click('[data-action="new"]');
await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 20000 });
await page.waitForTimeout(300);
const after = await page.evaluate(() => ({
  now: performance.now(),
  storyStarted: window.__gaymeStoryStarted === true,
  marks: Object.fromEntries(['boot', 'dcl', 'first-screen-js', 'interactive', 'engine-start', 'init-end', 'story-start'].map(n => {
    const e = performance.getEntriesByName('gayme:' + n)[0];
    return [n, e ? e.startTime : null];
  })),
}));
await browser.close();
console.log(JSON.stringify({
  url: URL,
  titleReadyAt: before.now,
  clickAt: before.now,
  wallClickToStoryMs: Date.now() - t0,
  beforeMarks: before.marks,
  afterMarks: after.marks,
  storyStarted: after.storyStarted,
  clickToStoryMarkMs: before.now != null && after.marks['story-start'] != null ? after.marks['story-start'] - before.now : null,
}, null, 2));
