#!/usr/bin/env node
/* 流程图进度可读性探针（v3.5.435）
   背景：流程图页脚原来只写「已访问节点：N」这个绝对数，没有分母、没有百分比，
   与统计面板的「剧情进度 N / 637」口径不一致；8 个分组标题也只有组名。
   v3.5.435 改成「已访问节点：N / 总数（P%）」+ 每组「本组已探 / 本组总数」。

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

/* 部分探过：序章 3 个 + 林诗雨线 2 个 + 后日谈 1 个（跨 3 个分组，便于验证「没走的组仍是 0」） */
const PARTIAL = ["prologue_1", "prologue_8", "prologue_19", "route_shiyu_1", "sy_9", "afterword_entry"];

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

  for (const [stateName, ids] of [
    ["全空", []],
    ["部分", PARTIAL],
    ["全探", null],
  ]) {
    const info = await page.evaluate(async ({ ids, stateName }) => {
      const g = window.__game;
      const all = Object.keys(window.SCRIPT || {});
      const map = {};
      if (ids === null) all.forEach((k) => (map[k] = 1));
      else ids.forEach((k) => (map[k] = 1));
      /* 直接改内存镜像：renderFlowchart 读的就是这个对象（state 是引用） */
      g.state.exploredNodes = map;
      g.state.visitedNodes = {};
      g.closeOverlay?.();
      await new Promise((r) => setTimeout(r, 120));
      g.openOverlay("flowchart");
      await new Promise((r) => setTimeout(r, 150));
      const body = document.querySelector("#overlay-body");
      const footer = body?.querySelector(".flow-footer");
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
        footerText: footer?.textContent.trim() || "",
        hasFooterClass: !!footer,
        groups,
        overflow,
        overlayOpen: !document.querySelector("#overlay")?.classList.contains("hidden"),
      };
    }, { ids, stateName });

    const visitedExpected = ids === null ? meta.total : ids.length;
    const pctExpected = meta.total ? Math.round((visitedExpected / meta.total) * 100) : 0;

    record(
      `${vp.label} ${stateName}·页脚格式`,
      info.hasFooterClass && /^已访问节点：(\d+) \/ (\d+)（(\d+)%）$/.test(info.footerText),
      info.footerText
    );
    const m = info.footerText.match(/^已访问节点：(\d+) \/ (\d+)（(\d+)%）$/);
    record(
      `${vp.label} ${stateName}·页脚数字`,
      !!m && Number(m[1]) === visitedExpected && Number(m[2]) === meta.total && Number(m[3]) === pctExpected,
      m ? `实得 ${m[1]}/${m[2]}（${m[3]}%），期望 ${visitedExpected}/${meta.total}（${pctExpected}%）` : "格式不符"
    );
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
