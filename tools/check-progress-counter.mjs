#!/usr/bin/env node
/* ========================================
   v3.5.369 行为检查：数据面板「剧情进度」是否真正跨局累计
   —— 缺陷背景见 tests/progress-counter.test.mjs 文件头。
      这里跑真浏览器，四个场景：
        A 新档走 6 个节点   → 面板 6 / 637，flags 落盘 6
        B 回标题再开新局走 3 个新节点 → 面板 9 / 637（关键：不许归零）
        C 整页刷新           → 仍是 9 / 637（持久化生效）
        D 老存档（flags 里没有 exploredNodes，快照里带 3 个已读）读档 → 补回 3
   用法：
     PLAYWRIGHT_BROWSERS_PATH=... GAYME_CHROMIUM=... node tools/check-progress-counter.mjs
   前置：项目根有静态服务（默认 127.0.0.1:41799，可用 GAYME_BASE 覆盖）。
   ======================================== */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const BASE = process.env.GAYME_BASE || "http://127.0.0.1:41799";
const EXPECT_TOTAL = 637; // 剧本节点总数（分母）
const errors = [];
const fail = [];

function check(label, cond, detail) {
  if (cond) {
    console.log(`[PASS] ${label}`);
  } else {
    fail.push(label + " -> " + JSON.stringify(detail));
    console.log(`[FAIL] ${label}\n   实测：${JSON.stringify(detail)}`);
  }
}

const browser = await chromium.launch({
  ...chromiumLaunchOptions(),   /* v3.5.441：统一解析，GAYME_CHROMIUM 未设时也能找到 chromium-1169 */
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

const ready = () => page.waitForFunction(() => window.__game?.isStoryReady?.(), { timeout: 30000 });

/** 打开数据面板，读「剧情进度」那张卡的文本 */
async function statLine() {
  await page.evaluate(() => window.__game.openOverlay("stats"));
  await page.waitForTimeout(250);
  const text = await page.evaluate(() => {
    const card = [...document.querySelectorAll(".stat-grid > div")].find((d) => d.textContent.includes("剧情进度"));
    return card ? card.textContent.replace(/\s+/g, " ").trim() : null;
  });
  await page.evaluate(() => window.__game.closeOverlay());
  return text;
}

/** 从面板文本里抠出「已访问数」 */
function numOf(text) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(text || "");
  return m ? { visited: Number(m[1]), total: Number(m[2]) } : { visited: -1, total: -1 };
}

const flagCount = () => page.evaluate(() => Object.keys(window.Saves.getFlag("exploredNodes", {})).length);
const play = async (ids) => {
  for (const id of ids) {
    await page.evaluate((n) => window.__game.gotoNode(n), id);
    await page.waitForTimeout(110);
  }
};
/** snapshot() 内部会 flushExploredNodes() —— 与自动存档同一条落盘路径 */
const flush = () => page.evaluate(() => { window.__game.snapshot(); });

await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded" });
await ready();
await page.evaluate(() => localStorage.clear()); // 干净档 = 新玩家
await page.reload({ waitUntil: "domcontentloaded" });
await ready();

// ---------- A：第一局走 6 个节点 ----------
await page.evaluate(() => window.__game.newGame());
await page.waitForTimeout(700);
await play(["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6"]);
await flush();
const a = { panel: await statLine(), flag: await flagCount() };
check("A 新档走 6 个节点 → 面板 6 / 637", numOf(a.panel).visited === 6 && numOf(a.panel).total === EXPECT_TOTAL, a);
check("A 落盘 6 个节点", a.flag === 6, a);

// ---------- B：回标题再开新局，走 3 个新节点 ----------
await page.evaluate(() => window.__game.backToTitle());
await page.waitForTimeout(500);
await page.evaluate(() => window.__game.newGame());
await page.waitForTimeout(700);
await play(["prologue_7", "prologue_8", "prologue_9"]);
await flush();
const b = { panel: await statLine(), flag: await flagCount() };
check("B 新开一局后进度累加到 9 / 637（不归零，这是本缺陷的核心）", numOf(b.panel).visited === 9, b);
check("B 落盘 9 个节点", b.flag === 9, b);

// ---------- C：整页刷新 ----------
await page.reload({ waitUntil: "domcontentloaded" });
await ready();
const c = { panel: await statLine(), flag: await flagCount() };
check("C 整页刷新后仍是 9 / 637（持久化生效）", numOf(c.panel).visited === 9, c);

// ---------- D：老存档迁移 ----------
// 造一份「老档」：槽位快照里带 3 个已读节点，但 flags 里没有 exploredNodes
await page.evaluate(() => window.__game.newGame());
await page.waitForTimeout(700);
await play(["prologue_1", "prologue_2", "prologue_3"]);
const slotVisited = await page.evaluate(() => {
  window.__game.saveToSlot(1);
  return Object.keys(window.__game.snapshot().visitedNodes || {}).length;
});
await page.evaluate(() => {
  window.Saves.setFlag("exploredNodes", {}); // 抹掉累计键 = 老玩家档
  window.__game.state.exploredNodes = {};
  window.__game.backToTitle();
});
await page.waitForTimeout(400);
const d = await page.evaluate(async () => {
  window.__game.loadFromSlot(1);
  await new Promise((r) => setTimeout(r, 900));
  return {
    explored: Object.keys(window.__game.state.exploredNodes || {}).length,
    flagged: Object.keys(window.Saves.getFlag("exploredNodes", {})).length,
    node: window.__game.state.currentNode,
  };
});
check(
  `D 老存档（快照带 ${slotVisited} 个已读）读档后迁移补回`,
  d.explored >= Math.min(slotVisited, 3) && d.flagged === d.explored && d.node === "prologue_3",
  { slotVisited, ...d },
);

// ---------- E：清空所有数据后，累计不许被 flush 复活 ----------
await page.evaluate(() => window.__game.newGame());
await page.waitForTimeout(700);
await play(["prologue_1", "prologue_2", "prologue_3"]);
const beforeClear = await page.evaluate(() => {
  window.__game.snapshot();
  return Object.keys(window.Saves.getFlag("exploredNodes", {})).length;
});
const cleared = await page.evaluate(() => {
  window.Saves.clearAll();
  window.__game.state.visitedNodes = {};
  window.__game.state.exploredNodes = {};
  window.__game.state.playCount = 0;
  window.__game.gotoNode("prologue_1");   // 清空后再走一个节点会触发 flush
  window.__game.snapshot();
  return Object.keys(window.Saves.getFlag("exploredNodes", {})).length;
});
check(`E 清空前 ${beforeClear} 个 → 清空后走 1 个节点只有 1 个（旧累计不许复活）`, beforeClear >= 3 && cleared === 1, { beforeClear, cleared });

// ---------- F：流程图的锁标与底部计数跨刷新仍认得过走的路 ----------
const flowBefore = await page.evaluate(async () => {
  window.__game.gotoNode("prologue_8");
  window.__game.snapshot();
  window.__game.openOverlay("flowchart");
  await new Promise((r) => setTimeout(r, 250));
  const total = [...document.querySelectorAll(".flow-node")].length;
  const locked = [...document.querySelectorAll(".flow-node")].filter((n) => n.textContent.includes("🔒")).length;
  /* v3.5.441：页脚文案在 v3.5.435/437 改过两次 —— 现在是「主线节点 X / Y（Z%）· 全剧本 A / B（C%）」，
   本探针还在找旧的「已访问节点：N」，永远匹配不到（foot 恒 -1），F 项于是长期假红。
   口径取「全剧本 A」（累计已访问的剧本节点数），与统计面板「剧情进度」同源。 */
  const footText = document.querySelector(".overlay-body, #overlay-body")?.textContent || "";
  const foot = footText.match(/全剧本\s*(\d+)\s*\/\s*(\d+)/);
  window.__game.closeOverlay();
  return { total, locked, foot: foot ? Number(foot[1]) : -1 };
});
await page.reload({ waitUntil: "domcontentloaded" });
await ready();
const flowAfter = await page.evaluate(async () => {
  window.__game.openOverlay("flowchart");
  await new Promise((r) => setTimeout(r, 250));
  const total = [...document.querySelectorAll(".flow-node")].length;
  const locked = [...document.querySelectorAll(".flow-node")].filter((n) => n.textContent.includes("🔒")).length;
  /* v3.5.441：页脚文案在 v3.5.435/437 改过两次 —— 现在是「主线节点 X / Y（Z%）· 全剧本 A / B（C%）」，
   本探针还在找旧的「已访问节点：N」，永远匹配不到（foot 恒 -1），F 项于是长期假红。
   口径取「全剧本 A」（累计已访问的剧本节点数），与统计面板「剧情进度」同源。 */
  const footText = document.querySelector(".overlay-body, #overlay-body")?.textContent || "";
  const foot = footText.match(/全剧本\s*(\d+)\s*\/\s*(\d+)/);
  window.__game.closeOverlay();
  return { total, locked, foot: foot ? Number(foot[1]) : -1 };
});
check(
  "F 流程图刷新前后已解锁节点数一致（锁标与底部计数不再被刷新清掉）",
  flowBefore.total > 0 && flowAfter.locked === flowBefore.locked && flowAfter.foot === flowBefore.foot && flowBefore.foot >= 2,
  { before: flowBefore, after: flowAfter },
);

// ---------- 收尾 ----------
check("全程无 pageerror", errors.length === 0, errors);

console.log(
  fail.length
    ? `\nRESULT FAIL —— ${fail.length} 项未通过`
    : "\nRESULT PASS —— 剧情进度跨局累计、落盘、老档迁移全部符合预期",
);
await browser.close();
process.exit(fail.length ? 1 : 0);
