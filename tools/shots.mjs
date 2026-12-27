// 界面截图巡检：把标题屏、各面板、游戏内各浮层逐个截图，供人工肉眼比对找可见缺陷。
// 用法：node tools/shots.mjs [--w=390] [--h=844] [--tag=run1]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split("=").slice(1).join("=") : d;
};
const W = Number(arg("w", 390));
const H = Number(arg("h", 844));
const TAG = arg("tag", "run1");
const SCENE = arg("scene", "ui");   // ui | ending | all
const URL = arg("url", "http://127.0.0.1:41799/index.html");
const OUT = `qa-results/shots/${TAG}`;
mkdirSync(OUT, { recursive: true });

const issues = [];
let shotIdx = 0;
const shot = async (page, name, note) => {
  await page.waitForTimeout(260);
  const p = `${OUT}/${String(shotIdx++).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: p });
  // 顺手记一下当前可见层与滚动量，方便回看图时定位
  const meta = await page.evaluate(() => {
    const vis = [...document.querySelectorAll("body *")].filter((el) => {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 40 && r.height > 40 && r.top < innerHeight && r.bottom > 0;
    });
    const scrollers = vis
      .filter((el) => el.scrollHeight > el.clientHeight + 4)
      .slice(0, 6)
      .map((el) => `${el.id || el.className || el.tagName}: ${el.clientHeight}/${el.scrollHeight}`);
    return { scrollers, docOverflowX: document.documentElement.scrollWidth - innerWidth };
  });
  console.log(`  ${name} -> ${p}  横溢出=${meta.docOverflowX}px 可滚=[${meta.scrollers.join(" | ")}]`);
  if (meta.docOverflowX > 1) issues.push(`${name}: 横向溢出 ${meta.docOverflowX}px`);
  return p;
};

const browser = await chromium.launch({
  executablePath: process.env.GAYME_CHROMIUM || undefined,
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
page.on("console", (m) => {
  if (m.type() === "error") pageErrors.push("console: " + m.text().slice(0, 160));
});

await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });

console.log(`[标题屏]`);
await page.waitForTimeout(700);
await shot(page, "title");

const TITLE_ACTIONS = [
  ["cg", "cg图鉴"], ["gallery", "结局图鉴"], ["keywords", "关键词"],
  ["flowchart", "流程图"], ["stats", "数据统计"], ["trueend", "真结局"],
  ["afterword", "后日谈"], ["about", "关于"], ["load", "读档"], ["continue", "继续"],
];
for (const [action, label] of TITLE_ACTIONS) {
  const ok = await page.evaluate((a) => {
    const el = document.querySelector(`[data-action="${a}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, action);
  if (!ok) { issues.push(`标题屏缺少 [data-action=${action}]`); continue; }
  await page.waitForTimeout(420);
  await shot(page, `title-${action}-${label}`);
  // 关浮层：优先 [data-close]，其次 Esc，其次返回标题
  await page.evaluate(() => {
    const c = document.querySelector("#overlay:not(.hidden) [data-close]");
    if (c) c.click();
  });
  await page.waitForTimeout(200);
  // v3.5.385：Esc 现在会弹「返回标题？未保存的进度会丢失」确认框，脚本一律不用 Esc 关面板
  // 若仍在浮层/别的屏，回标题兜底
  const stuck = await page.evaluate(() => !!document.querySelector("#overlay:not(.hidden)"));
  if (stuck) {
    await page.evaluate(() => {
      const c = document.querySelector("#overlay [data-close]");
      c && c.click();
    });
    await page.waitForTimeout(200);
  }
}

console.log(`[游戏内]`);
await page.evaluate(() => document.querySelector('[data-action="new"]')?.click());
await page.waitForTimeout(900);
// 新手引导
await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await page.waitForTimeout(300);
// 往前点几步，到有内容的位置
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => document.querySelector("#dialog-box:not(.hidden)")?.click());
  await page.waitForTimeout(420);
}
await shot(page, "game-dialog");

const MENUS = [
  ["inbox", "消息"], ["moments", "朋友圈"], ["history", "历史"], ["save", "存档"],
  ["load", "读档"], ["config", "设置"], ["keywords", "关键词"], ["cg", "cg"],
  ["flowchart", "流程图"], ["stats", "统计"],
];
for (const [menu, label] of MENUS) {
  const ok = await page.evaluate((m) => {
    const el = document.querySelector(`[data-menu="${m}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, menu);
  if (!ok) { issues.push(`游戏内缺少 [data-menu=${menu}]`); continue; }
  await page.waitForTimeout(520);
  await shot(page, `game-${menu}-${label}`);
  await page.evaluate(() => {
    const c = document.querySelector("#overlay:not(.hidden) [data-close]");
    if (c) c.click();
    const l = document.querySelector(".panel-close, .layer-close, [data-layer-close]");
    if (l) l.click();
  });
  await page.waitForTimeout(260);
}

/* v3.5.386：结局屏此前不在截图巡检里 —— 22 张全是标题/面板/对话，13 个结局屏一张没看过。
   这块恰恰是玩家最在意的「通关那一屏」。按剧本里带 ending 键的节点逐个真实进入再截。
   注意：结局屏出现后 state.inGame 变 false，必须先 newGame() 再 gotoNode，否则不重渲染。 */
if (SCENE === "ending" || SCENE === "all") {
  console.log(`[结局屏]`);
  await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
  await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(300);

  const endings = await page.evaluate(() =>
    Object.keys(window.SCRIPT || {})
      .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].ending)
      .map((k) => ({
        node: k,
        id: window.SCRIPT[k].ending.id,
        type: window.SCRIPT[k].ending.type || "",
        title: window.SCRIPT[k].ending.title || "",
      })),
  );
  console.log(`  剧本里带 ending 的节点 ${endings.length} 个`);

  for (const e of endings) {
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(420);
    const entered = await page.evaluate((n) => {
      try { window.__game.gotoNode(n); return true; } catch { return false; }
    }, e.node);
    if (!entered) { issues.push(`结局 ${e.id} 进不去`); continue; }
    // 先点一下正文让打字机瞬间播完（VN 惯例），再等结局屏
    await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
    const shown = await page
      .waitForFunction(() => {
        const el = document.getElementById("ending-screen");
        return !!(el && !el.classList.contains("hidden"));
      }, null, { timeout: 12000 })
      .then(() => true)
      .catch(() => false);
    if (!shown) { issues.push(`结局 ${e.id} 屏未显示`); continue; }
    await page.waitForTimeout(420);
    const safe = `${e.id}-${(e.title || "").replace(/\s+/g, "")}`;
    await shot(page, `ending-${safe}`, e.type);
    // 结局屏自己要能滚（320×480 下正文可能超出视口）
    const meta = await page.evaluate(() => {
      const ec = document.querySelector(".ending-content");
      const screen = document.getElementById("ending-screen");
      if (!ec || !screen) return null;
      const r = ec.getBoundingClientRect();
      const buttons = [...ec.querySelectorAll("button")].map((b) => {
        const br = b.getBoundingClientRect();
        return { text: b.textContent.trim().slice(0, 8), bottom: Math.round(br.bottom), top: Math.round(br.top), h: Math.round(br.height) };
      });
      return {
        contentH: Math.round(r.height),
        vh: innerHeight,
        screenScroll: `${screen.clientHeight}/${screen.scrollHeight}`,
        buttons,
      };
    });
    if (meta) {
      const clipped = meta.buttons.filter((b) => b.bottom > meta.vh + 1 || b.h < 32);
      if (clipped.length) {
        issues.push(`结局 ${e.id} 按钮被挤出视口或过小：${clipped.map((b) => `${b.text}(${b.h}px,bottom=${b.bottom})`).join(", ")}`);
      }
      console.log(`    ${e.id} 内容高 ${meta.contentH} / 视口 ${meta.vh}｜ended 屏滚 ${meta.screenScroll}｜按钮 ${meta.buttons.map((b) => b.text + ":" + b.h).join(" ")}`);
    }
  }
}

await browser.close();

console.log(`\n横溢出/缺失项：${issues.length}`);
issues.forEach((s) => console.log("  ✗ " + s));
console.log(`pageerror/console.error：${pageErrors.length}`);
pageErrors.slice(0, 6).forEach((s) => console.log("  ! " + s));
console.log(`截图目录：${OUT}`);
process.exit(issues.length || pageErrors.length ? 1 : 0);
