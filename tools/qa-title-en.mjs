/* 标题页英文副标题断行普查（v3.5.386 起常驻）
 *
 * 为什么单独立一条：副标题「Sakura · Letters · in · Cherry · Time」整串（13px/6px 字距）
 * 要 443px，而 320/360/390/430 的手机可用宽只有 296~406px —— 浏览器会在任意空格处断，
 * 实测所有手机宽度都断成两行、第二行只剩一个「Time」。这不是溢出（qa:tap / shots 都查不到），
 * 是「断得难看」，只能靠判「每一行是不是完整的词段」来抓。
 *
 * 判据：
 *   ① 任一 .title-en-seg 不超父容器可用宽（不横向溢出）
 *   ② 行数 ≤ 2
 *   ③ 换行时上/下两行各自宽度都 ≥ 100px（禁止「某一行只剩一个短词」）
 * 用法：node tools/qa-title-en.mjs
 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const URL = process.env.GAYME_URL || "http://127.0.0.1:41799/index.html";
const CASES = [
  [320, 480, "320×480 矮屏手机"],
  [360, 640, "360×640 小屏手机"],
  [390, 844, "390×844 主流手机"],
  [430, 932, "430×932 大屏手机"],
  [768, 1024, "768×1024 平板竖"],
  [1280, 800, "1280×800 桌面"],
];
const MIN_LINE_W = 100;
const fails = [];

const browser = await chromium.launch({
  ...chromiumLaunchOptions(),   /* v3.5.441：统一解析浏览器路径，GAYME_CHROMIUM 未设时也能找到 chromium-1169 */
  args: ["--no-sandbox"],
});

for (const [w, h, label] of CASES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(260);

  const m = await page.evaluate(() => {
    const el = document.querySelector(".title-en");
    if (!el) return { missing: true };
    const segs = [...el.querySelectorAll(".title-en-seg")];
    const avail = el.parentElement.clientWidth;
    const pRect = el.parentElement.getBoundingClientRect();
    const rows = new Map();
    const detail = segs.map((s) => {
      const r = s.getBoundingClientRect();
      const top = Math.round(r.top);
      rows.set(top, (rows.get(top) || 0) + r.width);
      return {
        text: s.textContent.trim(),
        w: Math.round(r.width),
        top,
        // 真正判溢出要看右边界有没有越过父容器（block 元素自身宽度恒等于父宽，量它没用）
        overRight: Math.round(r.right - pRect.right),
        overLeft: Math.round(pRect.left - r.left),
      };
    });
    const lineWidths = [...rows.values()].map((v) => Math.round(v));
    return {
      avail,
      segs: detail,
      sumW: Math.round(detail.reduce((a, s) => a + s.w, 0)),
      lineCount: lineWidths.length,
      lineWidths,
      overflow: Math.round(el.getBoundingClientRect().width) > avail + 1,
      fontSize: getComputedStyle(el).fontSize,
      letterSpacing: getComputedStyle(el).letterSpacing,
      docOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  });

  const bad = [];
  if (m.missing) bad.push("找不到 .title-en");
  else {
    if (m.docOverflow > 1) bad.push(`document 横向溢出 ${m.docOverflow}px`);
    for (const s of m.segs) {
      if (s.w > m.avail) bad.push(`段「${s.text}」${s.w}px > 可用 ${m.avail}px`);
      if (s.overRight > 1 || s.overLeft > 1) {
        bad.push(`段「${s.text}」越出父容器（右 +${s.overRight} / 左 +${s.overLeft}）`);
      }
    }
    if (m.lineCount > 2) bad.push(`断成 ${m.lineCount} 行`);
    if (m.lineCount === 2) {
      const thin = m.lineWidths.find((x) => x < MIN_LINE_W);
      if (thin !== undefined) bad.push(`有一行只有 ${thin}px（< ${MIN_LINE_W}，等于只剩一个短词）`);
    }
  }
  if (errs.length) bad.push(`pageerror ${errs.length}`);

  const lineInfo = m.segs
    ? `${m.lineCount} 行 [${m.lineWidths.join(" / ")}] 合计 ${m.sumW}px 可用 ${m.avail}px ${m.fontSize}/${m.letterSpacing}`
    : "-";
  if (bad.length) {
    console.log(`✗ ${label}｜${lineInfo}｜${bad.join("；")}`);
    fails.push(label);
  } else {
    console.log(`✓ ${label}｜${lineInfo}`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\n副标题断行：${fails.length ? `失败 ${fails.length} / ${CASES.length}` : `${CASES.length}/${CASES.length} 通过`}`);
process.exit(fails.length ? 1 : 0);
