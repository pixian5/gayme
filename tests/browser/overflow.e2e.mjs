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
// v3.5.204：5 条 test 各自 launch 一个 Chromium，但只有最后那个会被 browser.close()；
// 前面几个进程一直活着，node 事件循环不退出——每档白等 5~10 分钟到外层 timeout（实测 duration_ms≈600s）。
// 全部登记，收尾统一关。
const launched = [];
test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  for (const b of launched) { try { await b.close(); } catch { /* 已关闭则忽略 */ } }
  // v3.5.204：原来是先 await server.close() 再 closeAllConnections()——浏览器 keep-alive 连接还在时
  // close 永不回调，整个 node 进程挂到外层 timeout（实测每档白等 5~15 分钟，还会被误判成失败）。
  // 改成先掐连接、再 close，并加 2s 兜底，跑完立即退出。
  server.closeAllConnections?.();
  await new Promise((resolve) => {
    const t = setTimeout(resolve, 2000);
    server.close(() => { clearTimeout(t); resolve(); });
  });
});

test(`移动端全部玩法节点：横向溢出 / 纵向可点性 / 触控目标 / 文本裁切（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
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

  // v3.5.199：顶栏 6 个按钮在窄屏把整行推到左侧，曾整块压住「第 N 日 · 上午」
  // （320px 重叠 44×25，390px 仍重叠 32px，日期读不全）。这里锁住两者不相交。
  const headerClash = await page.evaluate(() => {
    const bar = document.getElementById("day-bar");
    if (!bar) return [];
    const d = bar.getBoundingClientRect();
    if (d.width === 0) return [];
    const out = [];
    for (const el of document.querySelectorAll("#game button")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const ox = Math.min(r.right, d.right) - Math.max(r.left, d.left);
      const oy = Math.min(r.bottom, d.bottom) - Math.max(r.top, d.top);
      if (ox > 0 && oy > 0) out.push((el.textContent || el.className || "btn").trim().slice(0, 6) + `[${Math.round(ox)}x${Math.round(oy)}]`);
    }
    return [...new Set(out)];
  });
  assert.deepEqual(headerClash, [], `顶栏按钮压住日期条：${headerClash.join("，")}`);

  const overflow = [];
  const unreachable = [];
  const smallTargets = [];
  const clippedText = [];
  const unclickable = [];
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
      // v3.5.199：选项提示语原先是绝对定位的浮字，320×480 下正好压住第一个选项，
      // 点击被它拦下（元素命中 DIV 而不是按钮）。这里按「中心点能不能点到按钮」判定。
      const choiceUnclickable = [];
      for (const el of document.querySelectorAll("#choices button")) {
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) continue;
        const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        if (hit && (hit === el || el.contains(hit))) continue;
        choiceUnclickable.push((el.textContent || "").trim().slice(0, 10) + " ← " + (hit ? String(hit.className || hit.id || hit.tagName).slice(0, 20) : "null"));
      }
      return { docScroll: document.documentElement.scrollWidth, vw, items: out.slice(0, 4), count: out.length, unreachable, smallTargets: [...new Set(smallTargets)].slice(0, 4), clippedText: [...new Set(clippedText)].slice(0, 4), choiceUnclickable };
    }, TOLERANCE);
    if (bad.count > 0) overflow.push(`${id}（${bad.count} 处）→ ${bad.items.join("，")}`);
    if (bad.unreachable.length > 0) unreachable.push(`${id} → ${bad.unreachable.join("，")}`);
    if (bad.smallTargets.length > 0) smallTargets.push(id + " → " + bad.smallTargets.join("，"));
    if (bad.clippedText.length > 0) clippedText.push(id + " → " + bad.clippedText.join("，"));
    if (bad.choiceUnclickable && bad.choiceUnclickable.length > 0) unclickable.push(id + " → " + bad.choiceUnclickable.join("，"));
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
  console.log("[overflow] 选项点不动：" + unclickable.length + " 个");
  unclickable.forEach((x) => console.log("   点不动 " + x));
  assert.deepEqual(unclickable, [], "以下选项按钮中心被别的元素拦住，手指点不下去：\n  " + unclickable.join("\n  "));
  assert.deepEqual(errors, [], `控制台错误：${errors.join(" | ")}`);
});

/* v3.5.198：菜单浮层（存档/读档/设置/图鉴/关键词/CG/流程图/统计/历史）不在 #game 内部，
   上面那条玩法扫描覆盖不到。实测 320×480 下关闭键仅 32×32、存档槽按钮 31px 高、
   设置里的滑杆只有 16px 高——手机手指按不准。这里按同一判据（≥40×40）锁住，
   并补一条「内容滚到底后最后一个按钮落在视口内」，防止以后加长面板又把按钮挤出屏外。 */
test(`菜单浮层：触控目标 ≥40×40 且滚到底可点（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 15000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    window.__game.newGame();
  });
  await page.waitForTimeout(300);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});

  const menus = ["save", "load", "config", "gallery", "keywords", "cg", "flowchart", "stats", "history"];
  const small = [];
  const unreachable = [];
  for (const menu of menus) {
    const opened = await page.evaluate((m) => {
      try { window.__game.openOverlay(m); return true; } catch { return false; }
    }, menu);
    await page.waitForTimeout(700);
    if (!opened) continue;
    const bad = await page.evaluate(() => {
      const ov = document.getElementById("overlay");
      if (!ov || ov.classList.contains("hidden")) return { missing: true };
      const tiny = [];
      const sel = "button, [role=button], [tabindex='0'], select, input[type=range]";
      const measure = () => {
        for (const el of ov.querySelectorAll(sel)) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.bottom < 0 || r.top > window.innerHeight) continue;
          if (r.width < 40 || r.height < 40) {
            tiny.push((el.className || el.id || el.tagName).toString().slice(0, 24) + "[" + Math.round(r.width) + "x" + Math.round(r.height) + "]");
          }
        }
      };
      measure();
      const panel = ov.querySelector(".overlay-panel");
      let scroller = null;
      for (const el of [panel, ...panel.querySelectorAll("*")]) {
        const cs = getComputedStyle(el);
        if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) { scroller = el; break; }
      }
      const btns = [...panel.querySelectorAll("button")].filter((e) => e.getBoundingClientRect().height > 0);
      const last = btns[btns.length - 1];
      let lastBottom = last ? Math.round(last.getBoundingClientRect().bottom) : 0;
      if (scroller) { scroller.scrollTop = scroller.scrollHeight; }
      void document.body.offsetHeight;   // 强制 reflow 后再量
      if (last) lastBottom = Math.round(last.getBoundingClientRect().bottom);
      return { tiny: [...new Set(tiny)].slice(0, 4), lastBottom, vh: window.innerHeight };
    });
    if (bad.missing) { small.push(menu + " → 浮层未打开"); }
    else {
      if (bad.tiny && bad.tiny.length) small.push(menu + " → " + bad.tiny.join("，"));
      if (bad.lastBottom > bad.vh + 1) unreachable.push(`${menu} → 滚到底后最后按钮 bottom=${bad.lastBottom} > ${bad.vh}`);
    }
    await page.evaluate(() => window.__game.closeOverlay && window.__game.closeOverlay());
    await page.waitForTimeout(250);
  }

  console.log(`[menus] 触控目标过小：${small.length} 处；滚到底仍不可点：${unreachable.length} 处`);
  small.forEach((x) => console.log("   小触点 " + x));
  unreachable.forEach((x) => console.log("   不可点 " + x));
  assert.deepEqual(small, [], "以下菜单浮层控件小于 40×40，手机上难点：\n  " + small.join("\n  "));
  assert.deepEqual(unreachable, [], "以下菜单浮层滚到底仍有按钮在屏外：\n  " + unreachable.join("\n  "));
  assert.deepEqual(errors, [], "控制台错误：" + errors.join(" | "));
});

/* v3.5.201：标题画面是 flex 居中，内容约 601px 高——320×480 下大标题被顶到 y=-121、
   横屏 844×390 到 -220，`scrollTop` 不能为负，玩家永远看不到游戏标题。
   这里断言：① 标题文字顶边在视口内；② 滚到底最后一个按钮落在视口内。 */
test(`标题画面：大标题可见且按钮滚到底可点（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.Engine, null, { timeout: 15000 });
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => {
    const sc = document.getElementById("title-screen");
    const title = sc.querySelector(".title-cn") || sc.querySelector("h1");
    const tTop = title ? Math.round(title.getBoundingClientRect().top) : null;
    const btns = [...sc.querySelectorAll("button")].filter((e) => e.getBoundingClientRect().height > 0);
    const last = btns[btns.length - 1];
    sc.scrollTop = sc.scrollHeight;
    void document.body.offsetHeight;
    const lastBottom = last ? Math.round(last.getBoundingClientRect().bottom) : null;
    sc.scrollTop = 0;
    return { tTop, lastBottom, vh: window.innerHeight, n: btns.length };
  });
  console.log(`[title] 标题 top=${r.tTop}；按钮 ${r.n} 个，滚到底最后按钮 bottom=${r.lastBottom}（视口 ${r.vh}）`);
  assert.ok(r.tTop !== null && r.tTop >= 0, `大标题被顶出视口：top=${r.tTop}`);
  assert.ok(r.lastBottom !== null && r.lastBottom <= r.vh + 1, `标题画面滚到底仍有按钮在视口外：bottom=${r.lastBottom} > ${r.vh}`);
  await browser.close();
});

/* v3.5.203：梦境层原来用 180×180 的圆 + 写死的百分比 left/top。320 宽度下两张卡互压 16×130、
   「30%/62%」与「50%/82%」两张几乎完全重叠（130×130，其中一张点不到）；844×390 下 82% 那张有 36px
   掉到视口外。改为 .dream-grid 网格后断言：① 场景圆两两不重叠；② 全在视口内；③ 每张中心点命中自身；
   ④ 逐张开卡后「合上」与「✕ 醒来」都在视口内且 ≥40px 高、中心点命中按钮。 */
test(`梦境层：场景圆不重叠且可点、醒来/合上 ≥40（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 15000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await page.waitForTimeout(300);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});
  await page.evaluate(() => window.__game.gotoNode("dream_night_1"));
  await page.waitForTimeout(2200);

  const geo = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".dream-scene")];
    const rs = cards.map((e) => e.getBoundingClientRect());
    const overlaps = [];
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        const w = Math.min(rs[i].right, rs[j].right) - Math.max(rs[i].left, rs[j].left);
        const h = Math.min(rs[i].bottom, rs[j].bottom) - Math.max(rs[i].top, rs[j].top);
        if (w > 0 && h > 0) overlaps.push(`${i}/${j} 重叠 ${Math.round(w)}×${Math.round(h)}`);
      }
    }
    const off = cards.filter((e) => {
      const r = e.getBoundingClientRect();
      return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
    }).length;
    const missHit = cards.filter((e) => {
      const r = e.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !(el && el.closest(".dream-scene") === e);
    }).length;
    return { n: cards.length, overlaps, off, missHit, small: cards.filter((e) => e.getBoundingClientRect().width < 40 || e.getBoundingClientRect().height < 40).length };
  });
  console.log(`[dream] 场景 ${geo.n} 个；重叠 ${geo.overlaps.length}；屏外 ${geo.off}；中心点未命中 ${geo.missHit}；<40 的 ${geo.small}`);

  const cards = await page.locator(".dream-scene").count();
  const cardIssues = [];
  for (let i = 0; i < cards; i++) {
    const before = await page.evaluate(() => document.querySelectorAll(".dream-layer button").length);
    await page.locator(".dream-scene").nth(i).click({ timeout: 3000 }).catch(() => {});
    // 等场景卡真的挂上（卡片里会多出一个「合上」按钮）
    await page.waitForFunction((n) => document.querySelectorAll(".dream-layer button").length > n, before, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(120);
    const r = await page.evaluate(() => {
      const layer = document.querySelector(".dream-layer");
      // 只认场景卡本身（DIV）；「✕ 醒来」也是 position:absolute + z-index:37 的按钮，不能用位置筛选
      const cs = [...layer.children].filter((e) => e.tagName === "DIV" && e.style.position === "absolute" && e.style.zIndex === "37");
      const card = cs[cs.length - 1];
      if (!card) return { no: true };
      const btn = card.querySelector("button");
      const br = btn.getBoundingClientRect();
      const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
      const close = { h: Math.round(br.height), inView: br.top >= -1 && br.bottom <= innerHeight + 1, hit: !!(hit && hit.tagName === "BUTTON") };
      const exit = [...document.querySelectorAll(".dream-layer button")].find((b) => b.textContent.includes("醒来"));
      const er = exit.getBoundingClientRect();
      const ehit = document.elementFromPoint(er.left + er.width / 2, er.top + er.height / 2);
      return { close, exit: { h: Math.round(er.height), inView: er.top >= -1 && er.bottom <= innerHeight + 1, hit: !!(ehit && ehit.tagName === "BUTTON") } };
    });
    if (r.no) cardIssues.push(`场景${i} 没打开卡片`);
    else {
      if (!r.close.inView || r.close.h < 40 || !r.close.hit) cardIssues.push(`场景${i} 合上 h=${r.close.h} inView=${r.close.inView} 命中=${r.close.hit}`);
      if (!r.exit.inView || r.exit.h < 40 || !r.exit.hit) cardIssues.push(`场景${i} 醒来 h=${r.exit.h} inView=${r.exit.inView} 命中=${r.exit.hit}`);
    }
    await page.evaluate(() => {
      const layer = document.querySelector(".dream-layer");
      [...layer.children].filter((e) => e.tagName === "DIV" && e.style.position === "absolute" && e.style.zIndex === "37").forEach((c) => c.remove());
    });
    await page.waitForTimeout(120);
  }
  cardIssues.forEach((x) => console.log("   " + x));

  assert.ok(geo.n >= 4, `梦境场景数量异常：${geo.n}`);
  assert.deepEqual(geo.overlaps, [], "梦境场景圆互相遮挡：\n  " + geo.overlaps.join("\n  "));
  assert.equal(geo.off, 0, `${geo.off} 个梦境场景圆在视口外`);
  assert.equal(geo.missHit, 0, `${geo.missHit} 个梦境场景圆中心点被别的元素占住（点不到）`);
  assert.equal(geo.small, 0, `${geo.small} 个梦境场景圆小于 40×40`);
  assert.deepEqual(cardIssues, [], "梦境场景卡 / 醒来按钮问题：\n  " + cardIssues.join("\n  "));
  assert.deepEqual(errors, [], "控制台错误：" + errors.join(" | "));
  await browser.close();
});

/* v3.5.204：收件箱是从顶栏 #overlay（z-index 50）点开的，回信层只有 z-index 40。
   原来不关 overlay 就挂卡：卡被压在面板下面，「✉ 寄出」实测点击超时（元素被遮），
   手机截图上也压根看不见——限时消息只能眼睁睁超时。另外卡高 525px 在 320×480 里顶部被顶到 -22。
   这条断言：① 回信卡顶部在视口内且面板可见；②「✉ 寄出」≥40 高、中心点命中自身；
   ③ 填字真点一次能落库（replied 有值、回信层关闭）。 */
test(`收件箱回信：卡片不被面板遮挡、寄出可点且能落库（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 15000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    window.__game.newGame();
    Saves.saveInbox({
      id: "msg_e2e_free", char: "shiyu", from: "林诗雨", title: "关于小说",
      body: "你说「角色 A 推开门」——如果她推开门后什么都没有呢？我卡在这里了。给我一点建议，30秒内回我。",
      deadline: 600000, type: "free", hint: "写下你的建议…",
      matchings: [{ id: "brave", keywords: ["敢", "推"], add: {}, personality: {}, memory: "e2e-mem", memoryTitle: "e2e" }],
      replied: null, read: false, ts: Date.now(),
    });
  });
  await page.waitForTimeout(300);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});
  await page.evaluate(() => document.getElementById("btn-inbox").click());
  await page.waitForTimeout(600);
  await page.locator(".inbox-msg").first().click({ timeout: 4000 });
  await page.waitForSelector("#inbox-reply-layer .inbox-reply-card", { timeout: 5000 });
  await page.waitForTimeout(200);

  const geo = await page.evaluate(() => {
    const layer = document.getElementById("inbox-reply-layer");
    const card = layer.querySelector(".inbox-reply-card");
    const cr = card.getBoundingClientRect();
    const send = [...card.querySelectorAll("button")].find((b) => b.textContent.includes("寄出"));
    const sr = send.getBoundingClientRect();
    const hit = document.elementFromPoint(sr.left + sr.width / 2, sr.top + sr.height / 2);
    return {
      cardTop: Math.round(cr.top), cardBottom: Math.round(cr.bottom), vh: innerHeight,
      sendH: Math.round(sr.height), sendIn: sr.top >= -1 && sr.bottom <= innerHeight + 1,
      sendHit: !!(hit && hit.tagName === "BUTTON"),
      overlayOpen: !document.getElementById("overlay").classList.contains("hidden"),
      scrollable: layer.scrollHeight > layer.clientHeight,
    };
  });
  console.log(`[inbox] 卡 top=${geo.cardTop} bottom=${geo.cardBottom}（视口 ${geo.vh}）；寄出 h=${geo.sendH} inView=${geo.sendIn} 命中按钮=${geo.sendHit}；面板仍开=${geo.overlayOpen}；可滚=${geo.scrollable}`);

  // 真点一次：填字 → 点寄出 → 落库
  await page.fill("#inbox-reply-layer textarea", "我觉得她该推门");
  await page.locator("#inbox-reply-layer button", { hasText: "寄出" }).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => {
    const m = Saves.getInbox().find((x) => x.id === "msg_e2e_free") || {};
    return { replied: m.replied, layer: !!document.getElementById("inbox-reply-layer") };
  });
  console.log(`[inbox] 寄出后 replied=${JSON.stringify(after.replied)} 回信层还在=${after.layer}`);

  assert.ok(geo.cardTop >= -1, `回信卡顶部被裁：top=${geo.cardTop}`);
  assert.equal(geo.overlayOpen, false, "收件箱面板没有关闭，回信卡被压在下面");
  assert.ok(geo.sendH >= 40, `「✉ 寄出」高度只有 ${geo.sendH}，低于 40px 触控底线`);
  assert.ok(geo.sendIn || geo.scrollable, "「✉ 寄出」既不在视口内、回信层也不可滚");
  assert.ok(geo.sendHit, "「✉ 寄出」中心点没有命中按钮（被遮挡）");
  assert.ok(after.replied, "点了寄出但回复没有落库");
  assert.equal(after.layer, false, "寄出后回信层没有关闭");
  assert.deepEqual(errors, [], "控制台错误：" + errors.join(" | "));
  await browser.close();
});

/* v3.5.205：环境线索气泡 .clue-tip 固定 max-width:320px，锚点靠右时「反手翻到左边」后没有再夹紧。
   prologue_8 两个线索点在 320×480 实测落到 left=-130 / -270（几乎整块屏外），390×844 也是 -86 / -258，
   玩家点了线索只看得到一片空白。断言：两颗热点点开后气泡四边都在视口内、宽度不超过视口、「✕ 收起」可点且能收起。 */
test(`环境线索气泡：不跑出屏幕、收起可点（${VIEWPORT.width}×${VIEWPORT.height}）`, { timeout: TEST_TIMEOUT.m10 }, async () => {
  browser = await chromium.launch(chromiumLaunchOptions());
  launched.push(browser);
  const context = await browser.newContext({
    viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 15000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 9);
    window.__game.newGame();
  });
  await page.waitForTimeout(300);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});
  await page.evaluate(() => window.__game.gotoNode("prologue_8"));
  await page.waitForTimeout(2400);

  const spots = await page.locator(".clue-hotspot").count();
  const bad = [];
  for (let i = 0; i < spots; i++) {
    await page.locator(".clue-hotspot").nth(i).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(350);
    const r = await page.evaluate(() => {
      const tip = document.querySelector(".clue-tip");
      if (!tip) return { no: true };
      const tr = tip.getBoundingClientRect();
      const close = [...tip.querySelectorAll("div")].pop();
      const cr = close.getBoundingClientRect();
      const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
      return {
        rect: [Math.round(tr.left), Math.round(tr.top), Math.round(tr.right), Math.round(tr.bottom)],
        inView: tr.left >= -1 && tr.top >= -1 && tr.right <= innerWidth + 1 && tr.bottom <= innerHeight + 1,
        narrow: tr.width <= innerWidth + 1,
        closeHit: !!(hit && (hit.textContent || "").includes("收起")),
      };
    });
    if (r.no) bad.push(`热点${i} 没弹气泡`);
    else if (!r.inView) bad.push(`热点${i} 气泡出屏 rect=${r.rect}（视口 ${VIEWPORT.width}×${VIEWPORT.height}）`);
    else if (!r.narrow) bad.push(`热点${i} 气泡比屏幕还宽`);
    else if (!r.closeHit) bad.push(`热点${i}「✕ 收起」中心点没命中`);
    else console.log(`[clue] 热点${i} rect=${r.rect} 宽=${r.rect[2] - r.rect[0]}`);
    // 收起
    await page.locator(".clue-tip div").last().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  const left = await page.locator(".clue-tip").count();
  bad.forEach((x) => console.log("   " + x));
  assert.ok(spots >= 2, `线索热点数量异常：${spots}`);
  assert.deepEqual(bad, [], "线索气泡问题：\n  " + bad.join("\n  "));
  assert.equal(left, 0, "点了「✕ 收起」气泡还在");
  assert.deepEqual(errors, [], "控制台错误：" + errors.join(" | "));
  await browser.close();
});
