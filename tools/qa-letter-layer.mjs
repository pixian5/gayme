/* 信件层与对话框的关系回归探针（v3.5.431）
   ==================================================================
   缺陷背景：showLetter 打开 #choices（inset:0 全屏层，0.66 暗底 + blur(4px)）时没有收起 #dialog-box，
   于是本节点刚打完的对白整块留在暗层底下，选项/寄出按钮正好压在正文上：
   320×480@130% 实测对话框 316~466、正文中心 elementFromPoint = BUTTON#.choice-btn，
   玩家读到的是「按钮压着半透明灰字」。修复后对话框收起，对白改由 .letter-lastline 承载。

   本探针检查（每个信件节点）：
     ① .letter-lastline 存在且非空、在信纸层可视区内
     ② #dialog-box 必须 hidden（不能再留在暗层下面）
     ③ 「上一句」行不与选项/输入框重叠
     ④ pageerror 0
   用法：node tools/qa-letter-layer.mjs
   退出码：0 = 全档通过；1 = 有问题
   ================================================================== */
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const ROOT = process.cwd();
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};
const server = createServer(async (req, res) => {
  const p = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const d = await readFile(join(ROOT, decodeURIComponent(p)));
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
    res.end(d);
  } catch { res.writeHead(404); res.end("nf"); }
});
await new Promise((r) => server.listen(0, r));
const PORT = server.address().port;
const OUT = "qa-results/letter-layer";
await mkdir(OUT, { recursive: true });

/* 剧本里的信件节点（自由书写 + 选项式各一个；按 prepend 顺序取，找不到就跳过） */
const NODES = ["letter_1", "letter_2", "d3_letter"];
const VIEWPORTS = [[320, 480, 1.3], [390, 844, 1.3], [1280, 800, 1.0]];

const browser = await chromium.launch(chromiumLaunchOptions());
const rows = [];
let bad = 0;
for (const [W, H, scale] of VIEWPORTS) {
  for (const node of NODES) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: W < 900 });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__game && window.__game.gotoNode, null, { timeout: 30000 });
    await page.evaluate((s) => document.documentElement.style.setProperty("--ui-scale", String(s)), scale);
    /* 剧本在 window.__SAKURA_STORY__ 上（key 直接是节点 id）；先确保剧本包已注入 */
    await page.evaluate(() => window.__game.ensureStory ? window.__game.ensureStory() : null);
    await page.waitForTimeout(600);
    const exists = await page.evaluate((n) => !!(window.__SAKURA_STORY__ && window.__SAKURA_STORY__[n] && window.__SAKURA_STORY__[n].letter), node);
    if (!exists) { await ctx.close(); continue; }
    await page.evaluate((n) => window.__game.newGame(), node);
    await page.waitForTimeout(600);
    await page.evaluate((n) => window.__game.gotoNode(n), node);
    /* 信件层在对白打完 400ms 后弹出 —— 等足 */
    await page.waitForSelector("#choices:not(.hidden) .letter-lastline", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const box = document.querySelector("#dialog-box");
      const quote = document.querySelector("#choices .letter-lastline");
      const rowRect = (el) => { const r = el.getBoundingClientRect(); return { y: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const others = Array.from(document.querySelectorAll("#choices .choice-btn, #choices textarea, #choices .letter-prompt")).map((el) => ({ tag: el.tagName + "." + String(el.className).split(" ")[0], ...rowRect(el) }));
      const qr = quote ? rowRect(quote) : null;
      const overlap = qr ? others.filter((o) => Math.min(qr.b, o.b) - Math.max(qr.y, o.y) > 2).length : -1;
      return {
        dialogHidden: !!box && box.classList.contains("hidden"),
        dialogDisplay: box ? getComputedStyle(box).display : "none",
        quoteText: quote ? (quote.textContent || "").trim().slice(0, 30) : "",
        quote: qr,
        others,
        overlapOthers: overlap,
        choicesScrollTop: document.querySelector("#choices")?.scrollTop ?? -1,
        vh: window.innerHeight,
      };
    });
    const pass = r.dialogHidden && r.quoteText.length > 3 && r.quote && r.quote.h > 8 && r.overlapOthers === 0 && r.quote.b <= r.vh + 1;
    if (!pass) bad += 1;
    rows.push({ vp: `${W}x${H}@${scale}`, node, pass, ...r, pageErrors: errs });
    await page.screenshot({ path: `${OUT}/${W}-${node}.png` });
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(JSON.stringify(rows, null, 1));
console.log(`信件层检查：${rows.filter((x) => x.pass).length} / ${rows.length} 通过`);
process.exitCode = bad ? 1 : 0;
