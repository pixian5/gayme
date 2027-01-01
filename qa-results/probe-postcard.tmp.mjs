import { chromium } from "playwright";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";
const W = Number(process.env.PW || 320), H = Number(process.env.PH || 480);
const b = await chromium.launch({ ...chromiumLaunchOptions(), executablePath: findChromiumPath() });
const pg = await b.newPage({ viewport: { width: W, height: H } });
const errs = [];
pg.on("pageerror", (e) => errs.push(String(e)));
await pg.goto("http://127.0.0.1:41799/", { waitUntil: "load" });
await pg.waitForTimeout(1200);
await pg.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
await pg.waitForTimeout(1200);
await pg.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await pg.waitForTimeout(400);
await pg.evaluate(() => { try { window.__game.gotoNode("afterword_postcard"); } catch {} });
let live = false;
for (let i = 0; i < 40 && !live; i++) { await pg.waitForTimeout(250); live = await pg.evaluate(() => !!document.querySelector(".postcard-layer.game-layer")); }
console.log("live=", live);
if (await pg.$(".gh-modal")) { await pg.click(".gh-modal .gh-toggle"); await pg.waitForTimeout(800); console.log("ghModal dismissed"); }
else console.log("no gh-modal");
// 初始态溢出检查
const probe = async (tag) => {
  const r = await pg.evaluate(() => {
    const layer = document.querySelector(".postcard-layer.game-layer");
    if (!layer) return { noLayer: true };
    const vw = innerWidth, vh = innerHeight;
    const lr = layer.getBoundingClientRect();
    const bad = [];
    layer.querySelectorAll("*").forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      if (r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1) {
        // 滚动容器内部的元素不算溢出
        let p = el.parentElement, inScroll = false;
        while (p && p !== layer) { const pcs = getComputedStyle(p); if (/(auto|scroll)/.test(pcs.overflowY + pcs.overflowX)) { inScroll = true; break; } p = p.parentElement; }
        if (!inScroll) bad.push(`${el.tagName}.${el.className}`.slice(0, 50) + ` rect=${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === "visible" && el.children.length === 0 && (el.textContent || "").trim()) {
        bad.push(`横溢 ${el.tagName}.${el.className}`.slice(0, 60) + ` sw=${el.scrollWidth} cw=${el.clientWidth} 「${(el.textContent || "").trim().slice(0, 16)}」`);
      }
    });
    const btns = [...layer.querySelectorAll("button")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => {
      const r = x.getBoundingClientRect();
      return `${x.className || x.textContent.trim().slice(0, 8)}[${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}]`;
    });
    return { layer: `${Math.round(lr.left)},${Math.round(lr.top)} ${Math.round(lr.width)}x${Math.round(lr.height)}`, bad: bad.slice(0, 12), nbad: bad.length, btns };
  });
  console.log(`[${tag}]`, JSON.stringify(r));
};
await probe("初始态");
// 点两枚印记
console.log("stamps=", (await pg.$$(".postcard-stamp")).length);
for (let i = 0; i < 2; i++) { await pg.locator(".postcard-stamp").nth(i).click(); await pg.waitForTimeout(250); }
await probe("选两枚后");
const cbtn = await pg.$(".postcard-confirm");
console.log("confirm disabled=", await pg.evaluate((b) => b.disabled, cbtn));
await cbtn.click();
await pg.waitForTimeout(1000);
await probe("寄出后");
const sm = await pg.evaluate(() => { const l=document.querySelector(".postcard-layer.game-layer"); return { sh:l.scrollHeight, ch:l.clientHeight, oy:getComputedStyle(l).overflowY, dir:getComputedStyle(l).flexDirection }; });
console.log("scroll:", JSON.stringify(sm));
if (sm.sh > sm.ch + 2) {
  await pg.evaluate(() => { const l=document.querySelector(".postcard-layer.game-layer"); l.scrollTop = l.scrollHeight; });
  await pg.waitForTimeout(300);
  const after = await pg.evaluate(() => { const b=document.querySelector(".postcard-reading-close").getBoundingClientRect(); const vh=innerHeight; return { top:Math.round(b.top), bottom:Math.round(b.bottom), visible: b.top>=0 && b.bottom<=vh }; });
  console.log("滚到底后继续按钮:", JSON.stringify(after));
  await pg.screenshot({ path: `/tmp/postcard-${W}x${H}-scrolled.png` });
}
const txt = await pg.evaluate(() => (document.querySelector(".postcard-layer")?.innerText || "").replace(/\s+/g, " ").slice(0, 400));
console.log("结果层文本:", txt);
console.log("pageerrors=", errs.length, errs.slice(0, 3));
await pg.screenshot({ path: `/tmp/postcard-${W}x${H}.png` });
await b.close();
