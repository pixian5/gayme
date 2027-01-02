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

   用法：node tools/qa-contrast.mjs [--url=...] [--w=390] [--h=844] [--scene=title|dialog|scent|minigame|afterword|panels|gamekit|reply|ending|all] [--ui-scale=1.3 界面字号缩放（--font-scale= 同义）] [--states 悬停态] [--all 打印全部元素数值] [--dump 存不达标元素裁图] [--aw-states 留言墙/校对/明信片点选后的选中/已匹配态也量] [--aw-only=wall,proofread,postcard] [--panels-locked 不注入解锁数据，量新玩家锁定图鉴/关键词锁位] [--gk-reading 玩法层内注入结果面板再量]
   退出码：0 = 无失败项；1 = 有 < AA 的文字
   ------------------------------------------------------------------ */
import sharp from "sharp";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";

const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const URL_BASE = arg("url", "http://127.0.0.1:41799").replace(/\/$/, "");
const W = Number(arg("w", 390));
const H = Number(arg("h", 844));
const SCENE = arg("scene", "all");
const VERBOSE = process.argv.includes("--all"); // --all：把每个元素的对比度都打出来，便于留证
const DUMP = process.argv.includes("--dump");
/* v3.5.461：afterword 场景此前只量初始静态态。留言墙 / 校对的卡片点选后会切到
   .wall-selected（浅金底）/ .wall-assigned（更深的棕底）/ .wall-bin-used（浅金底），底色变了，
   11px 提示行的对比度跟着掉（CSS 复算 4.25 / 4.38 / 4.16，均 < 4.5）。加 --aw-states 就真实点一遍再量。
   --aw-only=wall,proofread 只跑指定层，省时间。 */
const AW_STATES = process.argv.includes("--aw-states");
const AW_ONLY = (arg("aw-only", "") || "").split(",").map((x) => x.trim()).filter(Boolean);
/* v3.5.464：--gk-reading —— gamekit 玩法只量初始态，结算后 GameKit.showReading 弹的结果面板
   （.xxx-reading / -title / -text / -close）底色换成卡片半透明层、且说明栏被收走，从没量过对比度。
   加这个开关就在每个玩法层里用各自 prefix 注入一份真实结构的结果面板再扫一遍。
   v3.5.465：direct.js 的 10 个玩法（doodle/collage/photo/rhythm/scent/silenceChoice/touch/
   temperature/handwriting/spectrum）自己画结算/直接跳节点，从不调用共用的 shell.finish/showReading，
   给它们注入 -reading 面板只会量到假 DOM；按「所在文件是否出现 shell.finish」筛掉。 */
const GK_READING = process.argv.includes("--gk-reading");
/* v3.5.489：--panels-locked —— 新玩家首次打开图鉴时，结局/CG 卡带 `.locked` 滤镜（brightness 0.5/0.6）、
   关键词是锁位 chip，以前工具把所有卡片都解锁后扫，锁态文字从来没量过。加这个开关跳过解锁注入。 */
const PANELS_LOCKED = process.argv.includes("--panels-locked");
/* v3.5.466：--states —— 默认只量静止态；加这个开关后，每个场景扫完默认态，再把页面上有 :hover 改色/改底规则的
   可交互元素逐个真实鼠标悬停（page.mouse.move 触发真实 :hover，等过渡结束），量悬停态下它（及内部文字）的对比度。
   只扫主界面场景（title/dialog/minigame/panels/afterword/reply/ending）；89 个玩法层太多默认跳过，加 --states-gamekit 才扫。 */
const STATES = process.argv.includes("--states");
const STATES_GK = process.argv.includes("--states-gamekit");
/* v3.5.467：--ui-scale=1.3（同义 --font-scale=1.3）—— 以界面字号 130%（--ui-scale: 1.3）真实渲染整页再扫描。
   此前所有普查都在默认 100% 下做的：字号放大后字号阈值会从正文升为「大字 3.0」的边界反转、
   排版换行/按钮变宽也会换底色；玩家可在设置里把字号拉到 130%，必须按真实缩放复核。
   这里同时改 Saves 设置（100–130 合法区间）与根元素 CSS 变量，并在 clearAll 后自动补回
   （clearAll 会重置设置，若不补就会在后续场景悄悄退回 100%）。 */
const FONT_SCALE = (() => {
  const n = Number(arg("ui-scale", arg("font-scale", "1")));
  if (!Number.isFinite(n)) return 1;
  return Math.min(1.3, Math.max(0.9, Math.round(n * 100) / 100));
})();
async function applyFontScale() {
  if (FONT_SCALE === 1) return;
  await page.evaluate((s) => {
    try { window.Saves?.updateSetting?.("fontScale", s); } catch {}
    document.documentElement.style.setProperty("--ui-scale", String(s));
  }, FONT_SCALE);
}
if (FONT_SCALE !== 1) console.log(`[界面缩放] fontScale=${FONT_SCALE}（--ui-scale=${FONT_SCALE}）`);
/* 静态抽 css/style.css 与 css/games.css 里所有 :hover 规则且会改文字色/底色的选择器，去掉 :hover 得到可 querySelectorAll 的基础选择器 */
function hoverBaseSelectors() {
  const out = [];
  for (const f of ["css/style.css", "css/games.css"]) {
    let src = "";
    try { src = readFileSync(join(ROOT, f), "utf8"); } catch { continue; }
    src = src.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selBlock = m[1].trim(), body = m[2];
      if (!/:hover/.test(selBlock)) continue;
      if (!/(?:^|[;\s])(?:color|background|background-color|filter)\s*:/.test(body)) continue;
      for (let part of selBlock.split(",")) {
        part = part.trim().replace(/:hover/g, "").trim();
        if (part && !out.includes(part)) out.push(part);
      }
    }
  }
  return out;
}
const HOVER_SELECTORS = STATES ? hoverBaseSelectors() : [];
const ONLY = (arg("only", "") || "").split(",").map((x) => x.trim()).filter(Boolean); // --only=kite,windchime：只跑指定玩法，便于单点复核 // --dump：把每个不达标元素的裁图存下来，便于判断是不是误判

/* 从 js/games/*.js 的 createShell({ kind, prefix }) 静态提取 kind→prefix；
   没写 prefix 的（direct.js 的 10 个 + 后日谈五层）在 createShell 里按 options.prefix || kind 兜底。 */
function gkPrefixMap() {
  const map = {};
  let files = [];
  try { files = readdirSync(join(ROOT, "js/games")).filter((x) => x.endsWith(".js")); } catch { return map; }
  for (const f of files) {
    let s = "";
    try { s = readFileSync(join(ROOT, "js/games", f), "utf8"); } catch { continue; }
    const re = /createShell\(/g; let m;
    while ((m = re.exec(s))) {
      const seg = s.slice(m.index + m[0].length, m.index + m[0].length + 400);
      const k = /kind:\s*["']([^"']+)["']/.exec(seg);
      const p = /prefix:\s*["']([^"']+)["']/.exec(seg);
      if (k && p && !(k[1] in map)) map[k[1]] = p[1];
    }
  }
  return map;
}
const GK_PREFIX = GK_READING ? gkPrefixMap() : {};
/* v3.5.465：只保留真正走共用 shell.finish/showReading 的 kind（direct.js 整文件无 shell.finish） */
function gkReadingKinds() {
  const set = new Set();
  let files = [];
  try { files = readdirSync(join(ROOT, "js/games")).filter((x) => x.endsWith(".js")); } catch { return set; }
  for (const f of files) {
    let s = "";
    try { s = readFileSync(join(ROOT, "js/games", f), "utf8"); } catch { continue; }
    if (!s.includes("shell.finish")) continue;
    for (const m of s.matchAll(/register\(\s*["']([^"']+)["']/g)) set.add(m[1]);
  }
  return set;
}
const GK_READING_KINDS = GK_READING ? gkReadingKinds() : new Set();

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

/** 在整屏 raw 像素上按视口矩形取中位色（文字已藏掉，这里就是这块文字的底色） */
function regionMedian(raw, rect, dsf) {
  const ch = raw.info.channels;
  const x0 = Math.max(0, Math.round(rect.x * dsf)), y0 = Math.max(0, Math.round(rect.y * dsf));
  const x1 = Math.min(raw.info.width, Math.round((rect.x + rect.width) * dsf));
  const y1 = Math.min(raw.info.height, Math.round((rect.y + rect.height) * dsf));
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const px = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * raw.info.width + x) * ch;
      if (ch === 4 && raw.data[i + 3] < 200) continue;
      px.push([raw.data[i], raw.data[i + 1], raw.data[i + 2], relLum(raw.data[i], raw.data[i + 1], raw.data[i + 2])]);
    }
  }
  if (!px.length) return null;
  px.sort((a, b) => a[3] - b[3]);
  const mid = px[Math.floor(px.length / 2)];
  return [mid[0], mid[1], mid[2]];
}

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
/* v3.5.467：把目标字号真实写进 Saves 并套用，之后监测 clearAll 自动重建存储时补回缩放。 */
if (FONT_SCALE !== 1) {
  await page.evaluate((s) => {
    const apply = () => {
      try { window.Saves?.updateSetting?.("fontScale", s); } catch {}
      document.documentElement.style.setProperty("--ui-scale", String(s));
    };
    apply();
    if (window.Saves && !window.Saves.__qaFontScalePatched) {
      const origClearAll = window.Saves.clearAll?.bind(window.Saves);
      if (origClearAll) {
        window.Saves.clearAll = function (...args) {
          const r = origClearAll(...args);
          apply();
          return r;
        };
      }
      window.Saves.__qaFontScalePatched = true;
    }
  }, FONT_SCALE);
}

async function scan(label) {
  if (FONT_SCALE !== 1) {
    await applyFontScale();
    await page.waitForTimeout(80);
  }
  /* v3.5.380：先等所有 CSS 动画/过渡跑完。玩法层入场用 animation（transform/opacity），
     600ms 时天平砝码按钮还在位移，取到的 rect 与真实像素错位 → 浅金底按钮被判 1.19。 */
  await page.waitForFunction(
    () => document.getAnimations().every((a) => a.playState === "finished" || a.playState === "idle"),
    { timeout: 3000 },
  ).catch(() => {});
  await page.waitForTimeout(150);
  /* v3.5.380：窄屏（≤480px）首次遇到某玩法时会挂 .gh-scrim 模态说明遮罩（js/gamekit.js:587），
     它 fixed 铺满全屏 + z-index56 + 0.62 深色，把整个玩法层压在下面 —— 此时量到的是「隔着灰幕」
     的读数，跟玩家真玩的时候不是一回事，而且元素全被判成「被遮挡」。先点掉遮罩收起说明栏，
     量用户真正面对的玩法界面。 */
  const hadScrim = await page.evaluate(() => {
    const s = document.querySelector(".gh-scrim");
    if (!s) return false;
    s.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    return true;
  });
  if (hadScrim) await page.waitForTimeout(450);
  // 1) 收集有直接文本、可见、不透明的元素（先打索引标记，rect 留到藏文字之后再取）
  const items = await page.evaluate(() => {
    const out = [];
    /* v3.5.379：只扫「用户真正看得见的那一层」。此前扫全页，浮层打开时背后标题页/对话页的
       元素也被收进来 —— 它们被遮罩盖住，clip 截到的是**上层**内容（实测「关于」按钮的裁图
       是一张 CG 缩略图），对比度算出来 2.42 完全是无中生有。遮罩背后的东西不参与判定。 */
    const pickRoot = () => {
      const vis = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 40 && r.height > 40;
      };
      // .game-layer 是 gamekit 玩法（89 个包统一由 createShell 生成 ${kind}-layer）
      /* v3.5.452：后日谈五层各有自己的层容器（.postcard-layer / .timeline-layer / .triage-layer /
         .wall-layer / .proofread-layer），此前没纳入 → root 退化成 body，量到的是被层盖住的
         对话页元素（隔着层截图，读数无意义）。 */
      const actives = [...document.querySelectorAll(".mg-overlay, .game-layer, .postcard-layer, .timeline-layer, .triage-layer, .wall-layer, .proofread-layer, #overlay")].filter(vis);
      return actives.length ? actives[actives.length - 1] : document.body;
    };
    const root = pickRoot();
    for (const el of root.querySelectorAll("*")) {
      if (["SCRIPT", "STYLE", "NOSCRIPT", "svg", "IMG"].includes(el.tagName)) continue;
      const hasText = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 0);
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (Number(cs.opacity) < 0.35) continue;
      /* v3.5.380：WCAG 1.4.3 明确豁免「禁用控件」，disabled 按钮的灰字不该计入 AA。
         原来把 .fd-confirm.confirm-locked「解读折痕」这类 disabled 按钮判成 3.06。 */
      if (el.disabled || el.closest("[disabled], [aria-disabled='true']")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      /* v3.5.380：只判「真正露在最上面的那层文字」。玩法层里 .gh-row（底部操作栏）与
         .gh-scrim（半透明遮罩）会盖住层内元素，此时 rect 截到的是**上层**的底色
         （实测折纸的「樱·时·信·笺」被 gh-row 压着，算出 3.65 纯属无中生有）。
         中心点上的元素必须是自己、自己的后代或祖先，否则这段文字用户根本看不见，跳过。
         注意：pointer-events:none 的装饰层不会挡 elementFromPoint，正好保留「透过半透明
         装饰看得见文字」的情况——那种文字是真会受底色影响的，要继续判。 */
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;
      el.dataset.qaText = String(out.length);
      out.push({
        sel: el.tagName.toLowerCase() + (el.className && typeof el.className === "string"
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""),
        text: (el.textContent || "").trim().slice(0, 22),
        color: cs.color, fontSize: parseFloat(cs.fontSize), bold: Number(cs.fontWeight) >= 700,
        opacity: Number(cs.opacity),
        // v3.5.384：定位辅助 —— 元素自身 + 父级两层的 outerHTML 缩略（只截取起始标签与 class）
        html: [el, el.parentElement, el.parentElement && el.parentElement.parentElement]
          .filter(Boolean)
          .map((x) => (x.outerHTML || "").replace(/\s+/g, " ").slice(0, 110))
          .join("  <  "),
      });
      if (out.length >= 140) break;
    }
    return out;
  });

  /* 2) 只把**文字本身**藏掉，保留元素与它的背景。
     不能用 visibility:hidden：它是可继承属性，会把元素的 ::before/::after 伪元素背景一起藏掉，
     实测「开始故事」按钮（粉底深字）因此被误判成 1.05 —— 粉色底是伪元素画的，藏文字时一起没了。 */
  const HIDE = { fill: "transparent", shadow: "none" };
  await page.evaluate((HIDE) => {
    document.querySelectorAll("[data-qa-text]").forEach((e) => {
      /* v3.5.466：先存原有内联样式 —— 以前恢复时直接 removeProperty("color")，会把
         style="color:#1a1020" 这类原有内联色删掉（收件箱头像在后续悬停扫描里因此变成白字假红 1.77） */
      e.dataset.qaPrevColor = e.style.getPropertyValue("color");
      e.dataset.qaPrevFill = e.style.getPropertyValue("-webkit-text-fill-color");
      e.dataset.qaPrevShadow = e.style.getPropertyValue("text-shadow");
      e.style.setProperty("-webkit-text-fill-color", HIDE.fill);
      e.style.setProperty("text-shadow", HIDE.shadow);
      e.style.setProperty("color", "transparent");
    });
  }, HIDE);

  /* 3) 藏完文字后重新取 rect，并**整屏只截一次**，再在内存里按矩形取中位色。
     v3.5.380：此前逐元素 page.screenshot({clip})，gamekit 玩法层有入场动画，
     取 rect 与截图之间层还在位移 → clip 截到的是层背景而不是按钮底色，
     天平砝码（浅金底深棕字，真实 7.5:1）被误判成 1.19。一次整屏 + 内存裁剪把
     两次观测合并到同一时刻，彻底消除这个漂移。 */
  const rects = await page.evaluate(() => {
    const out = {};
    document.querySelectorAll("[data-qa-text]").forEach((e) => {
      /* v3.5.467：裁剪不只按视口，还要与所有可滚动/裁剪祖先的可见矩形求交。
         此前只夹到 innerWidth/innerHeight：朋友圈面板（overlay-body 高 543）里第三张卡的头像
         只露出顶部 7px、中心点已被裁到滚动区外，却仍按整块 36×36 截到面板底色 → 深色字压深底
         1.05 假红。与真实可见区域求交后，只量玩家真看得到的那一小条（或整块不可见就跳过）。 */
      const r = e.getBoundingClientRect();
      let clipL = 0, clipT = 0, clipR = innerWidth, clipB = innerHeight;
      for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        const ox = cs.overflowX, oy = cs.overflowY;
        const hidden = (v) => v === "auto" || v === "scroll" || v === "hidden" || v === "clip";
        if (!hidden(ox) && !hidden(oy)) continue;
        const pr = p.getBoundingClientRect();
        if (hidden(ox)) { clipL = Math.max(clipL, pr.left); clipR = Math.min(clipR, pr.right); }
        if (hidden(oy)) { clipT = Math.max(clipT, pr.top); clipB = Math.min(clipB, pr.bottom); }
      }
      const x1 = Math.max(0, clipL, r.x), y1 = Math.max(0, clipT, r.y);
      const x2 = Math.min(innerWidth, clipR, r.right), y2 = Math.min(innerHeight, clipB, r.bottom);
      const w = x2 - x1, h = y2 - y1;
      if (w < 4 || h < 4) return;
      /* 元素只露出滚动区一小条时（例：朋友圈第三张卡头像只露顶部 7/36px，字心已被裁掉），
         截到的中位底色是圆角外父底 + 圆角本身，量化出来的对比度不是用户看到的字。
         低于原面积 60% 直接跳过（完整滚进视口时会在「滚到底」那一遍量到）。 */
      if (w * h < Math.max(1, r.width * r.height) * 0.6) return;
      out[e.dataset.qaText] = {
        x: Math.max(0, x1 - 1), y: Math.max(0, y1 - 1),
        width: Math.min(innerWidth - Math.max(0, x1 - 1), w + 2),
        height: Math.min(innerHeight - Math.max(0, y1 - 1), h + 2),
      };
    });
    return out;
  });
  const shotBuf = await page.screenshot();
  const rawShot = await sharp(shotBuf).raw().toBuffer({ resolveWithObject: true });
  const dsf = rawShot.info.width / W;

  const fails = [];
  const all = [];  // --all 时把每条都比一遍并留证，不达标的也进这里
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const rect = rects[String(i)];
    if (!rect || rect.width < 4 || rect.height < 4) continue;
    const bg = regionMedian(rawShot, rect, dsf);
    if (!bg) continue;
    const fg0 = parseColor(it.color);
    const fg = fg0[3] < 1 ? over(fg0, bg) : [fg0[0], fg0[1], fg0[2]];
    const ratio = +contrast(fg, bg).toFixed(2);
    const need = (it.fontSize >= 24 || (it.fontSize >= 18.66 && it.bold)) ? 3.0 : 4.5;
    all.push({ ...it, rect, ratio, need });
    if (ratio < need) {
      /* 误判诊断：rect 中心点上的元素若不是它自己，说明这次 rect 与像素对不上（层位移/遮挡），
         那个数字不可信 —— 直接记进 hit 里，--dump 时可一眼看出。 */
      const hit = await page.evaluate(([i]) => {
        const e = document.querySelector(`[data-qa-text="${i}"]`);
        if (!e) return "元素已不在";
        const r = e.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!top) return "视口外";
        return (top.tagName || "") + (typeof top.className === "string" && top.className ? "." + top.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
      }, [String(i)]).catch(() => "查询失败");
      fails.push({ ...it, rect, ratio, need, bg: bg.join(","), fg: fg.join(","), hit });
      if (DUMP) {
        try {
          const x = Math.round(rect.x * dsf), y = Math.round(rect.y * dsf);
          const w = Math.max(1, Math.round(rect.width * dsf)), h = Math.max(1, Math.round(rect.height * dsf));
          await sharp(rawShot.data, { raw: { width: rawShot.info.width, height: rawShot.info.height, channels: rawShot.info.channels } })
            .extract({ left: Math.min(x, rawShot.info.width - 1), top: Math.min(y, rawShot.info.height - 1), width: Math.min(w, rawShot.info.width - x), height: Math.min(h, rawShot.info.height - y) })
            .png().toFile(join(ROOT, "qa-results", `contrast-dump-${String(fails.length).padStart(2, "0")}.png`));
        } catch {}
      }
    }
  }
  await page.evaluate(() => {
    const restore = (e, prop, key) => {
      const v = e.dataset[key];
      if (v) e.style.setProperty(prop, v); else e.style.removeProperty(prop);
      delete e.dataset[key];
    };
    document.querySelectorAll("[data-qa-text]").forEach((e) => {
      restore(e, "-webkit-text-fill-color", "qaPrevFill");
      restore(e, "text-shadow", "qaPrevShadow");
      restore(e, "color", "qaPrevColor");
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
    console.log(`  ✗ ${f.ratio} < ${f.need}  ${f.fontSize}px  ${f.sel}  「${f.text}」  fg=${f.fg} bg=${f.bg}  [点上=${f.hit}]`);
    // v3.5.384：定位用 —— 只选择器猜不到是哪个元素时，把最近两层祖先的 outerHTML 缩略打出来
    if (process.env.QA_DUMP_HTML) console.log(`      ↳ ${f.html || ""}`);
  }
  if (STATES && (STATES_GK || !label.startsWith("玩法·"))) {
    const hf = await scanHoverStates(label);
    fails.push(...hf);
  }
  return fails;
}

/* v3.5.466：悬停态对比度 —— 对当前场景里有 :hover 改色/改底规则的可见可交互元素，真实鼠标悬停后
   量它内部直接含文字的元素（含悬停后颜色/底色）。只读测量，测完移开鼠标还原。 */
async function scanHoverStates(label) {
  const cands = await page.evaluate((sels) => {
    const vis = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 8 && r.height > 8;
    };
    const pickRoot = () => {
      const actives = [...document.querySelectorAll(".mg-overlay, .game-layer, .postcard-layer, .timeline-layer, .triage-layer, .wall-layer, .proofread-layer, #overlay")].filter(vis);
      return actives.length ? actives[actives.length - 1] : document.body;
    };
    const root = pickRoot();
    const matched = new Set();
    for (const sel of sels) {
      let els = [];
      try { els = [...root.querySelectorAll(sel)]; } catch { continue; }
      for (const el of els) matched.add(el);
    }
    const out = [];
    for (const el of matched) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;
      el.dataset.qaHover = String(out.length);
      out.push({
        idx: out.length,
        sel: el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""),
        x: r.x + r.width / 2, y: r.y + r.height / 2,
      });
    }
    return out;
  }, HOVER_SELECTORS);
  if (!cands.length) { console.log(`[${label}·悬停] 可悬停目标 0 个`); return []; }
  const fails = [];
  let textCount = 0, hovered = 0;
  for (const c of cands) {
    await page.mouse.move(c.x, c.y);
    await page.waitForTimeout(320);
    const isHover = await page.evaluate((idx) => {
      const el = document.querySelector(`[data-qa-hover="${idx}"]`);
      return !!el && el.matches(":hover");
    }, c.idx);
    if (!isHover) continue;
    hovered++;
    /* 收集该目标内部直接含文字的元素（悬停后重算颜色） */
    const texts = await page.evaluate((idx) => {
      const el = document.querySelector(`[data-qa-hover="${idx}"]`);
      if (!el) return [];
      const out = [];
      const nodes = [el, ...el.querySelectorAll("*")];
      for (const e of nodes) {
        if (["SCRIPT", "STYLE", "NOSCRIPT", "svg", "IMG"].includes(e.tagName)) continue;
        const direct = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join("");
        if (!direct) continue;
        /* v3.5.466：纯 emoji / 符号（如顶部图标按钮 📩 ⚙️ ▶▶）的像素颜色由字形本身决定、不受 CSS color 影响，
           不该按正文 4.5:1 判（非文本图形门是 3:1，且这些 emoji 本身不是单色字形） */
        if (!/[\p{L}\p{N}]/u.test(direct)) continue;
        const cs = getComputedStyle(e);
        if (cs.visibility === "hidden" || cs.display === "none") continue;
        if (Number(cs.opacity) < 0.35) continue;
        if (e.disabled || e.closest("[disabled], [aria-disabled='true']")) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) continue;
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        e.dataset.qaHoverText = String(out.length);
        out.push({
          sel: e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""),
          text: (e.textContent || "").trim().slice(0, 22),
          color: cs.color, fontSize: parseFloat(cs.fontSize), bold: Number(cs.fontWeight) >= 700,
          opacity: Number(cs.opacity),
        });
      }
      return out;
    }, c.idx);
    if (!texts.length) continue;
    await page.evaluate(() => {
      document.querySelectorAll("[data-qa-hover-text]").forEach((e) => {
        e.dataset.qaPrevColor = e.style.getPropertyValue("color");
        e.dataset.qaPrevFill = e.style.getPropertyValue("-webkit-text-fill-color");
        e.dataset.qaPrevShadow = e.style.getPropertyValue("text-shadow");
        e.style.setProperty("-webkit-text-fill-color", "transparent");
        e.style.setProperty("text-shadow", "none");
        e.style.setProperty("color", "transparent");
      });
    });
    const rects = await page.evaluate(() => {
      const out = {};
      document.querySelectorAll("[data-qa-hover-text]").forEach((e) => {
        const r = e.getBoundingClientRect();
        out[e.dataset.qaHoverText] = {
          x: Math.max(0, r.x - 1), y: Math.max(0, r.y - 1),
          width: Math.min(innerWidth - Math.max(0, r.x - 1), r.width + 2),
          height: Math.min(innerHeight - Math.max(0, r.y - 1), r.height + 2),
        };
      });
      return out;
    });
    const shotBuf = await page.screenshot();
    const rawShot = await sharp(shotBuf).raw().toBuffer({ resolveWithObject: true });
    const dsf = rawShot.info.width / W;
    for (let i = 0; i < texts.length; i++) {
      const it = texts[i];
      const rect = rects[String(i)];
      if (!rect || rect.width < 4 || rect.height < 4) continue;
      const bg = regionMedian(rawShot, rect, dsf);
      if (!bg) continue;
      textCount++;
      const fg0 = parseColor(it.color);
      const fg = fg0[3] < 1 ? over(fg0, bg) : [fg0[0], fg0[1], fg0[2]];
      const ratio = +contrast(fg, bg).toFixed(2);
      const need = (it.fontSize >= 24 || (it.fontSize >= 18.66 && it.bold)) ? 3.0 : 4.5;
      if (ratio < need) {
        fails.push({ ...it, rect, ratio, need, bg: bg.join(","), fg: fg.join(","), hoverOn: c.sel, hit: "悬停态" });
      }
    }
    await page.evaluate(() => {
      const restore = (e, prop, key) => {
        const v = e.dataset[key];
        if (v) e.style.setProperty(prop, v); else e.style.removeProperty(prop);
        delete e.dataset[key];
      };
      document.querySelectorAll("[data-qa-hover-text]").forEach((e) => {
        restore(e, "-webkit-text-fill-color", "qaPrevFill");
        restore(e, "text-shadow", "qaPrevShadow");
        restore(e, "color", "qaPrevColor");
        e.removeAttribute("data-qa-hover-text");
      });
    });
  }
  await page.mouse.move(0, 0);
  await page.waitForTimeout(150);
  await page.evaluate(() => document.querySelectorAll("[data-qa-hover]").forEach((e) => e.removeAttribute("data-qa-hover")));
  console.log(`[${label}·悬停] 目标 ${cands.length} 个（成功悬停 ${hovered}）、文字 ${textCount} 条：不达标 ${fails.length}`);
  for (const f of fails.sort((a, b) => a.ratio - b.ratio).slice(0, 12)) {
    console.log(`  ✗ [悬停 ${f.hoverOn}] ${f.ratio} < ${f.need}  ${f.fontSize}px  ${f.sel}  「${f.text}」  fg=${f.fg} bg=${f.bg}`);
  }
  return fails;
}

const results = [];
const SCENES = SCENE.split(",").map((x) => x.trim()).filter(Boolean); // 支持 --scene=title,panels 多选
const needScene = (s) => SCENES.includes("all") || SCENES.includes(s);

if (needScene("title")) results.push(...await scan("标题页"));

if (needScene("dialog")) {
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1500);
  results.push(...await scan("对话页"));
  /* v3.5.466：新手引导浮层关掉后再量真正的主对话页（含选项按钮）—— 以前 dialog 场景只量到
     新手引导卡，.choice-btn 的基础态和 :hover 悬停态从没进过对比度扫描。 */
  await page.evaluate(() => document.querySelector("#tutorial-layer .tutorial-ok, .tutorial-ok")?.click());
  await page.waitForTimeout(350);
  await page.evaluate(async () => { window.__game.newGame(); });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector("#tutorial-layer .tutorial-ok, .tutorial-ok")?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__game.gotoNode("day2_choice"));
  await page.waitForTimeout(800);
  if (await page.evaluate(() => !!document.querySelector(".choice-btn"))) {
    results.push(...await scan("对话页·选项"));
  } else {
    console.log("  ! 对话页·选项：day2_choice 没渲染出 .choice-btn，跳过");
  }
}

if (needScene("scent")) {
  /* v3.5.466：气味闪回层（#scent-recall-layer）此前不在任何场景里 —— 它的选项按钮
     .scent-recall-btn:hover 浅绿悬停底配近白字从没被真实悬停量过。这里真实收下 old_letter
     气味后进入 d4_scent_recall 触发闪回层。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector("#tutorial-layer .tutorial-ok, .tutorial-ok")?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    try { window.Saves.collectScent({ id: "old_letter", icon: "✉️", name: "旧信纸", desc: "匿名信纸的味道" }); } catch {}
    try { window.__game.gotoNode("d4_scent_recall"); } catch {}
  });
  await page.waitForTimeout(1100);
  const scentLive = await page.evaluate(() => !!document.querySelector("#scent-recall-layer .scent-recall-btn"));
  if (scentLive) results.push(...await scan("气味闪回"));
  else console.log("  ! 气味闪回层没建出来（d4_scent_recall），跳过");
}

if (needScene("perspective")) {
  /* v3.5.467：视角浮层（#perspective-layer）也是对比度盲区 —— .perspective-tag 12px
     rgba(255,200,220,0.5) 压在紫渐变卡片上，从没被扫描器量过。进入带 perspective 的序章节点 prologue_8，
     点 #perspective-btn 真实打开后扫描。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector("#tutorial-layer .tutorial-ok, .tutorial-ok")?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => { try { window.__game.gotoNode("prologue_8"); } catch {} });
  await page.waitForTimeout(1000);
  const pOpened = await page.evaluate(() => {
    const btn = document.querySelector("#perspective-btn");
    if (!btn) return false;
    btn.click();
    return true;
  });
  if (pOpened) {
    await page.waitForTimeout(500);
    if (await page.evaluate(() => !!document.querySelector("#perspective-layer .perspective-tag"))) {
      results.push(...await scan("视角浮层"));
    } else console.log("  ! 视角浮层没出现，跳过");
  } else console.log("  ! prologue_8 没渲染出 #perspective-btn，跳过");
}

if (needScene("minigame")) {
  /* v3.5.378：原来只测跑步，现在三个限时玩法各测一遍 —— 三种浮层的说明/计时/提示行不同，
     只测一个漏得掉。跑完用 .mg-skip 关掉，再 gotoNode 下一个。 */
  /* v3.5.462：先真正进入对话页再起玩法层。此前单跑 --scene=minigame（没先跑 dialog）时页面还停在标题页，
     玩法层挂在 #game 里被标题页盖住 → 三次 scan 量到的都是标题页那 10 个文字元素（320×480 补跑时才暴露，
     和 v3.5.381 修 gamekit 的那个坑同源）。层没建出来时直接跳过并打日志，不再拿标题页凑数。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(400);
  const MGS = [["d3_xiazhi_minigame", "跑步"], ["d4_shiyu_minigame", "写作"], ["d4_sunian_minigame", "涂色"]];
  for (const [node, name] of MGS) {
    await page.evaluate((n) => window.__game.gotoNode(n), node);
    await page.waitForTimeout(1200);
    const live = await page.evaluate(() => {
      const el = document.querySelector(".mg-overlay");
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 40 && r.height > 40;
    });
    if (!live) { console.log(`  ! 限时玩法「${name}」层没建出来（节点 ${node}），跳过`); continue; }
    results.push(...await scan(`限时玩法·${name}（压立绘）`));
    await page.evaluate(() => document.querySelector(".mg-skip")?.click());
    await page.waitForTimeout(400);
  }
}

/* v3.5.464：在当前仍开着的玩法层里注入一份真实结果面板（GameKit.showReading 原函数 + 该玩法自己的 prefix），
   扫对比度后再点「继续」关掉。层内已有 .xxx-reading 就跳过注入。 */
async function scanGkReading(type) {
  if (!GK_READING) return;
  if (!GK_READING_KINDS.has(type)) return; // v3.5.465：不共用 showReading 的玩法没有真实结果面板，跳过
  const pfx = GK_PREFIX[type] || type;
  const injected = await page.evaluate(([k, p]) => {
    const layer = document.querySelector(`#${k}-layer.game-layer, .${k}-layer.game-layer, .game-layer`);
    if (!layer || !window.GameKit?.showReading) return false;
    if (layer.querySelector(`.${p}-reading`)) return true;
    window.GameKit.showReading({
      layer, prefix: p,
      matched: { label: "结果面板标题样例", text: "这是一段结果面板的说明文字，用来在真实玩法层底色上量对比度。" },
      onClose: () => {},
    });
    return true;
  }, [type, pfx]);
  if (!injected) { console.log(`  ! 玩法 ${type} 结果面板注入失败，跳过`); return; }
  await page.waitForTimeout(300);
  const rFails = await scan(`玩法·${type}·结果面板（${pfx}）`);
  if (process.argv.includes("--strict-gamekit")) results.push(...rFails);
}

if (needScene("gamekit")) {
  /* v3.5.380：89 个 gamekit 玩法包（js/games/*.js 的 createShell({kind})）是全站字最多、
     底最花的地方——每个玩法都有一行说明栏（.gh-*）和结果面板，而此前一次都没量过。
     逐个 GameKit.run(type, {}, "qa_contrast") 起层 → scan → cancelAll 收掉。
     少数玩法要求特定 config（如 postcard）起不来层，跳过并计数，不算失败。 */
  /* v3.5.381：必须先真正进入对话页再起玩法层。此前只点 .tutorial-ok，页面仍停在标题页，
     玩法层挂在 #game 里被标题页盖住 —— pickRoot 认它「可见」，但 elementFromPoint 全部命中
     标题页元素，于是每个玩法都收集到 0 个文字元素（单跑 --scene=gamekit 时全线 0 元素的真因；
     跑 --scene=all 时因为前一场景已经 newGame 进对话页，才侥幸正常）。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(400);
  const gkTypes = await page.evaluate(() => (window.GameKit?.types?.() || []));
  /* v3.5.382：改走**真实路径**。89 个玩法里有一批（doodle / timecapsule / postcard / shadow /
     dial / origami / astronomy / tarot）必须由剧本节点带 config 触发，直调 GameKit.run(kind, {})
     时 run 返回 true 但层根本建不出来（实测 8 个）。所以先从全局 SCRIPT 里为每个 kind 找到
     第一个使用它的节点 id，用 gotoNode 真实进入 —— 这既是玩家的走法，也顺带覆盖了那 8 个。
     找不到节点的 kind 才退回直调。 */
  const gkNodes = await page.evaluate(() => {
    const kinds = window.GameKit?.types?.() || [];
    const S = window.SCRIPT || {};
    const map = {};
    for (const nid of Object.keys(S)) {
      const node = S[nid];
      if (!node || typeof node !== "object") continue;
      for (const k of kinds) if (node[k] && !map[k]) map[k] = nid;
    }
    return map;
  });
  let started = 0, skipped = [], viaNode = 0;
  for (const type of gkTypes) {
    if (ONLY.length && !ONLY.includes(type)) continue;
    const nid = gkNodes[type];
    if (nid) {
      await page.evaluate((n) => { try { window.__game.gotoNode(n); } catch {} }, nid);
      /* v3.5.463：带打字机引导段的玩法（后日谈 postcard / timeline / triage / wall / proofread）要等
         节点文本打完 + 400ms 才拉起浮层。原来固定只等 900ms：postcard 引导段 84 字（默认字速下
         约 2.4s）永远来不及 → 报「起不来」；另外四个后日谈玩法也是 900ms 内起不来，落进了下面
         的直调兜底（空 config 出来的默认壳），量到的并不是节点真实内容。
         改成轮询等该玩法的 .game-layer 可见（最多 12s），超时才退回直调。 */
      let live = false;
      const waitDeadline = Date.now() + 12000;
      while (Date.now() < waitDeadline) {
        await page.waitForTimeout(250);
        live = await page.evaluate((k) => {
          const l = document.querySelector(`#${k}-layer.game-layer, .${k}-layer.game-layer, .game-layer`);
          if (!l) return false;
          const r = l.getBoundingClientRect();
          return r.width > 50 && r.height > 50 && getComputedStyle(l).display !== "none";
        }, type);
        if (live) break;
      }
      if (live) {
        started++; viaNode++;
        const gkFails = await scan(`玩法·${type}（节点 ${nid}）`);
        if (process.argv.includes("--strict-gamekit")) results.push(...gkFails);
        await scanGkReading(type);
        await page.evaluate(() => window.GameLifecycle?.cancelAll());
        await page.waitForTimeout(250);
        continue;
      }
      await page.evaluate(() => window.GameLifecycle?.cancelAll());
      await page.waitForTimeout(150);
    }
    const ok = await page.evaluate((t) => {
      try { return window.GameKit.run(t, {}, "qa_contrast") !== false; } catch { return false; }
    }, type);
    await page.waitForTimeout(600);
    const live = await page.evaluate(() => {
      const l = document.querySelector(".game-layer");
      if (!l) return false;
      const r = l.getBoundingClientRect();
      return r.width > 50 && r.height > 50 && getComputedStyle(l).display !== "none";
    });
    if (!ok || !live) { skipped.push(type); await page.evaluate(() => window.GameLifecycle?.cancelAll()); await page.waitForTimeout(200); continue; }
    started++;
    const gkFails = await scan(`玩法·${type}`);
    if (process.argv.includes("--strict-gamekit")) results.push(...gkFails);
    await scanGkReading(type);
    await page.evaluate(() => window.GameLifecycle?.cancelAll());
    await page.waitForTimeout(300);
  }
  console.log(`\n[玩法面] 以上读数默认不计门禁（见 scan 内注释）；加 --strict-gamekit 才计入`);
  console.log(`[玩法面] 其中经剧本节点触发 ${viaNode} 个`);
  console.log(`[玩法面] 起层成功 ${started} / ${gkTypes.length}，起不来 ${skipped.length}${skipped.length ? "（" + skipped.slice(0, 8).join(",") + "）" : ""}`);
}

if (needScene("afterword")) {
  /* v3.5.452：后日谈五层（明信片 / 时间线 / 收件箱分拣 / 留言墙 / 校对）是全站「层套层 + 半透明卡 +
     立绘余影」最密的地方，此前一次都没量过对比度。五层各有独立层容器，必须逐层 gotoNode 真实进入
     （与 tmp-aw448.mjs 的进入方式一致：gotoNode → 点一次 dialog 跳过打字机 → 等 2600ms 让卡片入场）。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(300);
  const AW = [["afterword_postcard", "明信片"], ["afterword_timeline", "时间线"],
              ["afterword_mailbox_triage", "收件箱分拣"], ["afterword_wall", "留言墙"],
              ["afterword_proofread", "校对"]]
    .filter(([node]) => !AW_ONLY.length || AW_ONLY.includes(node.replace(/^afterword_(mailbox_)?/, "")));
  for (const [node, name] of AW) {
    await page.evaluate((n) => window.__game.gotoNode(n), node);
    await page.waitForTimeout(450);
    await page.evaluate(() => document.getElementById("dialog-box")?.click());
    await page.waitForTimeout(2600);
    const live = await page.evaluate(() => {
      const sel = ".postcard-layer, .timeline-layer, .triage-layer, .wall-layer, .proofread-layer";
      return [...document.querySelectorAll(sel)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 40; });
    });
    if (!live) { console.log(`  ! 后日谈层「${name}」没建出来（节点 ${node}），跳过`); continue; }
    results.push(...await scan(`后日谈·${name}`));
    /* v3.5.461：真实点一遍 → 选中态（.wall-selected / .proofread-selected）
       → 再点右侧位置 → 已匹配态（.wall-assigned / .proofread-assigned + .wall-bin-used）。 */
    /* v3.5.489：明信片印章点选后 `.postcard-stamp.selected` 会铺一层浅色底（rgba(255,216,228,0.15)），
       说明文字 span 仍是 0.68 alpha 浅色 —— 底色变亮后可能从「初始态达标」掉到 4.5 以下。真实点一枚再量。 */
    if (AW_STATES && node === "afterword_postcard") {
      const clickedStamp = await page.evaluate(() => {
        const el = document.querySelector(".postcard-stamp");
        if (!el) return false;
        el.click();
        return true;
      });
      if (!clickedStamp) {
        console.log(`  ! 后日谈「${name}」没找到可点的印章（.postcard-stamp），跳过选中态`);
      } else {
        await page.waitForTimeout(500);
        results.push(...await scan(`后日谈·${name}·选中态`));
      }
    }
    if (AW_STATES && (node === "afterword_wall" || node === "afterword_proofread")) {
      const kind = node === "afterword_wall" ? "wall" : "proofread";
      const clicked = await page.evaluate((k) => {
        const el = document.querySelector(`.${k}-note, .${k}-quote`);
        if (!el) return false;
        el.click();
        return true;
      }, kind);
      if (!clicked) {
        console.log(`  ! 后日谈「${name}」没找到可点的卡片（.${kind}-note/.${kind}-quote），跳过互动态`);
      } else {
        await page.waitForTimeout(500);
        results.push(...await scan(`后日谈·${name}·选中态`));
        const assigned = await page.evaluate((k) => {
          const el = document.querySelector(`.${k}-bin`);
          if (!el) return false;
          el.click();
          return true;
        }, kind);
        if (!assigned) {
          console.log(`  ! 后日谈「${name}」没找到右侧位置（.${kind}-bin），跳过已匹配态`);
        } else {
          await page.waitForTimeout(500);
          results.push(...await scan(`后日谈·${name}·已匹配态`));
        }
      }
    }
    await page.evaluate(() => {
      document.querySelectorAll(".postcard-layer, .timeline-layer, .triage-layer, .wall-layer, .proofread-layer").forEach((e) => e.remove());
    });
    await page.waitForTimeout(250);
    await page.evaluate(async () => { window.__game.backToTitle?.(); await window.__game.newGame(); });
    await page.waitForTimeout(900);
  }
}

if (needScene("panels")) {
  /* v3.5.379：原来只测设置面板。存档 / CG 图鉴 / 关键词 / 流程图 / 数据统计 / 记忆 / 朋友圈 /
     收件箱这 8 个面板才是「字最多、底最花」的地方（卡片半透明底 + 缩略图 + 徽标），
     只测设置等于没测。每个面板单独 scan，开完用 #overlay 的关闭键收回。 */
  /* v3.5.463：单独跑 panels（如 --scene=panels --only=inbox）时页面还停在标题页 —— 先像 gamekit/minigame
     那样 clearAll + newGame 进对话页，再关掉新手引导，否则面板挂上去却被标题页盖住。 */
  await page.evaluate(async () => { window.Saves.clearAll(); await window.__game.newGame(); });
  await page.waitForTimeout(1200);
  // 先关掉新手引导，否则它盖在对话页上、面板底下的字全被它压
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(400);

  /* 空面板只能测到「？？？」占位，测不到真实卡片上的名称 + 描述（字更多、底更花）。
     这里按剧本里的解锁点把 CG / 关键词全部打开，让图鉴类面板呈现「有内容态」。
     id 直接从 js/script.js 提取，剧本加了新 CG 不必改本工具。 */
  const scriptSrc = readFileSync(join(ROOT, "js/script.js"), "utf8");
  const cgIds = [...new Set([...scriptSrc.matchAll(/cg_unlock: *"([^"]+)"/g)].map((m) => m[1]))];
  const kwIds = [...new Set([...scriptSrc.matchAll(/keyword: *"([^"]+)"/g)].map((m) => m[1]))];
  if (!PANELS_LOCKED) await page.evaluate(({ cgIds, kwIds }) => {
    for (const id of cgIds) { try { window.Saves.unlockCG(id); } catch {} }
    for (const k of kwIds) { try { window.Saves.unlockKeyword(k); } catch {} }
    /* v3.5.467：结局图鉴 / 朋友圈 / 历史面板在有内容态才测得到真实卡片字色。 */
    /* ENDINGS 是 script.js 顶层 const（不在 window 上），必须用 typeof 读词法绑定。 */
    const endingList = (typeof ENDINGS !== "undefined" ? ENDINGS : (window.ENDINGS || []));
    endingList.slice(0, 4).forEach((e) => { try { window.Saves.unlockEnding(e.id); } catch {} });
    (window.MOMENTS || []).forEach((m) => { try { window.Saves.addMoment(m.id); } catch {} });
    /* 历史面板对话页要有真实条目；回响页要有一条写了多版、展开后能看到 .h-old-tag 的信。 */
    try { window.__game.gotoNode("letter_1_after"); } catch {}
    try { window.__game.gotoNode("letter_2_after"); } catch {}
    try { window.__game.gotoNode("d5_loop_letter"); } catch {}
    try {
      window.Saves.saveLetter("letter_1", { value: "go", text: "让她继续。停下会更疼。" });
      window.Saves.saveLetter("letter_1", { value: "stop", text: "让她停一停。喘口气再跑。" });
      window.Saves.saveLetter("letter_1", { value: "ask", text: "问她自己想跑多远。" });
      window.Saves.saveLetter("echo:day2_choice", { value: "a", text: "我会记得这一天。" });
    } catch {}
  }, { cgIds, kwIds });
  await page.waitForTimeout(200);
  /* v3.5.463：收件箱面板在空档里只有空态文案；把剧本里所有 node.inbox 直接 saveInbox 一遍，
     让列表呈现「有来信」的真实态（与玩家沿节点收信落到的存档结构一致）。 */
  const inboxFound = await page.evaluate(() => {
    let n = 0;
    for (const nid of Object.keys(window.SCRIPT || {})) {
      const node = window.SCRIPT[nid];
      if (node && node.inbox) {
        (Array.isArray(node.inbox) ? node.inbox : [node.inbox]).forEach((m) => {
          if (m && m.id) { try { window.Saves.saveInbox(m); n++; } catch {} }
        });
      }
    }
    return n;
  });
  console.log(`[面板] 收件箱投递 ${inboxFound} 条来信用于扫描`);
  /* v3.5.463：panels 场景支持 --only=<面板key>（config/save/load/history/gallery/about/keywords/cg/flowchart/stats/moments/inbox）。
     起因：320×480 全量跑 panels 280s 只到「朋友圈」，最后一页「收件箱」一直没被扫到；
     有了过滤就能单独补扫没到过的面板。 */
  const PANELS = ["config", "save", "load", "history", "gallery", "about", "keywords", "cg", "flowchart", "stats", "moments", "inbox"]
    .filter((k) => !ONLY.length || ONLY.includes(k));
  /* v3.5.467：此前这里写的是 settings / memory 两个不存在的 overlay key（openOverlay 没有这两个分支，
     只留下标题和关闭键 → 日志里「设置面板 2 个文字元素」），而真正的 config / save / history / gallery / about
     五个玩家必看面板从来没有被扫过（历史面板的 .history-limit-note 11px 白字 0.45、.h-old-tag 10px 白字 0.42
     就在其中）。改成 openOverlay 真实支持的 12 个 key，与 qa-overlap / defects 的面板清单对齐。 */
  const NAMES = { config: "设置", save: "存档", load: "读档", history: "历史", gallery: "结局图鉴", about: "关于",
                  keywords: "关键词", cg: "CG 图鉴", flowchart: "流程图", stats: "数据统计", moments: "朋友圈", inbox: "收件箱" };
  for (const key of PANELS) {
    const ok = await page.evaluate((k) => { try { window.__game.openOverlay(k); return true; } catch { return false; } }, key);
    if (!ok) { console.log(`  ! 面板 ${key} 打不开，跳过`); continue; }
    await page.waitForTimeout(700);
    if (key === "about") {
      /* 关于页是路由懒加载：异步挂载完才是真正的素材/鸣谢文案，别只量到加载占位。 */
      await page.waitForFunction(() => !document.querySelector("[data-about-loading]"), null, { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    results.push(...await scan(`${NAMES[key]}面板`));
    if (key === "about") {
      const opened = await page.evaluate(() => {
        const s = document.querySelector("#about-changelog summary");
        if (!s) return false;
        s.click();
        return true;
      });
      if (opened) {
        await page.waitForTimeout(450);
        results.push(...await scan("关于面板·版本更新展开"));
      }
    }
    if (key === "keywords") {
      /* v3.5.466：关键词面板默认折叠的三段（尚缺材料/已合成概念/记忆片段）展开后才是完整内容，
         此前只扫默认折叠态，展开内容里的低透明提示从没进过对比度扫描。 */
      const expanded = await page.evaluate(() => {
        let n = 0;
        for (const sel of [".compose-lack-toggle", ".compose-done-toggle", ".compose-mem-toggle"]) {
          const b = document.querySelector(sel);
          if (b && b.getAttribute("aria-expanded") === "false") { b.click(); n++; }
        }
        return n;
      });
      if (expanded > 0) {
        await page.waitForTimeout(350);
        results.push(...await scan("关键词面板·展开"));
      }
      /* v3.5.489：关键词面板内容长于 overlay-body 一屏，锁位 chip（`.kw-locked-chip` 带 grayscale +
         brightness 0.62 滤镜）与后半段合成台在初始视口外，从没被量过。滚到底再扫一遍。 */
      await page.evaluate(() => {
        const b = document.querySelector("#overlay-body");
        if (b) b.scrollTop = b.scrollHeight;
      });
      await page.waitForTimeout(350);
      results.push(...await scan("关键词面板·滚到底"));
    }
    if (key === "history") {
      /* v3.5.467：历史面板还有「回响」页和默认折叠的旧版本区（.history-limit-note / .h-old-tag 两处
         低 alpha 字都在这里），真实点过去展开后再量。 */
      const toEcho = await page.evaluate(() => {
        const b = document.querySelector('#overlay-body button[data-tab="echo"]');
        if (!b) return false;
        b.click();
        return true;
      });
      if (toEcho) {
        await page.waitForTimeout(400);
        results.push(...await scan("历史面板·回响"));
        const opened = await page.evaluate(() => {
          const b = document.querySelector("#overlay-body button[data-more]");
          if (!b) return false;
          b.click();
          return true;
        });
        if (opened) {
          await page.waitForTimeout(400);
          results.push(...await scan("历史面板·回响·旧版本展开"));
        }
      }
    }
    if (key === "about" || key === "moments") {
      /* v3.5.467：这两个面板内容长于 overlay-body 一屏；不滚到底，末尾的鸣谢（关于）
         与后几张动态卡片（朋友圈）永远量不到。 */
      await page.evaluate(() => {
        const b = document.querySelector("#overlay-body");
        if (b) b.scrollTop = b.scrollHeight;
      });
      await page.waitForTimeout(350);
      results.push(...await scan(key === "about" ? "关于面板·滚到底" : "朋友圈面板·滚到底"));
    }
    await page.evaluate(() => document.querySelector("#overlay .overlay-close")?.click());
    await page.waitForTimeout(400);
  }
}

/* v3.5.384：收件箱「回复层」也是盲区 —— panels 场景只开了收件箱列表，一次都没点进消息里。
   而回复层才是玩家真要读长正文、要打字的地方（倒计时 + 正文 + 输入框 + 两个按钮都在这一层）。
   这里把三条带 deadline 的消息逐条点开，扫完关掉；每轮先 clearAll，避免把消息标成已读/超时。 */
if (needScene("reply")) {
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(300);
  // 收件箱消息不挂在全局，是从剧本节点的 node.inbox 里来的；
  // 而且消息要「到达」才出现在列表里 —— 所以先 gotoNode 进入投递它的那个节点
  const msgs = await page.evaluate(() => Object.keys(window.SCRIPT || {})
    .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].inbox && window.SCRIPT[k].inbox.id)
    .map((k) => ({ node: k, id: window.SCRIPT[k].inbox.id })));
  console.log(`[回复层] 收件箱消息 ${msgs.length} 条`);
  for (const m of msgs) {
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(600);
    await page.evaluate((n) => { try { window.__game.gotoNode(n); } catch {} }, m.node);
    await page.waitForTimeout(900);
    // 节点可能带打字机，点一下让正文走完，消息投递通常在节点进入时就发生
    await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
    await page.waitForTimeout(500);
    const ok = await page.evaluate((mid) => {
      try {
        window.__game.openOverlay("inbox");
        const list = [...document.querySelectorAll(".inbox-msg")];
        const hit = list.find((el) => (el.dataset.id === mid) || (el.dataset.msgId === mid) || (el.textContent || "").includes(mid));
        const target = hit || list[0];
        if (!target) return false;
        target.click();
        return true;
      } catch { return false; }
    }, m.id);
    if (!ok) { console.log(`  ! 消息 ${m.id} 点不开（列表里还没有），跳过`); continue; }
    const shown = await page.waitForFunction(() => !!document.querySelector(".inbox-reply-card"), null, { timeout: 8000 })
      .then(() => true).catch(() => false);
    if (!shown) { console.log(`  ! 消息 ${m.id} 回复层未出现，跳过`); continue; }
    await page.waitForTimeout(500);
    results.push(...await scan(`收件箱回复层·${m.id}`));
    await page.evaluate(() => {
      document.querySelector("#inbox-reply-layer .inbox-later")?.click();
      document.querySelector("#overlay .overlay-close")?.click();
    });
    await page.waitForTimeout(500);
  }
}

/* v3.5.383：结局屏此前是普查盲区 —— panels 场景只开 9 个面板，ending 屏根本没进去过。
   而结局屏是玩家必看、且元素最密的一屏（类型标签 / 大标题 / 正文 / 心动小结 / 循环提示 / 按钮），
   其中「⟲ 第 N 次循环」那行还是 rgba(255,200,220,0.5) 这种低 alpha 写法。这里按剧本里带
   ending 键的节点逐个真实进入（gotoNode 会走 showEnding），渲染完再扫。 */
if (needScene("ending")) {
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(300);
  const endings = await page.evaluate(() => Object.keys(window.SCRIPT || {})
    .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].ending)
    .map((k) => ({ node: k, id: window.SCRIPT[k].ending.id, type: window.SCRIPT[k].ending.type })));
  console.log(`[结局屏] 剧本里带 ending 的节点 ${endings.length} 个`);
  for (const e of endings) {
    // 结局屏出现后 state.inGame 变 false，必须先重新开局再 gotoNode，否则不会重渲染
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(500);
    const ok = await page.evaluate((n) => { try { window.__game.gotoNode(n); return true; } catch { return false; } }, e.node);
    if (!ok) { console.log(`  ! 结局 ${e.id} 进不去，跳过`); continue; }
    /* showEnding 挂在 onTextComplete 上 —— 要等打字机把结局正文播完再 +1s 才出现。
       这里先点一下正文让打字机瞬间完成（VN 惯例：点击跳过逐字），再轮询等屏。 */
    await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
    const shown = await page.waitForFunction(() => {
      const el = document.getElementById("ending-screen");
      return !!(el && !el.classList.contains("hidden"));
    }, null, { timeout: 12000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(400);
    if (!shown) { console.log(`  ! 结局 ${e.id} 屏未显示，跳过`); continue; }
    results.push(...await scan(`结局·${e.id}（${e.type}）`));
  }
}

console.log(`\n=== 合计不达标 ${results.length} 处 | pageerror ${errs.length} ===`);
await browser.close();
process.exit(results.length ? 1 : 0);
