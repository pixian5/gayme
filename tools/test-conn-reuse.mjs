#!/usr/bin/env node
// 连接复用/preconnect 实测：冷导航、同 context 连续导航、本机页面 preconnect 后导航。
// 用法：TARGET_URL=https://... CHROME_PATH=/path/to/chrome node tools/test-conn-reuse.mjs
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.TARGET_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const ORIGIN = new URL(TARGET).origin;
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });

const init = () => {
  window.__lcp = 0;
  window.__bootHidden = null;
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = Math.max(window.__lcp, e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
  const tick = () => {
    const b = document.getElementById('boot-screen');
    if (b && b.classList.contains('is-done') && window.__bootHidden === null) { window.__bootHidden = performance.now(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

async function collect(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const res = performance.getEntriesByType('resource');
    const main = res.find(r => r.name.includes('main.bundle.js')) || {};
    return {
      nav: { connectStart: nav.connectStart, connectEnd: nav.connectEnd, secureConnectionStart: nav.secureConnectionStart, requestStart: nav.requestStart, responseStart: nav.responseStart, responseEnd: nav.responseEnd, protocol: nav.nextHopProtocol, type: nav.type },
      main: { duration: main.duration, transfer: main.transferSize, protocol: main.nextHopProtocol },
      lcp: window.__lcp, bootHidden: window.__bootHidden,
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    };
  });
}

async function run(page, label) {
  await page.goto(TARGET, { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(2600);
  const d = await collect(page);
  const ms = n => Math.round(n || 0);
  console.log(`${label} ttfb=${ms(d.nav.responseStart)} connect=${ms(d.nav.connectStart)}-${ms(d.nav.connectEnd)} tls=${ms(d.nav.secureConnectionStart)} req=${ms(d.nav.requestStart)} proto=${d.nav.protocol} main=${ms(d.main.duration)} lcp=${ms(d.lcp)} boot=${ms(d.bootHidden)}`);
  return d;
}

// 本地页面：control 无 preconnect，pre 有 preconnect。
const root = '/tmp/conn-reuse-web';
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'none.html'), '<!doctype html><title>none</title><p>none</p>');
fs.writeFileSync(path.join(root, 'pre.html'), `<!doctype html><title>pre</title><link rel="preconnect" href="${ORIGIN}"><p>pre</p>`);
fs.writeFileSync(path.join(root, 'pre-anon.html'), `<!doctype html><title>pre-anon</title><link rel="preconnect" href="${ORIGIN}" crossorigin="anonymous"><p>pre-anon</p>`);
fs.writeFileSync(path.join(root, 'pre-cred.html'), `<!doctype html><title>pre-cred</title><link rel="preconnect" href="${ORIGIN}" crossorigin="use-credentials"><p>pre-cred</p>`);
fs.writeFileSync(path.join(root, 'dns.html'), `<!doctype html><title>dns</title><link rel="dns-prefetch" href="${ORIGIN}"><p>dns</p>`);
const server = http.createServer((req, res) => {
  const f = (req.url || '/none.html').replace(/^\//, '') || 'none.html';
  const fp = path.join(root, f);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(fs.readFileSync(fp));
});
await new Promise(r => server.listen(18099, '127.0.0.1', r));

// 1) 冷 + 同 context 连续导航
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.addInitScript(init);
const cold = await run(page, 'cold');
await page.waitForTimeout(1500);
const warm = await run(page, 'warm1');
await page.waitForTimeout(1500);
const warm2 = await run(page, 'warm2');

// 3) 对照/实验：本地无 preconnect、preconnect 三种凭据模式、dns-prefetch -> 目标
const variants = ['none.html', 'pre.html', 'pre-anon.html', 'pre-cred.html', 'dns.html'];
const results = {};
for (const v of variants) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  await p.addInitScript(init);
  await p.goto(`http://127.0.0.1:18099/${v}`);
  await p.waitForTimeout(1500);
  results[v] = await run(p, `var-${v.replace('.html','')}`);
  await c.close();
}
const control = results['none.html'];
const pre = results['pre.html'];
const preAnon = results['pre-anon.html'];
const preCred = results['pre-cred.html'];
const dns = results['dns.html'];

await browser.close();
server.close();
const ms = n => Math.round(n || 0);
const save = cold.nav.responseStart - warm.nav.responseStart;
const preSave = Math.max(control.nav.responseStart - pre.nav.responseStart, control.nav.responseStart - preAnon.nav.responseStart, control.nav.responseStart - preCred.nav.responseStart);
console.log(`CONN REUSE | cold-ttfb ${ms(cold.nav.responseStart)} | warm-ttfb ${ms(warm.nav.responseStart)} | tls-reuse ${process.env.TLS_REUSE || 'NA'} | preconnect ${ms(preSave)} | save ${ms(save)}`);
