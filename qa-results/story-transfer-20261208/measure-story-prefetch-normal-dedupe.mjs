// 正常流程去重：不压制 load+900ms 自动预热，验证 title preload 与 engine 预热不会各下一次 story。
// 运行：node qa-results/story-transfer-20261208/measure-story-prefetch-normal-dedupe.mjs
import fs from 'node:fs';
import { chromium } from 'playwright';

const SITE_URL = 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const OUT = new URL('./raw/story-prefetch-v3569-normal-dedupe.json', import.meta.url).pathname;

const browser = await chromium.launch({ headless: true, executablePath: '/usr/local/bin/chromium' });
const out = {
  measuredAt: new Date().toISOString(),
  url: SITE_URL,
  note: '正常流程（不压制 load+900ms 自动预热）；titleReady 后等 2.5s，再点击开始新游戏；禁 SW',
  runs: [],
};

for (const mode of ['default', 'off']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const requests = [];
  page.on('request', (r) => { if (r.url().includes('story.bundle.js')) requests.push(r.url()); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(SITE_URL + (mode === 'off' ? '?storyprefetch=off' : ''), { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.Engine && window.Engine._titleReady, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  const before = requests.length;
  const state = await page.evaluate(() => {
    const l = document.querySelector('link[data-sakura-story-prefetch]');
    return {
      preload: l ? { href: l.href, rel: l.rel, as: l.as, fp: l.getAttribute('fetchpriority') } : null,
      engineReady: !!(window.Engine && window.Engine.ready),
      loading: !!window.__SAKURA_GAME_LOADING__,
      storyUrl: window.__SAKURA_STORY_URL || null,
    };
  });
  const clickAt = new Date().toISOString();
  await page.click('[data-action="new"]');
  await page.waitForTimeout(3500);
  const after = requests.length;
  const final = await page.evaluate(() => ({
    engineReady: !!(window.Engine && window.Engine.ready),
    story: !!window.__SAKURA_STORY__,
    titleReady: !!(window.Engine && window.Engine._titleReady),
  }));
  out.runs.push({ mode, clickAt, before, after, state, final, requests, errors });
  await ctx.close();
}

await browser.close();
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
