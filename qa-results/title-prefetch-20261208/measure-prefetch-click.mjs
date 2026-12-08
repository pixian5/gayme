#!/usr/bin/env node
// v3.5.67 标题可见后预取：点击“开始新游戏”到剧情开始的 A/B。
// - 默认：prefetch 开启，titleReady 后等待 CLICK_DELAY_MS 再点；
// - DISABLE_PREFETCH=1：在 head.appendChild 处拦掉 prefetch link，模拟旧版无预取。
// 用法：
//   TARGET_URL=https://... CHROME_PATH=/usr/local/bin/chromium CLICK_DELAY_MS=800 node qa-results/title-prefetch-20261208/measure-prefetch-click.mjs
import { chromium } from 'playwright';

const URL = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const DELAY = Number(process.env.CLICK_DELAY_MS || 800);
const DISABLE = process.env.DISABLE_PREFETCH === '1';
const RUNS = Number(process.env.RUNS || 3);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const out = [];

for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  if (DISABLE) {
    await page.addInitScript(() => {
      const orig = Node.prototype.appendChild;
      Node.prototype.appendChild = function (node) {
        if (node && node.tagName === 'LINK' && node.dataset && node.dataset.sakuraPrefetch) {
          // 模拟没有预取：链接不挂到 head，浏览器不会发请求。
          return node;
        }
        return orig.call(this, node);
      };
    });
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
  const ready = await page.evaluate(() => ({
    now: performance.now(),
    nav: performance.getEntriesByType('navigation')[0]?.loadEventEnd || null,
    prefetchLinks: document.querySelectorAll('link[data-sakura-prefetch]').length,
    engineReady: !!(window.Engine && window.Engine.ready),
    prefetchMark: performance.getEntriesByName('gayme:prefetch-game')[0]?.startTime || null,
  }));
  // 尽量在 load+900ms 的自动预热之前点击；如果已经来不及，就立即点。
  const target = Math.min(ready.now + DELAY, (ready.nav || ready.now) + 700);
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
  if (!after) {
    after = await page.evaluate(() => {
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
    const resources = performance.getEntriesByType('resource')
      .filter((r) => /\/js\/(post|engine)\.bundle\.js/.test(r.name))
      .map((r) => ({ name: r.name.replace(location.origin, ''), initiatorType: r.initiatorType, start: +r.startTime.toFixed(1), responseEnd: +r.responseEnd.toFixed(1), duration: +r.duration.toFixed(1), transferSize: r.transferSize, decodedBodySize: r.decodedBodySize }));
    return {
      now: performance.now(),
      engineReady: !!(window.Engine && window.Engine.ready),
      storyStarted: window.__gaymeStoryStarted === true,
      marks: Object.fromEntries(['title-start', 'first-screen-js', 'interactive', 'prefetch-game', 'prefetch-post', 'prefetch-engine', 'engine-start', 'init-end', 'story-start'].map((n) => [n, mark(n)])),
      resources,
    };
    }).catch(() => ({ engineReady: false, storyStarted: false, marks: {}, resources: [] }));
  }
  out.push({
    run: i + 1, disablePrefetch: DISABLE, delayMs: DELAY,
    titleReadyAt: +ready.now.toFixed(1), loadEventEnd: ready.nav, prefetchLinks: ready.prefetchLinks,
    engineReadyBeforeClick: ready.engineReady, prefetchMarkAt: ready.prefetchMark,
    clickAt: +clickAt.toFixed(1), clickWaitMs: +(clickAt - ready.now).toFixed(1),
    wallClickToStoryMs: wall,
    clickToStoryMarkMs: after.marks['story-start'] != null ? +(after.marks['story-start'] - clickAt).toFixed(1) : null,
    engineStartAt: after.marks['engine-start'], storyStartAt: after.marks['story-start'],
    engineReadyAfter: after.engineReady, storyStarted: after.storyStarted,
    resources: after.resources || [], errors, runError,
  });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ url: URL, disablePrefetch: DISABLE, delayMs: DELAY, runs: out }, null, 2));
