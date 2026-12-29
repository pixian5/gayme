// v3.5.425 验收探针：CG 图鉴空态是否已并入统一空态卡（.empty-card 三要素）。
// 用法：node tools/qa-cg-empty.mjs
// 判定：①层内出现 .empty-card，图标/标题/指引齐全；②卡片不横向溢出、层内元素不跑出视口；
//       ③✕ 可点（elementFromPoint 命中自身）、Esc 能关；④关闭后无残留层。
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromiumLaunchOptions } from '../tests/browser/browser-paths.mjs';

const ROOT = process.cwd();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => {
  const p0 = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  try {
    const d = await readFile(join(ROOT, decodeURIComponent(p0)));
    res.writeHead(200, { 'content-type': MIME[extname(p0)] || 'application/octet-stream' });
    res.end(d);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, r));
const PORT = server.address().port;

const browser = await chromium.launch(chromiumLaunchOptions());
const results = [];
for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__game && window.__game.openCgViewer, null, { timeout: 30000 });
  const r = await page.evaluate(async ([scaleArg]) => {
    // 字号档直接走 CSS 变量：空态卡全部用 var(--ui-scale, 1)，与设置里的字号档同一口径
    document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
    window.__game.openCgViewer(null); // 一张 CG 都没解锁 → 走 openCgViewerEmpty()
    await new Promise((r2) => setTimeout(r2, 260));
    const layer = document.getElementById('cg-viewer-layer');
    const out = { layerOpen: !!layer };
    if (!layer) return out;
    const card = layer.querySelector('.empty-card');
    const icon = layer.querySelector('.empty-card-icon');
    const title = layer.querySelector('.empty-card-title');
    const hint = layer.querySelector('.empty-card-hint');
    out.hasCard = !!card; out.hasIcon = !!icon; out.hasTitle = !!title; out.hasHint = !!hint;
    out.iconHidden = icon ? icon.getAttribute('aria-hidden') === 'true' : false;
    out.cardRole = card ? card.getAttribute('role') : null;
    out.titleText = title ? title.textContent.trim() : '';
    out.hintText = hint ? hint.textContent.replace(/\s+/g, ' ').trim() : '';
    out.legacyExists = !!layer.querySelector('.cg-viewer-empty');
    const vw = window.innerWidth, vh = window.innerHeight;
    if (card) {
      const b = card.getBoundingClientRect();
      out.cardRect = { top: Math.round(b.top), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom), right: Math.round(b.right) };
      out.overX = Math.max(0, Math.round(card.scrollWidth - card.clientWidth));
      out.outOfView = b.top < 0 || b.left < 0 || b.bottom > vh || b.right > vw;
    }
    // 层内所有元素越界计数（与 v3.5.276 的验收口径一致）
    let oob = 0;
    layer.querySelectorAll('*').forEach((el2) => {
      const b = el2.getBoundingClientRect();
      if (b.width === 0 && b.height === 0) return;
      if (b.top < -1 || b.left < -1 || b.bottom > vh + 1 || b.right > vw + 1) oob += 1;
    });
    out.oobCount = oob;
    const close = layer.querySelector('.cg-viewer-close');
    if (close) {
      const b = close.getBoundingClientRect();
      out.closeRect = { w: Math.round(b.width), h: Math.round(b.height) };
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      out.closeHitSelf = hit === close || (hit && close.contains(hit));
    }
    // 点 ✕ 关闭
    close.click();
    await new Promise((r2) => setTimeout(r2, 120));
    out.closedByButton = !document.getElementById('cg-viewer-layer');
    // 再开一次，用 Esc 关闭
    window.__game.openCgViewer(null);
    await new Promise((r2) => setTimeout(r2, 160));
    const layer2 = document.getElementById('cg-viewer-layer');
    out.reopenOk = !!layer2;
    if (layer2) {
      layer2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      layer2.onkeydown && layer2.onkeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
    }
    await new Promise((r2) => setTimeout(r2, 120));
    out.closedByEsc = !document.getElementById('cg-viewer-layer');
    return out;
  }, [scale]);
  r.viewport = `${w}x${h}@${scale}`;
  r.pageErrors = errs;
  results.push(r);
  await ctx.close();
}
await browser.close();
server.close();
const fails = [];
results.forEach((r) => {
  const tag = r.viewport;
  if (!r.layerOpen) fails.push(`${tag}: 空态层未打开`);
  if (!r.hasCard) fails.push(`${tag}: 缺 .empty-card`);
  if (!r.hasTitle || !r.hasHint) fails.push(`${tag}: 缺主标题或指引`);
  if (!r.iconHidden) fails.push(`${tag}: 图标缺 aria-hidden`);
  if (r.cardRole !== 'status') fails.push(`${tag}: 卡片 role 不是 status`);
  if (r.legacyExists) fails.push(`${tag}: 仍存在手写 .cg-viewer-empty`);
  if (r.overX > 0) fails.push(`${tag}: 卡片横向溢出 ${r.overX}px`);
  if (r.outOfView) fails.push(`${tag}: 卡片跑出视口 ${JSON.stringify(r.cardRect)}`);
  if (r.oobCount) fails.push(`${tag}: 层内 ${r.oobCount} 个元素越界`);
  if (!r.closeHitSelf) fails.push(`${tag}: ✕ 被遮挡`);
  if (!r.closedByButton) fails.push(`${tag}: ✕ 关不掉`);
  if (!r.closedByEsc) fails.push(`${tag}: Esc 关不掉`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${tag}: pageErrors ${r.pageErrors.join(' | ')}`);
});
console.log(JSON.stringify(results, null, 2));
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('CG 空态统一卡：两档全过（三要素/role/aria-hidden/无溢出/✕可点/Esc可关/无 pageerror）');
