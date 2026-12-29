// 面板信息密度量化（只读探针，不改产品代码）
// 目的：在动手给「记忆片段」「已发现关键词」加折叠之前，先量清楚每段在当前真实状态下占多少高度、
// 把后面的东西压到第几屏。收益不足就不改 —— 避免又一轮「面板短了但要看的东西还在第 4 屏」。
// 用法：node tools/qa-panel-density.mjs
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
  { name: '新玩家（0 词 / 0 合成 / 0 记忆）', kw: 0, compose: 0, mem: 0 },
  { name: '中期（5 词 / 3 合成 / 4 记忆）', kw: 5, compose: 3, mem: 4 },
  { name: '中后期（8 词 / 6 合成 / 5 记忆）', kw: 8, compose: 6, mem: 5 },
  { name: '满收集（11 词 / 10 合成 / 8 记忆）', kw: 11, compose: 10, mem: 8 },
];

const browser = await chromium.launch(chromiumLaunchOptions());
const rows = [];
for (const sc of SCENES) {
  for (const [w, h, scale] of [[320, 480, 1.3], [390, 844, 1.0]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
    await page.evaluate(([kwN, compN, memN, scaleArg]) => {
      document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
      const kws = Object.keys(window.KEYWORDS || {}).slice(0, kwN);
      kws.forEach((k) => window.Saves.unlockKeyword(k));
      (window.COMPOSE_RECIPES || []).slice(0, compN).forEach((r) => window.Saves.composeKeyword(r.a, r.b, r.result));
      for (let i = 0; i < memN; i += 1) {
        window.Saves.saveMemory(`m_${i}`, `第${i + 1}段记忆的内容，用来模拟一段真实的图鉴文本长度，避免量出来偏小。`, `记忆标题${i + 1}`);
      }
    }, [sc.kw, sc.compose, sc.mem, scale]);
    const r = await page.evaluate(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.openOverlay('keywords');
      await wait(420);
      const body = document.getElementById('overlay-body');
      const top = () => body.getBoundingClientRect().top + body.scrollTop;
      /* v3.5.430：段标题现在可能挂在 button（折叠头）里，也可能在 div；统一用「最内层含该文本、
         且自身高度 < 220px」的元素当锚点，避免把整段容器算进去。 */
      const find = (label) => {
        const all = Array.from(body.querySelectorAll('div, button, span'));
        const hits = all.filter((d) => (d.textContent || '').trim().includes(label));
        const inner = hits.filter((d) => !Array.from(d.children).some((c) => (c.textContent || '').trim().includes(label)));
        const hit = inner.find((d) => d.getBoundingClientRect().height > 0 && d.getBoundingClientRect().height < 220) || inner[0];
        return hit ? Math.round(hit.getBoundingClientRect().top - top()) : null;
      };
      const out = {
        scrollHeight: body.scrollHeight,
        clientHeight: body.clientHeight,
        viewportInPanel: body.getBoundingClientRect().height,
      };
      out.progress = find('✦ 收集进度');
      out.composeTitle = find('✦ 关键词合成台');
      out.doneToggle = find('已合成概念');
      out.memTitle = find('记忆片段（循环保留）');
      out.kwTitle = find('✦ 已发现关键词');
      out.lackToggle = find('尚缺材料');
      // 未解锁关键词卡数量（对信息密度判断很关键：新玩家会看到一堆「？？？？」）
      out.lockedKwCards = Array.from(body.querySelectorAll('.gallery-card.locked')).length;
      out.unlockedKwCards = Array.from(body.querySelectorAll('.gallery-card.unlocked')).length;
      // 记忆段高度：从标题到下个标题（关键词段）之间
      const memH = (out.kwTitle != null && out.memTitle != null) ? out.kwTitle - out.memTitle : null;
      out.memSegHeight = memH;
      out.segHeights = {
        composeToDone: (out.doneToggle != null && out.composeTitle != null) ? out.doneToggle - out.composeTitle : null,
        doneToMem: (out.memTitle != null && out.doneToggle != null) ? out.memTitle - out.doneToggle : null,
        memToKw: (out.kwTitle != null && out.memTitle != null) ? out.kwTitle - out.memTitle : null,
        kwToEnd: (out.kwTitle != null) ? out.scrollHeight - out.kwTitle : null,
        titleToKw: (out.kwTitle != null) ? out.kwTitle : null,
      };
      return out;
    });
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
const bad = rows.filter((x) => x.pageErrors.length);
if (bad.length) { console.log('PAGEERROR: ' + JSON.stringify(bad)); process.exitCode = 1; }
