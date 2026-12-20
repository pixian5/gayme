/* 移动端玩法溢出扫描（v3.4.33）：390×844 视口下逐一挂载全部玩法节点，
   检查是否有元素横向溢出视口（窄屏被切边是手机上最容易被漏掉的一类缺陷）。

   由来：v3.4.32 全量回归审计时人工扫了 90 个玩法节点，发现钢琴 / 倒影 / 糖块
   三处在 390px 下超宽或超出舞台。人工扫描留不下防线，故沉淀成此脚本——
   以后任何玩法改尺寸，只要窄屏放不下就会被这里拦下。

   用法：npm run test:overflow（需 npx playwright install chromium-headless-shell）
   说明：横向溢出之外，v3.5.195 起同时查「纵向可点性」——玩法浮层内最后一个可点元素
        滚动到底后必须落在视口内，否则手指点不到（v3.5.193/3.5.194 的 320×480 缺陷就是这一类：
        内容高 484~798px、overflow:visible，按钮在屏外）。判据比「scrollHeight 是否超出」更贴用户。
        等待 1600ms 是因为玩法浮层在打字机结束后才挂载（后日谈三处实测需要 ~1.4s）。 */
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readdir, readFile as readFileFs } from "node:fs/promises";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
// v3.5.196：端口改由系统分配——云开发机常被别的服务占住固定端口（实测 41794 EADDRINUSE），
// 固定端口会让整条契约直接跑不起来。
// 可用 VIEWPORT="844x390" 覆盖，用于横屏扫描（manifest orientation=any）
const VIEWPORT_ENV = process.env.VIEWPORT || "390x844";
const [vw, vh] = VIEWPORT_ENV.split("x").map(Number);
const VIEWPORT = { width: vw || 390, height: vh || 844 };
const TOLERANCE = 1;          // 亚像素误差容限
const WAIT_MS = 1600;         // 玩法浮层挂载等待
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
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
await new Promise((resolve) => server.listen(0, resolve));
const PORT = server.address().port;   // 系统分配的空闲端口

/* 从 js/games/*.js 里抽出全部已注册的玩法 kind（register("piano", …)） */
async function collectGameKinds() {
  const dir = join(ROOT, "js/games");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".js"));
  const kinds = new Set();
  for (const f of files) {
    const code = await readFileFs(join(dir, f), "utf8");
    for (const m of code.matchAll(/register\(\s*"([a-z0-9_]+)"/g)) kinds.add(m[1]);
  }
  return [...kinds];
}

let browser = null;
test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  await new Promise((resolve) => server.close(resolve));
  server.closeAllConnections?.();
});

test(`移动端全部玩法节点：横向溢出 / 纵向可点性 / 触控目标 / 文本裁切（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("console: " + m.text());
  });

  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 15000 });
  // 规矩：浏览器实测前必须静音
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await page.waitForTimeout(300);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});

  // 全部玩法节点：SCRIPT 里带玩法 kind 字段的。
  // kind 清单来自 js/games/*.js 的 register("xxx")——玩法节点用的是各自 kind 字段名
  // （piano / reflection / sugar …），没有统一的 minigame 字段（那是另一类老玩法）。
  const kinds = await collectGameKinds();
  const nodes = await page.evaluate((ks) =>
    Object.keys(SCRIPT).filter((id) => {
      const n = SCRIPT[id];
      if (!n) return false;
      if (n.minigame) return true;                       // v1 老玩法
      return ks.some((k) => n[k] && typeof n[k] === "object");
    }), kinds);
  assert.ok(nodes.length > 50, `玩法节点数量异常：${nodes.length}`);

  const overflow = [];
  const unreachable = [];
  const smallTargets = [];
  const clippedText = [];
  for (const id of nodes) {
    await page.evaluate((nid) => window.__game.gotoNode(nid), id);
    await page.waitForTimeout(WAIT_MS);
    const bad = await page.evaluate((tol) => {
      const vw = window.innerWidth;
      const out = [];
      document.querySelectorAll("#game *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        const overRight = Math.round(r.right - vw);
        const overLeft = Math.round(-r.left);
        if (overRight > tol || overLeft > tol) {
          out.push(`${(el.className || el.id || el.tagName).toString().slice(0, 30)}[左${overLeft} 右${overRight}]`);
        }
      });
      // v3.5.195：纵向可点性——浮层内最后可点元素滚到底后必须在视口内
      const unreachable = [];
      for (const layer of document.querySelectorAll("#game > [class]")) {
        const cls = String(layer.className || "");
        if (!/-layer$/.test(cls)) continue;
        if (/^(bg-layer|char-layer|clue-layer)$/.test(cls.split(" ")[0])) continue;
        const cs = getComputedStyle(layer);
        const clickables = [...layer.querySelectorAll("button, [role=button], [tabindex='0']")]
          .filter((x) => x.offsetParent !== null);
        if (!clickables.length) continue;
        // 滚动容器可能是层自身，也可能是层里那张卡片（.X-card 结构）；
        // 刚挂载时卡片高度还没算完，必须强制 reflow 后再滚，否则 scrollHeight 偏小会误判。
        const scrollables = [layer, ...layer.querySelectorAll("*")]
          .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY));
        for (let pass = 0; pass < 2; pass++) {
          scrollables.forEach((el) => { el.scrollTop = el.scrollHeight; });
          void document.body.offsetHeight;
        }
        const scroller = scrollables[0] || layer;
        const bottom = Math.max(...clickables.map((x) => x.getBoundingClientRect().bottom));
        const scrollable = /auto|scroll/.test(cs.overflowY);
        if (bottom > window.innerHeight + tol && !scrollable) {
          unreachable.push(`${cls.split(" ")[0]}[末按钮底${Math.round(bottom)}>${window.innerHeight} 且不可滚]`);
        } else if (bottom > window.innerHeight + tol) {
          unreachable.push(`${cls.split(" ")[0]}[滚到底仍越界 底${Math.round(bottom)}]`);
        }
        scroller.scrollTop = 0;
      }
      // v3.5.196：触控目标过小 / 文本被裁（两类都只在手机上才暴露）
      const smallTargets = [];
      for (const el of document.querySelectorAll("#game button, #game [role=button], #game [tabindex='0']")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.bottom < 0 || r.top > window.innerHeight) continue;
        if (r.width < 40 || r.height < 40) {
          smallTargets.push((el.className || el.id || "btn").toString().slice(0, 24) + "[" + Math.round(r.width) + "x" + Math.round(r.height) + "]");
        }
      }
      const clippedText = [];
      for (const el of document.querySelectorAll("#game *")) {
        if (el.children.length > 0) continue;
        const txt = (el.textContent || "").trim();
        if (txt.length < 5) continue;
        const cs2 = getComputedStyle(el);
        if (!cs2.overflow || cs2.overflow === "visible") continue;
        if (el.scrollWidth > el.clientWidth + 2) {
          clippedText.push((el.className || el.id || "t").toString().slice(0, 24) + "[" + el.scrollWidth + ">" + el.clientWidth + "] " + txt.slice(0, 14));
        }
      }
      return { docScroll: document.documentElement.scrollWidth, vw, items: out.slice(0, 4), count: out.length, unreachable, smallTargets: [...new Set(smallTargets)].slice(0, 4), clippedText: [...new Set(clippedText)].slice(0, 4) };
    }, TOLERANCE);
    if (bad.count > 0) overflow.push(`${id}（${bad.count} 处）→ ${bad.items.join("，")}`);
    if (bad.unreachable.length > 0) unreachable.push(`${id} → ${bad.unreachable.join("，")}`);
    if (bad.smallTargets.length > 0) smallTargets.push(id + " → " + bad.smallTargets.join("，"));
    if (bad.clippedText.length > 0) clippedText.push(id + " → " + bad.clippedText.join("，"));
  }

  console.log(`[overflow] 扫描 ${nodes.length} 个玩法节点，横向溢出 ${overflow.length} 个`);
  overflow.forEach((x) => console.log("   " + x));
  assert.deepEqual(overflow, [], `以下玩法在 ${VIEWPORT.width}px 视口横向溢出：\n  ${overflow.join("\n  ")}`);
  console.log(`[overflow] 纵向可点性：不可达 ${unreachable.length} 个`);
  unreachable.forEach((x) => console.log("   " + x));
  assert.deepEqual(unreachable, [], `以下玩法浮层的底部按钮滚到底仍在屏外，手指点不到：\n  ${unreachable.join("\n  ")}`);
  console.log("[overflow] 触控目标过小：" + smallTargets.length + " 个；文本被裁：" + clippedText.length + " 个");
  smallTargets.forEach((x) => console.log("   小触点 " + x));
  clippedText.forEach((x) => console.log("   被裁文本 " + x));
  assert.deepEqual(smallTargets, [], "以下按钮触控区小于 40×40，手机上难点：\n  " + smallTargets.join("\n  "));
  assert.deepEqual(clippedText, [], "以下文本被容器裁掉：\n  " + clippedText.join("\n  "));
  assert.deepEqual(errors, [], `控制台错误：${errors.join(" | ")}`);
});
