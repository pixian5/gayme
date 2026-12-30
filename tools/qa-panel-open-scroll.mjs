/* 面板打开位置普查（v3.5.420 起）
   背景：打开面板会「送焦点」，而 focus() 默认滚动目标 —— 面板顶部新增第一个可聚焦控件，
   就会让面板一打开停在中部，顶部信息被顶出视口（v3.5.420 就栽在 419 的折叠按钮上）。
   判据：九类面板逐个打开后，overlay-body 的 scrollTop 必须是 0，且焦点必须落在 #overlay 内
   （首个面板可能先弹玩法说明层，焦点落在该层的「知道了」也算通过，因为它盖在面板上）。
   用法：node tools/qa-panel-open-scroll.mjs [端口] [--late]（默认 42099，需已有静态服务）
   退出码：0 全通过；1 有面板被滚走或焦点跑出面板。
   v3.5.442：加 --late 二次采样（打开 1.5 秒后再量一次焦点）。CG 图鉴是异步分批渲染，
   打开瞬间焦点正常、补批把「▼ 加载更多」置 disabled 后浏览器会把焦点丢回 body ——
   只看打开瞬间（450ms）会漏掉这类「落定后跑掉」。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const PORT = process.argv[2] || "42099";
const LATE = process.argv.includes("--late");
const LATE_TYPES = ["save", "load", "config", "history", "gallery", "about", "keywords", "cg", "flowchart", "inbox", "moments", "stats"];
const BASE = `http://127.0.0.1:${PORT}/`;
const PANELS = ["keywords", "gallery", "cg", "flowchart", "stats", "inbox", "moments", "config", "save"];
const VIEWPORTS = [{ width: 320, height: 480 }, { width: 390, height: 844 }];

const b = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
let bad = 0;
const rows = [];
for (const vp of VIEWPORTS) {
  const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 80)));
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
  await p.evaluate(() => {
    localStorage.setItem("sakura_help_seen_v1", "[]");
    localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: 1.3 }));
    localStorage.setItem("sakura_letters_keywords_v2", JSON.stringify(["樱花祭", "回信"]));
    location.reload();
  });
  await p.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
  await p.evaluate(() => window.__game.newGame());
  for (const type of PANELS) {
    await p.evaluate((t) => window.__game.openOverlay(t), type);
    await p.waitForTimeout(450);
    const r = await p.evaluate(() => {
      const overlay = document.getElementById("overlay");
      const body = overlay?.querySelector(".overlay-body");
      const act = document.activeElement;
      const helpBar = document.querySelector(".tutorial-layer, .gh-modal, .game-help-bar");
      return {
        st: Math.round(body?.scrollTop ?? -1),
        focusInOverlay: !!(act && overlay?.contains(act)),
        focusInHelp: !!(act && helpBar?.contains(act)),
        act: (act?.className || act?.tagName || "").toString().slice(0, 24),
      };
    });
    const ok = r.st === 0 && (r.focusInOverlay || r.focusInHelp);
    if (!ok) bad++;
    rows.push(`${vp.width}x${vp.height} ${type.padEnd(9)} scrollTop=${String(r.st).padEnd(4)} focus=${r.focusInOverlay ? "overlay" : r.focusInHelp ? "help" : "OUT"}(${r.act}) ${ok ? "OK" : "FAIL"}`);
    /* v3.5.442：--late 二次采样 —— 异步面板（CG 图鉴补批、流程图、朋友圈等）落定后焦点是否还在面板里 */
    if (LATE && LATE_TYPES.includes(type)) {
      await p.waitForTimeout(1500);
      const lr = await p.evaluate(() => {
        const overlay = document.getElementById("overlay");
        const act = document.activeElement;
        const helpBar = document.querySelector(".tutorial-layer, .gh-modal, .game-help-bar");
        return {
          inOverlay: !!(act && overlay?.contains(act)),
          inHelp: !!(act && helpBar?.contains(act)),
          act: (act?.className || act?.tagName || "").toString().slice(0, 24),
        };
      });
      const lok = lr.inOverlay || lr.inHelp;
      if (!lok) bad++;
      rows.push(`${vp.width}x${vp.height} ${type.padEnd(9)} late=1.5s  focus=${lr.inOverlay ? "overlay" : lr.inHelp ? "help" : "OUT"}(${lr.act}) ${lok ? "OK" : "FAIL-late"}`);
    }
    await p.evaluate(() => window.__game.closeOverlay());
    await p.waitForTimeout(250);
  }
  if (errs.length) { bad++; rows.push(`${vp.width}x${vp.height} pageerror: ${errs[0]}`); }
  await ctx.close();
}
await b.close();
rows.forEach((r) => console.log(r));
const passCount = rows.filter((r) => r.endsWith("OK")).length;
console.log(`面板打开位置普查${LATE ? "（含 1.5 秒二次采样）" : ""}：${passCount} 项通过 / ${bad} 项失败`);
process.exit(bad ? 1 : 0);
