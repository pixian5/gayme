// 玩法层小字普查 / 越界对照（v3.5.246 起入库，替代一次性的 qa-results/tmp-gamesfont.mjs）
// 用法：
//   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright VW=390 VH=844 node tools/games-font-audit.mjs
//   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright VW=320 VH=480 node tools/games-font-audit.mjs
// 输出：每个玩法节点的 <13.4px 可见叶子元素数、硬裁切数与「可滚动救回」数、BAD 明细，
//      末行 SUMMARY nodes/smallTexts/hardClip/scrollable/btnIssue；v3.5.299 起每个节点另打一行
//      SCROLL（可滚动救回的条目：类名/字号/可滚祖先与方向/越界方向与像素）。
// v3.5.295：原判据 clipV 直接拿 getBoundingClientRect 与视口比，把「元素在可滚容器里、当前只是滚出视口」
//   也算成越界（320 档 53 条里绝大多数是这种），导致 clipped 长期居高不下、真假混在一起。
//   现在逐级向上求两层矩形：
//     hard   —— 视口 ∩ 所有 overflow:hidden/clip 祖先（真裁切，玩家看不到也滚不出来）
//     reach  —— 只有「最近的 overflow:auto/scroll 且内容确实可滚」的祖先，算可救回
//   元素出 hard 且不在任何可滚祖先内 → hardClip（真缺陷）；否则 → scrollable（信息项）。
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
      // 逐级向上求「硬裁剪矩形」：视口 ∩ overflow:hidden/clip 祖先；同时记录是否有可滚祖先能救回
      let hl = 0, ht = 0, hr = vw, hb = vh;
      let scrollable = false;
      // v3.5.299：原来只记「有没有可滚祖先」，25 处 scrollable 到底是谁、能滚多少、滚到哪能看见，全无线索。
      // 现在把最近的那个可滚祖先记下来（类名 + 方向 + 剩余可滚量），后面按节点打成 SCROLL 行。
      let via = null;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        const ox = acs.overflowX, oy = acs.overflowY;
        const canY = (oy === "auto" || oy === "scroll") && a.scrollHeight > a.clientHeight + 1;
        const canX = (ox === "auto" || ox === "scroll") && a.scrollWidth > a.clientWidth + 1;
        const canScroll = canY || canX;
        if (canScroll) {
          scrollable = true;
          if (!via) {
            const ar0 = a.getBoundingClientRect();
            via = {
              el: (a.id ? "#" + a.id : "") + (typeof a.className === "string" && a.className ? "." + a.className.trim().split(/\s+/)[0] : ""),
              dir: canY && canX ? "xy" : (canY ? "y" : "x"),
              restY: canY ? a.scrollHeight - a.clientHeight : 0,
              restX: canX ? a.scrollWidth - a.clientWidth : 0,
              box: [Math.round(ar0.left), Math.round(ar0.top), Math.round(ar0.right), Math.round(ar0.bottom)],
            };
          }
        }
        if (ox === "hidden" || ox === "clip" || oy === "hidden" || oy === "clip") {
          const ar = a.getBoundingClientRect();
          hl = Math.max(hl, ar.left); ht = Math.max(ht, ar.top);
          hr = Math.min(hr, ar.right); hb = Math.min(hb, ar.bottom);
        }
      }
      const outside = (r.left < hl - 1 || r.right > hr + 1 || r.top < ht - 1 || r.bottom > hb + 1);
      const par = el.parentElement.getBoundingClientRect();
      const parCS = getComputedStyle(el.parentElement);
      const parVisible = parCS.overflowX === "visible" && parCS.overflowY === "visible";
      const overPar = parVisible && (r.left < par.left - 1 || r.right > par.right + 1);
      // v3.5.295：锚点标签（星星名/热点名/靶点名）本来就会比它挂的那个点宽——父容器小到不是"容器"
      // （宽或高 < 40px）时这属于设计，不算越界；只有父容器是真正的面板/卡片时才算。
      const parentIsBox = par.width >= 40 && par.height >= 40;
      out.push({ cls: (el.className||"").toString().split(" ")[0], fs: +fs.toFixed(1), pos: cs.position,
        hardClip: outside && !scrollable,
        scrollable: outside && scrollable,
        // 越出硬矩形的方向与距离（滚到可见后应回到 0 以内），给 SCROLL 明细定位用
        outBy: outside ? { l: Math.round(hl - r.left), t: Math.round(ht - r.top), r: Math.round(r.right - hr), b: Math.round(r.bottom - hb) } : null,
        via,
        overPar: overPar && parentIsBox,
        anchorLabel: overPar && !parentIsBox });
    }
    // 按钮专项：@130% 下按钮文字是否被切（scrollWidth 超 clientWidth）或明显换行
    const btns = [];
    for (const bb of layer.querySelectorAll("button")) {
      if (bb.offsetParent === null) continue;
      const rb = bb.getBoundingClientRect();
      if (rb.width < 1) continue;
      const cut = bb.scrollWidth > bb.clientWidth + 1;
      // v3.5.295：原来 h>64 就算问题，可 @130% 下按钮文字换两行本来就会超过 64px——那是正常换行。
      // 真正的问题是「换行后被容器裁掉」：内容高 > 可视高。横向裁字仍看 scrollWidth。
      const vCut = bb.scrollHeight > bb.clientHeight + 1;
      if (cut || vCut) btns.push({ t: (bb.textContent || "").trim().slice(0, 8), cut, vCut,
        w: Math.round(rb.width), sw: bb.scrollWidth, cw: bb.clientWidth, sh: bb.scrollHeight, ch: bb.clientHeight, h: Math.round(rb.height) });
    }
    return { layer: layer.id, n: out.length, items: out.slice(0, 40), btns };
  })()`);
  if (r && r.items) rows.push({ node, type, ...r });
  if (r && r.none) rows.push({ node, type, none: true });
}
let total = 0, clip = 0, scroll = 0, anchors = 0, btnBad = 0;
for (const row of rows) {
  if (!row.items?.length) continue;
  total += row.items.length;
  const bad = row.items.filter((x) => x.hardClip || x.overPar);
  anchors += row.items.filter((x) => x.anchorLabel).length;
  clip += bad.length;
  scroll += row.items.filter((x) => x.scrollable).length;
  if (bad.length) console.log("  BAD " + row.node + " " + JSON.stringify(bad));
  if (row.btns && row.btns.length) { btnBad += row.btns.length; console.log("  BTN " + row.node + " " + JSON.stringify(row.btns)); }
  // v3.5.299：把「靠滚动救回」的条目逐条打出来，便于判断是设计（长列表/后日谈）还是该压的排版
  const sc = row.items.filter((x) => x.scrollable);
  if (sc.length) {
    console.log("  SCROLL " + row.node + " " + row.layer + " " + JSON.stringify(
      sc.map((x) => ({ cls: x.cls, fs: x.fs, by: x.via, out: x.outBy }))));
  }
  console.log(row.node, row.type, "n=" + row.items.length, "bad=" + bad.length,
    JSON.stringify(row.items.map((x) => x.cls + ":" + x.fs).slice(0, 10)));
}
console.log(`SUMMARY nodes=${rows.length} smallTexts=${total} hardClip=${clip} scrollable=${scroll} anchorLabel=${anchors} btnIssue=${btnBad}`);
await b.close();
