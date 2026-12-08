#!/usr/bin/env node
// 首屏“可点”测量：区分标题页可见（interactive）与标题模块真正可点（Engine._titleReady）。
// 用法：TARGET_URL=https://... CHROME_PATH=/usr/local/bin/chromium node qa-results/first-screen-decomp-20261208/measure-title-ready.mjs
import { chromium } from 'playwright';

const URL = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__lcp = 0;
  window.__bootHidden = null;
  window.__titleVisible = null;
  window.__buttonVisible = null;
  window.__titleReady = null;
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) window.__lcp = Math.max(window.__lcp, e.startTime);
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  const tick = () => {
    const boot = document.getElementById('boot-screen');
    if (boot && boot.classList.contains('is-done') && window.__bootHidden === null) {
      window.__bootHidden = performance.now();
    }
    const title = document.getElementById('title-screen');
    const button = document.querySelector('[data-action="new"]');
    if (title && getComputedStyle(title).display !== 'none' && window.__titleVisible === null) {
      window.__titleVisible = performance.now();
    }
    if (button && button.getBoundingClientRect().width > 0 && window.__buttonVisible === null) {
      window.__buttonVisible = performance.now();
    }
    if (window.Engine && window.Engine._titleReady && window.__titleReady === null) {
      window.__titleReady = performance.now();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.goto(URL, { waitUntil: 'load', timeout: 45000 });
await page.waitForTimeout(2500);
const d = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const res = performance.getEntriesByType('resource').map(r => ({
    name: r.name.replace(location.origin, ''),
    start: r.startTime,
    responseStart: r.responseStart,
    responseEnd: r.responseEnd,
    duration: r.duration,
    transfer: r.transferSize,
    encoded: r.encodedBodySize,
    protocol: r.nextHopProtocol,
  }));
  const find = re => res.find(r => re.test(r.name)) || null;
  const mark = n => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
  return {
    nav: {
      start: nav.startTime,
      domainLookupStart: nav.domainLookupStart,
      domainLookupEnd: nav.domainLookupEnd,
      connectStart: nav.connectStart,
      connectEnd: nav.connectEnd,
      secureConnectionStart: nav.secureConnectionStart,
      requestStart: nav.requestStart,
      responseStart: nav.responseStart,
      responseEnd: nav.responseEnd,
      domContentLoaded: nav.domContentLoadedEventEnd,
      load: nav.loadEventEnd,
      transfer: nav.transferSize,
      encoded: nav.encodedBodySize,
    },
    marks: {
      mainStart: mark('main-start'),
      firstScreenJs: mark('first-screen-js'),
      interactive: mark('interactive'),
      engineStart: mark('engine-start'),
      initEnd: mark('init-end'),
      boot: mark('boot'),
      dcl: mark('dcl'),
    },
    lcp: window.__lcp,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
    bootHidden: window.__bootHidden,
    titleVisible: window.__titleVisible,
    buttonVisible: window.__buttonVisible,
    titleReady: window.__titleReady,
    resources: { main: find(/main\.bundle\.js/), title: find(/title\.bundle\.js/), css: find(/style\.min\.css/) },
    resourceCount: res.length,
  };
});
await browser.close();
console.log(JSON.stringify({ url: URL, ...d }, null, 2));
