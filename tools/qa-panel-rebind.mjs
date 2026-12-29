#!/usr/bin/env node
/* 面板委托监听「重复绑定」探针（v3.5.436）

背景：`#overlay-body` 是全游戏复用的同一个元素，各面板渲染只是覆盖 innerHTML；
而各面板的委托监听原来是「每次渲染都 addEventListener」—— 打开几次就叠几层，永不回收。
缺陷实测（390×844，本地 3.5.435）：流程图第 1 次打开点节点正常展开；
**第 2 次打开点一下「没反应」**（两层 handler 各跑一次：第一层展开、第二层又把同一节点
当成「已展开」收起），第 3 次又能展开（奇偶交替）；存档槽位名的点击同样被重复触发。

本探针用行为验证（监听器数量在页面上下文里不可读）：
  ① 流程图开关 4 轮，每轮「点一下节点」都必须展开、再点必须收起、键盘 Enter 同样有效；
  ② 存档面开关 3 轮，每轮点槽位名只应产生 1 条提示（重复绑定会连闪多次 / 叠加不同文案）；
  ③ 全程无 pageerror。
用法：node tools/qa-panel-rebind.mjs [--url=http://127.0.0.1:41799/index.html]
*/
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const args = process.argv.slice(2);
const arg = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const URL = arg("url", "http://127.0.0.1:41799/index.html");

const results = [];
const record = (label, ok, detail) => {
  results.push({ label, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? " · " + detail : ""}`);
};

const browser = await chromium.launch(chromiumLaunchOptions());
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(URL, { waitUntil: "load" });
await page.waitForFunction(() => window.__game?.openOverlay, null, { timeout: 30000 });
await page.waitForFunction(() => Object.keys(window.SCRIPT || {}).length > 0, null, { timeout: 30000 });

/* 先探一遍所有节点（让流程图有内容可点，也顺便验证渲染） */
await page.evaluate(() => {
  const all = {};
  Object.keys(window.SCRIPT || {}).forEach((k) => (all[k] = 1));
  window.__game.state.exploredNodes = all;
  window.__game.state.visitedNodes = {};
});

/* ① 流程图：4 轮开关，每轮点一下必须展开、再点必须收起 */
for (const round of [1, 2, 3, 4]) {
  const r = await page.evaluate(async () => {
    const g = window.__game;
    g.closeOverlay?.();
    await new Promise((r) => setTimeout(r, 120));
    g.openOverlay("flowchart");
    await new Promise((r) => setTimeout(r, 200));
    const body = document.querySelector("#overlay-body");
    const node = body?.querySelector(".flow-node");
    if (!node) return { err: "流程图没有节点" };
    node.click();
    await new Promise((r) => setTimeout(r, 60));
    const opened = body.querySelectorAll(".flow-detail").length;
    const ariaAfterOpen = node.getAttribute("aria-expanded");
    node.click();
    await new Promise((r) => setTimeout(r, 60));
    const closed = body.querySelectorAll(".flow-detail").length;
    return { opened, closed, ariaAfterOpen };
  });
  record(
    `流程图第 ${round} 轮·点击展开`,
    r.opened === 1 && r.ariaAfterOpen === "true",
    r.err || `detail=${r.opened} aria=${r.ariaAfterOpen}`
  );
  record(`流程图第 ${round} 轮·再点收起`, r.closed === 0, r.err || `detail=${r.closed}`);
}

/* ② 键盘 Enter 必须同样有效（第 5 轮，验证 keydown 也没叠层） */
const kb = await page.evaluate(async () => {
  const g = window.__game;
  g.closeOverlay?.();
  await new Promise((r) => setTimeout(r, 120));
  g.openOverlay("flowchart");
  await new Promise((r) => setTimeout(r, 200));
  const body = document.querySelector("#overlay-body");
  const node = body.querySelector(".flow-node");
  node.focus();
  node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  const opened = body.querySelectorAll(".flow-detail").length;
  node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  return { opened, closed: body.querySelectorAll(".flow-detail").length };
});
record("流程图第 5 轮·键盘 Enter 展开", kb.opened === 1, `detail=${kb.opened}`);
record("流程图第 5 轮·键盘 Enter 再按收起", kb.closed === 0, `detail=${kb.closed}`);

/* ③ 存档面：造一个长名字存档，开关 3 轮，点槽位名只应产生 1 条提示
   注意：标题页没有游戏状态，saveToSlot 会静默失败（槽位全空）——必须先 newGame 进游戏。 */
await page.evaluate(() => window.__game.newGame());
await page.waitForTimeout(700);
const madeSlot = await page.evaluate(() => {
  const g = window.__game;
  g.closeOverlay?.();
  g.saveToSlot?.(1);
  /* 槽位名要足够长才会溢出、才会挂 data-full-name（短名字 showSlotFull 直接返回 false） */
  const renamed = window.Saves?.renameSave?.(1, "这是一条很长很长很长很长很长的存档名称");
  return { renamed, filled: !!window.Saves?.data?.slots?.[1] };
});
record("造出第 1 槽（长名字）", madeSlot.filled === true, JSON.stringify(madeSlot));
for (const round of [1, 2, 3]) {
  const r = await page.evaluate(async () => {
    const g = window.__game;
    g.closeOverlay?.();
    await new Promise((r) => setTimeout(r, 150));
    g.openOverlay("save");
    await new Promise((r) => setTimeout(r, 250));
    const body = document.querySelector("#overlay-body");
    const title = body?.querySelector(".slot-title[data-full-name]");
    if (!title) return { err: "没有可点的槽位名", titles: body?.querySelectorAll(".slot-title").length };
    /* 记录本次点击期间 flash-hint 的写入次数：包一层 MutationObserver */
    const hint = document.getElementById("flash-hint");
    let writes = 0;
    const mo = new MutationObserver(() => { writes += 1; });
    if (hint) mo.observe(hint, { childList: true, characterData: true, subtree: true, attributes: true });
    title.click();
    await new Promise((r) => setTimeout(r, 200));
    mo.disconnect();
    return { writes, text: hint?.textContent?.slice(0, 24) || "" };
  });
  record(`存档第 ${round} 轮·点击槽位名只触发 1 次`, r.err ? false : r.writes === 1, r.err || `mutation=${r.writes} 文案「${r.text}」`);
}

record("无 pageerror", errors.length === 0, errors.slice(0, 2).join(" | "));
await ctx.close();
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(JSON.stringify({ total: results.length, passed: results.length - failed.length, failed: failed.map((f) => f.label) }, null, 1));
process.exit(failed.length ? 1 : 0);
