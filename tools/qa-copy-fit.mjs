/* 关键文案「放不放得下」普查（v3.5.422 起）
   背景：320×480@130% 是玩家最常用档，这一档曾连出两个真实缺陷，且 docOverflowX 都检测不出来：
   - v3.5.421：「收集进度」计数折成「… · 记忆」+「0 段」，标签与数值分处两行
   - v3.5.422：来源说明 4 行 137px，把「✦ 关键词合成台」标题压到面板底边（top 391 / 底 412）
   判据（关键词面板，零关键词新档）：
   ① 三个计数片段各自完整（含数字）、折行只发生在「·」处，且右端不超出计数容器内容框
      （v3.5.424：原「同一行」判据会把「挤成一行 + 右边被切」判成通过）；
   ② 来源说明 ≤3 行；
   ③ 「关键词合成台」标题必须整行落在面板视口内（top < body.bottom）。
   用法：node tools/qa-copy-fit.mjs [端口]（默认 42099）
   退出码：0 全通过；1 任一判据失守。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const PORT = process.argv[2] || "42099";
const BASE = `http://127.0.0.1:${PORT}/`;
/* v3.5.424：字号档的真实范围是 0.9–1.3（js/saves.js 里 fontScale 的 min/max，设置滑杆 step 0.05），
   1.5 并不存在，不必为它设计判据。这里把两端都覆盖：最小档 0.9（压缩档）与最大档 1.3（放大档）。 */
const CASES = [
  { w: 320, h: 480, scale: 1.3 }, { w: 390, h: 844, scale: 1.3 },
  { w: 320, h: 480, scale: 0.9 }, { w: 390, h: 844, scale: 0.9 },
  { w: 320, h: 480, scale: 1.15 }, { w: 1280, h: 800, scale: 1.3 },
];

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
const rows = [];
let bad = 0;
for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.clear());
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
    /* v3.5.424：三段「同一行」不是可靠判据 —— 三段 nowrap 且彼此无断行机会时，同一行恰恰是溢出的样子
       （320×480@130% 整串 253px 塞进 229px，右端压到卡片边 24px）。改判：每段完整（含数字）、
       段与段只在「·」处折行、且所有段右端都不超出计数容器的内容框。 */
    const holder = document.querySelector("#overlay .cg-progress span[style*='text-align:right']");
    const hcs = holder ? getComputedStyle(holder) : null;
    const hb = holder ? holder.getBoundingClientRect() : null;
    const hPadR = hcs ? parseFloat(hcs.paddingRight) : 0;
    const contentRight = hb ? hb.right - hPadR : 0;
    const segRects = segs.map((el) => el.getBoundingClientRect());
    const maxRight = segRects.length ? Math.max(...segRects.map((b) => b.right)) : 0;
    const segOverflowRight = Math.round(maxRight - contentRight);
    const segComplete = segs.length > 0 && segs.every((el) => /\d/.test(el.textContent || ""));
    const holderFits = holder ? holder.scrollWidth <= holder.clientWidth + 1 : false;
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
      segOverflowRight, segComplete, holderFits,
    };
  });
  const ok = r.segCount === 3 && r.segComplete && r.segOverflowRight <= 1 && r.holderFits
    && r.hintLines >= 1 && r.hintLines <= 3 && r.composeTitleInView && r.overX <= 1;
  if (!ok) bad++;
  rows.push(`${c.w}x${c.h}@${Math.round(c.scale * 100)}% 计数${r.sameLine ? "单行" : "折" + new Set(r.segTops).size + "行"} 段完整=${r.segComplete} 段右溢出=${r.segOverflowRight} 容器溢出=${r.holderFits ? 0 : 1} 说明${r.hintTextLen}字/${r.hintLines}行 合成台标题top=${r.composeTitleTop}(面板${r.bodyTop}-${r.bodyBot}) 在视口=${r.composeTitleInView} 横溢出=${r.overX} ${ok ? "OK" : "FAIL"}`);
  await ctx.close();
}
await browser.close();
rows.forEach((x) => console.log(x));
console.log(`关键文案放得下普查：${rows.filter((x) => x.endsWith("OK")).length} 通过 / ${bad} 失败`);
process.exit(bad ? 1 : 0);
