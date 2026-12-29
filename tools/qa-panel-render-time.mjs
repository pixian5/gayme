/* 面板首开渲染耗时量化（只读探针）：找卡顿点
   用法：node tools/qa-panel-render-time.mjs
   场景：满收集（11 词 / 10 合成 / 8 记忆 / 全剧情已读）下逐个打开面板，量「点击 → 内容可用」耗时。
   同时量 4× CPU 降速，因为低端机才是卡顿的真实发生地。 */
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

const PANELS = [
  ['keywords', '关键词（满收集）'],
  ['gallery', '结局图鉴（全解锁）'],
  ['cg', 'CG 图鉴（全解锁）'],
  ['flowchart', '流程图（全剧情）'],
  ['stats', '数据统计'],
  ['about', '关于'],
  ['load', '读档（9 槽满）'],
];

const browser = await chromium.launch(chromiumLaunchOptions());
const rows = [];
for (const throttle of [1, 4]) {
  for (const [type, label] of PANELS) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
    // 满收集注入
    await page.evaluate(() => {
      Object.keys(window.KEYWORDS || {}).forEach((k) => window.Saves.unlockKeyword(k));
      (window.COMPOSE_RECIPES || []).forEach((r) => window.Saves.composeKeyword(r.a, r.b, r.result));
      for (let i = 0; i < 8; i += 1) window.Saves.saveMemory(`m_${i}`, `第${i + 1}段记忆的内容，模拟一段真实长度。`, `记忆标题${i + 1}`);
      for (let s = 0; s < 9; s += 1) {
        const d = window.Saves.empty ? {} : { name: `槽${s + 1}`, timestamp: Date.now() - s * 1000, dialogPreview: '这是一句用于测试的对白预览，长度接近真实。' };
        if (window.Saves.writeSlot) window.Saves.writeSlot(s, d);
      }
    });
    if (throttle > 1) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    }
    const r = await page.evaluate(async ([t]) => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      // 预热一次再量（首次含懒加载脚本），量第二次
      window.__game.openOverlay(t);
      await wait(600);
      window.__game.closeOverlay ? window.__game.closeOverlay() : document.querySelector('#overlay-close')?.click();
      await wait(400);
      const t0 = performance.now();
      window.__game.openOverlay(t);
      // 用 rAF 两帧近似「内容已布局」
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const tLayout = performance.now() - t0;
      const body = document.getElementById('overlay-body');
      return { openMs: Math.round(tLayout * 100) / 100, nodes: body ? body.querySelectorAll('*').length : -1, sh: body ? body.scrollHeight : -1 };
    }, [type]);
    r.panel = label; r.type = type; r.cpu = throttle + 'x';
    rows.push(r);
    await ctx.close();
  }
}
await browser.close(); server.close();
console.log(JSON.stringify(rows, null, 1));
