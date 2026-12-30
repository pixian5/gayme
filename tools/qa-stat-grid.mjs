/* 统计面板排版探针（v3.5.439）
   ==================================================================
   修的问题：320×480 档下 `.stat-grid` 只能排 1 列（内容区 251px < minmax 的 280px 下限），
   八张统计卡各占一行、正文高 604px 而视口只有 308px —— 首屏 3 张，「累计时长」要滚 2 屏。
   根因是卡片样式写在 panels.js 的内联 style 里，媒体查询改不动（内联样式优先级高于普通选择器），
   所以「窄屏多列」这个 v3.5.305 就写在注释里的意图，在 320 档从来没生效过。

   第二处（v3.5.440）：横屏矮屏 844×390 是 2 列 4 行、卡高 66、正文 324px 而可视只有 207px ——
   首屏 4 张、要滚 1.57 屏。改 3 列紧凑后 3 行 × 46 + 2 × 8 = 154px，八张一屏看完。
   （媒体查询 `min-width:700px and max-height:480px`，与 320 档的 `max-width:360px` 互斥。）

   本探针覆盖：
     ① 横向溢出：正文区不许出现横向滚动（卡片换行/挤压导致 scrollWidth > clientWidth）
     ② 文字完整性：每张卡的标签/数值不许出框、不许被截断（scrollWidth > clientWidth）
     ③ 纵向溢出：卡片自身不许 overflow
     ④ 首屏完整卡数：320×480@100% 必须 8/8（一屏看完），其余档位不得低于既有基线
   用法：node tools/qa-stat-grid.mjs      退出码 0 = 全绿
*/
import { chromium } from "playwright-core";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const URL_BASE = (process.argv.find((a) => a.startsWith("--url="))?.slice(6) || "http://127.0.0.1:41799").replace(/\/$/, "");
/* 每档期望的首屏完整卡数（100% 缩放）。320 档是本次修复的核心：8 张一屏看完 */
const CASES = [
  { w: 320, h: 480, scale: 1, expectFull: 8, expectNoScroll: true },
  { w: 320, h: 480, scale: 1.3, expectFull: 6 },
  { w: 390, h: 844, scale: 1, expectFull: 8 },
  { w: 844, h: 390, scale: 1, expectFull: 8, expectNoScroll: true },
  { w: 844, h: 390, scale: 1.3, expectFull: 8 },
  { w: 1280, h: 800, scale: 1, expectFull: 8 },
];
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log(`  ok   ${msg}`); } else { fail++; console.log(`  FAIL ${msg}`); } };

const browser = await chromium.launch(chromiumLaunchOptions());
for (const c of CASES) {
  const tag = `${c.w}×${c.h}@${Math.round(c.scale * 100)}%`;
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, hasTouch: true, isMobile: c.w < 800 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(`${URL_BASE}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game?.openOverlay && window.Saves, null, { timeout: 30000 });
  const r = await page.evaluate(async (sc) => {
    document.documentElement.style.setProperty("--ui-scale", String(sc));
    window.__game.newGame();
    await new Promise((done) => setTimeout(done, 650));
    window.__game.openOverlay("stats");
    await new Promise((done) => setTimeout(done, 280));
    const body = document.querySelector("#overlay-body");
    const cards = Array.from(body.querySelectorAll(".stat-card"));
    const br = body.getBoundingClientRect();
    const full = cards.filter((el) => {
      const q = el.getBoundingClientRect();
      return q.top >= br.top - 1 && q.bottom <= br.bottom + 1;
    }).length;
    const out = { n: cards.length, full, viewH: Math.round(br.height), scrollH: body.scrollHeight,
      overflowX: body.scrollWidth - body.clientWidth, bad: [] };
    cards.forEach((el, i) => {
      const cr = el.getBoundingClientRect();
      if (el.scrollHeight > el.clientHeight + 1) out.bad.push(`卡${i} 纵向溢出`);
      el.querySelectorAll(".stat-label,.stat-value").forEach((t) => {
        const tr = t.getBoundingClientRect();
        if (tr.left < cr.left - 1 || tr.right > cr.right + 1) out.bad.push(`卡${i} 出框：${t.textContent}`);
        if (t.scrollWidth > t.clientWidth + 1) out.bad.push(`卡${i} 截断：${t.textContent}`);
      });
    });
    return out;
  }, c.scale);
  ok(errs.length === 0, `${tag} 无页面异常${errs.length ? "：" + errs[0] : ""}`);
  ok(r.n === 8, `${tag} 八张卡齐全（实测 ${r.n}）`);
  ok(r.overflowX <= 0, `${tag} 无横向溢出（${r.overflowX}px）`);
  ok(r.bad.length === 0, `${tag} 卡片文字无出框/截断${r.bad.length ? "：" + r.bad.slice(0, 3).join("；") : ""}`);
  ok(r.full >= c.expectFull, `${tag} 首屏完整卡 ${r.full} ≥ ${c.expectFull}（正文 ${r.viewH}px）`);
  if (c.expectNoScroll) ok(r.scrollH <= r.viewH + 1, `${tag} 一屏看完无滚动（正文 ${r.scrollH}px / 视口 ${r.viewH}px）`);
  await ctx.close();
}
await browser.close();
console.log(`\n统计面板排版：通过 ${pass} / ${pass + fail}`);
if (fail) { console.log(`失败 ${fail} 项`); process.exit(1); }
