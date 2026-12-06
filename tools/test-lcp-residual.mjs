#!/usr/bin/env node
// LCP 残差分解：HTML 之后到 LCP 的 JS/CSS/字体/渲染项，不注入延迟。
// 用法：TARGET_URL=https://... CHROME_PATH=/path/to/chrome node tools/test-lcp-residual.mjs
import { chromium } from 'playwright';

const TARGET = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
if (process.env.BLOCK_CSS) await page.route(/style\.min\.css/, r => r.abort());
const responses = [];
page.on('response', res => {
  const u = res.url();
  if (u === TARGET || /\.(js|css|woff2)(\?|$)/.test(u)) {
    const h = res.headers();
    responses.push({ url: u.replace(TARGET, '/'), status: res.status(), cache: h['x-cache'] || h['cf-cache-status'] || null, age: h['age'] || null, ct: h['content-type'] || null, len: h['content-length'] || null });
  }
});
await page.addInitScript(() => {
  window.__lcpEntries = [];
  window.__cls = 0;
  window.__long = [];
  window.__bootHidden = null;
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      const el = e.element;
      const cs = el ? getComputedStyle(el) : null;
      window.__lcpEntries.push({
        startTime: e.startTime, renderTime: e.renderTime, loadTime: e.loadTime, size: e.size, url: e.url || null,
        element: el ? {
          tag: el.tagName, id: el.id || '', cls: typeof el.className === 'string' ? el.className : '',
          text: (el.textContent || '').trim().slice(0, 60),
          fontSize: cs ? cs.fontSize : null, fontFamily: cs ? cs.fontFamily : null,
          backgroundImage: cs && cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 120) : null,
          rect: (() => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })(),
        } : null,
      });
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) window.__long.push({ start: e.startTime, duration: e.duration, name: e.name });
  }).observe({ type: 'longtask', buffered: true });
  const tick = () => {
    const b = document.getElementById('boot-screen');
    if (b && b.classList.contains('is-done') && window.__bootHidden === null) { window.__bootHidden = performance.now(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.goto(TARGET, { waitUntil: 'load', timeout: 45000 });
await page.waitForTimeout(3500);
const data = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const mark = n => performance.getEntriesByName('gayme:' + n)[0]?.startTime ?? null;
  const resources = performance.getEntriesByType('resource').map(r => ({
    name: r.name.replace(location.origin, ''), initiator: r.initiatorType, start: r.startTime,
    responseStart: r.responseStart, responseEnd: r.responseEnd, duration: r.duration,
    transfer: r.transferSize, encoded: r.encodedBodySize, protocol: r.nextHopProtocol,
    renderBlocking: r.renderBlockingStatus || null,
  }));
  const by = re => resources.filter(r => re.test(r.name));
  const main = by(/main\.bundle\.js/)[0] || {};
  const css = by(/style\.min\.css/)[0] || {};
  const fontsCss = by(/fonts-core\.css/)[0] || {};
  const fontsExtra = by(/fonts-extra\.css/)[0] || {};
  const fontFiles = by(/fonts\/.*\.woff2/);
  const title = by(/title\.bundle\.js/)[0] || {};
  return {
    nav: {
      start: nav.startTime, fetchStart: nav.fetchStart, requestStart: nav.requestStart,
      responseStart: nav.responseStart, responseEnd: nav.responseEnd,
      domContentLoaded: nav.domContentLoadedEventEnd, load: nav.loadEventEnd,
      transfer: nav.transferSize, encoded: nav.encodedBodySize,
    },
    marks: { mainStart: mark('main-start'), firstScreenJs: mark('first-screen-js'), interactive: mark('interactive'), engineStart: mark('engine-start'), initEnd: mark('init-end'), boot: mark('boot'), dcl: mark('dcl') },
    main, css, fontsCss, fontsExtra, fontFiles, title,
    lcpEntries: window.__lcpEntries,
    lcp: window.__lcpEntries.length ? window.__lcpEntries[window.__lcpEntries.length - 1].startTime : null,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    bootHidden: window.__bootHidden,
    cls: window.__cls,
    longTasks: window.__long,
    resources,
    fontStatus: [...document.fonts].map(f => ({ family: f.family, weight: f.weight, style: f.style, status: f.status })),
    cssMedia: document.querySelector('link[data-async-css]')?.media || null,
    titleDisplay: getComputedStyle(document.getElementById('title-screen')).display,
  };
});
await browser.close();
const r = n => Math.round(n || 0);
const edge = data.nav.responseStart;
const lcp = data.lcp;
const jsDl = data.main.duration || 0;
const jsExec = data.marks.firstScreenJs != null && data.marks.mainStart != null ? data.marks.firstScreenJs - data.marks.mainStart : null;
const mainParse = data.marks.mainStart != null && data.main.responseEnd != null ? data.marks.mainStart - data.main.responseEnd : null;
const cssEnd = data.css.responseEnd || null;
const cssExtra = data.css.responseEnd && data.css.responseEnd <= lcp ? Math.max(0, data.css.responseEnd - Math.max(data.main.responseEnd || 0, edge)) : 0;
const fontBeforeLcp = data.fontFiles.filter(f => f.responseEnd <= lcp).map(f => f.responseEnd);
const fontEnd = fontBeforeLcp.length ? Math.max(...fontBeforeLcp) : 0;
console.log(JSON.stringify({ url: TARGET, edge, lcp, fcp: data.fcp, jsDl, jsExec, mainParse, cssEnd, fontEnd, ...data, responses }, null, 2));
console.log(`RESIDUAL | lcp ${r(lcp)} | edge ${r(edge)} | js ${r(jsDl + (jsExec || 0))} | css ${r(cssExtra)} | font ${r(fontEnd ? fontEnd - edge : 0)} | floor NA | save NA`);
