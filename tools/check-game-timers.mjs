/* 玩法计时器检查：停留提醒 / 自动跳过 / 已结算不许被抢（v3.5.368 起）
   ------------------------------------------------------------------
   为什么单独有它：`js/gamekit.js` 里有两个「无进展兜底」计时器 ——
     60 秒没进展 → 高亮「跳过这个玩法」并提示（nudgeTimer）
     180 秒没进展 → 自动中性收尾、直接跳过这一小段（autoSkipTimer）
   这两条从来没有任何自动化验证，而它们是玩家挂机时唯一会发生的事。
   更关键的是第三个场景：**已经结算出结果面板之后，计时器不能再把人踢走**
   （v3.5.172 修过一次同类问题，此后没有回归证据）。

   引擎为 e2e 留了口子：window.__GAME_KIT_TIMEOUTS__ = { nudge, autoSkip }（毫秒）。
   本脚本用短值把三条路径都跑出来，同时读源码确认默认值仍是 60000 / 180000。

   样本节点 afterword_timeline（默认 next = afterword_autumn）。
   前置：本地静态服务（默认 http://127.0.0.1:41799，可用 SAKURA_URL 覆盖）
   退出码：0 = 三条全过；1 = 有场景失败
   ------------------------------------------------------------------ */
import fs from "node:fs";
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const BASE = (process.env.SAKURA_URL || "http://127.0.0.1:41799").replace(/\/$/, "") + "/index.html";
const NODE = "afterword_timeline";
const NEXT = "afterword_autumn";
const CARD = ".timeline-card";

/* 时间线的正确顺序（标签串），C 场景要「真的结算成功」，得按正确顺序排 */
function timelineLabels() {
  const src = fs.readFileSync("js/script.js", "utf8");
  const start = src.indexOf("const SCRIPT = {");
  let body = src.slice(start + "const SCRIPT = ".length);
  body = body.slice(0, body.indexOf("\n};") + 2);
  const SCRIPT = new Function("return " + body)();
  const tl = SCRIPT[NODE]?.timeline;
  if (!tl) return [];
  const byId = new Map((tl.events || []).map((e) => [e.id, e.label || e.id]));
  return (tl.correctOrder || []).map((id) => byId.get(id)).filter(Boolean);
}
const ORDER = timelineLabels();

/* 默认值必须还是 60s / 180s —— 覆盖口子只给 e2e 用，不能把产品默认值改短 */
{
  const src = fs.readFileSync("js/gamekit.js", "utf8");
  const nudgeOk = /:\s*60000;/.test(src) && /nudge\)\s*>\s*0/.test(src);
  const autoOk = /:\s*180000;/.test(src);
  if (!nudgeOk || !autoOk) {
    console.log("阻断：gamekit.js 里 nudge/autoSkip 的默认值不再是 60000 / 180000，先核对再跑");
    process.exit(1);
  }
  console.log("默认值核对：nudge 60000ms / autoSkip 180000ms ✓");
}

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });   /* v3.5.441 */

async function openGame(kitTimeouts) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((t) => { window.__GAME_KIT_TIMEOUTS__ = t; }, kitTimeouts);
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game && window.Saves, null, { timeout: 20000 });
  await page.evaluate(async () => { try { await window.__game.ensureStory(); } catch {} });
  await page.waitForFunction(() => { try { return window.__game.isStoryReady(); } catch { return false; } }, null, { timeout: 20000 });
  await page.evaluate(() => { window.__GAYME_E2E = true; window.__game.newGame(); });
  await page.waitForTimeout(250);
  await page.evaluate((n) => { window.__game.gotoNode(n); }, NODE);
  const opened = await page.waitForFunction((sel) => !!document.querySelector(sel), CARD, { timeout: 15000 }).then(() => true).catch(() => false);
  return { page, errors, opened };
}

const results = [];

/* ---------- A：停留提醒（到点只提示，不跳节点） ---------- */
{
  const { page, errors, opened } = await openGame({ nudge: 900, autoSkip: 60000 });
  let detail = {};
  if (opened) {
    await page.waitForTimeout(1500);
    detail = await page.evaluate((sel) => ({
      nudged: !!document.querySelector(".game-help-bar.gh-nudge") || !!document.querySelector(".gh-nudge"),
      hint: (document.getElementById("flash-hint")?.textContent || "").trim(),
      node: window.__game.state.currentNode,
      cardAlive: !!document.querySelector(sel),
      active: window.GameLifecycle?.activeCount?.() ?? -1,
    }), CARD);
  }
  const ok = opened && detail.nudged && /停留有点久/.test(detail.hint || "")
    && detail.node === NODE && detail.cardAlive && errors.length === 0;
  results.push({
    name: "A 60s 停留提醒（短值 900ms）",
    ok,
    detail: opened ? detail : { why: "玩法层没打开" },
    errors,
    expect: "出现 gh-nudge + 提示「停留有点久」，节点不前进、层还在",
  });
  await page.close();
}

/* ---------- B：自动跳过（到点中性收尾、节点前进） ---------- */
{
  const { page, errors, opened } = await openGame({ nudge: 600, autoSkip: 2000 });
  let detail = {};
  if (opened) {
    // 等节点真的前进（自动跳过的收口），再回读现场
    await page.waitForFunction((n) => window.__game.state.currentNode === n, NEXT, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(200);
    detail = await page.evaluate((sel) => ({
      node: window.__game.state.currentNode,
      cardGone: !document.querySelector(sel),
      hint: (document.getElementById("flash-hint")?.textContent || "").trim(),
      active: window.GameLifecycle?.activeCount?.() ?? -1,
      layerMark: document.body.classList.contains("game-layer-open"),
      dialogVisible: !document.getElementById("dialog-box")?.classList.contains("hidden"),
    }), CARD);
  }
  const ok = opened && detail.node === NEXT && detail.cardGone && detail.active === 0
    && !detail.layerMark && /已自动跳过/.test(detail.hint || "") && errors.length === 0;
  results.push({
    name: "B 180s 自动跳过（短值 2000ms）",
    ok,
    detail: opened ? detail : { why: "玩法层没打开" },
    errors,
    expect: "节点前进到 afterword_autumn、层消失、活跃层 0、提示「已自动跳过这个玩法」",
  });
  await page.close();
}

/* ---------- C：已结算后计时器不许抢走结果面板 ---------- */
{
  // autoSkip 远小于「结算后剩余时间」的直觉值：故意压到 1500ms，结算必须发生在它之前，
  // 然后用 2.5s 观察 —— 若计时器没被 finish() 清掉，结果面板会被踢走、节点提前前进。
  const { page, errors, opened } = await openGame({ nudge: 400, autoSkip: 1500 });
  let detail = {};
  if (opened) {
    // 按正确顺序快速排满并确认（要赶在 autoSkip 之前）
    await page.evaluate(async (order) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const card = document.querySelector(".timeline-card");
      for (const label of order) {
        const pool = [...card.querySelectorAll(".timeline-pool .timeline-event")];
        const hit = pool.find((b) => (b.textContent || "").replace(/\s+/g, "").includes(label));
        hit?.click();
        await sleep(40);
      }
      card.querySelector(".timeline-confirm")?.click();
    }, ORDER);
    await page.waitForTimeout(500);
    const settled = await page.evaluate(() => ({
      reading: !!document.querySelector(".timeline-reading-close"),
      title: (document.querySelector(".timeline-reading-title")?.textContent || "").trim(),
      node: window.__game.state.currentNode,
    }));
    // 再等过 autoSkip 原本的触发点，结果面板必须还在
    await page.waitForTimeout(2500);
    detail = {
      settled,
      after: await page.evaluate(() => ({
        readingAlive: !!document.querySelector(".timeline-reading-close"),
        node: window.__game.state.currentNode,
        hint: (document.getElementById("flash-hint")?.textContent || "").trim(),
      })),
    };
  }
  const ok = opened && detail.settled?.reading && detail.settled?.node === NODE
    && detail.after?.readingAlive && detail.after?.node === NODE
    && !/已自动跳过/.test(detail.after?.hint || "") && errors.length === 0;
  results.push({
    name: "C 已结算后计时器不许抢走结果面板",
    ok,
    detail: opened ? detail : { why: "玩法层没打开" },
    errors,
    expect: "结算后结果面板一直在、节点停在原节点、没有「已自动跳过」提示",
  });
  await page.close();
}

await browser.close();

console.log("\n玩法计时器检查结果：");
for (const r of results) {
  console.log(`\n[${r.ok ? "PASS" : "FAIL"}] ${r.name}`);
  console.log("  期望：" + r.expect);
  console.log("  实测：" + JSON.stringify(r.detail));
  if (r.errors.length) console.log(`  pageerror ${r.errors.length}：${r.errors[0]}`);
}
const bad = results.filter((r) => !r.ok);
if (bad.length) {
  console.log(`\nRESULT FAIL —— ${bad.length}/${results.length} 个场景不通过`);
  process.exit(1);
}
console.log(`\nRESULT PASS —— ${results.length} 条计时器路径全部通过（默认值未改，覆盖只走 e2e 口子）`);
process.exit(0);
