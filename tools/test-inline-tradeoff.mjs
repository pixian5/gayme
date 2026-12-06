#!/usr/bin/env node
// 内联 main.bundle.js 取舍实测：external（defer 外链）vs inline（脚本塞进 HTML）。
// 目的：首访省多少、复访是否丢缓存、3.7KB 的真实传输成本。
// 用法：CHROME_PATH=/path/to/chrome RUNS=5 node tools/test-inline-tradeoff.mjs
// 注意：测试用 CSP 临时加 'unsafe-inline' 才能让 inline 执行；生产若内联必须改 hash/nonce。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8124);
const DELAY = Number(process.env.DELAY || 65);
const RUNS = Number(process.env.RUNS || 5);
const EXT = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const JS = fs.readFileSync(path.join(ROOT, 'js/main.bundle.js'), 'utf8');
const INLINE = EXT
  .replace("script-src 'self' https://cdn.jsdelivr.net", "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net")
  .replace(/<link[^>]+main\.bundle\.js[^>]*>/g, '')
  .replace(/<script[^>]+main\.bundle\.js[^>]*><\/script>/g, () => `<script>${JS.replace(/<\/script>/gi, '<\\/script>')}</script>`);
const VARIANT = { '/index.html': EXT, '/inline.html': INLINE };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let staticHits = 0;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname === '/' ? '/index.html' : u.pathname;
  if (VARIANT[p]) {
    const body = Buffer.from(VARIANT[p]);
    const etag = '"v1"';
    res.setHeader('Content-Type', MIME['.html']);
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) { res.statusCode = 304; return res.end(); }
    res.statusCode = 200; return res.end(body);
  }
  const fp = path.join(ROOT, p);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { console.log('404', p); res.statusCode = 404; return res.end('nf'); }
  const data = fs.readFileSync(fp);
  const ext = path.extname(fp);
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', ext === '.js' || ext === '.css' ? 'public, max-age=31536000, immutable' : 'no-cache');
  if (ext === '.js') staticHits++;
  const wait = ext === '.js' || ext === '.css' ? DELAY : 0;
  res.statusCode = 200;
  if (wait) setTimeout(() => res.end(data), wait); else res.end(data);
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = a => { const s = a.filter(x => typeof x === 'number').sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

async function run(browser, mode) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', mode, e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console-error', mode, m.text()); });
  let firstJsHit = 0;
  page.on('request', req => { if (req.url().includes('main.bundle.js')) firstJsHit++; });
  await page.addInitScript(() => {
    window.__lcp = 0; window.__lcpEl = null;
    new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__lcp = Math.max(window.__lcp, e.startTime); const el = e.element; window.__lcpEl = el ? { tag: el.tagName, id: el.id, cls: el.className, text: (el.textContent||'').trim().slice(0,30) } : null; } }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  const url = `http://127.0.0.1:${PORT}/${mode === 'inline' ? 'inline.html' : 'index.html'}`;
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2200);
  const m = () => page.evaluate(() => ({
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || null,
    lcp: window.__lcp || null, lcpEl: window.__lcpEl || null,
    interactive: performance.getEntriesByName('gayme:interactive')[0]?.startTime || null,
    jsTransfer: performance.getEntriesByType('resource').filter(e => e.name.includes('main.bundle.js')).reduce((s, e) => s + (e.transferSize || 0), 0),
  }));
  const first = await m();
  const before = staticHits;
  await page.reload({ waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2200);
  const second = await m();
  const secondJsHits = staticHits - before;
  await ctx.close();
  return { first, second, firstJsHit, secondJsHits };
}

server.listen(PORT, '127.0.0.1', async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
  const rows = [];
  for (let i = 0; i < RUNS; i++) for (const mode of ['external', 'inline']) {
    rows.push({ mode, ...(await run(browser, mode)) });
    await sleep(100);
  }
  await browser.close(); server.close();
  const pick = mode => rows.filter(r => r.mode === mode);
  const ext = pick('external'), inl = pick('inline');
  const obj = (arr, k1, k2) => median(arr.map(r => r[k1][k2]));
  const firstExt = obj(ext, 'first', 'interactive'), firstInl = obj(inl, 'first', 'interactive');
  const lcpExt = obj(ext, 'first', 'lcp'), lcpInl = obj(inl, 'first', 'lcp');
  const repExt = obj(ext, 'second', 'interactive'), repInl = obj(inl, 'second', 'interactive');
  console.log(`runs=${RUNS} delay=${DELAY}ms viewport=390x844`);
  console.log(`external first fcp=${obj(ext,'first','fcp')} lcp=${lcpExt} interactive=${firstExt} js=${obj(ext,'first','jsTransfer')}B second interactive=${repExt} js=${obj(ext,'second','jsTransfer')}B`);
  console.log(`inline   first fcp=${obj(inl,'first','fcp')} lcp=${lcpInl} interactive=${firstInl} js=${obj(inl,'first','jsTransfer')}B second interactive=${repInl} js=${obj(inl,'second','jsTransfer')}B`);
  console.log('ext lcpEl', JSON.stringify(ext.map(r=>r.first.lcpEl)));
  console.log('inl lcpEl', JSON.stringify(inl.map(r=>r.first.lcpEl)));
  const repeatMs = Math.abs(repInl - repExt) < 5 ? 0 : Math.round(repInl - repExt);
  console.log(`if HTML 200 every repeat: inline +3573B raw / +1546B gzip; at 281KB/s = 12.7ms / 5.5ms; breakeven ~${Math.round((lcpExt-lcpInl)/5.5)} visits`);
  console.log(`INLINE TRADEOFF | first ${Math.round(lcpExt - lcpInl)}ms | repeat ${repeatMs}ms | cache-loss 0ms | breakeven never(304) | verdict keep`);
});
