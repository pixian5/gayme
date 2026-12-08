#!/usr/bin/env node
// v3.5.68 剧情包（story.bundle.js）传输测量：
// - FLOW=natural：不点击，等引擎在标题页 idle 预取 story，记录纯传输；
// - FLOW=click：拦掉 load+900ms 自动预热，点击后由 ensureGame→engine→loadStory 触发，
//   记录点击→story 资源→story-start 的拆分。
// 冷 context、禁 SW、390×844，采集 Resource Timing 的 TTFB/下载/压缩体积。
import { chromium } from 'playwright';

const BASE = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const FLOW = process.env.FLOW || 'natural';
const RUNS = Number(process.env.RUNS || 8);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const out = [];

for (let i = 0; i < RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  if (FLOW === 'click') {
    // 只测点击路径：拦掉 engine-title 的 load+900ms 自动预热，避免它在点击前先加载 story。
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
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const wall0 = Date.now();
  await page.goto(BASE, { waitUntil: 'load', timeout: 45000 });

  let titleReadyAt = null;
  let clickAt = null;
  let waitError = null;
  try {
    await page.waitForFunction(() => !!(window.Engine && window.Engine._titleReady), null, { timeout: 15000 });
    titleReadyAt = await page.evaluate(() => performance.now());
    if (FLOW === 'click') {
      clickAt = await page.evaluate(() => performance.now());
      await page.click('#title-screen button[data-action="new"]');
      await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
    } else if (FLOW === 'natural-click') {
      // 不压制自动预热：模拟真实用户看到标题后约 800ms 点击，记录剧情包是已完成/在途/未开始。
      const interactiveAt = await page.evaluate(() => performance.getEntriesByName('gayme:interactive')[0]?.startTime ?? performance.now());
      const target = Math.max(await page.evaluate(() => performance.now()), interactiveAt + 800);
      await page.waitForTimeout(Math.max(0, target - await page.evaluate(() => performance.now())));
      clickAt = await page.evaluate(() => performance.now());
      await page.click('#title-screen button[data-action="new"]');
      await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 30000 });
    } else {
      await page.waitForFunction(() => {
        const e = performance.getEntriesByType('resource').find((r) => /\/js\/story\.bundle\.js/.test(r.name));
        return !!(e && e.responseEnd > 0);
      }, null, { timeout: 20000 });
    }
  } catch (e) { waitError = String(e && e.message || e); }
  await page.waitForTimeout(300);

  const data = await page.evaluate((flow) => {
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
      responseStatus: r.responseStatus,
    });
    const resources = performance.getEntriesByType('resource')
      .filter((r) => /\/js\/(story|post|engine|main|title)\.bundle\.js/.test(r.name))
      .map(pick);
    const story = resources.find((r) => /\/js\/story\.bundle\.js/.test(r.name)) || null;
    const mark = (n) => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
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
      storyUrl: document.querySelector('script[data-sakura-story]')?.src?.replace(location.origin, '') || null,
      storyReady: window.__SAKURA_STORY__ === true || !!(window.Engine && window.Engine.game),
      storyStarted: window.__gaymeStoryStarted === true,
      engineReady: !!(window.Engine && window.Engine.ready),
      cssMedia: [...document.styleSheets].map((s) => s.media?.mediaText).filter(Boolean),
      marks: Object.fromEntries(['interactive', 'prefetch-game', 'prefetch-post', 'prefetch-engine', 'engine-start', 'story-start', 'story-first-image'].map((n) => [n, mark(n)])),
      story,
      resources,
    };
  }, FLOW);

  out.push({ run: i + 1, flow: FLOW, wallMs: Date.now() - wall0, titleReadyAt, clickAt, waitError, errors, ...data });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ url: BASE, flow: FLOW, runs: out }, null, 2));
