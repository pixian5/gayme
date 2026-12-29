/* 多周目 loopText 全量校验（npm run qa:looptext）
   整局试玩一次只能走一条路线（实测 picks=0/1/2 各覆盖 112/114/118 个 loopText 节点，且互相重叠），
   而全剧本共 217 个 loopText 节点。这里改成「定向逐节点」：
   对每个声明 loopText 的节点，按段号把 state.loopCount 设成 0/1/2…（上限取段数-1 与 4 的较小值），
   gotoNode 后用屏上 #dialog-text 与 loopText[idx] 比对前 12 字（洗净零宽字符）。
   参数：--url=<站> --w= --h= --max-idx=4 --only=<逗号分隔节点 id>
   退出码：0 全对；1 有对不上的节点（打印前 20 条）。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const arg = (name, def) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || def;
const BASE = arg("url", "http://127.0.0.1:41799").replace(/\/$/, "");
const W = Number(arg("w", 390));
const H = Number(arg("h", 844));
const MAX_IDX = Number(arg("max-idx", 4));
const ONLY = (arg("only", "") || "").split(",").filter(Boolean);

const nz = (x) => String(x || "").replace(/[\s\u2060\u200b-\u200d\ufeff]/g, "").slice(0, 12);

const browser = await chromium.launch(chromiumLaunchOptions());
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`.slice(0, 140)));
await page.goto(`${BASE}/index.html`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
await page.evaluate(() => { window.Saves?.clearAll?.(); window.Saves?.setFlag?.("tutorialSeen", true); });
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 30000 });
await page.evaluate(() => { window.Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
await page.waitForTimeout(800);

const ids = await page.evaluate((only) => {
  const S = window.SCRIPT || {};
  const all = Object.keys(S).filter((id) => Array.isArray(S[id].loopText) && S[id].loopText.length >= 1);
  return only.length ? all.filter((id) => only.includes(id)) : all;
}, ONLY);
console.log(`loopText 节点 ${ids.length} 个，视口 ${W}×${H}，段号上限 ${MAX_IDX}`);

let checked = 0, skipped = 0;
const bad = [];
for (const id of ids) {
  const segs = await page.evaluate((nid) => (window.SCRIPT?.[nid]?.loopText || []).length, id);
  const upper = Math.min(segs - 1, MAX_IDX);
  for (let idx = 0; idx <= upper; idx++) {
    /* gotoNode 对「同一节点重复进入」直接 return（v3.4.17 防重入），所以先跳一个跳板节点再跳目标；
       否则同一个节点的 idx=1..4 全都会停在 idx=0 的文本上（实测一度造出 240 条假红）。 */
    await page.evaluate(([bridge, nid, i]) => {
      window.__game.state.loopCount = i;
      window.__game.gotoNode(bridge);
      window.__game.gotoNode(nid);
    }, [id === "prologue_1" ? "prologue_3" : "prologue_1", id, idx]);
    /* 打字机按段长逐字写，200 字的段要好几秒 —— 等到 isTyping 为 false 再读，别用固定等待 */
    await page.waitForFunction(() => window.__game?.state && !window.__game.state.isTyping, null, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(120);
    const r = await page.evaluate(([nid, i]) => {
      const n = window.SCRIPT?.[nid];
      const want = String((n?.loopText || [])[i] || "");
      const shown = document.querySelector("#dialog-text")?.textContent || "";
      const box = document.querySelector("#dialog-box");
      const boxHidden = !!box && box.classList.contains("hidden");
      const layer = (() => {
        const top = box && box.getBoundingClientRect().height > 10 ? document.elementFromPoint(
          box.getBoundingClientRect().x + box.getBoundingClientRect().width / 2,
          Math.min(box.getBoundingClientRect().y + box.getBoundingClientRect().height / 2, innerHeight - 6)
        ) : null;
        return top && !box.contains(top) ? (top.closest("[class$='-layer'], .mg-overlay") ? 1 : 0) : 0;
      })();
      return { want, shown, boxHidden, layer, node: window.__game.state.currentNode, typing: window.__game.state.isTyping };
    }, [id, idx]);
    /* 中途自动跳转（gate 节点）、被玩法层盖住、对话框隐藏：这三类节点没有「直接展示这一段」的形态，跳过 */
    if (r.node !== id || r.boxHidden || r.layer) { skipped++; continue; }
    checked++;
    const showHead = nz(r.shown);
    const wantHead = nz(r.want);
    const ok = showHead.length >= 4 && (wantHead.startsWith(showHead) || showHead.startsWith(wantHead));
    if (!ok) bad.push({ id, idx, want: wantHead, shown: showHead, typing: r.typing });
  }
}
console.log(`抽验 ${checked} 次（跳过 ${skipped} 次：gate/层/隐藏），对不上 ${bad.length} 次`);
bad.slice(0, 20).forEach((x) => console.log(`  ✗ ${x.id} idx=${x.idx} 期望「${x.want}」实际「${x.shown}」${x.typing ? " (打字中)" : ""}`));
if (errors.length) [...new Set(errors)].slice(0, 5).forEach((e) => console.log("  ! " + e));
await browser.close();
process.exit(bad.length === 0 && errors.length === 0 ? 0 : 1);
