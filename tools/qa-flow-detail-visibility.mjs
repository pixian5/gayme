#!/usr/bin/env node
/* 流程图详情「露不出来」探针（v3.5.438）

背景：流程图节点可点开看完整正文（v3.5.318）。但详情插在该节点**后面**，而玩家最常见的动作
正是在面板底边附近点开某组最后几个节点。实测（v3.5.437 线上同版逻辑）三档视口，节点底沿距
面板视口底只剩 2px 时点开：
  320×480  detailTop=315 视图高 308，详情 100px 全在视口下方（hiddenBelow 108）
  390×844  detailTop=628 视图高 621，详情 118px 全在视口下方（hiddenBelow 125）
  844×390  detailTop=215 视图高 207，详情 100px 全在视口下方（hiddenBelow 108）
屏幕上唯一变化是几乎看不出的节点态切换 —— 玩家只会认为「点了没反应」。

本探针验证：无论节点摆在视口底边还是顶边，点开（含键盘 Enter）后详情必须真的露出来：
  ① 详情可见比例 ≥ 60%；
  ② 详情上沿不高于视口顶（top ≥ -1）；
  ③ 详情下沿不超过视口底（bottom ≤ 视图高 + 1）；
  ④ 无 pageerror。
用法：node tools/qa-flow-detail-visibility.mjs [--url=http://127.0.0.1:41799/index.html]
*/
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const args = process.argv.slice(2);
const arg = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const URL = arg("url", "http://127.0.0.1:41799/index.html");

const VIEWPORTS = [
  { w: 390, h: 844, label: "390x844" },
  { w: 320, h: 480, label: "320x480" },
  { w: 844, h: 390, label: "844x390" },
];

const results = [];
const record = (label, ok, detail) => {
  results.push({ label, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? " · " + detail : ""}`);
};

const browser = await chromium.launch(chromiumLaunchOptions());
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game?.openOverlay, null, { timeout: 30000 });
  await page.waitForFunction(() => Object.keys(window.SCRIPT || {}).length > 0, null, { timeout: 30000 });
  await page.evaluate(() => window.__game.newGame());
  await page.waitForTimeout(700);

  /* 量一次：把第 idx 个节点摆到「底边」或「顶边」，点开（click / Enter），回报详情可视情况 */
  const probe = async (idx, place, how) =>
    page.evaluate(
      async ({ idx, place, how }) => {
        const g = window.__game;
        g.closeOverlay?.();
        await new Promise((r) => setTimeout(r, 120));
        g.openOverlay("flowchart");
        await new Promise((r) => setTimeout(r, 260));
        const body = document.querySelector("#overlay-body");
        const nodes = Array.from(body.querySelectorAll(".flow-node"));
        const target = nodes[Math.min(idx, nodes.length - 1)];
        if (!target) return { err: "没有节点" };
        const bodyRect = body.getBoundingClientRect();
        const absTop = target.getBoundingClientRect().top - bodyRect.top + body.scrollTop;
        const nodeH = target.getBoundingClientRect().height;
        body.scrollTop =
          place === "bottom"
            ? Math.round(absTop - bodyRect.height + nodeH + 2)   /* 节点底沿 = 视口底 - 2px */
            : Math.round(absTop - 2);                            /* 节点顶沿 = 视口顶 + 2px */
        await new Promise((r) => setTimeout(r, 120));
        const nb = target.getBoundingClientRect();
        const gap = place === "bottom" ? Math.round(bodyRect.bottom - nb.bottom) : Math.round(nb.top - bodyRect.top);
        if (how === "enter") {
          target.focus();
          target.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        } else {
          target.click();
        }
        await new Promise((r) => setTimeout(r, 160));
        const d = body.querySelector(".flow-detail");
        const br = body.getBoundingClientRect();
        const dr = d?.getBoundingClientRect();
        if (!dr) return { err: "没有展开详情" };
        const visibleH = Math.min(dr.bottom, br.bottom) - Math.max(dr.top, br.top);
        return {
          gap,
          detailH: Math.round(dr.height),
          top: Math.round(dr.top - br.top),
          bottom: Math.round(dr.bottom - br.top),
          viewH: Math.round(br.height),
          visiblePct: Math.round((Math.max(0, visibleH) / dr.height) * 100),
          scrollTop: Math.round(body.scrollTop),
        };
      },
      { idx, place, how }
    );

  for (const [place, label] of [["bottom", "摆在视口底边"], ["top", "摆在视口顶边"]]) {
    const r = await probe(10, place, "click");
    record(`${vp.label}·${label}点击展开`, !r.err && r.visiblePct >= 60, r.err || `${r.visiblePct}% 可见（详情 ${r.detailH}px / 视图 ${r.viewH}px，上沿 ${r.top}，下沿 ${r.bottom}，间隙 ${r.gap}）`);
    record(`${vp.label}·${label}详情不越界`, !r.err && r.top >= -1 && r.bottom <= r.viewH + 1, r.err || `上沿 ${r.top} 下沿 ${r.bottom} / 视图 ${r.viewH}`);
  }
  /* 键盘路径同一条 openDetail，也要跟着滚 */
  const kb = await probe(10, "bottom", "enter");
  record(`${vp.label}·底边键盘 Enter 展开同样露出`, !kb.err && kb.visiblePct >= 60, kb.err || `${kb.visiblePct}% 可见`);
  record(`${vp.label}·无 pageerror`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(JSON.stringify({ total: results.length, passed: results.length - failed.length, failed: failed.map((f) => f.label) }, null, 1));
process.exit(failed.length ? 1 : 0);
