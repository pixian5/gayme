/* 樱时信笺 · P0 低配性能检查（内部技术测试）
 * 390×844 触控视口 + 4× CPU 降速 + 256MB JS 堆上限：
 * 首屏可交互、无横向溢出、八个玩法可用、全 441 节点走查、JS 堆不持续增长、帧耗时可记录。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/low-spec-check.mjs
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 41910 + Math.floor(Math.random() * 200);
const VIEWPORT = { width: 390, height: 844 };
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};

const server = createServer(async (req, res) => {
  const pathname = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, { "content-type": MIME[extname(pathname)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(PORT, resolve));

const frames = (page, ms) => page.evaluate(async (duration) => {
  const deltas = [];
  let last = performance.now();
  const start = last;
  await new Promise((resolve) => {
    const step = (now) => {
      deltas.push(now - last);
      last = now;
      if (now - start < duration) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  deltas.shift();
  if (!deltas.length) return { n: 0, avg: 0, p95: 0 };
  const sorted = [...deltas].sort((a, b) => a - b);
  return {
    n: deltas.length,
    avg: +(deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(1),
    p95: +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(1),
  };
}, ms);

const heap = async (client) => {
  await client.send("HeapProfiler.collectGarbage");
  const result = await client.send("Runtime.getHeapUsage");
  return result.usedSize;
};

const CLEANUP = `(() => {
  window.GameLifecycle?.cancelAll();
  document.querySelectorAll("#game > div, #game > button").forEach((el) => {
    const id = el.id || "";
    if (id.endsWith("-layer") && !["bg-layer", "char-layer", "clue-layer"].includes(id)) el.remove();
    else if (id === "perspective-btn" || id === "loop-hint") el.remove();
  });
  const choices = document.getElementById("choices");
  if (choices && !choices.classList.contains("hidden")) { choices.classList.add("hidden"); choices.innerHTML = ""; }
})()`;

const MINIGAME_NODES = ["d6_origami", "d5_piano", "d4_puzzle", "d4_shadow", "d6_lock", "d4_rain", "d4_breath", "d2_library_doodle"];

let browser = null;
try {
  browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox", "--disable-dev-shm-usage", "--js-flags=--max-old-space-size=256",
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  const errors = [];
  page.on("pageerror", (err) => errors.push("pageerror: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().includes("Navigated away from page")) return;
    errors.push("console: " + msg.text());
  });

  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load", timeout: 60000 });
  const nav = await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    return entry ? {
      dcl: Math.round(entry.domContentLoadedEventEnd),
      load: Math.round(entry.loadEventEnd),
    } : { dcl: -1, load: -1 };
  });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game && typeof SCRIPT !== "undefined", null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  const readyMs = Date.now() - t0;
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.setFlag("tutorialSeen", true);
  });

  const layout = await page.evaluate((vp) => ({
    gameHeight: Math.round(document.getElementById("game").getBoundingClientRect().height),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    maxTouch: navigator.maxTouchPoints,
  }), VIEWPORT);
  assert.equal(layout.gameHeight, VIEWPORT.height, "100dvh 未撑满");
  assert.ok(layout.overflow <= 0, `标题页横向溢出 ${layout.overflow}px`);
  assert.ok(layout.maxTouch > 0, "触控上下文未生效");
  console.log(`[low-spec] 首屏：DCL ${nav.dcl}ms / load ${nav.load}ms / 可交互 ${readyMs}ms`);

  const titleFrames = await frames(page, 3000);
  console.log(`[low-spec] 标题帧：avg=${titleFrames.avg}ms p95=${titleFrames.p95}ms (${titleFrames.n} 帧)`);

  await page.evaluate(() => { window.__game.newGame(); });
  await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
  const dialog = await page.locator("#dialog-box").boundingBox();
  assert.ok(dialog && dialog.x >= -0.5 && dialog.y >= -0.5, "对白框越出左上");
  assert.ok(dialog.x + dialog.width <= VIEWPORT.width + 0.5, "对白框越出右侧");
  assert.ok(dialog.y + dialog.height <= VIEWPORT.height + 0.5, "对白框越出底部");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "开局后横向溢出");

  for (const nodeId of MINIGAME_NODES) {
    await page.evaluate((n) => {
      window.__game.newGame();
      window.__game.gotoNode(n);
    }, nodeId);
    await page.waitForFunction(() => {
      return [...document.querySelectorAll("#game [id$='-layer']")]
        .some((e) => !["bg-layer", "char-layer", "clue-layer"].includes(e.id));
    }, null, { timeout: 12000 });
    const skip = page.locator(".gh-skip").first();
    await skip.waitFor({ state: "visible", timeout: 6000 });
    const box = await skip.boundingBox();
    assert.ok(box && box.x >= -0.5 && box.y >= -0.5, `${nodeId} 跳过按钮越出左上`);
    assert.ok(box.x + box.width <= VIEWPORT.width + 0.5, `${nodeId} 跳过按钮越出右侧`);
    assert.ok(box.y + box.height <= VIEWPORT.height + 0.5, `${nodeId} 跳过按钮越出底部`);
    await page.evaluate(() => document.querySelector(".gh-skip").click());
    await page.waitForTimeout(120);
  }
  console.log(`[low-spec] 八个玩法浮层在 4× CPU 下挂载/定位通过`);

  await page.evaluate(() => { window.__game.newGame(); window.__game.gotoNode("day2_choice"); });
  await page.waitForSelector("#choices button", { timeout: 15000 });
  // v3.4.76：低配会自动关模糊；这里要对比“模糊开/关”，先手动覆盖并确保模糊开启
  await page.evaluate(() => { Saves.updateSetting("blurAuto", false); Saves.updateSetting("blurEffects", true);
    document.body.classList.remove("no-blur"); });
  await page.waitForTimeout(200);
  const blurState = await page.evaluate(() => ({
    filter: getComputedStyle(document.querySelector("#choices")).backdropFilter,
    noBlur: document.body.classList.contains("no-blur"),
    cores: navigator.hardwareConcurrency,
  }));
  console.log(`[low-spec] 模糊开状态：no-blur=${blurState.noBlur} filter=${blurState.filter} cores=${blurState.cores}`);
  const choiceFrames = await frames(page, 3000);
  console.log(`[low-spec] 选项帧（模糊开）：avg=${choiceFrames.avg}ms p95=${choiceFrames.p95}ms (${choiceFrames.n} 帧)`);
  await page.evaluate(() => document.body.classList.add("no-blur"));
  await page.waitForTimeout(300);
  const noBlurFrames = await frames(page, 3000);
  console.log(`[low-spec] 选项帧（模糊关）：avg=${noBlurFrames.avg}ms p95=${noBlurFrames.p95}ms (${noBlurFrames.n} 帧)`);
  await page.evaluate(() => document.body.classList.remove("no-blur"));

  const before = await heap(client);
  const ids = await page.evaluate(() => Object.keys(SCRIPT));
  assert.ok(ids.length > 400, `节点数异常 ${ids.length}`);
  const walkStart = Date.now();
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    await page.evaluate(`${CLEANUP}; window.__game.gotoNode(${JSON.stringify(id)});`);
    await page.waitForFunction(`(() => {
      const hasLayer = [...document.querySelectorAll("#game [id$='-layer'], #game [class$='-layer']")]
        .some((e) => !["bg-layer", "char-layer", "clue-layer"].includes(e.id || e.className));
      const dialog = !document.getElementById("dialog-box").classList.contains("hidden");
      const choices = !document.getElementById("choices").classList.contains("hidden");
      const ending = !document.getElementById("ending-screen").classList.contains("hidden");
      return hasLayer || dialog || choices || ending;
    })()`, null, { timeout: 2500 }).catch(() => {});
  }
  const after = await heap(client);
  const walkSecs = Math.round((Date.now() - walkStart) / 1000);
  const deltaMb = +((after - before) / 1024 / 1024).toFixed(1);
  console.log(`[low-spec] 全图 ${ids.length} 节点走查 ${walkSecs}s；JS 堆 ${(before / 1024 / 1024).toFixed(1)}MB → ${(after / 1024 / 1024).toFixed(1)}MB（Δ${deltaMb}MB）`);
  assert.ok(deltaMb < 40, `全图走查后 JS 堆增长 ${deltaMb}MB，疑似泄漏`);

  // 走查后再开一局，确认引擎未因低内存/长走查卡死
  await page.evaluate(() => { window.__game.newGame(); });
  await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "走查后横向溢出");
  assert.deepEqual(errors, [], `低配检查出现控制台错误：${errors.slice(0, 3).join(" | ")}`);
  console.log(`[low-spec] 通过：${ids.length} 节点、8 玩法、4× CPU、无控制台错误`);
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
