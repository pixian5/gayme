/* 关键文案「放不放得下」普查（v3.5.422 起）
   背景：320×480@130% 是玩家最常用档，这一档曾连出两个真实缺陷，且 docOverflowX 都检测不出来：
   - v3.5.421：「收集进度」计数折成「… · 记忆」+「0 段」，标签与数值分处两行
   - v3.5.422：来源说明 4 行 137px，把「✦ 关键词合成台」标题压到面板底边（top 391 / 底 412）
   判据（关键词面板，零关键词新档）：
   ① 三个计数片段必须同一行（top 相同）；
   ② 来源说明 ≤3 行；
   ③ 「关键词合成台」标题必须整行落在面板视口内（top < body.bottom）。
   用法：node tools/qa-copy-fit.mjs [端口]（默认 42099）
   退出码：0 全通过；1 任一判据失守。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const PORT = process.argv[2] || "42099";
const BASE = `http://127.0.0.1:${PORT}/`;
const CASES = [{ w: 320, h: 480, scale: 1.3 }, { w: 390, h: 844, scale: 1.3 }];

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
const rows = [];
let bad = 0;
for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
  await p.evaluate((s) => localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: s })), c.scale);
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
  await p.evaluate(() => document.querySelector('[data-action="new"]')?.click());
  await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await p.waitForTimeout(220);
  await p.evaluate(() => document.querySelector('[data-menu="keywords"]')?.click());
  await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const segs = Array.from(document.querySelectorAll("#overlay .cg-progress span span"));
    const segTops = segs.map((el) => Math.round(el.getBoundingClientRect().top));
    const sameLine = segTops.length === 3 && new Set(segTops).size === 1;
    const hint = document.querySelector(".kw-empty-hint");
    const hl = hint ? parseFloat(getComputedStyle(hint).lineHeight) : 0;
    const hh = hint ? hint.getBoundingClientRect().height : 0;
    const lines = hl ? Math.round((hh - 24) / hl) : -1;
    const body = document.querySelector("#overlay .overlay-body");
    const bb = body.getBoundingClientRect();
    const title = Array.from(document.querySelectorAll("#overlay div"))
      .find((x) => /关键词合成台/.test(x.textContent || "") && (x.textContent || "").length < 12);
    const tb = title?.getBoundingClientRect();
    return {
      segCount: segs.length, segTops, sameLine,
      hintTextLen: hint ? [...(hint.textContent || "").trim()].length : -1,
      hintLines: lines, hintH: Math.round(hh),
      bodyTop: Math.round(bb.top), bodyBot: Math.round(bb.bottom),
      composeTitleTop: tb ? Math.round(tb.top) : null,
      composeTitleInView: !!(tb && tb.top >= bb.top - 1 && tb.top < bb.bottom),
      overX: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const ok = r.sameLine && r.hintLines >= 1 && r.hintLines <= 3 && r.composeTitleInView && r.overX <= 1;
  if (!ok) bad++;
  rows.push(`${c.w}x${c.h}@${c.scale * 100}% 计数同行=${r.sameLine} 说明${r.hintTextLen}字/${r.hintLines}行 合成台标题top=${r.composeTitleTop}(面板${r.bodyTop}-${r.bodyBot}) 在视口=${r.composeTitleInView} 横溢出=${r.overX} ${ok ? "OK" : "FAIL"}`);
  await ctx.close();
}
await browser.close();
rows.forEach((x) => console.log(x));
console.log(`关键文案放得下普查：${rows.filter((x) => x.endsWith("OK")).length} 通过 / ${bad} 失败`);
process.exit(bad ? 1 : 0);
