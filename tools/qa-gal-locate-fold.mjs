// v3.5.427 验收探针：「本页 N 项新解锁」定位条指向折叠区内的新卡时，必须先展开再定位。
// 用法：node tools/qa-gal-locate-fold.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromiumLaunchOptions } from '../tests/browser/browser-paths.mjs';

const ROOT = process.cwd();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => {
  const p = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  try { const d = await readFile(join(ROOT, decodeURIComponent(p))); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); }
  catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, r));
const PORT = server.address().port;

const browser = await chromium.launch(chromiumLaunchOptions());
const out = [];
for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
  // 写入若干合成产物（直接落存储，绕过 UI，等同于上次会话合成后刷新）
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--ui-scale', '1.3');
    const rs = (window.COMPOSE_RECIPES || []).slice(0, 3);
    rs.forEach((r) => window.Saves.composeKeyword(r.a, r.b, r.result));
  });
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
  const r = await page.evaluate(async ([scaleArg]) => {
    document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    window.__game.openOverlay('keywords');
    await wait(400);
    const body = document.getElementById('overlay-body');
    const res = {};
    const pane = body.querySelector('.compose-done-body');
    const toggle = body.querySelector('.compose-done-toggle');
    res.foldedDefault = pane ? pane.hidden : null;
    const banner = document.querySelector('.gal-banner');   // 挂 .overlay-header 里，不是 #overlay-body 的子节点
    res.bannerText = banner ? banner.textContent.replace(/\s+/g, ' ').trim() : null;
    if (!banner) { res.noBanner = true; return res; }
    banner.click();
    await wait(500);
    res.afterClickFolded = pane ? pane.hidden : null;
    res.toggleAria = toggle ? toggle.getAttribute('aria-expanded') : null;
    const card = Array.from(body.querySelectorAll('[data-composed]')).find((c) => c.classList.contains('gal-flash'));
    res.flashCard = card ? card.getAttribute('data-composed') : null;
    if (card) {
      const b = card.getBoundingClientRect(); const pr = body.getBoundingClientRect();
      res.cardTop = Math.round(b.top); res.panelTop = Math.round(pr.top); res.panelBottom = Math.round(pr.bottom);
      res.inView = b.height > 0 && b.top >= pr.top - 2 && b.bottom <= pr.bottom + 2;
    }
    return res;
  }, [scale]);
  r.viewport = `${w}x${h}@${scale}`;
  r.pageErrors = errs;
  out.push(r);
  await ctx.close();
}
await browser.close();
server.close();
console.log(JSON.stringify(out, null, 2));
const fails = [];
out.forEach((r) => {
  const t = r.viewport;
  if (r.foldedDefault !== true) fails.push(`${t}: 刷新后应默认收起`);
  if (r.noBanner) fails.push(`${t}: 折叠态有新合成产物却没出定位条`);
  if (r.afterClickFolded !== false) fails.push(`${t}: 点定位条没有先展开折叠区`);
  if (r.toggleAria !== 'true') fails.push(`${t}: aria-expanded 未同步`);
  if (!r.flashCard) fails.push(`${t}: 定位后目标卡未被高亮`);
  if (r.inView === false) fails.push(`${t}: 定位后目标卡不在面板视野内（top ${r.cardTop} / 面板 ${r.panelTop}-${r.panelBottom}）`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${t}: pageErrors ${r.pageErrors.join(' | ')}`);
});
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('折叠区定位：两档全过（先展开 → 高亮 → 落在面板视野内）');
