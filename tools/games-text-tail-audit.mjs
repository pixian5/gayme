/* 正文末行审计（v3.5.301）：逐节点渲染，检查对话框正文的「最后一行」是否被裁或只剩孤字。
   用法：
     PLAYWRIGHT_BROWSERS_PATH=... VW=844 VH=390 SCALE=1.3 node tools/games-text-tail-audit.mjs
     VW=320 VH=480  同理

   为什么单独一个工具：render-sweep 只判 `#dialog-box` 有没有越出视口（右下角被裁），
   但正文框自己有固定高度，长句会先在框内被裁（`scrollHeight > clientHeight`），
   或在 130% 字号下把最后一个字挤成独占一行。这两类都「框在视口里」，巡逻看不见。

   输出三类（都按「真实可读性」判定，不看数字好不好看）：
     CLIP  <节点> 正文被纵向裁切 → bottom 越界像素、行数、可见行数
     ORPHAN<节点> 末行只有 1~2 个字（禁则之外的孤字）
     BOX   <节点> 对话框（含边框）越出视口

   退出码：有问题为 1（便于挂进本地巡检脚本），无问题 0。
   先探活本地静态服务：curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:41799/
*/
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const BASE = process.env.BASE || "http://127.0.0.1:41799/";
const VW = Number(process.env.VW || 844);
const VH = Number(process.env.VH || 390);
const SCALE = Number(process.env.SCALE || 1.3);
const ORPHAN_MAX = Number(process.env.ORPHAN_MAX || 2);

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
const ctx = await browser.newContext({
  viewport: { width: VW, height: VH },
  hasTouch: true,
  isMobile: VW < 900,
  serviceWorkers: "block",
});
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game && window.__game.isStoryReady?.(), null, { timeout: 60000 });
await page.evaluate(async (scale) => {
  localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: scale }));
  localStorage.setItem("sakura_help_seen_v1", "[]");
  /* v3.5.315：把打字速度设到最快（5ms/字）。审计看的是「整句排完后的末行」，
     与打字快慢无关；若不加速，637 个节点每个都要等一整句打完（默认 30ms/字），
     单档要跑十几分钟，挂进 npm test 不现实。 */
  try { window.Saves && window.Saves.updateSetting && window.Saves.updateSetting("textSpeed", 5); } catch (e) {}
  window.__game.newGame();
  await new Promise((r) => setTimeout(r, 600));
  document.querySelector("#tutorial-layer .tutorial-ok")?.click();
  await new Promise((r) => setTimeout(r, 200));
  document.querySelector(".gh-modal button")?.click();
  await new Promise((r) => setTimeout(r, 200));
}, SCALE);

const ids = await page.evaluate(() => Object.keys(SCRIPT));

/* v3.5.316：先离开 newGame 的起始节点。引擎 gotoNode 有「同节点防重入」——
   已在游戏内且 currentNode 就是目标节点时会直接 return（v3.4.17），
   而我们又在 gotoNode 前把正文清空了，于是读到空文本、被当成纯流程节点跳过。
   实测受害的正是第一个 id = prologue_1（玩家看到的第一屏）。
   这里只要先跳到任意另一个节点，后续每个 id 都与上一个不同，就不会再撞上防重入。 */
await page.evaluate(() => {
  const first = Object.keys(SCRIPT).find((k) => k !== "prologue_1");
  if (first) window.__game.gotoNode(first);
});
await new Promise((r) => setTimeout(r, 120));
const bad = [];
const stats = { nodes: ids.length, texted: 0, clip: 0, orphan: 0, box: 0, needsScroll: 0, skip: 0, minLastW: 1e9 };

for (const id of ids) {
  const r = await page.evaluate(async (id) => {
    // 先清空正文再切节点：纯流程节点（if/choice/letter/minigame）不会写正文，
    // 不清空就会读到上一个节点的残留文本，把这类节点也算成「有正文」。
    const pre = document.getElementById("dialog-text");
    if (pre) pre.textContent = "";
    window.__game.gotoNode(id);
    /* v3.5.315：原来固定等 90ms 就量 —— 打字机还在逐字输出（速度默认 30ms/字），
       量到的是「前 34 个字」的中间态，最后一行自然是半截字（还报过 ORPHAN tail="像有"）。
       改为等打字机真正结束：引擎在打字期间给 #dialog-text 置 aria-busy="true"，
       completeTyping() 置回 "false"；纯流程节点（无正文）根本不会置 busy，直接通过。 */
    await new Promise((res) => {
      const t0 = Date.now();
      let started = false;   // 是否已看到「本节点真的开始写正文」
      const iv = setInterval(() => {
        const dt = document.getElementById("dialog-text");
        const txt = dt ? (dt.textContent || "") : "";
        const busy = dt && dt.getAttribute("aria-busy") === "true";
        if (busy || txt) started = true;
        if (started && !busy) { clearInterval(iv); res(); return; }
        /* 纯流程节点（if/choice/letter/minigame）既不置 busy 也不写正文：
           给 400ms 观察窗就放行，否则每个这类节点都要白等满超时（120 个 × 8s = 16 分钟） */
        if (!started && Date.now() - t0 > 400) { clearInterval(iv); res(); return; }
        if (Date.now() - t0 > 8000) { clearInterval(iv); res(); }
      }, 30);
    });
    /* 兜底：个别路径可能没走 completeTyping（例如节点自带立即结算），再确认一次文本已定型 */
    await new Promise((res) => setTimeout(res, 40));
    const box = document.getElementById("dialog-box");
    const dt = document.getElementById("dialog-text");
    if (!box || !dt) return { skip: true, rawLen: -2 };
    const text = (dt.textContent || "").trim();
    if (!text) return { skip: true, rawLen: (dt.textContent || "").length };
    const br = box.getBoundingClientRect();
    const cs = getComputedStyle(dt);
    const clipY = dt.scrollHeight - dt.clientHeight;      // 框内纵向被裁
    const clipX = dt.scrollWidth - dt.clientWidth;        // 横向被裁（不换行的长英数串）
    // 按字符量行：用 Range 取每个字的 rect，按 top 分组，最后一行宽度/字数
    const walker = document.createTreeWalker(dt, NodeFilter.SHOW_TEXT);
    const lines = new Map();
    let chars = 0;
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const s = n.nodeValue || "";
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (!ch.trim()) continue;
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        const key = Math.round(rect.top);
        const prev = lines.get(key) || { count: 0, right: 0, left: rect.left, chs: [] };
        prev.count++;
        prev.right = Math.max(prev.right, rect.right);
        prev.left = Math.min(prev.left, rect.left);
        prev.chs.push(ch);
        lines.set(key, prev);
        chars++;
      }
    }
    const keys = [...lines.keys()].sort((a, b) => a - b);
    const last = keys.length ? lines.get(keys[keys.length - 1]) : null;
    const dtRect = dt.getBoundingClientRect();
    const lh = parseFloat(cs.lineHeight) || 20;
    const lastTopAbs = keys.length ? Number(keys[keys.length - 1]) : null;
    return {
      textLen: text.length,
      lines: keys.length,
      lastCount: last ? last.count : 0,
      lastW: last ? Math.round(last.right - last.left) : 0,
      lastText: last ? last.chs.join("") : "",
      clipY, clipX,
      /* v3.5.411：CSS 规定一个方向 auto、另一个 visible 时 visible 被算成 auto，
         所以矮屏档正文（只有 overflow-y:auto）实际 overflow-x 也是 auto。
         而 v3.5.411 起 #dialog-text 显式 overflow-x:hidden：正文是纯阅读区，不该横滚
         （横滚会吃掉经典滚动条 15px 宽、让换行点抖）。hidden 下 scrollWidth 仍会大于
         clientWidth，但那点差值（实测 2.7px，来自剧本里防断行的 U+2060 在旧引擎的排版权重）
         既滚不动也看不见，若照旧判红就是拿量具误差当产品缺陷。这里把 overflowX 带出来，
         下方按「能不能滚」和「裁得多不多」分档。 */
      overflowX: cs.overflowX,
      /* v3.5.315：矮屏档 #dialog-text 是 max-height + overflow-y:auto（设计允许滚动，
         v3.5.200 还专门做了「打出新行时贴着底部跟随」）。此时 scrollHeight > clientHeight
         是**正常的可滚动**，不是被裁。原判据一视同仁，320×480@130% 一次报出 452 个假的 CLIP。 */
      scrollable: (cs.overflowY === "auto" || cs.overflowY === "scroll"),
      lineHeight: parseFloat(cs.lineHeight) || 0,
      dtBottom: Math.round(dtRect.bottom),
      dtBoxBottom: Math.round(dtRect.top + dt.clientHeight),
      boxOut: br.right > innerWidth + 2 || br.left < -2 || br.bottom > innerHeight + 2,
      // 最后一行是否落在正文可视区之外（行盒底部超过 content bottom）
      lastLineCut: lastTopAbs === null ? false : lastTopAbs + lh > dtRect.top + dt.clientHeight + 1,
    };
  }, id);
  if (r.skip) { stats.skip++; if (process.env.SKIP_LOG) console.log("SKIP " + id + " len=" + (r.rawLen ?? -1)); continue; }
  stats.texted++;
  if (r.lastW && r.lastW < stats.minLastW) stats.minLastW = r.lastW;
  const problems = [];
  if (r.scrollable) {
    /* 可滚动正文：溢出即「需要滚一下」，只统计不判红 */
    if (r.clipY > 1 || r.lastLineCut) stats.needsScroll++;
  } else {
    if (r.clipY > 1) { stats.clip++; problems.push(`CLIP  y+${r.clipY}px lines=${r.lines}`); }
    if (r.lastLineCut) { stats.clip++; problems.push(`CLIP  last-line-below-box`); }
  }
  /* v3.5.411：overflow-x:hidden 下允许 ≤8px 的排版余量（不可滚、不裁字形）；
     overflow-x:auto/scroll 时一个像素都算缺陷，因为玩家能横向拖出一段空白。 */
  const xLimit = r.overflowX === "hidden" ? 8 : 1;
  if (r.clipX > xLimit) { stats.clip++; problems.push(`CLIP  x+${r.clipX}px ovx=${r.overflowX}`); }
  if (r.lastCount > 0 && r.lastCount <= ORPHAN_MAX && r.lines > 1) {
    stats.orphan++;
    problems.push(`ORPHAN tail="${r.lastText}" w=${r.lastW}px lines=${r.lines}`);
  }
  if (r.boxOut) { stats.box++; problems.push(`BOX   越出视口`); }
  if (problems.length) bad.push(`${id}\t${problems.join(" | ")}\tlen=${r.textLen} lh=${r.lineHeight}`);
}

console.log(`VIEW ${VW}x${VH}@${SCALE} nodes=${stats.nodes} texted=${stats.texted} clip=${stats.clip} orphan=${stats.orphan} box=${stats.box} needsScroll=${stats.needsScroll} skip=${stats.skip} minLastW=${stats.minLastW === 1e9 ? "-" : stats.minLastW}`);
for (const line of bad) console.log(line);
await ctx.close();
await browser.close();
process.exit(bad.length ? 1 : 0);
