// 玩法层小字普查 / 越界对照（v3.5.246 起入库，替代一次性的 qa-results/tmp-gamesfont.mjs）
// 用法：
//   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright VW=390 VH=844 node tools/games-font-audit.mjs
//   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright VW=320 VH=480 node tools/games-font-audit.mjs
// 输出：每个玩法节点的 <13.4px 可见叶子元素数、越界数（clipV 出视口 / overPar 出父容器）、BAD 明细，
//      末行 SUMMARY nodes/smallTexts/clipped。改字号前后各跑一次同视口，比 clipped 与节点+类名清单，
//      一条不增才算安全（v3.5.246 基线：390 为 10、320 为 53）。
import { chromium } from "playwright";
const BASE = process.env.PLAY_BASE_URL || "http://127.0.0.1:41799/";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
await p.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 90000 });
const list = await p.evaluate(() => {
  const keys = Object.keys(window.GAME_HELP || {});
  const out = [];
  for (const [id, n] of Object.entries(window.SCRIPT || {})) {
    if (!n || typeof n !== "object") continue;
    const hit = keys.find((k) => n[k] && typeof n[k] === "object" && !Array.isArray(n[k])) || (n.minigame ? n.minigame : null);
    if (hit) out.push({ node: id, type: typeof hit === "string" ? hit : hit });
  }
  return out;
});
console.log("COVERAGE " + list.length);
await p.evaluate(`(async () => {
  const w=(ms)=>new Promise(r=>setTimeout(r,ms));
  localStorage.setItem("sakura_help_seen_v1","[]");
  document.documentElement.style.setProperty("--ui-scale","1.3");
  window.__game.newGame(); await w(800);
  document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
})()`);
const rows = [];
for (const { node, type } of list) {
  const r = await p.evaluate(`(async () => {
    const w=(ms)=>new Promise(r=>setTimeout(r,ms));
    const before = new Set([...document.querySelectorAll("#game > *")].map(e=>e));
    window.__game.gotoNode("${node}");
    await w(2600);
    document.querySelector(".gh-modal button")?.click(); await w(200);
    const layers = [...document.querySelectorAll("#game > *")].filter(e => !before.has(e) && /-layer$/.test(e.id||"") && !/bg-layer|char-layer|clue-layer/.test(e.id));
    const layer = layers[layers.length-1] || [...document.querySelectorAll("#game > *")].filter(e=>/-layer$/.test(e.id||"")).pop();
    if (!layer) return { none: true };
    const out = [];
    const vw = innerWidth, vh = innerHeight;
    for (const el of layer.querySelectorAll("*")) {
      if (el.offsetParent === null) continue;
      const txt = (el.textContent||"").trim();
      if (!txt || txt.length > 40) continue;
      if (el.children.length) continue;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (!(fs < 13.4)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const par = el.parentElement.getBoundingClientRect();
      out.push({ cls: (el.className||"").toString().split(" ")[0], fs: +fs.toFixed(1), pos: cs.position,
        clipV: (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5),
        overPar: (r.left < par.left - 1 || r.right > par.right + 1) });
    }
    // 按钮专项：@130% 下按钮文字是否被切（scrollWidth 超 clientWidth）或明显换行
    const btns = [];
    for (const bb of layer.querySelectorAll("button")) {
      if (bb.offsetParent === null) continue;
      const rb = bb.getBoundingClientRect();
      if (rb.width < 1) continue;
      const cut = bb.scrollWidth > bb.clientWidth + 1;
      const wrap = rb.height > 64;
      if (cut || wrap) btns.push({ t: (bb.textContent || "").trim().slice(0, 8), cut, wrap,
        w: Math.round(rb.width), sw: bb.scrollWidth, cw: bb.clientWidth, h: Math.round(rb.height) });
    }
    return { layer: layer.id, n: out.length, items: out.slice(0, 40), btns };
  })()`);
  if (r && r.items) rows.push({ node, type, ...r });
  if (r && r.none) rows.push({ node, type, none: true });
}
let total = 0, clip = 0, btnBad = 0;
for (const row of rows) {
  if (!row.items?.length) continue;
  total += row.items.length;
  const bad = row.items.filter((x) => x.clipV || x.overPar);
  clip += bad.length;
  if (bad.length) console.log("  BAD " + row.node + " " + JSON.stringify(bad));
  if (row.btns && row.btns.length) { btnBad += row.btns.length; console.log("  BTN " + row.node + " " + JSON.stringify(row.btns)); }
  console.log(row.node, row.type, "n=" + row.items.length, "bad=" + bad.length,
    JSON.stringify(row.items.map((x) => x.cls + ":" + x.fs).slice(0, 10)));
}
console.log(`SUMMARY nodes=${rows.length} smallTexts=${total} clipped=${clip} btnIssue=${btnBad}`);
await b.close();
