/* 全站文字对比度普查（v3.5.378 起）
   ------------------------------------------------------------------
   为什么单独有它：项目此前只有「重叠普查」（qa-overlap.mjs）与「字号普查」，
   **没有任何对比度判据**。而文字压在渐变/立绘/半透明面板上的地方很多
   （玩法说明压立绘、按钮压在标题页渐变色上、kbd 提示压在暗角上…），
   肉眼「能看清」和 WCAG AA 不是一回事。

   口径（按 WCAG 2.1 的正规做法，不靠直方图猜）：
     前景 = 元素 computed color（带 alpha 时与背景合成）
     背景 = 把页面上所有文字元素置 visibility:hidden（保留布局与背景）后，
            对同一矩形截图取中位色
     对比度 = (L亮 + 0.05) / (L暗 + 0.05)
     阈值：大字（≥24px，或 ≥18.66px 且 bold）≥ 3.0，其余 ≥ 4.5

   两条走弯路的记录（防复发）：
     ① 没等标题页入场淡入完就截，截到近乎全黑，每一条都判不达标；
     ② 用亮度直方图「占比 ≥2% 的桶」当前景：粉色标题的像素分散在多个桶、每桶都 <2%，
        前景退化成底色，54px 标题被判成 1.77。

   用法：node tools/qa-contrast.mjs [--url=...] [--w=390] [--h=844] [--scene=title|dialog|minigame|panels|all] [--all 打印全部元素数值]
   退出码：0 = 无失败项；1 = 有 < AA 的文字
   ------------------------------------------------------------------ */
import sharp from "sharp";
import { chromium } from "playwright";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";

const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const URL_BASE = arg("url", "http://127.0.0.1:41799").replace(/\/$/, "");
const W = Number(arg("w", 390));
const H = Number(arg("h", 844));
const SCENE = arg("scene", "all");
const VERBOSE = process.argv.includes("--all"); // --all：把每个元素的对比度都打出来，便于留证

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = (r, g, b) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => {
  const l1 = relLum(a[0], a[1], a[2]), l2 = relLum(b[0], b[1], b[2]);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
};
const parseColor = (str) => {
  const m = /rgba?\(([^)]+)\)/.exec(str || "");
  if (!m) return [255, 255, 255, 1];
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1];
};
const over = (fg, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * fg[3] + bg[i] * (1 - fg[3])));

/** 截图中位色；文字已藏掉，这里就是这块文字的底色 */
async function medianColor(buffer) {
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const px = [];
  for (let i = 0; i < data.length; i += ch) {
    if (ch === 4 && data[i + 3] < 200) continue;
    px.push([data[i], data[i + 1], data[i + 2], relLum(data[i], data[i + 1], data[i + 2])]);
  }
  if (!px.length) return null;
  px.sort((a, b) => a[3] - b[3]);
  const mid = px[Math.floor(px.length / 2)];
  return [mid[0], mid[1], mid[2]];
}

const browser = await chromium.launch({ ...chromiumLaunchOptions(), executablePath: findChromiumPath() });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));

await page.goto(URL_BASE + "/index.html", { waitUntil: "load" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });
/* 标题页有入场淡入：不等它结束就截，会截到近乎全黑（第一版就栽在这） */
await page.waitForFunction(() => {
  const h = document.querySelector("h1");
  return !h || Number(getComputedStyle(h).opacity) > 0.95;
}, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(1200);

async function scan(label) {
  // 1) 收集有直接文本、可见、不透明的元素
  const items = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (["SCRIPT", "STYLE", "NOSCRIPT", "svg", "IMG"].includes(el.tagName)) continue;
      const hasText = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 0);
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (Number(cs.opacity) < 0.35) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      el.dataset.qaText = "1";
      out.push({
        sel: el.tagName.toLowerCase() + (el.className && typeof el.className === "string"
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""),
        text: (el.textContent || "").trim().slice(0, 22),
        color: cs.color, fontSize: parseFloat(cs.fontSize), bold: Number(cs.fontWeight) >= 700,
        rect: {
          x: Math.max(0, r.x - 1), y: Math.max(0, r.y - 1),
          width: Math.min(innerWidth - Math.max(0, r.x - 1), r.width + 2),
          height: Math.min(innerHeight - Math.max(0, r.y - 1), r.height + 2),
        },
      });
      if (out.length >= 140) break;
    }
    return out;
  });

  /* 2) 只把**文字本身**藏掉，保留元素与它的背景 → 逐元素截「纯净背景」。
     不能用 visibility:hidden：它是可继承属性，会把元素的 ::before/::after 伪元素背景一起藏掉，
     实测「开始故事」按钮（粉底深字）因此被误判成 1.05 —— 粉色底是伪元素画的，藏文字时一起没了。 */
  const HIDE = { fill: "transparent", shadow: "none" };
  await page.evaluate((HIDE) => {
    document.querySelectorAll("[data-qa-text]").forEach((e) => {
      e.style.setProperty("-webkit-text-fill-color", HIDE.fill);
      e.style.setProperty("text-shadow", HIDE.shadow);
      e.style.setProperty("color", "transparent");
    });
  }, HIDE);
  const fails = [];
  const all = [];  // --all 时把每条都比一遍并留证，不达标的也进这里
  for (const it of items) {
    if (it.rect.width < 4 || it.rect.height < 4) continue;
    let buf;
    try { buf = await page.screenshot({ clip: it.rect }); } catch { continue; }
    const bg = await medianColor(buf);
    if (!bg) continue;
    const fg0 = parseColor(it.color);
    const fg = fg0[3] < 1 ? over(fg0, bg) : [fg0[0], fg0[1], fg0[2]];
    const ratio = +contrast(fg, bg).toFixed(2);
    const need = (it.fontSize >= 24 || (it.fontSize >= 18.66 && it.bold)) ? 3.0 : 4.5;
    all.push({ ...it, ratio, need });
    if (ratio < need) fails.push({ ...it, ratio, need, bg: bg.join(","), fg: fg.join(",") });
  }
  await page.evaluate(() => {
    document.querySelectorAll("[data-qa-text]").forEach((e) => {
      e.style.removeProperty("-webkit-text-fill-color");
      e.style.removeProperty("text-shadow");
      e.style.removeProperty("color");
      e.removeAttribute("data-qa-text");
    });
  });

  /* --all：先按对比度从低到高打全量（取最低 8 条最有价值），再打不达标清单 —— 修完之后
     用来留「最接近阈值的是哪几条」的证据，避免只看到 0 不达标却不知道余量还有多少。 */
  if (VERBOSE && all.length) {
    console.log(`\n[${label}] 全量 ${all.length} 条，最低 8 条：`);
    for (const a of all.sort((x, y) => x.ratio - y.ratio).slice(0, 8)) {
      console.log(`  · ${a.ratio} (需 ${a.need})  ${a.fontSize}px  ${a.sel}  「${a.text}」`);
    }
  }
  console.log(`\n[${label}] 检查 ${items.length} 个文字元素：不达标 ${fails.length}`);
  for (const f of fails.sort((a, b) => a.ratio - b.ratio).slice(0, 14)) {
    console.log(`  ✗ ${f.ratio} < ${f.need}  ${f.fontSize}px  ${f.sel}  「${f.text}」  fg=${f.fg} bg=${f.bg}`);
  }
  return fails;
}

const results = [];
const needScene = (s) => SCENE === "all" || SCENE === s;

if (needScene("title")) results.push(...await scan("标题页"));

if (needScene("dialog")) {
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1500);
  results.push(...await scan("对话页"));
}

if (needScene("minigame")) {
  /* v3.5.378：原来只测跑步，现在三个限时玩法各测一遍 —— 三种浮层的说明/计时/提示行不同，
     只测一个漏得掉。跑完用 .mg-skip 关掉，再 gotoNode 下一个。 */
  const MGS = [["d3_xiazhi_minigame", "跑步"], ["d4_shiyu_minigame", "写作"], ["d4_sunian_minigame", "涂色"]];
  for (const [node, name] of MGS) {
    await page.evaluate((n) => window.__game.gotoNode(n), node);
    await page.waitForTimeout(1200);
    results.push(...await scan(`限时玩法·${name}（压立绘）`));
    await page.evaluate(() => document.querySelector(".mg-skip")?.click());
    await page.waitForTimeout(400);
  }
}

if (needScene("panels")) {
  await page.evaluate(() => window.__game.openOverlay("settings"));
  await page.waitForTimeout(700);
  results.push(...await scan("设置面板"));
  await page.evaluate(() => document.querySelector(".overlay-close")?.click());
  await page.waitForTimeout(400);
}

console.log(`\n=== 合计不达标 ${results.length} 处 | pageerror ${errs.length} ===`);
await browser.close();
process.exit(results.length ? 1 : 0);
