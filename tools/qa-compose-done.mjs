// v3.5.426 验收探针：「已合成概念」区默认折叠。
// 用法：node tools/qa-compose-done.mjs
// 断言：①默认收起但头部写明条数与最新名；②点开有全部卡、点收起恢复；③合成成功后自动展开且新卡在视野内。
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
  await page.waitForFunction(() => window.__game && window.__game.openOverlay, null, { timeout: 30000 });
  const r = await page.evaluate(async ([scaleArg]) => {
    document.documentElement.style.setProperty('--ui-scale', String(scaleArg));
    const out = {};
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    // 预置合成产物：留最后一条配方不合成，用它验证「合成成功后自动展开」
    const recipes = window.COMPOSE_RECIPES || [];
    const keepOpen = recipes[recipes.length - 1];
    recipes.filter((r) => r !== keepOpen).forEach((r) => window.Saves.composeKeyword(r.a, r.b, r.result));
    out.composedCount = window.Saves.getComposed().length;
    const lastOne = recipes.filter((r) => r !== keepOpen).slice(-1)[0];
    out.expectLatest = lastOne ? lastOne.resultName : null;
    out.keepOpenA = keepOpen.a; out.keepOpenB = keepOpen.b; out.keepOpenResult = keepOpen.result;
    window.__game.openOverlay('keywords');
    await wait(320);
    const body = document.getElementById('overlay-body');
    const toggle = body.querySelector('.compose-done-toggle');
    const pane = body.querySelector('.compose-done-body');
    out.toggleExists = !!toggle;
    out.headerText = toggle ? toggle.textContent.replace(/\s+/g, ' ').trim() : '';
    out.ariaCollapsed = toggle ? toggle.getAttribute('aria-expanded') : null;
    out.bodyHiddenDefault = pane ? pane.hidden : null;
    out.foldScrollHeight = body.scrollHeight;
    out.foldCardsVisible = Array.from(body.querySelectorAll('[data-composed]')).filter((c) => c.getBoundingClientRect().height > 0).length;
    // 「已发现关键词」标题距面板顶的可滚动距离（越小越早看到自己的词）
    const kwHead = Array.from(body.querySelectorAll('div')).find((d) => /^✦ 已发现关键词$/.test((d.textContent || '').trim()) && d.children.length === 0);
    out.foldKeywordsGap = kwHead ? Math.round(kwHead.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : null;
    // 点开
    toggle.click();
    await wait(200);
    out.ariaExpanded = toggle.getAttribute('aria-expanded');
    out.bodyHiddenAfterOpen = pane.hidden;
    out.openCards = Array.from(body.querySelectorAll('[data-composed]')).filter((c) => c.getBoundingClientRect().height > 0).length;
    out.openScrollHeight = body.scrollHeight;
    out.openOverX = Math.max(0, Math.round(body.scrollWidth - body.clientWidth));
    const kwHead2 = Array.from(body.querySelectorAll('div')).find((d) => /^✦ 已发现关键词$/.test((d.textContent || '').trim()) && d.children.length === 0);
    out.openKeywordsGap = kwHead2 ? Math.round(kwHead2.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : null;
    // 收起
    toggle.click();
    await wait(150);
    out.bodyHiddenAfterClose = pane.hidden;

    // 合成成功后自动展开：注入一对新原料（樱花祭 + 学姐 → 樱花的旧约）
    window.Saves.unlockKeyword(keepOpen.a);
    window.Saves.unlockKeyword(keepOpen.b);
    window.__game.openOverlay('keywords');
    await wait(300);
    const body2 = document.getElementById('overlay-body');
    const pane2 = body2.querySelector('.compose-done-body');
    const toggle2 = body2.querySelector('.compose-done-toggle');
    out.beforeComposeHidden = pane2 ? pane2.hidden : null;
    const targetBtn = Array.from(body2.querySelectorAll('.compose-btn')).find((b) => b.dataset.result === keepOpen.result);
    out.composeBtnFound = !!targetBtn;
    if (targetBtn) {
      targetBtn.click();
      await wait(700);
      const body3 = document.getElementById('overlay-body');
      const pane3 = body3.querySelector('.compose-done-body');
      const toggle3 = body3.querySelector('.compose-done-toggle');
      out.afterComposeHidden = pane3 ? pane3.hidden : null;
      out.afterComposeAria = toggle3 ? toggle3.getAttribute('aria-expanded') : null;
      const fresh = body3.querySelector(`[data-composed="${keepOpen.result}"]`);
      if (fresh) {
        const b = fresh.getBoundingClientRect();
        const panelRect = body3.getBoundingClientRect();
        out.freshVisible = b.height > 0;
        out.freshInPanelView = b.top >= panelRect.top - 2 && b.bottom <= panelRect.bottom + 2;
        out.freshTop = Math.round(b.top);
        out.panelTop = Math.round(panelRect.top);
        out.panelBottom = Math.round(panelRect.bottom);
      } else out.freshVisible = false;
    }
    return out;
  }, [scale]);
  r.viewport = `${w}x${h}@${scale}`;
  r.pageErrors = errs;
  results.push(r);
  await ctx.close();
}
await browser.close();
server.close();
console.log(JSON.stringify(results, null, 2));
const fails = [];
results.forEach((r) => {
  const t = r.viewport;
  if (!r.toggleExists) fails.push(`${t}: 缺折叠头`);
  if (!new RegExp(`已合成概念 ${r.composedCount} 条`).test(r.headerText || '')) fails.push(`${t}: 头部未写条数（${r.headerText}）`);
  if (!r.headerText || !r.headerText.includes(`最新「${r.expectLatest}」`)) fails.push(`${t}: 头部未写最新一件（期望 ${r.expectLatest}，实得 ${r.headerText}）`);
  if (r.ariaCollapsed !== 'false') fails.push(`${t}: 默认 aria-expanded 应为 false`);
  if (r.bodyHiddenDefault !== true) fails.push(`${t}: 默认应收起`);
  if (r.foldCardsVisible !== 0) fails.push(`${t}: 收起时仍有 ${r.foldCardsVisible} 张卡可见`);
  if (r.ariaExpanded !== 'true' || r.bodyHiddenAfterOpen !== false) fails.push(`${t}: 点开未生效`);
  if (r.openCards !== r.composedCount) fails.push(`${t}: 点开后应见 ${r.composedCount} 张卡，实测 ${r.openCards}`);
  if (!(r.foldKeywordsGap != null && r.openKeywordsGap != null && r.foldKeywordsGap < r.openKeywordsGap - 100)) fails.push(`${t}: 收起未把自己词提前（收起 ${r.foldKeywordsGap} / 展开 ${r.openKeywordsGap}）`);
  if (!(r.openScrollHeight > r.foldScrollHeight)) fails.push(`${t}: 点开后内容未增高（折叠没起作用？）`);
  if (r.openOverX > 0) fails.push(`${t}: 点开后横向溢出 ${r.openOverX}px`);
  if (r.bodyHiddenAfterClose !== true) fails.push(`${t}: 再点未收起`);
  if (r.composeBtnFound === false) fails.push(`${t}: 未找到可合成的配方按钮（注入失败？）`);
  if (r.afterComposeHidden !== false) fails.push(`${t}: 合成后未自动展开`);
  if (r.freshVisible === false) fails.push(`${t}: 合成后新卡不可见`);
  if (r.freshInPanelView === false) fails.push(`${t}: 合成后新卡未进入面板视野（top ${r.freshTop} / 面板 ${r.panelTop}-${r.panelBottom}）`);
  if (r.pageErrors && r.pageErrors.length) fails.push(`${t}: pageErrors ${r.pageErrors.join(' | ')}`);
});
if (fails.length) { console.log('FAIL ' + fails.length + ' 项'); fails.forEach((f) => console.log('  ↳ ' + f)); process.exitCode = 1; }
else console.log('已合成概念折叠：两档全过（默认收起/头部信息完整/点开点收/合成后自动展开且新卡可见）');
