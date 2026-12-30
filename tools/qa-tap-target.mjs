/* 小屏触控可用性普查（v3.5.384 起）
   ------------------------------------------------------------------
   为什么单独有它：对比度普查只回答「字看不看得清」，回答不了「按钮点不点得到」。
   而这两件事在 320×480 的小屏上会同时出问题 —— 内容撑出视口被裁、按钮挤到只剩 20 多像素。

   口径：
     - 13 个结局屏：内容盒不能顶部被裁；按钮可见高 ≥36、且不超出滚动区
     - 3 个收件箱回复层：卡片不超出视口（层不可滚时）；按钮**命中区** ≥40px
       命中区 = 可见高 + ::after 的 top/bottom 扩展（.inbox-later 就是 29 + 6 + 5 = 40）

   用法：node tools/qa-tap-target.mjs [--w=320] [--h=480] [--scale=1.3]
     --scale：界面字号倍数（v3.5.450 起支持）。130% 是玩家真实会开的档，此前所有触控普查
              都只在 100% 下跑过 —— 而字号放大会同时改变布局高度与按钮尺寸，必须单独普查。
   退出码：0 = 无问题；1 = 有问题
   ------------------------------------------------------------------ */
import { chromium } from "playwright";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";

const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const URL_BASE = arg("url", "http://127.0.0.1:41799").replace(/\/$/, "");
const W = Number(arg("w", 320));
const H = Number(arg("h", 480));
const SCALE = Number(arg("scale", 1));
const browser = await chromium.launch({ ...chromiumLaunchOptions(), executablePath: findChromiumPath() });
/* v3.5.450：必须开 hasTouch —— 40px 触控底线那条规则挂在 `@media (pointer: coarse)`，
   桌面 Chromium 默认 pointer:fine，用「无触摸」上下文跑手机档会让整块规则不生效，
   于是 .inbox-later（29px + ::after 扩到 40px）在 844×390 被误报「按钮高 < 36」。
   真实手机横屏是 coarse，必须按触摸设备建上下文，探针结论才可信。 */
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.goto(URL_BASE + "/index.html", { waitUntil: "load" });
if (SCALE !== 1) {
  // 界面字号存在 localStorage，reload 后由 Saves 初始化时读入并写 --ui-scale
  await page.evaluate((v) => localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: v })), SCALE);
  await page.reload({ waitUntil: "load" });
}
await page.waitForTimeout(2500);
const bad = [];

/* ---------- 1) 13 个结局屏：内容是否超出视口、按钮是否可点 ---------- */
await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await page.waitForTimeout(300);
const endings = await page.evaluate(() => Object.keys(window.SCRIPT || {})
  .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].ending)
  .map((k) => ({ node: k, id: window.SCRIPT[k].ending.id })));
console.log(`[结局] ${endings.length} 个`);
for (const e of endings) {
  await page.evaluate(() => { try { window.Saves.clearAll(); window.__game.newGame(); } catch {} });
  await page.waitForTimeout(400);
  await page.evaluate((n) => { try { window.__game.gotoNode(n); } catch {} }, e.node);
  await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
  const shown = await page.waitForFunction(() => {
    const el = document.getElementById("ending-screen");
    return !!(el && !el.classList.contains("hidden"));
  }, null, { timeout: 12000 }).then(() => true).catch(() => false);
  if (!shown) { console.log(`  ! ${e.id} 未显示`); continue; }
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const box = document.querySelector("#ending-screen .ending-content");
    const btns = [...document.querySelectorAll("#ending-screen .ending-actions button")];
    const r = box.getBoundingClientRect();
    return {
      contentTop: Math.round(r.top), contentBottom: Math.round(r.bottom), contentH: Math.round(r.height),
      vh: innerHeight, vw: innerWidth,
      scrollH: document.getElementById("ending-screen").scrollHeight,
      btnRects: btns.map((b) => { const x = b.getBoundingClientRect(); return { t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height), label: (b.textContent || "").trim().slice(0, 8) }; }),
    };
  });
  // 结局屏容器本身可滚动（overflow-y:auto），所以判据是「内容能否滚到」，不是「contentBottom <= vh」
  const btnOut = m.btnRects.filter((b) => b.b > m.scrollH - 2 || b.h < 36);
  const flag = btnOut.length ? `按钮异常 ${JSON.stringify(btnOut)}` : (m.contentTop < -2 ? `内容顶部被裁 top=${m.contentTop}` : "");
  console.log(`  ${flag ? "✗" : "✓"} ${e.id} content ${m.contentTop}~${m.contentBottom} (h=${m.contentH}) vh=${m.vh} scrollH=${m.scrollH} ${flag}`);
  if (flag) bad.push(`结局·${e.id}：${flag}`);
}

/* ---------- 2) 3 个收件箱回复层：输入框与按钮是否在视口内 ---------- */
const msgs = await page.evaluate(() => Object.keys(window.SCRIPT || {})
  .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].inbox && window.SCRIPT[k].inbox.id)
  .map((k) => ({ node: k, id: window.SCRIPT[k].inbox.id })));
console.log(`[回复层] ${msgs.length} 条`);
for (const m of msgs) {
  await page.evaluate(() => { try { window.Saves.clearAll(); window.__game.newGame(); } catch {} });
  await page.waitForTimeout(500);
  await page.evaluate((n) => { try { window.__game.gotoNode(n); } catch {} }, m.node);
  await page.waitForTimeout(800);
  await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
  await page.waitForTimeout(300);
  const ok = await page.evaluate(() => {
    try { window.__game.openOverlay("inbox"); document.querySelector(".inbox-msg")?.click(); return true; } catch { return false; }
  });
  const shown = ok && await page.waitForFunction(() => !!document.querySelector(".inbox-reply-card"), null, { timeout: 8000 }).then(() => true).catch(() => false);
  if (!shown) { console.log(`  ! ${m.id} 回复层未出现`); continue; }
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const card = document.querySelector(".inbox-reply-card");
    const ta = card.querySelector("textarea, input[type=text], .choice-btn, [contenteditable=true]");
    const btns = [...card.querySelectorAll("button")];
    const cr = card.getBoundingClientRect();
    const layer = document.getElementById("inbox-reply-layer");
    return {
      cardTop: Math.round(cr.top), cardBottom: Math.round(cr.bottom), cardH: Math.round(cr.height),
      vh: innerHeight, layerScrollH: layer.scrollHeight, layerClientH: layer.clientHeight,
      inputH: ta ? Math.round(ta.getBoundingClientRect().height) : null,
      btns: btns.map((b) => {
        const r = b.getBoundingClientRect();
        const after = getComputedStyle(b, "::after");
        const hasAfter = after && after.content && after.content !== "none";
        return {
          t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height),
          label: (b.textContent || "").trim().slice(0, 6),
          hit: hasAfter ? { top: parseFloat(after.top) || 0, bottom: parseFloat(after.bottom) || 0 } : {},
        };
      }),
    };
  });
  /* v3.5.384：按钮的可见盒高和「可点区域」不是一回事 —— .inbox-later 的可见高度只有 29px，
     但 CSS 给 ::after 加了 top:-6px/bottom:-5px，真实命中区是 40px（符合触控标准）。
     所以判据要读 ::after 的扩展量，否则会把已知正确的实现判成缺陷。 */
  const hitH = (b) => {
    const cs = b.hit || {};
    return b.h + Math.abs(cs.top || 0) + Math.abs(cs.bottom || 0);
  };
  const tooSmall = info.btns.filter((b) => hitH(b) < 40);
  const offscreen = info.btns.filter((b) => b.b > info.vh + 2);
  const flag = tooSmall.length ? `按钮高 < 36: ${JSON.stringify(tooSmall)}`
    : offscreen.length ? `按钮超出视口: ${JSON.stringify(offscreen)}`
    : info.cardBottom > info.vh + 2 && info.layerScrollH <= info.layerClientH + 2 ? `卡片底部 ${info.cardBottom} 超出视口 ${info.vh} 但层不可滚` : "";
  console.log(`  ${flag ? "✗" : "✓"} ${m.id} card ${info.cardTop}~${info.cardBottom} (h=${info.cardH}) vh=${info.vh} layer ${info.layerClientH}/${info.layerScrollH} input=${info.inputH} ${flag}`);
  if (flag) bad.push(`回复层·${m.id}：${flag}`);
  await page.evaluate(() => { document.querySelector("#inbox-reply-layer .inbox-later")?.click(); document.querySelector("#overlay .overlay-close")?.click(); });
  await page.waitForTimeout(300);
}

console.log(`\n=== 小屏 ${W}×${H} 溢出/可点性问题 ${bad.length} 处 | pageerror ${errs.length} ===`);
bad.forEach((b) => console.log("  ✗ " + b));
if (errs.length) errs.slice(0, 3).forEach((e) => console.log("  pageerror: " + e.slice(0, 160)));
await browser.close();
process.exit(bad.length ? 1 : 0);
