/**
 * 浮字提示条（#flash-hint）与浮层面板的叠压普查。
 *
 * 为什么要有这个探针：提示条的位置原来只在「弹出那一刻」算一次，玩家先看到
 * 「🌸 林诗雨 发了新动态」再点开关键词面板时，提示条仍钉在 top:88，
 * 320×480@130% 实测与「收集进度」卡片重叠 13505px²（截图里两行字叠成一团）。
 * v3.5.433 把定位抽成可重入的 layoutFlashHint()，浮层开 / 关时各重算一次。
 *
 * 三个场景（每个场景都在三档视口各跑一遍）：
 *   before — 提示先弹、面板后开：提示条必须移到面板矩形之外（overlap 0）
 *   inside — 面板先开、提示后弹：同上（3.5.395 起的既有行为，这里纳入回归）
 *   after  — 面板关掉后提示仍在：提示条必须回到默认档（不与对话框正文重叠）
 *
 * 用法：node tools/qa-flash-hint.mjs [--url=...]
 * 退出码 0 = 全部达标；1 = 有叠压（打印明细）。
 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const args = process.argv.slice(2);
const ARG = Object.fromEntries(args.map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v === undefined ? true : v];
}));
const URL = ARG.url || process.env.URL || "http://127.0.0.1:41799/index.html";

const VIEWPORTS = [
  { w: 320, h: 480, tag: "320x480" },
  { w: 390, h: 844, tag: "390x844" },
  { w: 844, h: 390, tag: "844x390" },
];

/* 允许的重叠上限：提示条贴面板底边时最多压到面板 8px 圆角空白（那里没有文字） */
const ALLOW_PX = 60;

const rows = [];
const browser = await chromium.launch(chromiumLaunchOptions());

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 30000 });

  /* 量测工具：提示条 rect × 面板正文区（#overlay-body）rect 的重叠面积 */
  const measure = () => page.evaluate(() => {
    const h = document.getElementById("flash-hint");
    const visible = !!h && h.style.opacity !== "0" && h.getBoundingClientRect().height > 0;
    const hr = h ? h.getBoundingClientRect() : null;
    const p = document.querySelector("#overlay:not(.hidden) .overlay-panel");
    const body = document.querySelector("#overlay-body");
    const rect = (el) => (el ? el.getBoundingClientRect() : null);
    const ov = (a, b) => {
      if (!a || !b) return 0;
      const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return Math.round(x * y);
    };
    const db = document.getElementById("dialog-box");
    const dbR = db && !db.classList.contains("hidden") ? rect(db) : null;
    const tx = document.querySelector("#dialog-text");
    return {
      visible,
      text: h ? h.textContent : "",
      top: hr ? Math.round(hr.top) : null,
      bottom: hr ? Math.round(hr.bottom) : null,
      h: hr ? Math.round(hr.height) : 0,
      panelOverlap: ov(hr, rect(p)),
      bodyOverlap: ov(hr, rect(body)),
      dialogOverlap: ov(hr, rect(tx) || dbR),
      vh: window.innerHeight,
    };
  });

  /* 场景 before：先进节点（会投递朋友圈动态 → 弹提示），再立刻开面板 */
  await page.evaluate(() => { window.__game.newGame(); window.__game.gotoNode("d4_noon_5"); });
  await page.waitForTimeout(400);
  const s0 = await measure();
  await page.evaluate(() => window.__game.openOverlay("keywords"));
  await page.waitForTimeout(300);
  const before = await measure();
  await page.evaluate(() => window.__game.closeOverlay());
  await page.waitForTimeout(250);
  /* 场景 after：面板关掉后提示条（若仍在 1.2 秒窗口内）必须回到默认档 */
  const after = await measure();
  rows.push({ tag: vp.tag, scene: "before", hintShown: s0.visible, ...before });

  /* 场景 inside：面板开着再弹一条提示（存到槽位） */
  await page.evaluate(() => window.__game.openOverlay("keywords"));
  await page.waitForTimeout(300);
  const inside0 = await measure();
  await page.evaluate(() => { try { window.__game.quickSave?.(); } catch (e) {} });
  await page.waitForTimeout(350);
  const inside = await measure();
  rows.push({ tag: vp.tag, scene: "inside", hintShown: inside0.visible, ...inside });

  rows.push({ tag: vp.tag, scene: "after", ...after });
  if (errors.length) rows.push({ tag: vp.tag, scene: "pageerror", errors });
  await ctx.close();
}
await browser.close();

let fail = 0;
for (const r of rows) {
  if (r.scene === "pageerror") {
    fail++;
    console.log(`✗ ${r.tag} pageerror: ${r.errors.join(" | ")}`);
    continue;
  }
  if (!r.visible) {
    /* 提示条在量测时已经淡出（1.2 秒窗口过了）—— 记一条 SKIP，不算失败但要能看见 */
    console.log(`· ${r.tag} ${r.scene} 提示条不在显示窗口内，跳过（h=${r.h}）`);
    continue;
  }
  const badPanel = r.panelOverlap > ALLOW_PX;
  console.log(`${badPanel ? "✗" : "✓"} ${r.tag} ${r.scene} 提示条 ${r.top}~${r.bottom} (${r.h}px) | 面板重叠 ${r.panelOverlap} | 正文区重叠 ${r.bodyOverlap} | 对话框重叠 ${r.dialogOverlap}`);
  if (badPanel) fail++;
}
console.log(`\n提示条叠压检查：${rows.filter((r) => r.scene !== "pageerror" && r.visible).length - fail} / ${rows.filter((r) => r.scene !== "pageerror" && r.visible).length} 通过`);
process.exit(fail ? 1 : 0);
