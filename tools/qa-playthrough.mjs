/* 整局连贯试玩探针（v3.5.384 起，仍属"半自动"）
   ==================================================================
   和 test:defects 的分工：
     - test:defects 是「按节点点名 + 断言」，覆盖广但不连贯；
     - 这个探针是「真的从标题点开始、一路点对话框」，只在真实连续流程里才会暴露的问题
       （点了没反应、正文空白、状态不同步、层没关干净）上补位。

   当前能做到：从标题 → 第 1~3 日（约 80 个节点）连续推进，自动处理 4 类自定义层：
     ① 新手引导层 #tutorial-layer（点「开始故事」）
     ② gamekit / minigame 层（点「跳过这个玩法」.gh-skip / .mg-skip）
     ③ 梦境层 #dream-layer（「✕ 醒来」/「合上」）
     ④ 自由写信层（选项按钮；空信会被拒并提示，不影响推进）

   已知边界（别再当缺陷查）：
     - constellation（星图连线）层的跳过键在 gamekit 说明栏里，若说明栏处于折叠态就要先展开；
     - 「万能兜底点最短文本按钮」可能点到读档/返回标题，导致 nodeEnterSeq 回退 —— 看到
       seq 变小说明是探针自己作了，不是游戏状态错乱；
     - 选项节点会隐藏 #dialog-box，所以「对话框被隐藏」不能一律当层挡住（否则永远点不到选项）。

   用法：node tools/qa-playthrough.mjs --label=路线A --picks=0 [--max=2500] [--w=390 --h=844] [--scale=1.3]
   退出码：0 = 无 issue 且到达结局；1 = 有问题或没走到结局。
   ==================================================================
   目的：不跳节点、不直调 gotoNode，从标题点「开始新游戏」一路点到底，
   每条路线走到结局，记录任何「玩家会觉得卡住」的信号：
     - pageerror / console error
     - 正文空白（非打字中却没有文字）
     - 点了没反应（连续 K 次点击 nodeId / 场景都没变）
     - 选项出现但一个都点不动
     - 小游戏跳过失败 / 限时消息卡住
*/
import { chromium } from "playwright-core";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";

const URL_BASE = (process.argv.find((a) => a.startsWith("--url="))?.slice(6) || "http://127.0.0.1:41799").replace(/\/$/, "");
const W = Number(process.argv.find((a) => a.startsWith("--w="))?.slice(4) || 390);
const H = Number(process.argv.find((a) => a.startsWith("--h="))?.slice(4) || 844);
/* v3.5.450：支持 --scale —— 界面字号放大是玩家真实会开的档，而放大同时改变布局高度、
   按钮尺寸与可滚区，整局连贯试玩此前只在 100% 下跑过。 */
const SCALE = Number(process.argv.find((a) => a.startsWith("--scale="))?.slice(8) || 1);
/* 路线：每次遇到选项时按 picks 里的序列循环取 */
const picks = (process.argv.find((a) => a.startsWith("--picks="))?.slice(8) || "0").split("").map(Number);
const label = process.argv.find((a) => a.startsWith("--label="))?.slice(8) || "route";
const MAX_STEPS = Number(process.argv.find((a) => a.startsWith("--max="))?.slice(6) || 1200);

const errors = [];
const issues = [];
let steps = 0;
let pickIdx = 0;
let emptyText = 0;
let stuckStreak = 0;
let clickFails = 0;
let dhStreak = 0;
let lastSig = "";

const browser = await chromium.launch(chromiumLaunchOptions({ headless: true }));
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`.slice(0, 160)));
page.on("console", (m) => { if (m.type() === "error") errors.push(`[console] ${m.text()}`.slice(0, 160)); });

await page.goto(`${URL_BASE}/index.html`, { waitUntil: "domcontentloaded" });
if (SCALE !== 1) {
  await page.evaluate((v) => localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: v })), SCALE);
  await page.reload({ waitUntil: "domcontentloaded" });
}
await page.evaluate(() => window.Saves?.clearAll?.());
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => !!window.__game, null, { timeout: 15000 });

/* 点「开始新游戏」——原生 confirm 一律接受 */
page.on("dialog", (d) => d.accept());
await page.click('#title-screen [data-action="new"]');
await page.waitForTimeout(600);

const visible = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return false;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return !el.classList.contains("hidden") && cs.display !== "none" && cs.visibility !== "hidden" && r.height > 0;
}, sel);

/* v3.5.431：点不到 #dialog-box 时补一份现场诊断 —— 原来只报「Timeout 1500ms」，
   分不清是「元素在视口外」「被别的元素挡住」还是「pointer-events 被关」。
   玩家在真机上也会遇到同样三种情况，所以这份诊断是查缺陷的第一手证据。 */
const diagDialog = () => page.evaluate(() => {
  const box = document.querySelector("#dialog-box");
  if (!box) return { err: "no #dialog-box" };
  const r = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const cx = r.x + r.width / 2;
  const cy = Math.min(r.y + r.height / 2, window.innerHeight - 6);
  const top = document.elementFromPoint(cx, cy);
  const layers = [];
  let n = top;
  while (n && n !== document.documentElement) {
    if (n.id || (n.className && String(n.className).trim())) layers.push(`${n.tagName}#${n.id}.${String(n.className).slice(0, 40)}`);
    n = n.parentElement;
  }
  return {
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    vh: window.innerHeight, vw: window.innerWidth,
    inView: r.top >= 0 && r.bottom <= window.innerHeight,
    pointerEvents: cs.pointerEvents, visibility: cs.visibility, display: cs.display, opacity: cs.opacity,
    cls: String(box.className).slice(0, 80),
    topAtCenter: top ? `${top.tagName}#${top.id}.${String(top.className).slice(0, 40)}` : "null",
    topChain: layers.slice(0, 5),
    /* 中心点在视口外时 elementFromPoint 返回 null，正是 Playwright 点不到的常见原因 */
    centerOffscreen: cx < 0 || cx > window.innerWidth || cy < 0 || cy > window.innerHeight,
  };
});
const clickDialog = async (i) => {
  try {
    await page.click("#dialog-box", { timeout: 1500 });
    return true;
  } catch (e) {
    const d = await diagDialog();
    /* v3.5.431：snap 与点击之间界面可能已经切走（对白打完 400ms 后信纸层自动弹出并收起对话框），
       这时 Playwright 点不到 #dialog-box 是**正常**的 —— 玩家也一样无处可点，等层里的按钮即可。
       只有「对话框还在屏上却点不到」才算缺陷。 */
    if (d.display === "none" || d.rect.h === 0) return true;
    if (clickFails++ < 3) {
      issues.push(`step${i} 对话框点不到: ${String(e.message).split("\n")[0].slice(0, 70)} | diag=${JSON.stringify(d)}`);
      /* 顺手留一张现场截图（qa-results/），人工看图比读 JSON 快 */
      try {
        await page.screenshot({ path: `qa-results/click-fail-${label}-${i}.png` });
      } catch {}
    }
    return false;
  }
};

/* v3.5.431：选项节点几何采样 —— 量「选项列表」和「对话框」在屏上是否重叠，
   以及对话框正文中心点最终被谁接走。窄屏 + 130% 字号下选项两行起步，
   两者重叠时正文尾巴会被按钮盖住（玩家读不全）。只在 --choices-geo=1 时收集。 */
const GEO = process.argv.includes("--choices-geo=1");
const geoRows = [];
const sampleChoicesGeo = (i, node) => page.evaluate(() => {
  const box = document.querySelector("#dialog-box");
  const cont = document.querySelector("#choices");
  const tx = document.querySelector("#dialog-text");
  if (!box || !cont) return null;
  const br = box.getBoundingClientRect();
  const cr = cont.getBoundingClientRect();
  const tr = tx ? tx.getBoundingClientRect() : null;
  const overlap = Math.max(0, Math.min(br.bottom, cr.bottom) - Math.max(br.top, cr.top));
  let topAt = null;
  if (tr && tr.height > 0) {
    const el = document.elementFromPoint(tr.x + tr.width / 2, Math.min(tr.y + tr.height / 2, window.innerHeight - 2));
    topAt = el ? `${el.tagName}#${el.id}` : "null";
  }
  return {
    box: { y: Math.round(br.top), h: Math.round(br.height), hidden: box.classList.contains("hidden") },
    choices: { y: Math.round(cr.top), h: Math.round(cr.height), n: cont.querySelectorAll(".choice-btn").length },
    text: { y: tr ? Math.round(tr.top) : null, h: tr ? Math.round(tr.height) : null },
    overlap: Math.round(overlap), textCenterHit: topAt, vh: window.innerHeight, vw: window.innerWidth,
  };
}).then((g) => { if (g) geoRows.push({ i, node, ...g }); }).catch(() => {});

const snap = () => page.evaluate(() => ({
  /* 字段名是 cur（不是 nodeId）；nodeEnterSeq 每次进节点自增，是最可靠的进度判据 */
  node: window.__game?.state?.currentNode || "",
  seq: window.__game?.state?.nodeEnterSeq ?? -1,
  inGame: !!window.__game?.state?.inGame,
  typing: !!window.__game?.state?.isTyping,
  text: (document.querySelector("#dialog-text")?.textContent || "").trim(),
  /* v3.5.433：正文翻页也算「点了一下有反应」—— 长段落（320×480@130% 有 270 个溢出节点）
     点击是「先翻页、翻到底才推进」，此前判据只看 node/seq/textLen，把正常翻页当成「点了没反应」
     （整局试玩 picks=0 在 sy4_normal_1/2/3 三个 181/171/207 字节点连报 3 条假红，EXIT=1）。 */
  scrollTop: Math.round(document.querySelector("#dialog-text")?.scrollTop || 0),
  ending: document.querySelector("#ending-screen")?.classList.contains("hidden") === false,
  endingId: (document.querySelector("#ending-title")?.textContent || "").trim(),
  choices: Array.from(document.querySelectorAll("#choices:not(.hidden) .choice-btn")).map((b) => (b.textContent || "").trim().slice(0, 10)),
  /* 通用玩法层检测：不枚举 class，直接看对话框中心点被谁挡住 ——
     枚举法已经漏过 constellation（#constellation-layer）和 dream（#dream-layer）两次 */
  blocker: (() => {
    const box = document.querySelector("#dialog-box");
    if (!box) return "";
    /* 玩法层是通过给 #dialog-box 加 hidden 来盖住对话的（createShell 的 keepDialog 例外），
       所以「对话框被隐藏」本身就是有层的最强信号 —— 光看 elementFromPoint 会漏 */
    /* 注意：选项节点也会隐藏对话框（选项自己有容器），这时不算「被层盖住」，
       否则选项分支永远轮不到 —— 第一版探针就因此卡在 day2_choice 空转 400 步 */
    if (box.classList.contains("hidden")) {
      const hasChoice = document.querySelectorAll("#choices:not(.hidden) .choice-btn").length > 0;
      return hasChoice ? "" : "dialog-hidden";
    }
    const r = box.getBoundingClientRect();
    if (r.height < 10) return "";
    const top = document.elementFromPoint(r.x + r.width / 2, Math.min(r.y + r.height / 2, window.innerHeight - 6));
    if (!top || top === box || box.contains(top)) return "";
    /* #choices 容器本身会覆盖在对话框上方（空容器也会），它不是玩法层，必须先排除 */
    if (top.closest("#choices, .choices")) return "";
    const layer = top.closest("[class$='-layer'], .mg-overlay, .game-help-bar");
    return (layer ? (layer.id || layer.className) : (top.id || top.className || top.tagName) || "").toString().slice(0, 40);
  })(),
}));

/* v3.5.435：多周目整局回归（--loops=N）。
   此前探针只跑一周目，而「打完结局 → 返回标题 → 开始新游戏」是玩家必走的第二周目入口：
   loopCount 是否累加、顶栏循环标记是否挂上、序章是否切到二周目文本，从来没有机器验证过。
   一圈到结局屏后点「返回标题」再点「开始新游戏」，把每圈起点读到的 loopCount/循环标记记进 loopTrace，
   最后由收尾断言把关（普通结局每圈应 +1，真结局清零）。 */
const LOOPS = Math.max(1, Number(process.argv.find((a) => a.startsWith("--loops="))?.slice(8) || 1));
const loopTrace = [];
const loopEndings = [];
/* v3.5.435：多周目「差异文本」取证 —— 进入节点时按当时的 loopCount 算出「应显示的 loopText 段」，
   等正文打字结束（!typing）后与屏上文字比对。此前只有「计数对不对」，没人验证过 loopText 真的换了：
   实测 prologue_5 的 loopText[2] 才是三周目文本，一/二周目共用原文 —— 用「两圈文本必须不同」判会整片假红，
   必须按段比对。 */
const loopChecks = [];
const loopExpect = {};
let lastTextNode = "";
for (let loop = 0; loop < LOOPS; loop++) {
  if (loop > 0) {
    const backClicked = await page.evaluate(() => {
      const b = document.querySelector('#ending-screen [data-action="title"]');
      if (!b) return false;
      b.click();
      return true;
    });
    await page.waitForTimeout(900);
    const newClicked = await page.evaluate(() => {
      const b = document.querySelector('#title-screen [data-action="new"]');
      if (!b) return false;
      b.click();
      return true;
    });
    await page.waitForTimeout(1400);
    const lt = await page.evaluate(() => ({
      loop: window.__game?.state?.loopCount ?? -1,
      flag: window.Saves?.getFlag?.("loopCount", -1) ?? -2,
      dayLoop: document.querySelector("#day-bar")?.dataset?.loop || "",
      node: window.__game?.state?.currentNode || "",
      text: (document.querySelector("#dialog-text")?.textContent || "").replace(/\s+/g, "").slice(0, 24),
    }));
    loopTrace.push({ loop, backClicked, newClicked, ...lt });
    if (!backClicked) issues.push(`第 ${loop + 1} 圈：结局屏找不到「返回标题」`);
    if (!newClicked) issues.push(`第 ${loop + 1} 圈：标题屏找不到「开始新游戏」`);
    console.log(`  ⇒ 第 ${loop + 1} 圈起点 loop=${lt.loop} flag=${lt.flag} dayLoop=${lt.dayLoop || "无"} node=${lt.node}`);
  }
  // 每圈重置换行/卡死/隐藏计数，避免上一圈的抖动算到这一圈头上
  lastSig = "";
  lastTextNode = "";
  stuckStreak = 0;
  emptyText = 0;
  dhStreak = 0;
  for (let i = 0; i < MAX_STEPS; i++) {
    const s = await snap();
    steps += 1;
    /* 节点一换就问一次「此刻该显示哪一段 loopText」，并记在本圈名下 */
    if (s.node && s.node !== lastTextNode && !s.ending) {
      lastTextNode = s.node;
      const expect = await page.evaluate((id) => {
        const n = window.SCRIPT?.[id];
        if (!n || !Array.isArray(n.loopText)) return null;
        const idx = Math.min(window.__game?.state?.loopCount ?? 0, n.loopText.length - 1);
        return String(n.loopText[idx] || "");
      }, s.node).catch(() => null);
      if (expect) loopExpect[`${loop}:${s.node}`] = { expect, done: false };
    }
    /* 正文打字结束、屏上有字、且没被玩法层盖住时才比对。
       玩法层节点（minigame / collage / puzzle / scent…）会隐藏 #dialog-box 自己作画，
       正文压根没写进 #dialog-text —— 不排除这些节点会把上一屏的残留文本当成「不符」，实测假红 92 条。 */
    if (s.node && !s.typing && s.text && !s.blocker) {
      const key = `${loop}:${s.node}`;
      const rec = loopExpect[key];
      if (rec && !rec.done) {
        const nz = (x) => String(x || "").replace(/[\s\u2060\u200b-\u200d\ufeff]/g, "").slice(0, 12);
        const showHead = nz(s.text);
        const expHead = nz(rec.expect);
        const ok = showHead.length >= 4 && (expHead.startsWith(showHead) || showHead.startsWith(expHead));
        rec.tries = (rec.tries || 0) + 1;
        /* 命中就定案；连续 4 次对不上才判红（有的节点正文在转场后一拍才写入） */
        if (ok || rec.tries >= 4) {
          rec.done = true;
          loopChecks.push({ loop, node: s.node, ok, expect: expHead, shown: showHead });
        }
      }
    }
  if (i % 60 === 0) console.log(`  …step${i} node=${s.node} seq=${s.seq} 结局=${s.ending}`);
  if (s.ending) break;

  /* 新手引导层：首次进入必弹，挡住对话框，点「开始故事」关掉 */
  if (await visible("#tutorial-layer")) {
    await page.click("#tutorial-layer .tutorial-ok", { timeout: 3000 }).catch(() => issues.push(`step${i} 教程层关不掉`));
    await page.waitForTimeout(200);
    continue;
  }

  /* 转场间隙：#dialog-box 会短暂 hidden（淡入淡出），这不是「被层盖住」。
     连续很多次仍然如此才说明真的有层没出口 */
  if (s.blocker === "dialog-hidden") {
    /* 有两种情况都会让对话框隐藏：① 转场淡入淡出的瞬间 ② 玩法层（层自己会隐藏对话）。
       区分办法只有一个 —— 场上有没可点的层按钮。有就走脱身，没有才当转场继续等。 */
    const hasLayerBtn = await page.evaluate(() => {
      /* v3.5.431：信件节点（#choices 全屏层）现在会主动收起 #dialog-box，
         于是它看起来和「转场淡出」一样是 dialog-hidden。区分点：层里有没有可点的信纸/选项。
         没有这一条，探针会在每封信上空转 9 次再误报「对话框连续隐藏」。 */
      if (document.querySelector("#choices:not(.hidden) .choice-btn, #choices:not(.hidden) textarea")) return true;
      if (document.querySelector(".gh-skip, .mg-skip")) return true;
      return Array.from(document.querySelectorAll("[class$='-layer'] button, #game > .game-layer button"))
        .some((b) => !b.disabled && b.offsetParent !== null);
    });
    if (!hasLayerBtn) {
      dhStreak++;
      await page.waitForTimeout(180);
      if (dhStreak === 9) issues.push(`step${i} 对话框连续 9 次隐藏、无选项、无可点层`);
      if (dhStreak > 40) { issues.push(`step${i} 对话框一直恢复不了，中止`); break; }
      continue;
    }
  }
  dhStreak = 0;

  /* 玩法层（minigame / gamekit / constellation / dream / echo …）：通用脱身 */
  if (s.blocker) {
    const r = await page.evaluate(() => {
      const bar = document.querySelector(".game-help-bar.gh-modal");
      if (bar) { const t = bar.querySelector(".gh-toggle"); if (t) { t.click(); return "toggle"; } }
      for (const sel of [".gh-skip", ".mg-skip", ".mg-overlay button.skip"]) {
        const b = document.querySelector(sel);
        if (b) { b.click(); return "skip" + sel; }
      }
      const btns = Array.from(document.querySelectorAll("[class$='-layer'] button, .mg-overlay button, #game > .game-layer button"))
        .filter((b) => !b.disabled && b.offsetParent !== null);
      /* 1) 明确的逃逸词 */
      const words = ["跳过这个玩法", "醒来", "合上", "关闭", "退出", "稍后", "以后再说", "先不写"];
      for (const w of words) {
        const b = btns.find((x) => (x.textContent || "").trim().includes(w));
        if (b) { b.click(); return "text:" + w; }
      }
      /* 2) 万能兜底：点文本最短的那个（通常是关闭/确定/继续这类一次就能走的键） */
      if (btns.length) {
        const pick = btns.slice().sort((a, b) => (a.textContent || "").trim().length - (b.textContent || "").trim().length)[0];
        pick.click();
        return "btn:" + (pick.textContent || "").trim().slice(0, 10);
      }
      return "none";
    });
    if (r === "none") issues.push(`step${i} 层 ${s.blocker} 挡住了对话框，找不到出口`);
    await page.waitForTimeout(r.startsWith("skip") ? 300 : 220);
    continue;
  }

  /* 正文空白（不在打字中却读不到任何字） */
  if (s.inGame && !s.typing && s.text.length === 0) {
    emptyText++;
    if (emptyText <= 3) issues.push(`step${i} 正文空白 node=${s.node}`);
  }

  /* 有选项：按路线选 */
  if (s.choices.length > 0) {
    if (GEO) await sampleChoicesGeo(i, s.node);
    const k = picks[pickIdx % picks.length] % s.choices.length;
    pickIdx++;
    const ok = await page.evaluate((idx) => {
      const b = document.querySelectorAll("#choices:not(.hidden) .choice-btn")[idx];
      if (!b) return false;
      b.click();
      return true;
    }, k);
    if (!ok) issues.push(`step${i} 选项点不动 node=${s.node}`);
    await page.waitForTimeout(220);
    lastSig = "";
    continue;
  }

  /* 普通推进：打字中点一下跳过，否则点一下推进 */
  const before = `${s.node}|${s.seq}|${s.text.length}|${s.scrollTop}`;
  await clickDialog(i);
  await page.waitForTimeout(90);
  const s2 = await snap();
  const after = `${s2.node}|${s2.seq}|${s2.text.length}|${s2.scrollTop}`;
  /* 结局节点：showEnding 挂在 onTextComplete 的 setTimeout(…,1000) 里，
     点完最后一次要等约 1 秒结局屏才出来 —— 这段不能算「点了没反应」 */
  if (after === before && !s2.typing && !s2.ending) {
    await page.waitForTimeout(1300);
    const se = await snap();
    if (se.ending) break;
  }
  if (after === before && !s2.typing) {
    /* 再给一次机会（有些节点有转场动画） */
    await clickDialog(i);
    await page.waitForTimeout(160);
    const s3 = await snap();
    if (`${s3.node}|${s3.seq}|${s3.text.length}|${s3.scrollTop}` === before && !s3.ending && !s3.blocker && s3.choices.length === 0) {
      stuckStreak++;
      if (stuckStreak <= 3) issues.push(`step${i} 点了没反应 node=${s3.node} textLen=${s3.text.length}`);
      if (stuckStreak >= 6) { issues.push(`step${i} 连续 6 次卡死，中止`); break; }
    } else stuckStreak = 0;
  } else stuckStreak = 0;
  lastSig = after;
  }
  const endNow = await snap();
  loopEndings.push({ loop, ending: endNow.ending, endingId: endNow.endingId || "" });
}

const fin = await snap();
/* v3.5.444：affection 实际挂在 state.variables.affection（原来读 state.affection 恒为 undefined，
   整局试玩跑完看不到三条线的好感数值）。同时把结局屏「心动小结」抓下来，和状态对一次。 */
const stat = await page.evaluate(() => {
  const aff = window.__game?.state?.variables?.affection || null;
  const line = document.getElementById("ending-affection");
  const shown = !!(line && line.getClientRects().length);
  return {
    affection: aff,
    visited: window.__game?.state?.history?.length ?? -1,
    affLine: shown ? (line.textContent || "").replace(/\s+/g, " ").trim() : "",
  };
});

console.log(`\n=== ${label} ${W}×${H} picks=${picks.join("")} loops=${LOOPS} ===`);
console.log(`步数 ${steps} | 结局 ${fin.ending ? (fin.endingId || "已显示") : "未到达"} | 节点 ${fin.node}`);
console.log(`正文空白 ${emptyText} 次 | 卡死 ${stuckStreak} | pageerror/console ${errors.length}`);
if (stat.visited >= 0) console.log(`历史条数 ${stat.visited} | affection ${JSON.stringify(stat.affection)}`);
/* v3.5.444：结局屏心动小结要和状态对得上（三线普通结局才显示；真结局/后日谈/学姐线不显示） */
const affNow = stat.affection || {};
const maxAff = Math.max(0, ...Object.values(affNow).filter((n) => typeof n === "number"));
console.log(`结局屏心动小结：${stat.affLine ? "「" + stat.affLine + "」" : "未显示"}（状态最高好感 ${maxAff}）`);
if (maxAff > 0 && !stat.affLine) issues.push("结局屏未显示心动小结，但状态里最高好感 > 0");
if (stat.affLine) {
  const m = /心动\s*(\d+)\s*\/\s*(\d+)/.exec(stat.affLine);
  if (!m) issues.push(`心动小结格式异常：${stat.affLine}`);
  else if (Number(m[1]) > Number(m[2])) issues.push(`心动小结数值超过上限：${stat.affLine}`);
  else if (Number(m[1]) !== maxAff && Number(m[1]) > maxAff) issues.push(`心动小结 ${m[1]} 高于状态最高好感 ${maxAff}`);
}
/* 差异文本：逐节点按「当时的 loopCount」比对 loopText 段 —— 单圈（loopCount=0）同样能抓「原文段写错」 */
const badLoopText = loopChecks.filter((c) => !c.ok);
console.log(`loopText 抽验：${loopChecks.length} 个节点，对得上 ${loopChecks.length - badLoopText.length} 个、对不上 ${badLoopText.length} 个`);
badLoopText.slice(0, 6).forEach((c) => issues.push(`第 ${c.loop + 1} 圈 节点 ${c.node} 屏上正文与 loopText 段不符（期望「${c.expect}」实际「${c.shown}」）`));
if (LOOPS > 1) {
  /* 多周目断言：普通结局每打一圈 loopCount +1；真结局清零，所以只在「上一圈不是真结局」时要求累加 */
  loopEndings.forEach((e, idx) => console.log(`  第 ${e.loop + 1} 圈结束：${e.ending ? (e.endingId || "已显示") : "未到结局"}`));
  loopTrace.forEach((t, idx) => {
    // 之前任何一圈打过真结局都会把 loopCount 清零，清零后不再作累加断言
    if (loopEndings.slice(0, idx + 1).some((e) => /true_end/i.test(e.endingId || ""))) return;
    if (t.loop < idx + 1) issues.push(`第 ${idx + 2} 圈起点 loopCount=${t.loop}，应 ≥ ${idx + 1}（普通结局每圈 +1）`);
    if (!t.dayLoop) issues.push(`第 ${idx + 2} 圈起点顶栏缺少循环标记（day-bar[data-loop]）`);
  });
}
if (issues.length) { console.log("问题："); issues.slice(0, 12).forEach((x) => console.log("  ✗ " + x)); } else console.log("问题：0");
if (GEO) {
  /* 重叠采样汇总：overlap>8 且对话框未隐藏 = 正文与选项按钮在屏上叠住 */
  const bad = geoRows.filter((g) => g.overlap > 8 && !g.box.hidden);
  console.log(`选项几何采样 ${geoRows.length} 个节点 | 对话框与选项重叠 >8px 且对话框可见：${bad.length}`);
  bad.slice(0, 5).forEach((g) => console.log(`  ⚠ node=${g.node} overlap=${g.overlap} boxY=${g.box.y} choicesY=${g.choices.y} textH=${g.text.h} textCenterHit=${g.textCenterHit} vp=${g.vw}x${g.vh}`));
  const fs = await import("node:fs");
  fs.writeFileSync(`qa-results/choices-geo-${label}.json`, JSON.stringify(geoRows, null, 1));
}
if (errors.length) { console.log("错误："); [...new Set(errors)].slice(0, 8).forEach((x) => console.log("  ! " + x)); }

await browser.close();
process.exit(issues.length === 0 && errors.length === 0 && fin.ending ? 0 : 1);
