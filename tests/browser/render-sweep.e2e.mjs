/* 全量渲染巡逻 e2e（v3.5.216）：637 个剧本节点逐个渲染一遍，体检「玩家一眼能看出」的四类问题。
   用法：npm run test:render-sweep
   为什么单独一个文件：这个巡逻每个视口要渲染 637 次，塞进 defects 会把单文件耗时翻倍；
   但它覆盖面最大——任何节点数据改动、资源改名、图层重构都可能让某节点白屏，手写断言覆盖不到。

   四类断言（都是真实可见，不是数字游戏）：
   ① 有 text 的节点渲染后 #dialog-text 不能是空的（排除纯 if/choice/letter/minigame 流程节点）；
   ② 节点声明了 char 就必须真的出现 .char-sprite（立绘缺失 = 画面只剩名字条）；
   ③ #dialog-box 不能超出视口（右下角被裁 = 长句最后一行永远读不到）；
   ④ 全程不能有 JS 报错、不能有 4xx/失败请求（空白背景、断图、坏 bundle 都在这里露头）。
*/
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41797;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
};

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(path)));
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));
const URL = `http://127.0.0.1:${PORT}`;

const { chromium } = await import("playwright");
const LOCAL_CHROMIUM = findChromiumPath();
let browser = null;

test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
});

test.before(async () => {
  browser = await chromium.launch({ ...chromiumLaunchOptions(), args: [
    "--no-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ] });
});

async function openPage(viewport) {
  const ctx = await browser.newContext({
    viewport,
    serviceWorkers: "block",
    hasTouch: true,
    isMobile: viewport.width < 900,
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const badRequests = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${String(e).slice(0, 160)}`));
  page.on("requestfailed", (r) => badRequests.push(`${r.url().replace(URL, "")} ${r.failure()?.errorText || ""}`));
  page.on("response", (r) => { if (r.status() >= 400) badRequests.push(`${r.url().replace(URL, "")} ${r.status()}`); });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof SCRIPT !== "undefined" && typeof Saves !== "undefined" && !!window.__game && window.__game.isStoryReady());
  await page.evaluate(async () => {
    window.__game.newGame();
    await new Promise((r) => setTimeout(r, 450));
    document.querySelector("#tutorial-layer .tutorial-ok")?.click();
    await new Promise((r) => setTimeout(r, 220));
  });
  return { ctx, page, consoleErrors, badRequests };
}

/* 逐节点检测：返回该节点的四类问题标记。抽成函数是为了让下面的负向自检
   走完全同一条判定路径——否则「巡逻永远全绿」无法证明它有效。 */
async function probeNode(page, id) {
  return page.evaluate(async (id) => {
    window.__game.gotoNode(id);
    await new Promise((res) => setTimeout(res, 60));
    const node = SCRIPT[id] || {};
    const dt = (document.getElementById("dialog-text")?.textContent || "").trim();
    // 纯流程节点（if 分支 / 只有选项 / 只有信件 / 玩法）本来就没有正文
    const flowOnly = !!(node.if || (node.choice && !node.text)
      || (node.letter && !node.text) || node.minigame || node.miniGame);
    const dlg = document.getElementById("dialog-box")?.getBoundingClientRect();
    // v3.5.216：立绘必须真的「占位可见」——只看 DOM 里有没有 .char-sprite 会把
    // 「被 CSS 隐藏 / 塌成 0 宽」也算通过（负向自检就是这么抓到这条假通过的）。
    // 注意这里**不判 opacity**：立绘有 0→0.95 的淡入动画，60ms 时天然接近 0，
    // 按 opacity 判会把 76 个正常节点误报成「立绘缺失」（实测 0.015 vs 460ms 后 0.95）。
    // 动画结束后是否真的显出来，由下面单独抽 10 个节点复判。
    const spriteVisible = [...document.querySelectorAll("#char-layer .char-sprite")].some((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    });
    return {
      id,
      expectsText: !!(node.text && node.text.trim()) && !flowOnly,
      dtLen: dt.length,
      wantChar: node.char || null,
      hasSprite: spriteVisible,
      overflow: dlg ? (dlg.right > innerWidth + 2 || dlg.left < -2 || dlg.bottom > innerHeight + 2) : false,
    };
  }, id);
}

function classify(r) {
  return {
    blank: r.expectsText && r.dtLen === 0,
    noSprite: !!(r.wantChar && !r.hasSprite),
    overflow: r.overflow,
  };
}

test("全量渲染巡逻（637 节点 × 2 视口）", async () => {
  const allFailures = [];
  const summary = [];
  // 窄屏与桌面两档：窄屏查对话框越界，桌面查布局是否只在宽屏坏
  for (const viewport of [{ width: 320, height: 480 }, { width: 844, height: 390 }]) {
    const { ctx, page, consoleErrors, badRequests } = await openPage(viewport);
    const ids = await page.evaluate(() => Object.keys(SCRIPT));
    assert.ok(ids.length >= 600, `节点数量异常：${ids.length}`);
    const blank = [], noSprite = [], overflow = [];
    for (const id of ids) {
      const r = await probeNode(page, id);
      const cls = classify(r);
      if (cls.blank) blank.push(id);
      if (cls.noSprite) noSprite.push(id);
      if (cls.overflow) overflow.push(id);
    }
    // 动画结束后复判 10 个带立绘的节点：淡入必须真的把立绘画出来（opacity > 0.5），
    // 否则就是「元素在、画面空」——那是比 DOM 缺失更难发现的一种白屏。
    const charIds = await page.evaluate(() => Object.keys(SCRIPT).filter((k) => SCRIPT[k] && SCRIPT[k].char));
    const faded = [];
    for (const id of charIds.slice(0, 10)) {
      const vis = await page.evaluate(async (id) => {
        window.__game.gotoNode(id);
        await new Promise((res) => setTimeout(res, 420));
        return [...document.querySelectorAll("#char-layer .char-sprite")].some((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && Number(getComputedStyle(e).opacity) > 0.5;
        });
      }, id);
      if (!vis) faded.push(id);
    }
    const uniqErr = [...new Set(consoleErrors)];
    const uniqBad = [...new Set(badRequests)];
    const ok = !blank.length && !noSprite.length && !overflow.length && !faded.length && !uniqErr.length && !uniqBad.length;
    summary.push({
      viewport: `${viewport.width}x${viewport.height}`,
      nodes: ids.length,
      blank: blank.length, noSprite: noSprite.length, overflow: overflow.length,
      faded: faded.length, jsErrors: uniqErr.length, badRequests: uniqBad.length,
    });
    if (!ok) {
      allFailures.push({
        viewport: `${viewport.width}x${viewport.height}`,
        blank: blank.slice(0, 10), noSprite: noSprite.slice(0, 10), overflow: overflow.slice(0, 10), faded: faded.slice(0, 10),
        jsErrors: uniqErr.slice(0, 5), badRequests: uniqBad.slice(0, 5),
      });
    }
    await ctx.close();
  }
  console.log(JSON.stringify(summary));
  assert.deepEqual(allFailures, [], `渲染巡逻发现异常：${JSON.stringify(allFailures)}`);
});

/* 负向自检（v3.5.216）：证明上面三条断言不是空转。
   人为制造三种真实会发生的故障，必须都被抓出来：
   ① 立绘图层被隐藏（改 CSS 一行就能发生）→ noSprite 必须 > 0；
   ② 对话框被撑出视口（长句 + 布局回归）→ overflow 必须 > 0；
   ③ 渲染时抛错（节点数据坏、资源缺失）→ jsErrors 必须 > 0。
   只取 30 个节点，跑一档视口，控制在 10 秒内。 */
test("渲染巡逻负向自检：三类故障必须被抓到", async () => {
  const viewport = { width: 320, height: 480 };
  const { ctx, page, consoleErrors } = await openPage(viewport);
  const ids = await page.evaluate(() => Object.keys(SCRIPT).filter((k) => SCRIPT[k] && SCRIPT[k].char).slice(0, 30));
  assert.ok(ids.length >= 10, `负向自检样本不足：${ids.length}`);

  // ① 隐藏立绘图层
  await page.addStyleTag({ content: "#char-layer{display:none !important}" });
  let noSprite = 0;
  for (const id of ids) { const cls = classify(await probeNode(page, id)); if (cls.noSprite) noSprite++; }
  assert.ok(noSprite > 0, "隐藏立绘图层后 noSprite 仍为 0 —— 立绘断言失效");

  // ② 把对话框撑到视口外
  await page.addStyleTag({ content: "#char-layer{display:flex !important} #dialog-box{width:200vw !important;max-width:none !important;margin-left:0 !important}" });
  let overflow = 0;
  for (const id of ids.slice(0, 10)) { const cls = classify(await probeNode(page, id)); if (cls.overflow) overflow++; }
  assert.ok(overflow > 0, "对话框撑出视口后 overflow 仍为 0 —— 越界断言失效");

  // ③ 渲染时抛错
  const before = consoleErrors.length;
  await page.evaluate(() => { window.__game.gotoNode("prologue_1"); setTimeout(() => { console.error("selftest-boom"); }, 40); });
  await page.waitForTimeout(200);
  assert.ok(consoleErrors.length > before, "渲染期 console.error 未被收集 —— 报错断言失效");

  await ctx.close();
  console.log(JSON.stringify({ selftest: { noSprite, overflow, jsErrors: consoleErrors.length - before } }));
});
