// v3.5.429 验收探针：未解锁关键词改为「一行锁位 chip」。
// 改前（v3.5.428）：新玩家 11 张锁卡单列 11 行、总高 1280px，320×480@130% 面板 scrollHeight 1821，
// 「✦ 已发现关键词」从 541 起 —— 新玩家打开 🔑 看到两屏「你还没有」。
// 用法：node tools/qa-locked-kw.mjs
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
/* v3.5.443：补 1280×800@130%（同样是缺陷档：130% 字号 + 「稀有」tag 把「？？？？」挤到 41px） */
for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0], [1280, 800, 1.3]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
  const r = await page.evaluate(async ([scaleArg]) => {
    document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const res = {};
    // A. 新玩家：全部锁
    window.__game.openOverlay('keywords');
    await wait(400);
    let body = document.getElementById('overlay-body');
    const chips = Array.from(body.querySelectorAll('.kw-locked-chip'));
    res.newChips = chips.length;
    res.totalKeywords = Object.keys(window.KEYWORDS || {}).length;
    res.chipHeights = chips.slice(0, 3).map((c) => Math.round(c.getBoundingClientRect().height));
    const grid = body.querySelector('.kw-locked-grid');
    res.gridHeight = grid ? Math.round(grid.getBoundingClientRect().height) : null;
    res.newSh = body.scrollHeight;
    res.newOldCards = Array.from(body.querySelectorAll('.gallery-card.locked')).length;
    res.chipAria = chips[0] ? chips[0].getAttribute('aria-label') : null;
    res.chipText = chips[0] ? chips[0].textContent.replace(/\s+/g, ' ').trim() : null;
    res.overX = Math.max(0, Math.round(body.scrollWidth - body.clientWidth));
    // chip 不得溢出自身（名字换行/裁切）
    res.chipInnerOverflow = chips.filter((c) => c.scrollWidth > c.clientWidth + 1).length;
    /* v3.5.443：「？？？？」自己是否被裁（130% 下曾只剩 41~52px，需 66px） */
    const names = chips.map((c) => c.querySelector('.kw-locked-name')).filter(Boolean);
    res.nameClipped = names.filter((n) => n.scrollWidth > n.clientWidth + 1).length;
    res.nameFirst = names[0] ? { client: names[0].clientWidth, scroll: names[0].scrollWidth } : null;
    /* 稀有度 tag 必须是角标（absolute），不许再参与宽度竞争 */
    const tagEl = chips.map((c) => [...c.children].find((k) => k !== c.querySelector('.kw-locked-mark') && k !== c.querySelector('.kw-locked-name'))).find(Boolean);
    res.tagPosition = tagEl ? getComputedStyle(tagEl).position : null;
    // B. 解锁 3 词后：解锁卡仍是三行卡，锁位只剩 N-3
    window.__game.closeOverlay?.();
    Object.keys(window.KEYWORDS || {}).slice(0, 3).forEach((k) => window.Saves.unlockKeyword(k));
    window.__game.openOverlay('keywords');
    await wait(400);
    body = document.getElementById('overlay-body');
    res.unlockedCards = Array.from(body.querySelectorAll('.gallery-card.unlocked')).filter((c) => c.querySelector('.g-title')).length;
    res.chipsAfter = body.querySelectorAll('.kw-locked-chip').length;
    res.unlockedDescVisible = Array.from(body.querySelectorAll('.gallery-card.unlocked .g-desc')).filter((d) => d.getBoundingClientRect().height > 0).length;
    res.mixedSh = body.scrollHeight;
    return res;
  }, [scale]);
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
  if (r.newChips !== r.totalKeywords) fails.push(`${t}: 新玩家应有 ${r.totalKeywords} 个锁位，实测 ${r.newChips}`);
  if (r.newOldCards !== 0) fails.push(`${t}: 锁卡三行卡没清干净（还有 ${r.newOldCards} 张）`);
  if (!(r.chipHeights[0] <= (t.startsWith('320') ? 78 : 60))) fails.push(`${t}: 锁位高度 ${r.chipHeights[0]}px 过高（应一行）`);
  if (!(r.gridHeight != null && r.gridHeight < 420)) fails.push(`${t}: 锁位区总高 ${r.gridHeight}（应 <420，改前 1280）`);
  if (!(r.newSh < 1200)) fails.push(`${t}: 新玩家面板 scrollHeight ${r.newSh}（改前 1821，应明显下降）`);
  if (r.chipAria !== '未发现的关键词') fails.push(`${t}: 锁位缺 aria-label`);
  if (!/？？？？/.test(r.chipText || '')) fails.push(`${t}: 锁位正文异常（${r.chipText}）`);
  if (r.overX > 0) fails.push(`${t}: 横向溢出 ${r.overX}px`);
  if (r.chipInnerOverflow > 0) fails.push(`${t}: ${r.chipInnerOverflow} 个锁位自身溢出`);
  if (r.nameClipped > 0) fails.push(`${t}: ${r.nameClipped} 个锁位「？？？？」被裁（${r.nameFirst ? r.nameFirst.scroll + 'px 需 > ' + r.nameFirst.client + 'px 容' : ''}）`);
  if (r.tagPosition !== 'absolute') fails.push(`${t}: 稀有度 tag 应是角标 absolute，实测 ${r.tagPosition}`);
  if (r.unlockedCards !== 3) fails.push(`${t}: 解锁 3 词后应有 3 张解锁卡，实测 ${r.unlockedCards}`);
  if (r.unlockedDescVisible !== 3) fails.push(`${t}: 解锁卡描述不可见（${r.unlockedDescVisible}/3）`);
  if (r.chipsAfter !== r.totalKeywords - 3) fails.push(`${t}: 解锁后锁位应为 ${r.totalKeywords - 3}，实测 ${r.chipsAfter}`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${t}: pageErrors ${r.pageErrors.join(' | ')}`);
});
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('锁位 chip：三档全过（新玩家 11 个锁位一行、总高 <420、解锁卡仍三行、「？？？？」不裁、无溢出）');
