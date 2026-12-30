/* 后日谈整条走通检查（v3.5.369 起）
   ------------------------------------------------------------------
   为什么单独有它：`tools/check-trueend-paths.mjs` 的 D 路径只验了「后日谈入口可达」
   （点到 afterword_three 就算过），而 afterword_entry → afterword_ending 之间还有
   37 个节点、5 个内嵌玩法（明信片印记 / 时间线排序 / 回信分拣 / 留言墙 / 校刊校对）、
   2 封自由写信、2 处三选项 —— 这整段此前没有任何自动化走过。
   `npm run test:play` 的 11 个画像对玩法层一贯走「兜底跳过」，等于这段的真实可玩性
   从来没被验证：只要某个玩法的确认键点不到、或者结果分支缺 next 卡住，玩家就会
   「能进但走不完」，而 unit 层与 playtest 全绿。

   本脚本用真浏览器从标题页「樱海后日谈」进入，逐个节点推进、逐个玩法规规矩矩
   玩完（不是跳过），一直走到结局屏，校验：
     ① 真的落到 afterword_ending 且结局屏显示「后日谈」；
     ② 结局 id `afterword` 已写进图鉴（Saves.isEndingUnlocked）；
     ③ 五个玩法都真的被结算过（计数 ≥1，证明没被跳过）；
     ④ 全程 pageerror 为 0。

   用法：
     PLAYWRIGHT_BROWSERS_PATH=... GAYME_CHROMIUM=... node tools/check-afterword-run.mjs
   前置：本地静态服务（默认 http://127.0.0.1:41799，可用 SAKURA_URL 覆盖）
   退出码：0 = 全过；1 = 没走到结局 / 图鉴没写入 / 有玩法没玩到 / 有 pageerror
   ------------------------------------------------------------------ */
import fs from "node:fs";
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const BASE = (process.env.SAKURA_URL || "http://127.0.0.1:41799").replace(/\/$/, "") + "/index.html";

/* ---------- 第一步：从剧本里取出五个玩法的「正确操作计划」 ----------
   玩法层渲染后 DOM 里只有 label 文本、没有 id（渲染时故意不带内部 id），
   所以计划表用 label 作为键：左条目标签 → 右侧目标标签、时间线的正确顺序。 */
function buildPlan() {
  const src = fs.readFileSync("js/script.js", "utf8");
  const start = src.indexOf("const SCRIPT = {");
  let body = src.slice(start + "const SCRIPT = ".length);
  body = body.slice(0, body.indexOf("\n};") + 2);
  const SCRIPT = new Function("return " + body)();
  const plan = { postcard: [], timeline: [], triage: {}, wall: {}, proofread: {} };

  // 明信片：任选前 2 枚即可（所有组合都有 interpretations 或 fallback）
  const pc = SCRIPT.afterword_postcard?.postcard;
  if (pc) plan.postcard = (pc.stamps || []).slice(0, Math.max(1, Number(pc.max) || 2)).map((s) => s.label || s.id);

  // 时间线：correctOrder 里每个 id 对应的 label，按正确顺序排
  const tl = SCRIPT.afterword_timeline?.timeline;
  if (tl) {
    const byId = new Map((tl.events || []).map((e) => [e.id, e.label || e.id]));
    plan.timeline = (tl.correctOrder || []).map((id) => byId.get(id)).filter(Boolean);
  }

  // 回信分拣：correctMapping 是 note.id → reply.id
  const tg = SCRIPT.afterword_mailbox_triage?.triage;
  if (tg) {
    const notes = new Map((tg.notes || []).map((n) => [n.id, n.label || n.id]));
    const replies = new Map((tg.replies || []).map((r) => [r.id, r.label || r.id]));
    for (const [noteId, replyId] of Object.entries(tg.correctMapping || {})) {
      const left = notes.get(noteId);
      const right = replies.get(replyId);
      if (left && right) plan.triage[left] = right;
    }
  }

  // 留言墙 / 校刊校对：条目的 target 字段直接就是正确位置 id
  for (const [kind, nodeId, itemsKey, binsKey] of [
    ["wall", "afterword_wall", "notes", "bins"],
    ["proofread", "afterword_proofread", "cards", "bins"],
  ]) {
    const cfg = SCRIPT[nodeId]?.[kind];
    if (!cfg) continue;
    const bins = new Map((cfg[binsKey] || []).map((b) => [b.id, b.label || b.id]));
    for (const item of cfg[itemsKey] || []) {
      const left = item.label || item.id;
      const right = bins.get(item.target);
      if (left && right) plan[kind][left] = right;
    }
  }
  return plan;
}

const plan = buildPlan();
console.log("操作计划：");
console.log("  明信片印记  ", plan.postcard.join(" + ") || "(空)");
console.log("  时间线顺序  ", plan.timeline.join(" → ") || "(空)");
for (const kind of ["triage", "wall", "proofread"]) {
  const pairs = Object.entries(plan[kind]);
  console.log(`  ${kind.padEnd(10)}`, pairs.length ? pairs.map(([l, r]) => `${l}→${r}`).join(" / ") : "(空)");
}

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });   /* v3.5.441 */
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: "load" });
await page.waitForFunction(() => window.__game && window.Saves, null, { timeout: 20000 });
await page.evaluate(async () => { try { await window.__game.ensureStory(); } catch {} });
await page.waitForFunction(() => { try { return window.__game.isStoryReady(); } catch { return false; } }, null, { timeout: 20000 });

// 预置：后日谈需要真结局已解锁（走 Saves 公开 API，避开 localStorage 与内存缓存不同步）
await page.evaluate(() => {
  try { window.Saves.unlockEnding("true_end"); } catch {}
  window.__GAYME_E2E = true;
  window.__game.newGame();
});
await page.waitForTimeout(300);

// 从标题页「樱海后日谈」进入（后日谈是独立入口，不走节点直跳，尽量贴近真人路径）
const entered = await page.evaluate(() => {
  try { window.__game.backToTitle(); } catch {}
  const btn = document.querySelector('#title-screen button[data-action="afterword"]');
  if (!btn) return { ok: false, why: "标题页没有 data-action=afterword 按钮" };
  btn.click();
  return { ok: true, text: (btn.textContent || "").trim() };
});
if (!entered.ok) {
  console.log(`\n阻断：${entered.why}`);
  await browser.close();
  process.exit(1);
}
console.log(`\n已点标题页按钮「${entered.text}」，开始推进整条后日谈…\n`);
await page.waitForTimeout(900);

/* ---------- 第二步：真浏览器推进（对白 / 选项 / 写信 / 五个玩法） ----------
   AW_PLAYWRONG=1 时故意玩错：时间线倒着排、三个匹配玩法都选错的那一列 ——
   用来验证 retry 分支也能走到底（剧本里 timeline / triage 的 success 与 retry
   都没写 next，全靠节点默认 next 兜底，这条路必须实测）。 */
const PLAY_WRONG = process.env.AW_PLAYWRONG === "1";
const result = await page.evaluate(async ({ plan, maxSteps, playWrong }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const played = { postcard: 0, timeline: 0, triage: 0, wall: 0, proofread: 0 };
  const trace = [];
  let steps = 0;

  const txt = (el) => (el?.textContent || "").replace(/\s+/g, "").trim();

  for (let i = 0; i < maxSteps; i += 1) {
    steps = i;
    const st = window.__game.state;

    // ① 结局屏
    const ending = document.getElementById("ending-screen");
    if (ending && !ending.classList.contains("hidden")) {
      return {
        done: "ending",
        node: st.currentNode,
        steps,
        played,
        title: txt(document.getElementById("ending-title")),
        type: txt(document.getElementById("ending-type")),
        trace,
      };
    }

    // ② 结果面板的「继续」（postcard-reading-close / timeline-reading-close / …）
    const readingBtn = document.querySelector('[class$="-reading-close"]');
    if (readingBtn) {
      // 记下结果标题：用它区分 success / retry 分支真的走了哪一条
      const title = txt(readingBtn.parentElement?.querySelector('[class$="-reading-title"]'));
      if (title) trace.push("读结果:" + title);
      readingBtn.click();
      await sleep(320);
      continue;
    }

    // ③ 明信片印记：选够 → 确认 → （结果面板由 ② 收）
    const pc = document.querySelector(".postcard-card");
    if (pc) {
      const confirm = pc.querySelector(".postcard-confirm");
      if (confirm && !confirm.disabled) { confirm.click(); played.postcard += 1; trace.push("postcard:确认"); await sleep(400); continue; }
      const unsel = [...pc.querySelectorAll(".postcard-stamp")].find((s) => !s.classList.contains("selected"));
      if (unsel) { unsel.click(); await sleep(150); continue; }
      await sleep(250); continue;
    }

    // ④ 时间线：按正确顺序点，排满后确认
    const tlc = document.querySelector(".timeline-card");
    if (tlc) {
      const confirm = tlc.querySelector(".timeline-confirm");
      if (confirm && !confirm.disabled) { confirm.click(); played.timeline += 1; trace.push("timeline:确认"); await sleep(400); continue; }
      const pool = [...tlc.querySelectorAll(".timeline-pool .timeline-event")];
      const seq = playWrong ? [...plan.timeline].reverse() : plan.timeline;
      let pick = null;
      for (const label of seq) {
        const hit = pool.find((b) => txt(b).includes(label));
        if (hit) { pick = hit; break; }
      }
      (pick || pool[0])?.click();
      await sleep(150);
      continue;
    }

    // ⑤ 双列匹配三玩法（回信分拣 / 留言墙 / 校刊校对）
    let matchCard = null;
    let matchKind = null;
    for (const kind of ["triage", "wall", "proofread"]) {
      const card = document.querySelector(`.${kind}-card`);
      if (card) { matchCard = card; matchKind = kind; break; }
    }
    if (matchCard) {
      const kind = matchKind;
      const confirm = matchCard.querySelector(`.${kind}-confirm`);
      if (confirm && !confirm.disabled) {
        confirm.click();
        played[kind] += 1;
        trace.push(`${kind}:确认`);
        await sleep(400);
        continue;
      }
      const selected = matchCard.querySelector(`.${kind}-selected`);
      const leftSel = `.${kind}-note, .${kind}-quote`;
      const rights = [...matchCard.querySelectorAll(`.${kind}-reply, .${kind}-bin`)];
      if (!selected) {
        // 还没选左边：挑第一张未归类的
        const pending = [...matchCard.querySelectorAll(leftSel)].find((b) => !b.classList.contains(`${kind}-assigned`));
        if (pending) { pending.click(); await sleep(150); continue; }
      } else {
        // 已选中左边：按计划点对应的右侧目标，查不到就点第一个；
        // playWrong 时反过来挑「不是正确目标」的那一列
        const leftLabel = txt(selected.querySelector("strong"));
        const target = plan[kind]?.[leftLabel];
        let hit = target ? rights.find((b) => txt(b).includes(target)) : null;
        if (playWrong && rights.length > 1) {
          /* 故意玩错要「轮换错配」而不是全塞同一列：分拣玩法 exclusiveBin 一个回应只对应
             一封信，全塞同一列会互相踢掉、永远凑不齐（第一版这么写跑成 419 步死循环）。
             轮换是双射，能真的全错并结算 retry。 */
          const idx = target ? rights.findIndex((b) => txt(b).includes(target)) : -1;
          hit = rights[(idx < 0 ? 0 : idx + 1) % rights.length];
        }
        (hit || rights[0])?.click();
        await sleep(150);
        continue;
      }
      await sleep(250);
      continue;
    }

    // ⑥ 自由写信：填一句再寄出
    const ta = document.querySelector("#choices textarea, #letter-input");
    if (ta) {
      ta.focus();
      ta.value = "我想把这段日子写下来，寄给以后的自己。";
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(120);
      const send = [...document.querySelectorAll("#choices button, .letter-actions button")]
        .find((b) => /寄出|发送|提交/.test(b.textContent || ""));
      if (send) { send.click(); await sleep(700); continue; }
    }

    // ⑦ 选项
    const btns = [...document.querySelectorAll("#choices .choice-btn, #choices button")]
      .filter((b) => b.offsetParent !== null && !/寄出|发送/.test(b.textContent || ""));
    if (btns.length) {
      trace.push("choice:" + txt(btns[0]).slice(0, 14));
      btns[0].click();
      await sleep(560);
      continue;
    }

    // ⑧ 普通对白
    document.getElementById("dialog-box")?.click();
    await sleep(150);
  }
  return { done: "timeout", node: window.__game.state.currentNode, steps, played, trace };
}, { plan, maxSteps: Number(process.env.AW_MAX_STEPS || 420), playWrong: PLAY_WRONG });

/* ---------- 第三步：判定 ---------- */
const after = await page.evaluate(() => ({
  endingUnlocked: (() => { try { return window.Saves.isEndingUnlocked("afterword"); } catch { return false; } })(),
  node: window.__game.state.currentNode,
}));

await browser.close();

const fail = [];
if (result.done !== "ending") fail.push(`没走到结局屏（停在节点 ${result.node}，${result.steps} 步）`);
if (result.node !== "afterword_ending") fail.push(`终点节点不是 afterword_ending（实际 ${result.node}）`);
if (!after.endingUnlocked) fail.push("图鉴里没有 afterword 结局");
for (const kind of ["postcard", "timeline", "triage", "wall", "proofread"]) {
  if (!result.played[kind]) fail.push(`玩法没被结算过：${kind}`);
}
if (errors.length) fail.push(`pageerror ${errors.length} 条：${errors[0]}`);

console.log("\n结果：");
console.log(`  终点节点   ${result.node}`);
console.log(`  结局屏     ${result.title || "(空)"} / ${result.type || "(空)"}`);
console.log(`  图鉴写入   ${after.endingUnlocked ? "afterword ✓" : "✗ 缺失"}`);
console.log(`  步数       ${result.steps}`);
console.log(`  玩法结算   ${Object.entries(result.played).map(([k, v]) => `${k}:${v}`).join("  ")}`);
console.log(`  pageerror  ${errors.length}`);
if (result.trace.length) console.log(`  轨迹片段   ${result.trace.slice(0, 12).join(" | ")}`);
console.log(`  结果分支   ${result.trace.filter((t) => t.startsWith("读结果:")).join("  ") || "(无)"}`);

if (fail.length) {
  console.log("\nRESULT FAIL");
  fail.forEach((line) => console.log("  - " + line));
  process.exit(1);
}
console.log("\nRESULT PASS —— 后日谈从标题页入口一路走到 afterword_ending，五个玩法全部真实结算");
process.exit(0);
