#!/usr/bin/env node
/* 流程图进度可读性探针（v3.5.435）
   背景：流程图页脚原来只写「已访问节点：N」这个绝对数，没有分母、没有百分比，
   与统计面板的「剧情进度 N / 637」口径不一致；8 个分组标题也只有组名。
   v3.5.435 改成「已访问节点：N / 总数（P%）」+ 每组「本组已探 / 本组总数」。
   v3.5.437 页脚改成两个口径并列：「主线节点 m / 66（p%）· 全剧本 N / 637（q%）」+ 一句对账说明
   （「另 X 个已访问的逐日 / 支线细节节点不在图上」）。本探针同时验**对账恒等式 m + X = N**：
   主线骨架只有 66 个框、全剧本 637 个，玩家能对上的前提是「图上亮着的 + 图上没有的 = 全剧本已访问」。

   本探针验证三种探索状态 × 两档视口：
     ① 全空：页脚 0 / 总数（0%），每组计数 0 / 组内节点数；
     ② 部分：只探 6 个指定节点，页脚与对应分组计数必须精确对上，其余组仍为 0；
     ③ 全探：总数 / 总数（100%），每组满额。
   判据里同时比对「组标题计数」与「该组 DOM 里 .visited 节点个数」——两者不一致说明
   计数与渲染读了不同口径（历史上 v3.5.369/3.5.370 就栽在这里）。
   用法：node tools/qa-flowchart-progress.mjs [--url=http://127.0.0.1:41799/index.html] */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const args = process.argv.slice(2);
const arg = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const URL = arg("url", "http://127.0.0.1:41799/index.html");

/* 部分探过：序章 3 个 + 林诗雨线 2 个 + 后日谈 1 个（跨 3 个分组，便于验证「没走的组仍是 0」）
   另加 2 个**不在主线白名单上**的真实节点（sy_5 / d2_noon 这类逐日与支线细节）：
   v3.5.437 的对账口径要求「图上没有的已访问数」被说明行报出来，只探主线节点会测不到这一支。 */
const PARTIAL = ["prologue_1", "prologue_8", "prologue_19", "route_shiyu_1", "sy_9", "afterword_entry"];
const PARTIAL_OFF_GRAPH = ["sy_5", "d2_afternoon"];

const VIEWPORTS = [
  { w: 390, h: 844, label: "390x844" },
  { w: 320, h: 480, label: "320x480" },
];

const results = [];
const record = (label, ok, detail) => {
  results.push({ label, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? " · " + detail : ""}`);
};

const browser = await chromium.launch(chromiumLaunchOptions());
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game?.openOverlay, null, { timeout: 30000 });
  /* 剧本对象在 engine 首屏后执行，load 事件时可能还没挂上 —— 等它非空再量 */
  await page.waitForFunction(() => Object.keys(window.SCRIPT || {}).length > 0, null, { timeout: 30000 });

  /* 读一次总量与分组结构（以页面真实渲染为准） */
  const meta = await page.evaluate(() => ({
    total: Object.keys(window.SCRIPT || {}).length,
  }));
  /* 从剧本里挑真实存在、但当前流程图白名单没画的节点（不硬编码 id，剧本改名也不失效） */
  const offGraph = await page.evaluate(async () => {
    const g = window.__game;
    g.closeOverlay?.();
    await new Promise((r) => setTimeout(r, 100));
    g.openOverlay("flowchart");
    await new Promise((r) => setTimeout(r, 200));
    const drawn = new Set(Array.from(document.querySelectorAll("#overlay-body .flow-node")).map((n) => n.dataset.node));
    const missing = Object.keys(window.SCRIPT || {}).filter((k) => !drawn.has(k) && window.SCRIPT[k]);
    g.closeOverlay?.();
    await new Promise((r) => setTimeout(r, 100));
    return missing.slice(0, 2);
  });

  for (const [stateName, ids] of [
    ["全空", []],
    ["部分", PARTIAL],
    ["全探", null],
  ]) {
    const info = await page.evaluate(async ({ ids, stateName, offGraphIds }) => {
      const g = window.__game;
      const all = Object.keys(window.SCRIPT || {});
      const map = {};
      if (ids === null) all.forEach((k) => (map[k] = 1));
      else ids.forEach((k) => (map[k] = 1));
      /* 部分状态追加「图上没画」的真实节点，验证说明行会把它们报出来 */
      if (stateName === "部分") (offGraphIds || []).forEach((k) => (map[k] = 1));
      /* 直接改内存镜像：renderFlowchart 读的就是这个对象（state 是引用） */
      g.state.exploredNodes = map;
      g.state.visitedNodes = {};
      g.closeOverlay?.();
      await new Promise((r) => setTimeout(r, 120));
      g.openOverlay("flowchart");
      await new Promise((r) => setTimeout(r, 150));
      const body = document.querySelector("#overlay-body");
      const footer = body?.querySelector(".flow-footer");
      const footerMain = body?.querySelector(".flow-footer-main");
      const footerNote = body?.querySelector(".flow-footer-note");
      const groups = Array.from(body?.querySelectorAll(".flow-group") || []).map((el) => ({
        title: el.querySelector(".flow-group-title")?.textContent.trim() || "",
        countText: el.querySelector(".flow-group-count")?.textContent.trim() || "",
        nodes: el.querySelectorAll(".flow-node").length,
        visited: el.querySelectorAll(".flow-node.visited").length,
      }));
      /* 标题行是否溢出面板（两端对齐后组名 + 计数仍要在一行内） */
      const overflow = Array.from(body?.querySelectorAll(".flow-group-title") || []).map((el) => {
        const r = el.getBoundingClientRect();
        const br = body.getBoundingClientRect();
        return Math.max(0, Math.round(el.scrollWidth - el.clientWidth)) +
          Math.max(0, Math.round(r.right - br.right)) +
          Math.max(0, Math.round(br.left - r.left));
      });
      return {
        footerText: (footerMain?.textContent || "").replace(/\s+/g, " ").trim(),
        footerNote: (footerNote?.textContent || "").replace(/\s+/g, " ").trim(),
        hasFooterClass: !!footer && !!footerMain && !!footerNote,
        groups,
        overflow,
        overlayOpen: !document.querySelector("#overlay")?.classList.contains("hidden"),
      };
    }, { ids, stateName, offGraphIds: offGraph });

    const visitedExpected = ids === null ? meta.total : ids.length + (stateName === "部分" ? offGraph.length : 0);
    const pctExpected = meta.total ? Math.round((visitedExpected / meta.total) * 100) : 0;

    /* 页脚格式（v3.5.437）：主线节点 m / M（p%）· 全剧本 N / T（q%） */
    const RE_FOOT = /^主线节点 (\d+) \/ (\d+)（(\d+)%）· 全剧本 (\d+) \/ (\d+)（(\d+)%）$/;
    record(
      `${vp.label} ${stateName}·页脚格式`,
      info.hasFooterClass && RE_FOOT.test(info.footerText),
      info.footerText
    );
    const m = info.footerText.match(RE_FOOT);
    record(
      `${vp.label} ${stateName}·页脚全剧本数字`,
      !!m && Number(m[4]) === visitedExpected && Number(m[5]) === meta.total && Number(m[6]) === pctExpected,
      m ? `实得全剧本 ${m[4]}/${m[5]}（${m[6]}%），期望 ${visitedExpected}/${meta.total}（${pctExpected}%）` : "格式不符"
    );
    /* 主线分母必须等于图上真实渲染出来的框数（各组 .flow-node 之和），否则页脚与画面又对不上 */
    const domNodes = info.groups.reduce((n, g) => n + g.nodes, 0);
    const domVisited = info.groups.reduce((n, g) => n + g.visited, 0);
    record(
      `${vp.label} ${stateName}·主线分母=图上框数`,
      !!m && Number(m[2]) === domNodes,
      m ? `页脚 ${m[2]} / 图上 ${domNodes} 个框` : "格式不符"
    );
    record(
      `${vp.label} ${stateName}·主线已探=图上亮框`,
      !!m && Number(m[1]) === domVisited,
      m ? `页脚 ${m[1]} / 图上亮 ${domVisited}` : "格式不符"
    );
    /* 对账恒等式：主线已探 + 说明行里的「另有 X 个」 = 全剧本已访问 */
    const othersHit = info.footerNote.match(/另 (\d+) 个已访问/);
    const others = othersHit ? Number(othersHit[1]) : 0;
    record(
      `${vp.label} ${stateName}·对账 m + X = N`,
      !!m && Number(m[1]) + others === Number(m[4]),
      m ? `${m[1]} + ${others} = ${Number(m[1]) + others}，全剧本 ${m[4]}（说明「${info.footerNote.slice(0, 40)}」）` : "格式不符"
    );
    /* 全探时主线必须满额；全空时 X 必须为 0 且说明行走「不画在图上」的静态文案 */
    if (stateName === "全探") {
      record(`${vp.label} 全探·主线满额`, !!m && Number(m[1]) === Number(m[2]), m ? `${m[1]}/${m[2]}` : "格式不符");
    }
    if (stateName === "全空") {
      record(`${vp.label} 全空·说明行无「另有」`, !othersHit && /不画在图上/.test(info.footerNote), info.footerNote.slice(0, 40));
    }
    if (stateName === "部分") {
      record(`${vp.label} 部分·说明行给出图上没有的已探数`, othersHit !== null && others > 0, info.footerNote.slice(0, 44));
    }
    /* 每组：标题计数 == DOM 里 .visited 个数 == 该组节点数（全探时） */
    const groupBad = info.groups.filter((g) => {
      const mm = g.countText.match(/^(\d+) \/ (\d+)$/);
      if (!mm) return true;
      if (Number(mm[2]) !== g.nodes) return true;
      if (Number(mm[1]) !== g.visited) return true;
      if (stateName === "全探" && g.visited !== g.nodes) return true;
      if (stateName === "全空" && g.visited !== 0) return true;
      return false;
    });
    record(
      `${vp.label} ${stateName}·分组计数自洽`,
      groupBad.length === 0,
      groupBad.length
        ? groupBad.map((g) => `「${g.title}」计数 ${g.countText} / DOM ${g.visited}/${g.nodes}`).join("；")
        : `${info.groups.length} 组全部对上`
    );
    /* 部分状态：只有包含 PARTIAL 的组有进度，其余组必须为 0 */
    if (stateName === "部分") {
      const withProgress = info.groups.filter((g) => g.visited > 0).length;
      record(
        `${vp.label} 部分·只有相关组有进度`,
        withProgress > 0 && withProgress < info.groups.length && info.groups.filter((g) => g.visited > 0).length <= 3,
        `${withProgress}/${info.groups.length} 组有进度`
      );
    }
    record(
      `${vp.label} ${stateName}·标题行不溢出`,
      info.overflow.every((v) => v === 0),
      `溢出组数 ${info.overflow.filter((v) => v > 0).length}`
    );
    record(`${vp.label} ${stateName}·浮层已打开`, info.overlayOpen, "");
  }

  record(`${vp.label}·无 pageerror`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(
  JSON.stringify(
    { total: results.length, passed: results.length - failed.length, failed: failed.map((f) => f.label) },
    null,
    1
  )
);
process.exit(failed.length ? 1 : 0);
