// v3.5.430 验收探针：合成台只列「还没合成」的配方。
// 改前：recipes（原料已齐）连已合成的也照列（结果名换真名 + 标「已合成」），
// 满收集时 11 条里 10 条死行、320×480@130% 合计 1485px（5.2 屏），把可合成配方挤出首屏，
// 而同一批信息下面「✦ 已合成概念」里已有一份。
// 用法：node tools/qa-compose-list.mjs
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

const SCENES = [
  { name: '满材料 10/11 已合成', unlockAll: true, composeN: 10 },
  { name: '满材料 11/11 全合成', unlockAll: true, composeN: 11 },
  { name: '满材料 3/11 已合成', unlockAll: true, composeN: 3 },
];

const browser = await chromium.launch(chromiumLaunchOptions());
const rows = [];
for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0]]) {
  for (const sc of SCENES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
    const r = await page.evaluate(async ([scaleArg, unlockAll, composeN]) => {
      document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      if (unlockAll) Object.keys(window.KEYWORDS || {}).forEach((k) => window.Saves.unlockKeyword(k));
      (window.COMPOSE_RECIPES || []).slice(0, composeN).forEach((x) => window.Saves.composeKeyword(x.a, x.b, x.result));
      window.__game.openOverlay('keywords');
      await wait(420);
      const body = document.getElementById('overlay-body');
      const top = () => body.getBoundingClientRect().top + body.scrollTop;
      const anchor = (label) => {
        const all = Array.from(body.querySelectorAll('div, button, span'));
        const inner = all.filter((d) => (d.textContent || '').trim().includes(label)
          && !Array.from(d.children).some((c) => (c.textContent || '').trim().includes(label)));
        const hit = inner.find((d) => { const h0 = d.getBoundingClientRect().height; return h0 > 0 && h0 < 220; }) || inner[0];
        return hit ? Math.round(hit.getBoundingClientRect().top - top()) : null;
      };
      const res = {};
      res.totalRecipes = (window.COMPOSE_RECIPES || []).length;
      res.composed = window.Saves.getComposed().length;
      res.items = body.querySelectorAll('.compose-item').length;
      res.btns = body.querySelectorAll('.compose-btn').length;
      res.composedRows = Array.from(body.querySelectorAll('.compose-item')).filter((d) => /已合成/.test(d.textContent || '')).length;
      res.allDoneText = /条配方已全部合成/.test(body.textContent || '');
      const composeTop = anchor('✦ 关键词合成台');
      const nextTop = anchor('已合成概念') ?? anchor('记忆片段（循环保留）') ?? anchor('✦ 已发现关键词');
      res.composeTop = composeTop;
      res.nextTop = nextTop;
      res.composeSegHeight = (composeTop != null && nextTop != null) ? nextTop - composeTop : null;
      res.sh = body.scrollHeight;
      res.overX = Math.max(0, Math.round(body.scrollWidth - body.clientWidth));
      // 已合成概念段是否完整（信息没丢）
      res.doneHeader = (body.querySelector('.compose-done-body') ? 'has-body' : 'no-body');
      res.doneCards = body.querySelectorAll('[data-composed]').length;
      return res;
    }, [scale, sc.unlockAll, sc.composeN]);
    r.scene = sc.name;
    r.viewport = `${w}x${h}@${scale}`;
    r.pageErrors = errs;
    rows.push(r);
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(JSON.stringify(rows, null, 1));
const fails = [];
rows.forEach((r) => {
  const t = `${r.viewport} ${r.scene}`;
  const expectItems = Math.max(0, r.totalRecipes - r.composed);
  if (r.composedRows > 0) fails.push(`${t}: 合成台仍有 ${r.composedRows} 条「已合成」死行`);
  // 可合成条数 <= 未合成条数（缺料的不在 .compose-item 里）
  if (r.items > expectItems) fails.push(`${t}: 列表 ${r.items} 条 > 未合成 ${expectItems} 条`);
  if (r.items !== r.btns) fails.push(`${t}: 每条列表项都该有「合成」按钮（item ${r.items} / btn ${r.btns}）`);
  /* 阈值分场景：快合满（≥total-1）时合成台应基本为空（<900，实测 239/88）；
     3/11 这种「集齐 11 个词但只合了 3 条」是 8 条真实待合配方，属于内容而非冗余，
     只要求不再出现死行、段高不超过改前（1600）。 */
  const nearDone = r.composed >= r.totalRecipes - 1;
  if (r.composeSegHeight != null && nearDone && r.composeSegHeight > 900) fails.push(`${t}: 快合满时合成台段 ${r.composeSegHeight}px 仍过高`);
  if (r.composeSegHeight != null && !nearDone && r.composeSegHeight > 1600) fails.push(`${t}: 未合满时合成台段 ${r.composeSegHeight}px 过高`);
  const done = r.totalRecipes === r.composed;
  if (done && !r.allDoneText) fails.push(`${t}: 全部合成后应提示「N 条配方已全部合成」`);
  if (done && r.items !== 0) fails.push(`${t}: 全部合成后列表应为空，实测 ${r.items}`);
  if (r.doneCards !== r.composed) fails.push(`${t}: 「已合成概念」应有 ${r.composed} 张卡，实测 ${r.doneCards}`);
  if (r.overX > 0) fails.push(`${t}: 横向溢出 ${r.overX}px`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${t}: pageErrors ${r.pageErrors.join(' | ')}`);
});
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('合成台只列未合成配方：3 场景 × 2 档全过');
