/* 樱时信笺 · P0 长时/加速稳定性检查（内部技术测试）
 * 1) 5 轮全 441 节点快速走查（等效反复游玩 2205 次节点切换），每轮强制 GC 后测 JS 堆；
 * 2) IDLE_MINUTES（默认 10）分钟挂机，停在选项层，每分钟测一次堆与界面可交互状态。
 * 这不是 2 小时墙钟挂机的替代品；2 小时项在测试记录里单列。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/soak-check.mjs
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 42110 + Math.floor(Math.random() * 200);
const VIEWPORT = { width: 390, height: 844 };
const IDLE_MINUTES = Math.max(1, Number(process.env.IDLE_MINUTES || 10));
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

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const errors = [];
  page.on("pageerror", (err) => errors.push("pageerror: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().includes("Navigated away from page")) return;
    errors.push("console: " + msg.text());
  });
  const heap = async () => {
    await client.send("HeapProfiler.collectGarbage");
    const result = await client.send("Runtime.getHeapUsage");
    return result.usedSize;
  };
  const mb = (bytes) => +(bytes / 1024 / 1024).toFixed(1);

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.setFlag("tutorialSeen", true);
    window.__game.newGame();
  });
  await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });

  const ids = await page.evaluate(() => Object.keys(SCRIPT));
  assert.ok(ids.length > 400, `节点数异常 ${ids.length}`);
  const base = await heap();
  const cycleHeaps = [];
  for (let cycle = 1; cycle <= 5; cycle += 1) {
    const t0 = Date.now();
    for (const id of ids) {
      await page.evaluate(`${CLEANUP}; window.__game.gotoNode(${JSON.stringify(id)});`);
      await page.waitForFunction(`(() => {
        const hasLayer = [...document.querySelectorAll("#game [id$='-layer'], #game [class$='-layer']")]
          .some((e) => !["bg-layer", "char-layer", "clue-layer"].includes(e.id || e.className));
        const dialog = !document.getElementById("dialog-box").classList.contains("hidden");
        const choices = !document.getElementById("choices").classList.contains("hidden");
        return hasLayer || dialog || choices;
      })()`, null, { timeout: 1500 }).catch(() => {});
    }
    await page.evaluate(() => { window.__game.newGame(); });
    const used = await heap();
    cycleHeaps.push(mb(used));
    console.log(`[soak] 第 ${cycle}/5 轮 ${ids.length} 节点：${Math.round((Date.now() - t0) / 1000)}s；JS 堆 ${mb(base)}MB → ${mb(used)}MB`);
  }
  const growth = +(cycleHeaps[cycleHeaps.length - 1] - mb(base)).toFixed(1);
  console.log(`[soak] 5 轮后堆增长 Δ${growth}MB`);
  assert.ok(growth <= 12, `5 轮全图走查后 JS 堆增长 ${growth}MB，疑似泄漏`);

  // 挂机：停在选项层，不推进；每分钟测堆并确认选项仍可见/可点击
  await page.evaluate(() => { window.__game.newGame(); window.__game.gotoNode("day2_choice"); });
  await page.waitForSelector("#choices button", { timeout: 15000 });
  const idleStart = await heap();
  const idleHeaps = [];
  for (let minute = 1; minute <= IDLE_MINUTES; minute += 1) {
    await page.waitForTimeout(60_000);
    const used = await heap();
    idleHeaps.push(mb(used));
    const state = await page.evaluate(() => ({
      choices: document.querySelectorAll("#choices button").length,
      visible: !document.getElementById("choices").classList.contains("hidden"),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    assert.ok(state.choices > 0 && state.visible, `第 ${minute} 分钟选项层消失`);
    assert.ok(state.overflow <= 0, `第 ${minute} 分钟横向溢出 ${state.overflow}px`);
    console.log(`[soak] 挂机 ${minute}/${IDLE_MINUTES} 分钟：堆 ${mb(used)}MB（Δ${+(mb(used) - mb(idleStart)).toFixed(1)}MB），选项 ${state.choices} 个`);
  }
  const idleDelta = +(idleHeaps[idleHeaps.length - 1] - mb(idleStart)).toFixed(1);
  assert.ok(idleDelta <= 5, `挂机 ${IDLE_MINUTES} 分钟堆增长 ${idleDelta}MB`);
  assert.deepEqual(errors, [], `长时检查控制台错误：${errors.slice(0, 3).join(" | ")}`);

  // 挂机后还能推进：点第一个选项，确认节点变化
  const before = await page.evaluate(() => window.__game.state.currentNode);
  await page.evaluate(() => document.querySelector("#choices button").click());
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => window.__game.state.currentNode);
  assert.notEqual(after, before, "挂机后选项点击未推进剧情");
  console.log(`[soak] 通过：5×${ids.length} 节点 + ${IDLE_MINUTES} 分钟挂机；堆增长 走查 ${growth}MB / 挂机 ${idleDelta}MB；挂机后仍可推进 ${before}→${after}`);
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
