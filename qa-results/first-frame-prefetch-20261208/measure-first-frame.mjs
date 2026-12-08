#!/usr/bin/env node
// v3.5.68 首帧预取 A/B：
// - PREFETCH_MODE=first-frame：默认，标题页第一帧后双 rAF + idle 预取；
// - PREFETCH_MODE=title：?prefetch=title，跳过首帧触发，由 title.bundle 在 titleReady 兜底；
// - PREFETCH_MODE=off：?prefetch=off，完全关闭预取。
// 三个模式都从 titleReady 后等待 CLICK_DELAY_MS 再点，cap 在 loadEventEnd+700ms 前，
// 避免撞上 load+900ms 的自动预热。
import { chromium } from 'playwright';

const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const MODE = process.env.PREFETCH_MODE || 'first-frame';
const DELAY = Number(process.env.CLICK_DELAY_MS || 800);
const RUNS = Number(process.env.RUNS || 5);
const url = new URL(BASE);
url.searchParams.set('prefetch', MODE);

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const out = [];

for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(url.href, { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
  const ready = await page.evaluate(() => {
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
    const link = document.querySelector('link[data-sakura-prefetch="post"]');
    return {
      now: performance.now(),
      nav: performance.getEntriesByType('navigation')[0]?.loadEventEnd || null,
      interactiveAt: mark('interactive'),
      titleReadyAt: mark('title-ready') ?? performance.now(),
      prefetchMarkAt: mark('prefetch-game'),
      trigger: link?.dataset.sakuraPrefetchTrigger || null,
      engineReady: !!(window.Engine && window.Engine.ready),
      prefetchLinks: document.querySelectorAll('link[data-sakura-prefetch]').length,
    };
  });
  // title-ready 不是 perf mark；用进入 waitForFunction 的时刻作为 titleReady 的保守上界，
  // 页面内的 first-screen-js/interactive 与 prefetch-game 才是同一条 performance 时间轴。
  ready.titleReadyAt = ready.now;
  // 以“首帧可交互”为锚点等 DELAY，而不是 titleReady；用户看到的是第一帧，
  // 不是内部的 titleReady。titleReady 更晚时至少等它，避免点空。
  const anchor = ready.interactiveAt || ready.now;
  const target = Math.max(ready.now, anchor + DELAY);
  const wait = Math.max(0, target - ready.now);
  if (wait) await page.waitForTimeout(wait);
  const clickAt = await page.evaluate(() => performance.now());
  const wall0 = Date.now();
  let wall = null;
  let after = null;
  let runError = null;
  try {
    await page.click('[data-action="new"]');
    await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
    wall = Date.now() - wall0;
    await page.waitForTimeout(200);
  } catch (e) {
    runError = String(e && e.message || e);
  }
  after = await page.evaluate(() => {
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
    const resources = performance.getEntriesByType('resource')
      .filter((r) => /\/js\/(post|engine)\.bundle\.js/.test(r.name))
      .map((r) => ({
        name: r.name.replace(location.origin, ''),
        initiatorType: r.initiatorType,
        start: +r.startTime.toFixed(1),
        responseEnd: +r.responseEnd.toFixed(1),
        duration: +r.duration.toFixed(1),
        transferSize: r.transferSize,
        decodedBodySize: r.decodedBodySize,
      }));
    return {
      now: performance.now(),
      engineReady: !!(window.Engine && window.Engine.ready),
      storyStarted: window.__gaymeStoryStarted === true,
      prefetchTrigger: document.querySelector('link[data-sakura-prefetch="post"]')?.dataset.sakuraPrefetchTrigger || null,
      marks: Object.fromEntries(['main-start', 'first-screen-js', 'interactive', 'prefetch-game', 'prefetch-post', 'prefetch-engine', 'engine-start', 'init-end', 'story-start', 'story-first-image'].map((n) => [n, mark(n)])),
      resources,
    };
  }).catch(() => ({ engineReady: false, storyStarted: false, marks: {}, resources: [] }));

  const clickToStory = after.marks['story-start'] != null ? +(after.marks['story-start'] - clickAt).toFixed(1) : null;
  out.push({
    run: i + 1,
    mode: MODE,
    delayMs: DELAY,
    titleReadyAt: +ready.now.toFixed(1),
    loadEventEnd: ready.nav,
    interactiveAt: ready.interactiveAt,
    prefetchMarkAtEarly: ready.prefetchMarkAt,
    triggerAtReady: ready.trigger,
    engineReadyAtReady: ready.engineReady,
    prefetchLinksAtReady: ready.prefetchLinks,
    clickAt: +clickAt.toFixed(1),
    clickWaitMs: +(clickAt - ready.now).toFixed(1),
    clickWaitFromInteractiveMs: +(clickAt - (ready.interactiveAt || ready.now)).toFixed(1),
    wallClickToStoryMs: wall,
    clickToStoryMarkMs: clickToStory,
    engineStartAt: after.marks['engine-start'],
    storyStartAt: after.marks['story-start'],
    prefetchMarkAt: after.marks['prefetch-game'],
    prefetchPostAt: after.marks['prefetch-post'],
    prefetchEngineAt: after.marks['prefetch-engine'],
    engineReadyAfter: after.engineReady,
    storyStarted: after.storyStarted,
    resources: after.resources || [],
    errors,
    runError,
  });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ url: url.href, mode: MODE, delayMs: DELAY, runs: out }, null, 2));
