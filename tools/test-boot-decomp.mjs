#!/usr/bin/env node
// boot 2.4s 分解：HTML 到达 / main JS 下载 / 执行 / 首帧 / boot 隐藏，区分网络、CPU、人为等待。
// 用法：CHROME_PATH=/path/to/chrome JS_DELAY=2300 node tools/test-boot-decomp.mjs
// 说明：内建 HTTP 服务，HTML no-cache+ETag、JS immutable；JS_DELAY 模拟边缘/网络延迟。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8126);
const JS_DELAY = Number(process.env.JS_DELAY || 0);
const CSS_DELAY = Number(process.env.CSS_DELAY || 0);
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname === '/' ? '/index.html' : u.pathname;
  if (p === '/index.html') {
    res.setHeader('Content-Type', MIME['.html']);
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('ETag', '"v1"');
    res.statusCode = 200;
    return res.end(HTML);
  }
  const fp = path.join(ROOT, p);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; return res.end('nf'); }
  const data = fs.readFileSync(fp);
  const ext = path.extname(fp);
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', ext === '.js' || ext === '.css' ? 'public, max-age=31536000, immutable' : 'no-cache');
  const wait = ext === '.js' ? JS_DELAY : ext === '.css' ? CSS_DELAY : 0;
  res.statusCode = 200;
  if (wait) setTimeout(() => res.end(data), wait); else res.end(data);
});

await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__lcp = 0;
  window.__bootHidden = null;
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = Math.max(window.__lcp, e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
  const tick = () => {
    const b = document.getElementById('boot-screen');
    if (b && b.classList.contains('is-done') && window.__bootHidden === null) {
      window.__bootHidden = performance.now();
      try { performance.mark('test:boot-hidden'); } catch {}
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 30000 });
await page.waitForTimeout(2500);
const d = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const res = performance.getEntriesByType('resource').find(e => e.name.includes('main.bundle.js')) || {};
  const mark = name => performance.getEntriesByName('gayme:' + name)[0]?.startTime ?? null;
  return {
    html: nav.responseEnd || null,
    jsDl: res.duration || 0,
    jsBytes: res.transferSize || res.encodedBodySize || 0,
    jsStart: res.startTime || null,
    jsEnd: res.responseEnd || null,
    mainStart: mark('main-start'),
    firstScreenJs: mark('first-screen-js'),
    interactive: mark('interactive'),
    engineStart: mark('engine-start'),
    initEnd: mark('init-end'),
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    lcp: window.__lcp || null,
    bootHidden: window.__bootHidden,
    bootRemove: null,
  };
});
await browser.close(); server.close();
const jsExec = d.firstScreenJs != null && d.mainStart != null ? d.firstScreenJs - d.mainStart : null;
const artificial = 0; // 代码审计：boot 立即移除；260ms 是移除 DOM，不挡标题；200ms 是 title 预热 fallback
console.log(JSON.stringify({ jsDelay: JS_DELAY, ...d, jsExec, artificial }, null, 2));
const firstFrame = d.lcp || d.fcp;
console.log(`BOOT DECOMP | html ${Math.round(d.html)} | js-dl ${Math.round(d.jsDl)} | js-exec ${Math.round(jsExec)} | first-frame ${Math.round(firstFrame)} | artificial ${artificial}`);
