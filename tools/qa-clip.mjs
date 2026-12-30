// v3.5.444 验收探针：面板内「文字被容器裁切」普查（从 3.5.443 的临时脚本固化而来）。
//
// 背景：v3.5.443 修的是 130% 字号下关键词锁位「？？？？」被「稀有」tag 挤成省略号 —— 11 条里 7 条。
// 这个缺陷有两个容易漏掉的特点，本探针的判据就是围绕它们设计的：
//   1) chip / 卡片**自身**不溢出（内部是 flex 压缩），溢出发生在**带文本的最深层元素**里 —— 所以判据
//      落在「自己直接含文本节点」的元素上，而不是拿到 textContent 的祖先；
//   2) 只有被 `overflow: hidden` 祖先真正裁掉才算缺陷，而**可滚容器里的溢出不算**（玩家能滚到）。
//
// 用法：
//   node tools/qa-clip.mjs                       # 默认 2 档字号（100% / 130%）× 3 档视口 × 12 面板
//   node tools/qa-clip.mjs --scale=1.3           # 只跑 130%
//   node tools/qa-clip.mjs --w=320 --h=480       # 只跑一档视口
//   node tools/qa-clip.mjs --type=keywords,cg    # 只跑指定面板
//   node tools/qa-clip.mjs --verbose             # 打印全部命中（默认只打前 4 条）
//
// 退出码：0 = 无裁切；1 = 有裁切（每个命中会打出选择器、文本前缀、scroll/client 尺寸）。
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const ROOT = process.cwd();
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};

/* ---------- 自带静态服务（不依赖外部 41799，避免「忘了起服务 → 全红」） ---------- */
const server = createServer(async (req, res) => {
  const p = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const d = await readFile(join(ROOT, decodeURIComponent(p)));
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
    res.end(d);
  } catch {
    res.writeHead(404);
    res.end("nf");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

/* ---------- 参数 ---------- */
const args = process.argv.slice(2);
const argOf = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const VERBOSE = args.includes("--verbose");
const ALL_TYPES = ["save", "load", "config", "history", "gallery", "about", "keywords", "cg", "flowchart", "inbox", "moments", "stats"];
const TYPES = argOf("type", ALL_TYPES.join(",")).split(",").map((s) => s.trim()).filter((s) => ALL_TYPES.includes(s));
const SCALES = argOf("scale", "1,1.3").split(",").map(Number).filter((n) => n > 0);
const VP_ALL = [[320, 480], [390, 844], [1280, 800]];
const VP = argOf("w", "") && argOf("h", "") ? [[Number(argOf("w")), Number(argOf("h"))]] : VP_ALL;

if (!TYPES.length) { console.error("--type 里没有合法面板名（可选：" + ALL_TYPES.join("/") + "）"); process.exit(2); }
if (!SCALES.length) { console.error("--scale 需要正数（如 --scale=1.3）"); process.exit(2); }

/* ---------- 裁切判定（在页面里跑） ---------- */
const SCAN = () => {
  const out = [];
  const body = document.getElementById("overlay-body");
  if (!body) return out;
  // 找到「真正裁掉这个元素」的祖先：overflow 非 visible，且自己不可滚
  const clipAncestor = (el) => {
    let n = el.parentElement;
    while (n && n !== document.body) {
      const cs = getComputedStyle(n);
      if (cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.overflowY !== "visible") {
        const scrollable = n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1;
        return scrollable ? null : n; // 可滚容器不算裁切
      }
      n = n.parentElement;
    }
    return null;
  };
  for (const el of body.querySelectorAll("*")) {
    if (!el.getClientRects().length) continue;                       // 不可见（display:none / 零尺寸）
    const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasOwnText) continue;                                        // 只看直接含文本的最深层元素
    const overW = el.scrollWidth > el.clientWidth + 1;
    const overH = el.scrollHeight > el.clientHeight + 1;
    if (!overW && !overH) continue;
    const cs = getComputedStyle(el);
    const hiddenSelf = cs.overflow === "hidden" || cs.overflowX === "hidden" || cs.overflowY === "hidden";
    if (!hiddenSelf) continue;                                        // 自己没裁，交给祖先判定
    if (!clipAncestor(el)) continue;
    const cls = (el.className || "").toString().split(/\s+/)[0];
    out.push({
      sel: `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`,
      text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 16),
      w: [el.scrollWidth, el.clientWidth],
      h: [el.scrollHeight, el.clientHeight],
    });
  }
  return out;
};

/* ---------- 主循环 ---------- */
const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const allHits = [];
const pageErrors = [];
let combos = 0;
const t0 = Date.now();

for (const [w, h] of VP) {
  for (const scale of SCALES) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      hasTouch: w < 500,
      isMobile: w < 500,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => pageErrors.push(`${w}x${h}@${scale} ${String(e)}`));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "load" });
    await page.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 60000 });
    // 字号档位：与玩家在设置里选「界面字号」等价（写 settings 后 reload）
    if (scale !== 1) {
      await page.evaluate((s) => {
        localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: s, uiScale: s }));
        location.reload();
      }, scale);
      await page.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 60000 });
    }
    // 进游戏（解锁全部顶栏按钮），顺带关掉教程层与首屏提示
    await page.evaluate(() => window.__game.newGame());
    await page.waitForTimeout(1000);
    await page.click("#tutorial-layer .tutorial-ok").catch(() => {});
    await page.waitForTimeout(150);
    await page.click(".gh-modal button").catch(() => {});

    for (const t of TYPES) {
      await page.evaluate((ty) => window.__game.openOverlay(ty), t);
      await page.waitForTimeout(700);
      const hits = await page.evaluate(SCAN);
      combos += 1;
      if (hits.length) {
        console.log(`[clip] ${w}x${h}@${scale} ${t}: ${hits.length} 处`);
        (VERBOSE ? hits : hits.slice(0, 4)).forEach((x) =>
          console.log(`   ${x.sel} 「${x.text}」 w=${x.w[0]}/${x.w[1]} h=${x.h[0]}/${x.h[1]}`));
        hits.forEach((x) => allHits.push({ viewport: `${w}x${h}@${scale}`, panel: t, ...x }));
      }
      await page.evaluate(() => window.__game.closeOverlay());
      await page.waitForTimeout(120);
    }
    await ctx.close();
  }
}

await browser.close();
server.close();

const secs = ((Date.now() - t0) / 1000).toFixed(0);
console.log(`\n=== 面板文字裁切普查：${combos} 次采样（${VP.length} 档视口 × ${SCALES.length} 档字号 × ${TYPES.length} 面板，${secs}s）===`);
if (pageErrors.length) {
  console.log(`[clip] pageerror ${pageErrors.length} 条：`);
  pageErrors.slice(0, 6).forEach((e) => console.log("   " + e));
}
if (allHits.length) {
  console.log(`[clip] 裁切合计 ${allHits.length} 处（容易被裁的都是「辅助信息和正文抢同一行宽度」）`);
  process.exit(1);
}
console.log(`[clip] 裁切 0 处，pageerror ${pageErrors.length} 条`);
process.exit(pageErrors.length ? 1 : 0);
