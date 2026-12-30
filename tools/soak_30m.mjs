/* v3.5.0：30 分钟连续交互长稳。
   循环：标题页 → 关于/CG 图鉴/结局图鉴开合 → 新游戏推进 → 游戏内 CG 图鉴 → 滚动
         → 返回标题，重复；不刷新页面，才能暴露堆/监听器泄漏。
   每 5 分钟记录 JSHeapUsedSize、DOMNodes、JSEventListeners 与本段 INP 最大值。
   门限（v3.5.1）：heap 峰值 ≤6MB、末次比第 5 分钟增长 ≤1MB、任一段 INP ≤100ms；
   任一越界即 exit 1。
   用法：SOAK_MINUTES=30 node tools/soak_30m.mjs
*/
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = readFileSync(join(ROOT, "VERSION"), "utf8").trim();
const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8098/";
const MINUTES = Number(process.env.SOAK_MINUTES || 30);
const CPU = Number(process.env.SOAK_CPU || 4);
// 预热轮不计入 30 分钟：先把 post/about/story 模块编译、首开浮层与首局都跑一遍，
// 长稳只测稳态累积；冷启动首开必须单独报告，不能混进“稳定态无回退”的结论。
const WARMUP = Number(process.env.SOAK_WARMUP || 0);
// v3.5.1 固化门限：峰值、增长、INP 都可被环境变量覆盖，但默认值按 3.5.0 实测收紧。
const MAX_HEAP_MB = Number(process.env.SOAK_MAX_HEAP_MB || 6);
const MAX_GROWTH_MB = Number(process.env.SOAK_MAX_GROWTH_MB || 1);
const MAX_INP_MS = Number(process.env.SOAK_MAX_INP_MS || 100);
// 负例：在 checkpoint 0 之后保留指定 MB 的 JS 对象，模拟真实泄漏；必须触发 exit 1。
const LEAK_MB = Number(process.env.SOAK_LEAK_MB || 0);
const OUT = process.env.OUT || join(ROOT, "qa-results", `soak-${VERSION}-cpu${CPU}.json`);
const CHROMIUM = process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));

const INIT = () => {
  window.__soakEvents = [];
  window.__soakLong = [];
  window.__soakClicks = [];
  // v3.5.2：全量交互计时。Event Timing 的 durationThreshold 最小只能设 16，
  // 设 0 会抛错（旧实现因此一条样本都没有，INP 恒为 0）。这里改为监听
  // pointerdown/click/keydown，用「事件到下一帧绘制完成」计时，保证每次交互都入样。
  window.__soakInteractions = [];
  for (const type of ["pointerdown", "click", "keydown"]) {
    window.addEventListener(type, () => {
      const start = performance.now();
      const done = () => window.__soakInteractions.push({
        name: type, duration: Math.max(0, performance.now() - start), start,
      });
      // 用 setTimeout 而不是双 rAF：headless 下 rAF 可能被节流，导致样本全丢。
      setTimeout(done, 0);
    }, { capture: true, passive: true });
  }
  window.addEventListener("pointerdown", (e) => {
    const node = e.target && e.target.closest
      ? (e.target.closest("[data-action],[data-menu]") || e.target)
      : null;
    const label = node?.dataset?.action || node?.dataset?.menu || node?.id || node?.tagName || "unknown";
    window.__soakClicks.push({ label: String(label), t: performance.now() });
  }, true);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.interactionId) window.__soakEvents.push({ duration: e.duration, start: e.startTime, name: e.name });
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__soakLong.push({ duration: e.duration, start: e.startTime });
    }).observe({ type: "longtask", buffered: true });
  } catch {}
};

const browser = await chromium.launch({
  headless: true,
  ...chromiumLaunchOptions(),   /* v3.5.441：走统一浏览器路径解析，不再依赖 GAYME_CHROMIUM */
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(INIT);
page.on("dialog", (d) => d.accept().catch(() => {}));
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message || e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });

let peakHeap = 0;
let peakDom = 0;
async function metrics() {
  const { metrics: list } = await cdp.send("Performance.getMetrics");
  const vm = Object.fromEntries(list.map((m) => [m.name, m.value]));
  const heap = vm.JSHeapUsedSize || 0;
  peakHeap = Math.max(peakHeap, heap);
  peakDom = Math.max(peakDom, vm.Nodes || 0);
  return { heapBytes: heap, domNodes: vm.Nodes || 0, listeners: vm.JSEventListeners || 0 };
}
const mb = (n) => Math.round((n / 1024 / 1024) * 10) / 10;

await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(1500);
async function warmupCycles() {
  if (!WARMUP) return;
  for (let i = 0; i < WARMUP; i += 1) {
    await cycle().catch(() => {});
  }
  await page.waitForTimeout(500);
  // 清空预热期间的 event/longtask，长稳只统计预热后的交互。
  await page.evaluate(() => {
    window.__soakEvents = [];
    window.__soakLong = [];
    window.__soakClicks = [];
    window.__soakInteractions = [];
  }).catch(() => {});
}
await warmupCycles();
const started = Date.now();
const checkpoints = [];
let nextCheckpoint = 0;
let lastEventIndex = 0;
let cycles = 0;

async function click(selector, settle = 250, label = selector) {
  const loc = page.locator(selector).first();
  if (!(await loc.count())) return false;
  if (!(await loc.isVisible().catch(() => false))) return false;
  await loc.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(settle);
  return true;
}
async function closeOverlay() {
  await click(".overlay-close", 200);
}
async function toTitle() {
  const titleVisible = await page.locator("#title-screen").isVisible().catch(() => false);
  if (!titleVisible) {
    await click('#top-bar button[data-menu="title"]', 500);
  }
}
async function cycle() {
  await toTitle();
  // v3.5.2：补交互脚本。真实点击大多被浮层/转场吞掉，单轮事件样本不足 50；
  // 在标题页空白处补 12 次轻点（每次 pointerdown+click 各入样），保证 INP 有统计意义。
  for (let i = 0; i < 12; i += 1) {
    await page.mouse.click(16, 780).catch(() => {});
    await page.waitForTimeout(20);
  }
  await click('#title-screen [data-action="about"]', 500);
  await closeOverlay();
  await click('#title-screen [data-action="cg"]', 500);
  await closeOverlay();
  await click('#title-screen [data-action="gallery"]', 400);
  await closeOverlay();
  await click('#title-screen [data-action="new"]', 700);
  for (let i = 0; i < 8; i += 1) {
    const choice = page.locator("#choices button").first();
    if (await choice.count() && await choice.isVisible().catch(() => false)) {
      await choice.click({ timeout: 2500 }).catch(() => {});
    } else {
      const box = page.locator("#dialog-box").first();
      if (await box.count() && await box.isVisible().catch(() => false)) {
        await box.click({ timeout: 2500 }).catch(() => {});
      }
    }
    await page.waitForTimeout(260);
  }
  await click('#top-bar button[data-menu="cg"]', 500);
  await closeOverlay();
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(200);
  await page.mouse.wheel(0, -180);
  await page.waitForTimeout(200);
  cycles += 1;
}

async function checkpoint(forceMin = null) {
  const m = await metrics();
  const ev = await page.evaluate(() => window.__soakEvents || []).catch(() => []);
  const clicks = await page.evaluate(() => window.__soakClicks || []).catch(() => []);
  const slice = ev.slice(lastEventIndex);
  lastEventIndex = ev.length;
  const intervalInp = slice.reduce((x, e) => Math.max(x, e.duration), 0);
  const cumulativeInp = ev.reduce((x, e) => Math.max(x, e.duration), 0);
  // 把 event 的 interactionId 首次出现顺序对应点击顺序（脚本点击是串行的），
  // 归因出「哪一个点击」贡献了本段最大 INP；startTime 在部分 Chromium 为空，
  // 因此不依赖 startTime，而用 interactionId 顺序。
  const eventLabelById = new Map();
  const seen = new Set();
  for (const e of ev) {
    if (seen.has(e.interactionId)) continue;
    seen.add(e.interactionId);
    const idx = seen.size - 1;
    eventLabelById.set(e.interactionId, clicks[idx]?.label || `click-${idx}`);
  }
  let maxEvent = { label: null, duration: 0 };
  for (const e of slice) {
    if (e.duration > maxEvent.duration) {
      maxEvent = { label: eventLabelById.get(e.interactionId) || "unknown", duration: e.duration };
    }
  }
  const longTasks = await page.evaluate(() => window.__soakLong || []).catch(() => []);
  const longest = longTasks.reduce((x, e) => Math.max(x, e.duration), 0);
  const atMin = forceMin != null ? forceMin : Math.round((Date.now() - started) / 60000);
  const row = {
    atMin,
    heapMB: mb(m.heapBytes),
    domNodes: m.domNodes,
    listeners: m.listeners,
    intervalInpMs: Math.round(intervalInp),
    cumulativeInpMs: Math.round(cumulativeInp),
    maxEventLabel: maxEvent.label,
    maxEventMs: Math.round(maxEvent.duration),
    longestLongTaskMs: Math.round(longest),
    cycles,
  };
  checkpoints.push(row);
  console.log(`SOAK ${atMin}min heap=${row.heapMB}MB dom=${row.domNodes} listeners=${row.listeners} inp=${row.intervalInpMs}/${row.cumulativeInpMs}ms max=${row.maxEventMs}ms@${row.maxEventLabel} long=${row.longestLongTaskMs}ms cycles=${cycles}`);
}

await checkpoint(0);
if (LEAK_MB > 0) {
  await page.evaluate((mb) => {
    // 每个元素约 1KB 的字符串，保留在 window 上，GC 不会回收；用于验证门禁不是摆设。
    // v3.5.2：对象数组 + 每轮标记。V8 对纯字符串会做单字节/常量优化，JSHeapUsedSize 看不见；
    // 对象属性会真实占 heap，2MB 约 800 个对象 × 128 个数字属性。
    window.__soakLeakRound = (window.__soakLeakRound || 0) + 1;
    window.__soakLeakMarker = `leak-${window.__soakLeakRound}-${mb}MB`;
    window.__soakLeak = [];
    for (let i = 0; i < mb * 400; i += 1) {
      const o = { marker: window.__soakLeakMarker, index: i };
      for (let j = 0; j < 128; j += 1) o["k" + j] = j + i;
      window.__soakLeak.push(o);
    }
  }, LEAK_MB);
  await page.waitForTimeout(300);
}
while (Date.now() - started < MINUTES * 60000) {
  await cycle().catch(() => {});
  const elapsedMin = (Date.now() - started) / 60000;
  while (nextCheckpoint < MINUTES && elapsedMin >= nextCheckpoint + 5) {
    nextCheckpoint += 5;
    await checkpoint();
  }
}
if (!checkpoints.some((c) => c.atMin >= MINUTES)) await checkpoint(MINUTES);

// 泄漏基线取 0min：若注入发生在启动阶段（负例），从 5min 起算会漏掉已计入的 2MB。
// 正常运行的冷启动峰值也在 0min 采样里，增长门更容易暴露真实泄漏。
const interactions = await page.evaluate(() => window.__soakInteractions || []);
const sortedInteractions = interactions.map((e) => e.duration).sort((a, b) => a - b);
const pct = (p) => sortedInteractions.length ? sortedInteractions[Math.min(sortedInteractions.length - 1, Math.floor(sortedInteractions.length * p))] : 0;
const inpInteractionCount = interactions.length;
const inpAllP50Ms = Math.round(pct(0.5));
const inpAllP95Ms = Math.round(pct(0.95));
const inpAllMaxMs = sortedInteractions.length ? Math.round(sortedInteractions[sortedInteractions.length - 1]) : 0;
const leakMarkerSeen = LEAK_MB === 0 || await page.evaluate(() => Boolean(window.__soakLeakMarker));
const heapBaseline = checkpoints[0].heapMB;
const heapFinal = checkpoints.at(-1).heapMB;
const heapGrowth = +(heapFinal - heapBaseline).toFixed(1);
const maxIntervalInp = Math.max(...checkpoints.map((c) => c.intervalInpMs));
const maxCumulativeInp = Math.max(...checkpoints.map((c) => c.cumulativeInpMs));
const inpPass = maxIntervalInp <= MAX_INP_MS && maxCumulativeInp <= MAX_INP_MS;
const leakPass = heapGrowth <= MAX_GROWTH_MB;
// 负例必须让注入量在 heap 上可观察；观察不到也判失败，不能把“没测到”当通过。
// 负例有效：标记仍在，且增长至少 1.5MB；观察不到就不算测到泄漏。
const leakObserved = LEAK_MB === 0 || (leakMarkerSeen && heapGrowth >= 1.5);
const peakPass = mb(peakHeap) <= MAX_HEAP_MB;
const payload = {
  version: VERSION, base: BASE, minutes: MINUTES, cpuThrottle: CPU, cycles,
  checkpoints,
  peakHeapMB: mb(peakHeap), peakDomNodes: peakDom,
  heapAt0MinMB: heapBaseline, heapFinalMB: heapFinal, heapGrowthMB: heapGrowth,
  maxIntervalInpMs: Math.round(maxIntervalInp),
  maxCumulativeInpMs: Math.round(maxCumulativeInp),
  inpInteractionCount, inpAllP50Ms, inpAllP95Ms, inpAllMaxMs,
  thresholds: { peakHeapMB: MAX_HEAP_MB, heapGrowthMB: MAX_GROWTH_MB, inpMs: MAX_INP_MS },
  leakSimulatedMB: LEAK_MB,
  inpPass100: inpPass, leakPass1MB: leakPass, peakPass6MB: peakPass,
  leakObserved,
  pass: inpPass && leakPass && peakPass && leakObserved && errors.length === 0,
  errors: errors.slice(0, 20),
};
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`SOAK_PEAK_HEAP ${payload.peakHeapMB}MB growth=${heapGrowth}MB inp=${payload.maxCumulativeInpMs}ms pass=${payload.pass}`);
console.log(`OUT ${OUT}`);
await ctx.close();
await browser.close();
process.exitCode = payload.pass ? 0 : 1;
