/* 玩法中断路径检查（v3.5.368 起，2026-12-26）
   ------------------------------------------------------------------
   为什么单独有它：`tools/check-afterword-run.mjs` 验的是「一路玩到底」，
   而玩家真正常遇到、也最容易卡死的是**玩到一半的中断**：
     A 玩到一半点「跳过这个玩法」—— 能不能干净脱身、节点有没有前进；
     B 玩到一半退出（回标题）再读档续玩 —— 旧层有没有销毁、回到该节点会不会重开；
     C 玩法包加载失败/超时 —— 会不会按节点 next 跳过这一小段，还是把人卡死在原地。
   本脚本用真浏览器把这三条都走一遍，断言 DOM 状态、`GameLifecycle` 活跃层数与节点跳转。

   前置：本地静态服务（默认 http://127.0.0.1:41799，可用 SAKURA_URL 覆盖）
   用法：PLAYWRIGHT_BROWSERS_PATH=... GAYME_CHROMIUM=... node tools/check-afterword-interrupt.mjs
   退出码：0 = 三条全过；1 = 有场景失败
   ------------------------------------------------------------------ */
import { chromium } from "playwright";

const BASE = (process.env.SAKURA_URL || "http://127.0.0.1:41799").replace(/\/$/, "") + "/index.html";
const NODE = "afterword_timeline";       // 玩法节点：时间线排序
const NEXT = "afterword_autumn";         // 该节点的默认 next
const CARD = ".timeline-card";           // 该玩法层的卡片根

const browser = await chromium.launch({ executablePath: process.env.GAYME_CHROMIUM, args: ["--no-sandbox"] });
const results = [];

/* ---------- 公共：新页 + 载入 + 进入玩法节点 ----------
   注意 C 场景的拦截必须用 context.route：page.route 在这里命中 0 次
   （实测玩法包的 import 请求走了缓存路径，不进 page 级拦截管道），
   context 级能稳定命中，连 retry=1/2/4 的重试请求都能一起掐掉。 */
async function openAt(nodeId, { shortTimeouts = false, blockGameChunk = false } = {}) {
  const ctx = blockGameChunk ? await browser.newContext() : null;
  const page = ctx ? await ctx.newPage() : await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (shortTimeouts) {
    // 引擎支持 window.__GAME_LAZY_TIMEOUTS__ 覆盖 slow / giveUp，默认 8s / 45s 太久
    await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 800, giveUp: 2200, waitTip: 100 }; });
  }
  if (blockGameChunk) {
    // 只掐 afterword 这一个玩法包，别把整站资源都掐了
    await ctx.route(/games\/afterword\.js/, (route) => route.abort());
  }
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game && window.Saves, null, { timeout: 20000 });
  await page.evaluate(async () => { try { await window.__game.ensureStory(); } catch {} });
  await page.waitForFunction(() => { try { return window.__game.isStoryReady(); } catch { return false; } }, null, { timeout: 20000 });
  await page.evaluate(() => { window.__GAYME_E2E = true; window.__game.newGame(); });
  await page.waitForTimeout(250);
  await page.evaluate((n) => { window.__game.gotoNode(n); }, nodeId);
  return { page, errors, ctx };
}

const waitCard = (page, timeout = 15000) =>
  page.waitForFunction((sel) => !!document.querySelector(sel), CARD, { timeout }).then(() => true).catch(() => false);

/* ---------- A：玩到一半点「跳过这个玩法」 ---------- */
{
  const { page, errors } = await openAt(NODE);
  const opened = await waitCard(page);
  let detail = {};
  if (opened) {
    // 先真的动一下（选一张事件卡），确保「玩到一半」而不是刚打开
    await page.evaluate((sel) => {
      document.querySelector(sel + " .timeline-pool .timeline-event")?.click();
    }, CARD);
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector(".gh-skip")?.click());
    await page.waitForTimeout(600);
    detail = await page.evaluate((sel) => ({
      node: window.__game.state.currentNode,
      cardGone: !document.querySelector(sel),
      skipGone: !document.querySelector(".gh-skip"),
      layerMark: document.body.classList.contains("game-layer-open"),
      active: window.GameLifecycle?.activeCount?.() ?? -1,
    }), CARD);
  }
  const ok = opened && detail.node === NEXT && detail.cardGone && !detail.layerMark && detail.active === 0 && errors.length === 0;
  results.push({
    name: "A 玩到一半点「跳过这个玩法」",
    ok,
    detail: opened ? detail : { why: "玩法层没打开" },
    errors,
    expect: `节点前进到 ${NEXT}、层与跳过键都消失、game-layer-open 撤掉、GameLifecycle 活跃层 0`,
  });
  await page.close();
}

/* ---------- B：玩到一半回标题，再读档续玩 ---------- */
{
  const { page, errors } = await openAt(NODE);
  const opened = await waitCard(page);
  let detail = {};
  if (opened) {
    // 进度先落到槽 1，再回标题（模拟玩家中途退出）
    await page.evaluate(() => { try { window.__game.saveToSlot(1); } catch {} });
    await page.evaluate(() => { try { window.__game.backToTitle(); } catch {} });
    await page.waitForTimeout(500);
    const afterExit = await page.evaluate((sel) => ({
      cardGone: !document.querySelector(sel),
      layerMark: document.body.classList.contains("game-layer-open"),
      active: window.GameLifecycle?.activeCount?.() ?? -1,
      titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
    }), CARD);
    // 读档续玩：回到 afterword_timeline，玩法层应当重新打开
    await page.evaluate(() => { try { window.__game.loadFromSlot(1); } catch {} });
    await page.waitForTimeout(800);
    const reopened = await waitCard(page, 8000);
    detail = {
      afterExit,
      node: await page.evaluate(() => window.__game.state.currentNode),
      reopened,
    };
  }
  const ok = opened && detail.afterExit?.cardGone && !detail.afterExit?.layerMark
    && detail.afterExit?.active === 0 && detail.node === NODE && detail.reopened && errors.length === 0;
  results.push({
    name: "B 中途退出后读档续玩",
    ok,
    detail: opened ? detail : { why: "玩法层没打开" },
    errors,
    expect: `退出后层销毁 + 活跃层 0 + 回标题；读档回到 ${NODE} 且玩法层重新打开`,
  });
  await page.close();
}

/* ---------- C：玩法包加载失败，按节点 next 跳过这一小段 ---------- */
{
  const { page, errors, ctx } = await openAt(NODE, { shortTimeouts: true, blockGameChunk: true });
  /* 不写死等待时长：加载要重试 300/900ms 再走失败分支，实测 4~5s 才跳过。
     轮询等节点真的前进（最多 15s），再回头取现场。 */
  await page.waitForFunction((n) => window.__game.state.currentNode === n, NEXT, { timeout: 15000 }).catch(() => {});
  const detail = await page.evaluate((sel) => ({
    node: window.__game.state.currentNode,
    cardGone: !document.querySelector(sel),
    // 引擎失败时的提示（超时/失败两种文案都接受，判定见下）
    hint: (document.getElementById("flash-hint")?.textContent || "").trim(),
    dialogVisible: !document.getElementById("dialog-box")?.classList.contains("hidden"),
    active: window.GameLifecycle?.activeCount?.() ?? -1,
    fails: (window.__GAME_LAZY__?.failures || []).length,
  }), CARD);
  // 判据：节点必须前进（不能卡在玩法节点），且层没留下、对话框恢复可点
  const skipped = detail.node === NEXT;
  // fails >= 1：__GAME_LAZY__.failures 要真的记下这次失败，否则以后出问题无从追溯
  const ok = skipped && detail.cardGone && detail.dialogVisible && detail.fails >= 1 && errors.length === 0;
  results.push({
    name: "C 玩法包加载失败按 next 跳过",
    ok,
    detail,
    errors,
    expect: `节点前进到 ${NEXT}、不留残层、对话框恢复、failures 记下原因`,
  });
  await ctx.close();
}

await browser.close();

/* ---------- 汇总 ---------- */
console.log("\n中断路径检查结果：");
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
console.log(`\nRESULT PASS —— ${results.length} 个中断场景全部通过`);
process.exit(0);
