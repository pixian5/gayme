// v3.5.428 验收探针：关键词面板「记忆片段」默认折叠。
// 用量依据：满收集（11 词 / 10 合成 / 8 段记忆）时，320×480@130% 记忆段 1300px（≈4.3 屏），
// 「✦ 已发现关键词」被推到 3094（第 10 屏）；390×844 段高 714、关键词 2117。
// 用法：node tools/qa-mem-fold.mjs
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

const MEM_N = 8;
const browser = await chromium.launch(chromiumLaunchOptions());
const out = [];
for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
  const r = await page.evaluate(async ([scaleArg, memN]) => {
    document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    // 注入 8 段记忆（与量化探针同一数据形态）
    for (let i = 0; i < memN; i += 1) {
      window.Saves.saveMemory(`m_${i}`, `第${i + 1}段记忆的内容，用来模拟一段真实的图鉴文本长度，避免量出来偏小。`, `记忆标题${i + 1}`);
    }
    const res = {};
    window.__game.openOverlay('keywords');
    await wait(420);
    const body = document.getElementById('overlay-body');
    const toggle = body.querySelector('.compose-mem-toggle');
    const pane = body.querySelector('.compose-mem-body');
    res.toggleExists = !!toggle;
    res.headerText = toggle ? toggle.textContent.replace(/\s+/g, ' ').trim() : '';
    res.ariaCollapsed = toggle ? toggle.getAttribute('aria-expanded') : null;
    res.hiddenDefault = pane ? pane.hidden : null;
    res.foldSh = body.scrollHeight;
    res.foldCardsVisible = Array.from(body.querySelectorAll('.compose-mem-body .gallery-card')).filter((c) => c.getBoundingClientRect().height > 0).length;
    const kwTop = () => {
      const d = Array.from(body.querySelectorAll('div')).find((x) => x.children.length === 0 && (x.textContent || '').trim() === '✦ 已发现关键词');
      return d ? Math.round(d.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : null;
    };
    res.foldKwTop = kwTop();
    toggle.click();
    await wait(200);
    res.ariaExpanded = toggle.getAttribute('aria-expanded');
    res.hiddenAfterOpen = pane.hidden;
    res.openCards = Array.from(body.querySelectorAll('.compose-mem-body .gallery-card')).filter((c) => c.getBoundingClientRect().height > 0).length;
    res.openSh = body.scrollHeight;
    res.openKwTop = kwTop();
    res.overX = Math.max(0, Math.round(body.scrollWidth - body.clientWidth));
    toggle.click();
    await wait(150);
    res.hiddenAfterClose = pane.hidden;
    return res;
  }, [scale, MEM_N]);
  r.viewport = `${w}x${h}@${scale}`;
  r.pageErrors = errs;
  out.push(r);
  await ctx.close();
}
await browser.close();
server.close();
console.log(JSON.stringify(out, null, 1));
const fails = [];
out.forEach((r) => {
  const t = r.viewport;
  if (!r.toggleExists) fails.push(`${t}: 缺折叠头`);
  if (!new RegExp(`记忆片段（循环保留）${MEM_N} 段`).test(r.headerText || '')) fails.push(`${t}: 头部未写条数（${r.headerText}）`);
  if (!/最新「记忆标题1」/.test(r.headerText || '')) fails.push(`${t}: 头部未写最新一段标题（${r.headerText}）`);
  if (r.ariaCollapsed !== 'false' || r.hiddenDefault !== true) fails.push(`${t}: 默认应收起`);
  if (r.foldCardsVisible !== 0) fails.push(`${t}: 收起时仍有 ${r.foldCardsVisible} 张记忆卡可见`);
  if (r.ariaExpanded !== 'true' || r.hiddenAfterOpen !== false) fails.push(`${t}: 点开未生效`);
  if (r.openCards !== MEM_N) fails.push(`${t}: 点开应见 ${MEM_N} 张记忆卡，实测 ${r.openCards}`);
  if (!(r.openSh > r.foldSh + 200)) fails.push(`${t}: 折叠没有省下空间（${r.foldSh} → ${r.openSh}）`);
  if (!(r.foldKwTop != null && r.openKwTop != null && r.foldKwTop < r.openKwTop - 200)) fails.push(`${t}: 收起未把「已发现关键词」提前（${r.foldKwTop} / ${r.openKwTop}）`);
  if (r.overX > 0) fails.push(`${t}: 点开后横向溢出 ${r.overX}px`);
  if (r.hiddenAfterClose !== true) fails.push(`${t}: 再点未收起`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${t}: pageErrors ${r.pageErrors.join(' | ')}`);
});
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('记忆片段折叠：两档全过（默认收起/头部信息/点开点收/关键词段前移）');
