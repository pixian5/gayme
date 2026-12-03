/* v3.4.96：INP / 长任务实测（Chromium + 4G + 4x CPU 降速）
   目标不是把玩法改快，而是量化首屏与标题页交互的流畅度：
   - longtask >50ms 次数、最长单次是否 ≤200ms
   - event timing 的交互最大时长（INP 近似：按 interactionId 聚合取最大）
   输出 qa-results/inp-<VERSION>.json，并在终端打印摘要。
   用法：GAYME_BASE=http://127.0.0.1:8098/ node tools/inp_budget.mjs
*/
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = (await readFile(join(ROOT, "VERSION"), "utf8")).trim();
const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8098/";
const RUNS = Number(process.env.INP_RUNS || 3);
const CPU = Number(process.env.INP_CPU || 4);
const OUT = join(ROOT, "qa-results", `inp-${VERSION}${process.env.INP_CPU ? `-cpu${process.env.INP_CPU}` : ""}.json`);

const INIT = () => {
  window.__inpLongTasks = [];
  window.__inpEvents = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__inpLongTasks.push({ start: e.startTime, duration: e.duration, name: e.name });
      }
    }).observe({ type: "longtask", buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId) continue;
        window.__inpEvents.push({
          name: e.name, start: e.startTime, duration: e.duration,
          interactionId: e.interactionId, processingStart: e.processingStart,
          processingEnd: e.processingEnd,
        });
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch (e) {}
};

async function runOne(browser, index) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  const client = await ctx.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false, latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
    connectionType: "cellular4g",
  });
  await client.send("Emulation.setCPUThrottlingRate", { rate: CPU });

  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1200);

  const clicked = [];
  async function click(selector, label) {
    const loc = page.locator(selector).first();
    if (await loc.count()) {
      await loc.click({ timeout: 5000 }).then(() => clicked.push(label)).catch(() => {});
      await page.waitForTimeout(350);
    }
  }

  // 标题菜单：关于/图鉴开合，再开新游戏；每条都是真实用户点击。
  await click('[data-action="about"]', "about");
  await click(".overlay-close", "about-close");
  await click('[data-action="gallery"]', "gallery");
  await click(".overlay-close", "gallery-close");
  await click('[data-action="new"]', "new-game");
  await page.waitForTimeout(800);

  // 推进剧情：对白区点击 + 选项优先选第一个；最多 18 步，覆盖标题→剧情首屏。
  for (let i = 0; i < 18; i += 1) {
    const choice = page.locator("#choices button").first();
    if (await choice.count()) {
      if (await choice.isVisible().catch(() => false)) {
        await choice.click({ timeout: 3000 }).catch(() => {});
        clicked.push(`choice-${i}`);
        await page.waitForTimeout(450);
        continue;
      }
    }
    const box = page.locator("#dialog-box").first();
    if (await box.count()) {
      if (await box.isVisible().catch(() => false)) {
        await box.click({ timeout: 3000 }).catch(() => {});
        clicked.push(`dialog-${i}`);
        await page.waitForTimeout(450);
        continue;
      }
    }
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1200);

  const data = await page.evaluate(() => ({
    longTasks: window.__inpLongTasks || [],
    events: window.__inpEvents || [],
    nav: performance.getEntriesByType("navigation").map((n) => ({
      domContentLoaded: n.domContentLoadedEventEnd,
      load: n.loadEventEnd,
      transferSize: n.transferSize,
      encodedBodySize: n.encodedBodySize,
    })),
    marks: window.__gaymeMarks || null,
  }));
  await ctx.close();

  const interactions = new Map();
  for (const e of data.events) {
    const prev = interactions.get(e.interactionId) || 0;
    interactions.set(e.interactionId, Math.max(prev, e.duration));
  }
  const durations = [...interactions.values()].sort((a, b) => a - b);
  const p98 = durations.length ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.98))] : 0;
  const longTasks = data.longTasks.filter((t) => t.duration > 50);
  const longest = longTasks.reduce((m, t) => Math.max(m, t.duration), 0);
  return {
    run: index,
    ms: Date.now() - t0,
    url: BASE,
    interactions: interactions.size,
    inpMs: durations.length ? durations[durations.length - 1] : 0,
    p98Ms: p98,
    eventSamples: data.events.length,
    longTaskCount: longTasks.length,
    longTaskTotalMs: Math.round(longTasks.reduce((n, t) => n + t.duration, 0)),
    longestLongTaskMs: Math.round(longest),
    longTasksOver200: longTasks.filter((t) => t.duration > 200).map((t) => Math.round(t.duration)),
    topLongTasks: longTasks.sort((a, b) => b.duration - a.duration).slice(0, 8).map((t) => ({
      start: Math.round(t.start), duration: Math.round(t.duration),
    })),
    clicked,
    errors,
    nav: data.nav[0] || null,
  };
}

const browser = await chromium.launch({ headless: true });
const runs = [];
try {
  for (let i = 0; i < RUNS; i += 1) runs.push(await runOne(browser, i + 1));
} finally {
  await browser.close();
}
const worst = runs.reduce((a, b) => (b.longestLongTaskMs > a.longestLongTaskMs ? b : a), runs[0]);
const maxInp = Math.max(...runs.map((r) => r.inpMs));
const result = {
  version: VERSION,
  generatedAt: new Date().toISOString(),
  base: BASE,
  conditions: { browser: "chromium", network: "4G (1.6Mbps/750Kbps, 150ms)", cpuThrottle: CPU, runs: RUNS },
  summary: {
    runs: runs.length,
    inpMaxMs: maxInp,
    longestLongTaskMs: worst.longestLongTaskMs,
    longTaskCountMax: Math.max(...runs.map((r) => r.longTaskCount)),
    passLongTask200: worst.longestLongTaskMs <= 200,
    passInp200: maxInp <= 200,
  },
  runs,
};
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result.summary));
for (const r of runs) console.log(`run${r.run}: inp=${r.inpMs}ms p98=${r.p98Ms}ms interactions=${r.interactions} long>50=${r.longTaskCount} longest=${r.longestLongTaskMs}ms over200=${r.longTasksOver200.length} errors=${r.errors.length}`);
console.log(`OUT ${OUT}`);
if (worst.longestLongTaskMs > 200 || maxInp > 200) process.exitCode = 1;
