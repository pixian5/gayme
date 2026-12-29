/* 面板内「单行文本被裁」普查（v3.5.424 起）
   背景：v3.5.424 修的关键词「收集进度」计数溢出，文档级 docOverflowX 完全看不见 ——
   溢出发生在卡片内部，被父级裁剪吸收。只量「元素自身」才看得见：scrollWidth > clientWidth。
   这里把九类面板整体扫一遍，找出：
     ① 自身横向溢出（scrollWidth - clientWidth > 1，且不是可滚动容器）；
     ② 右端越出面板内容框（rect.right > 可滚祖先的内容右界 + 1）。
   用法：node tools/qa-inner-overflow.mjs [端口] [--self-test]
        --self-test：先往面板里注入一个「故意超宽的单行块」，确认这套量具抓得住溢出再扫真面板。
        量具自己抓不出问题的话，「0 个面板有问题」只是不可信的绿。
   退出码：0 无问题；1 有问题（打印明细）；自检失败也是 1。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const SELF_TEST = process.argv.includes("--self-test");
const PORT = process.argv.slice(2).find((a) => /^\d+$/.test(a)) || "42099";
const BASE = `http://127.0.0.1:${PORT}/`;
const CASES = [{ w: 320, h: 480, s: 1.3 }, { w: 390, h: 844, s: 1.3 }, { w: 320, h: 480, s: 0.9 }, { w: 1280, h: 800, s: 1.3 }];
const PANELS = ["keywords", "gallery", "cg", "flowchart", "stats", "inbox", "moments", "config", "save"];

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
let rows = [];
let bad = 0;
for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, isMobile: c.w < 500, hasTouch: c.w < 500 });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.clear());
  await p.evaluate((s) => localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: s })), c.s);
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
  await p.evaluate(() => window.__game.newGame());
  await p.waitForTimeout(1100);
  await p.click("#tutorial-layer .tutorial-ok").catch(() => {});
  await p.waitForTimeout(220);
  await p.click(".gh-modal button").catch(() => {});
  /* 空存档只会看到空态，溢出常出现在「有内容」的布局里（长标题、多段数值、多张卡）。
     这里注入一份「进度丰富」的存档：关键词/CG 全解锁、结局前四个、朋友圈全开。 */
  await p.evaluate(() => {
    const S = window.Saves || {};
    try { Object.keys(window.KEYWORDS || {}).forEach((k) => S.unlockKeyword?.(k)); } catch (_) {}
    try { Object.keys(window.CG || {}).forEach((k) => S.unlockCG?.(k)); } catch (_) {}
    try { (window.ENDINGS || []).slice(0, 4).forEach((e) => S.unlockEnding?.(e.id)); } catch (_) {}
    try { (window.MOMENTS || []).forEach((m) => S.addMoment?.(m.id)); } catch (_) {}
  });
  await p.waitForTimeout(240);
  const found = [];
  if (SELF_TEST) {
    /* 量具自检：注入一个 600px 宽的 nowrap 块（远宽于任何面板），必须在扫描结果里被报出来。 */
    await p.evaluate((x) => window.__game.openOverlay(x), "stats");
    await p.waitForTimeout(320);
    await p.evaluate(() => {
      const body = document.querySelector("#overlay .overlay-body");
      const probe = document.createElement("div");
      probe.id = "__overflow_probe";
      /* 宽度按面板实际内容宽动态算（+300px），否则宽屏档注入 600px 根本不算越界 —— 自检会假失败 */
      const bb = body.getBoundingClientRect();
      const cs = getComputedStyle(body);
      const contentW = bb.width - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
      probe.style.cssText = `width:${Math.round(contentW + 300)}px;white-space:nowrap;font-size:16px;`;
      probe.textContent = "自检探针：这一行故意做得比面板宽得多，用来确认量具抓得住溢出";
      body.appendChild(probe);
    });
    await p.waitForTimeout(160);
    const probeHit = await p.evaluate(() => {
      const body = document.querySelector("#overlay .overlay-body");
      const probe = document.getElementById("__overflow_probe");
      const bb = body.getBoundingClientRect();
      const cs = getComputedStyle(body);
      const contentRight = bb.right - parseFloat(cs.paddingRight || 0);
      return Math.round(probe.getBoundingClientRect().right - contentRight);
    });
    await p.evaluate(() => document.getElementById("__overflow_probe")?.remove());
    await p.evaluate(() => window.__game.closeOverlay());
    await p.waitForTimeout(200);
    if (probeHit <= 1) {
      console.log(`量具自检失败：注入的超宽块右端只越界 ${probeHit}px，扫描却看不到它 —— 普查结果不可信`);
      await ctx.close();
      await browser.close();
      process.exit(1);
    }
    console.log(`量具自检通过：注入块右端越界 ${probeHit}px，能被检出`);
  }
  for (const t of PANELS) {
    await p.evaluate((x) => window.__game.openOverlay(x), t);
    await p.waitForTimeout(360);
    const r = await p.evaluate(() => {
      const overlay = document.getElementById("overlay");
      const body = overlay?.querySelector(".overlay-body");
      if (!body) return [];
      const bb = body.getBoundingClientRect();
      const cs = getComputedStyle(body);
      const contentRight = bb.right - parseFloat(cs.paddingRight || 0);
      const out = [];
      const nodes = body.querySelectorAll("*");
      for (const el of nodes) {
        if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
        const tag = el.tagName.toLowerCase();
        if (tag === "svg" || tag === "img" || tag === "input" || tag === "textarea") continue;
        const st = getComputedStyle(el);
        const scrollable = /(auto|scroll)/.test(st.overflowX) || /(auto|scroll)/.test(st.overflow);
        const selfOver = !scrollable && el.scrollWidth - el.clientWidth > 1 && el.clientWidth > 0;
        const rect = el.getBoundingClientRect();
        const outRight = Math.round(rect.right - contentRight);
        // 只报「有文字、且确实越界/被裁」的元素，噪声小
        const text = (el.textContent || "").trim();
        if (!text || text.length < 2) continue;
        if (selfOver || outRight > 1) {
          out.push({
            cls: (el.className || tag).toString().slice(0, 40),
            text: text.slice(0, 26),
            overSelf: selfOver ? el.scrollWidth - el.clientWidth : 0,
            outRight: outRight > 1 ? outRight : 0,
          });
        }
      }
      return out.slice(0, 12);
    });
    if (r.length) found.push({ panel: t, items: r });
    await p.evaluate(() => window.__game.closeOverlay());
    await p.waitForTimeout(200);
  }
  const line = `${c.w}x${c.h}@${Math.round(c.s * 100)}% 问题面板 ${found.length} 个`;
  rows.push(line + (found.length ? "\n" + JSON.stringify(found, null, 1) : " OK"));
  bad += found.length;
  await ctx.close();
}
await browser.close();
rows.forEach((x) => console.log(x));
console.log(`面板内溢出普查：${bad} 个面板有问题`);
process.exit(bad ? 1 : 0);
