/* v3.5.9 10 分钟长稳：每 30 秒采样 + 自动门禁。
   只测不改。采样项：JSHeapUsedSize、detached 节点、active IntersectionObserver、持久 listener。
   once 监听单独计数，不进入 live，避免 { once:true } 自动注销造成假增长。
   门禁：listener 每周期 =0、active observer =0、heap 稳态 <0.1MB/min、detached 稳态 <1 节点/min。
   任一条失败：打印失败项并 exit 1；通过：打印四项实测值并 exit 0。
   运行：GAYME_BASE=http://127.0.0.1:8098/ SOAK_MINUTES=10 SOAK_INTERVAL_SEC=30 OUT=... node tools/soak_10m.mjs
   本地静态服务没有账号后端时，加 SOAK_SKIP_HEALTH=1，避免 /api/health 404 噪声。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { evaluateSoakGate, formatSoakGate } from "./soak_gate.mjs";

const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8098/";
const MINUTES = Number(process.env.SOAK_MINUTES || 10);
const INTERVAL_SEC = Number(process.env.SOAK_INTERVAL_SEC || 30);
const CPU = Number(process.env.SOAK_CPU || 4);
const OUT = process.env.OUT || "qa-results/soak-10m.json";
const SKIP_HEALTH = process.env.SOAK_SKIP_HEALTH === "1";
const CHROMIUM = process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));

// 页面脚本前注入：持久 listener 账本、IntersectionObserver 账本、DOM 计数。
const INIT = () => {
  const targetIds = new WeakMap();
  const listenerIds = new WeakMap();
  let tid = 0;
  let lid = 0;
  const idOf = (o) => {
    if (o === null || o === undefined) return "null";
    if (typeof o !== "object" && typeof o !== "function") return String(o);
    let id = targetIds.get(o);
    if (!id) { id = ++tid; targetIds.set(o, id); }
    return id;
  };
  const listenerId = (o) => {
    if (o === null || o === undefined) return "null";
    if (typeof o !== "object" && typeof o !== "function") return String(o);
    let id = listenerIds.get(o);
    if (!id) { id = ++lid; listenerIds.set(o, id); }
    return id;
  };
  const describeTarget = (t) => {
    if (t === window) return "window";
    if (t === document) return "document";
    if (t instanceof Element) {
      const id = t.id ? `#${t.id}` : "";
      const cls = Array.from(t.classList || []).slice(0, 2).map((c) => `.${c}`).join("");
      return `${t.tagName.toLowerCase()}${id}${cls}`;
    }
    return (t && t.constructor && t.constructor.name) || "other";
  };
  const layerOf = (t) => {
    if (t === window) return "window";
    if (t === document) return "document";
    if (t instanceof Element) {
      if (t.closest("#title-screen")) return "title";
      if (t.closest("#overlay")) return "overlay";
      if (t.closest("#game")) return "game";
      return "body";
    }
    return "other";
  };
  const siteOf = () => {
    const lines = String((new Error()).stack || "").split("\n").slice(2);
    for (const line of lines) {
      if (/leakListener|addEventListener|removeEventListener/.test(line)) continue;
      return line.trim().replace(/^at\s+/, "").slice(0, 260);
    }
    return "";
  };

  // live 只记非 once 的持久监听；once 由平台自动注销，不进入账本。
  const live = new Map();
  let onceAdded = 0;
  const events = [];
  const origAdd = EventTarget.prototype.addEventListener;
  const origRemove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    try {
      const capture = typeof options === "boolean" ? options : Boolean(options && options.capture);
      const once = Boolean(options && typeof options === "object" && options.once);
      if (once) {
        onceAdded += 1;
      } else {
        const key = `${idOf(this)}|${String(type)}|${listenerId(listener)}|${capture ? 1 : 0}`;
        if (!live.has(key)) {
          const rec = {
            key,
            type: String(type),
            target: describeTarget(this),
            layer: layerOf(this),
            site: siteOf(),
            listenerName: typeof listener === "function" ? (listener.name || "(anonymous)") : "object",
            t: Math.round(performance.now()),
            /* v3.5.441：记一份弱引用，采样时才能分辨「真泄漏」与「探针虚高」。
               背景：CG 图鉴的「加载更多」按钮、图鉴定位条、CG 卡片都是每次渲染新建的元素，
               在上面 addEventListener 后元素随下一次 innerHTML 重建一起被回收 —— 监听也跟着消失，
               但本账本只按 key 记字符串描述、从不跟踪 GC，于是每打开一次 CG 面板就 +2，
               10 分钟 soak 判成「每周期 +1.96 泄漏」，而 detached 稳态其实是 -0.01（元素早被回收）。
               只有挂在**仍连接在文档上**的元素/window/document 上的监听才是真泄漏，
               所以这里对 Node/EventTarget 目标留 WeakRef，采样时按 isConnected 过滤。 */
            elRef: (this && typeof this === "object" && typeof this.isConnected === "boolean") ? new WeakRef(this) : null,
          };
          live.set(key, rec);
          events.push({ op: "add", ...rec });
        }
      }
    } catch {}
    return origAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    try {
      const capture = typeof options === "boolean" ? options : Boolean(options && options.capture);
      const key = `${idOf(this)}|${String(type)}|${listenerId(listener)}|${capture ? 1 : 0}`;
      const rec = live.get(key);
      if (rec) {
        live.delete(key);
        events.push({ op: "remove", key, type: String(type), target: rec.target, layer: rec.layer, site: rec.site, t: Math.round(performance.now()) });
      }
    } catch {}
    return origRemove.call(this, type, listener, options);
  };

  // IntersectionObserver 账本：记录谁 observe 了哪些目标、是否 disconnect。
  const NativeIO = window.IntersectionObserver;
  if (NativeIO) {
    window.__leakIO = [];
    window.IntersectionObserver = class extends NativeIO {
      constructor(cb, opts) {
        super(cb, opts);
        this.__leakRec = { t: Math.round(performance.now()), disconnected: false, observed: [] };
        window.__leakIO.push(this.__leakRec);
      }
      observe(target) {
        try { this.__leakRec.observed.push(target); } catch {}
        return super.observe(target);
      }
      unobserve(target) {
        try { this.__leakRec.observed = this.__leakRec.observed.filter((x) => x !== target); } catch {}
        return super.unobserve(target);
      }
      disconnect() {
        this.__leakRec.disconnected = true;
        // 关键：清掉目标强引用，否则 __leakIO 会替诊断器把已断连的 CG 卡片一直拖住，
        // 10 分钟 soak 会造出假的 detached 斜率。
        this.__leakRec.observed = [];
        return super.disconnect();
      }
    };
    window.__leakIOSnapshot = () => window.__leakIO.map((rec) => ({
      disconnected: rec.disconnected,
      count: rec.observed.length,
      targets: rec.observed.map((t) => {
        let connected = false;
        try { connected = !!t.isConnected; } catch {}
        return { tag: t.tagName || "", id: t.id || "", connected };
      }),
    }));
  }

  /* v3.5.441：count = 账本里的全部条目（含目标已被 GC 的）；
     connectedCount = 目标仍连接在文档上的条目 —— 这才是「真泄漏」口径。
     window/document 上的监听不会被 GC，一律算 connected。 */
  window.__leakListenerSnapshot = () => {
    const items = Array.from(live.values());
    let connectedCount = 0;
    const itemsWithState = items.map((rec) => {
      const connected = rec.elRef ? Boolean(rec.elRef.deref()?.isConnected) : true;
      if (connected) connectedCount += 1;
      const { elRef, ...rest } = rec;
      return { ...rest, connected };
    });
    return { count: live.size, connectedCount, items: itemsWithState };
  };
  window.__leakOnceStats = () => ({ added: onceAdded });
  window.__leakListenerEvents = () => events;
  window.__leakDom = () => {
    const q = (s) => document.querySelectorAll(s).length;
    let attachedAll = 0;
    try {
      const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
      while (w.nextNode()) attachedAll += 1;
    } catch {}
    return {
      all: q("*"),
      attachedAll,
      title: q("#title-screen *"),
      overlay: q("#overlay *"),
      game: q("#game *"),
    };
  };
};

const browser = await chromium.launch({
  headless: true,
  /* v3.5.441：原来只认 GAYME_CHROMIUM/CHROMIUM 常量，未设时退回 Playwright 自己锁的 revision，
     这台机器装的是 chromium-1169 → 一跑就 "Executable not found"，10 分钟 soak 长期跑不起来。 */
  ...chromiumLaunchOptions(),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(INIT);
page.on("dialog", (d) => d.accept().catch(() => {}));
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
await cdp.send("Memory.enable").catch(() => {});
await cdp.send("HeapProfiler.enable");
await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });

await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(1500);
const version = await page.evaluate(() => document.querySelector('meta[name="gayme-version"]')?.content || "").catch(() => "");

async function click(selector, settle = 250) {
  const loc = page.locator(selector).first();
  if (!(await loc.count())) return false;
  if (!(await loc.isVisible().catch(() => false))) return false;
  await loc.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(settle);
  return true;
}
async function closeOverlay() { await click(".overlay-close", 200); }
async function toTitle() {
  const visible = await page.locator("#title-screen").isVisible().catch(() => false);
  if (!visible) await click('#top-bar button[data-menu="title"]', 500);
}
let cycles = 0;
async function cycle() {
  await toTitle();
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

const mb = (n) => Math.round((n / 1024 / 1024) * 100) / 100;
const samples = [];
async function sample(sec) {
  // 先强制 GC，量的是存活对象；否则未回收垃圾会把斜率放大。
  await cdp.send("HeapProfiler.collectGarbage").catch(() => {});
  await page.waitForTimeout(100);
  // 同时探测一次健康接口，兼顾 Instabox 长窗口保活；本地无后端时可跳过。
  const health = SKIP_HEALTH ? 0 : await page.evaluate(async () => {
    try {
      const r = await fetch(`/api/health?soak=${Date.now()}`, { cache: "no-store" });
      return r.status;
    } catch { return 0; }
  }).catch(() => 0);
  const perf = await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] }));
  const vm = Object.fromEntries((perf.metrics || []).map((m) => [m.name, m.value]));
  const dom = await page.evaluate(() => window.__leakDom()).catch(() => ({ all: -1, attachedAll: -1 }));
  const listeners = await page.evaluate(() => window.__leakListenerSnapshot()).catch(() => ({ count: -1 }));
  const once = await page.evaluate(() => window.__leakOnceStats()).catch(() => ({ added: -1 }));
  const io = await page.evaluate(() => window.__leakIOSnapshot ? window.__leakIOSnapshot() : []).catch(() => []);
  const mem = await cdp.send("Memory.getDOMCounters").catch(() => ({ nodes: -1 }));
  const detached = mem.nodes >= 0 && dom.attachedAll >= 0 ? mem.nodes - dom.attachedAll : -1;
  const activeIO = io.filter((x) => !x.disconnected);
  const activeDetachedIO = activeIO.filter((x) => x.targets.some((t) => !t.connected));
  const row = {
    sec,
    at: new Date().toISOString(),
    heapMB: mb(vm.JSHeapUsedSize || 0),
    heapBytes: vm.JSHeapUsedSize || 0,
    domNodes: vm.Nodes || 0,
    detached,
    domAll: dom.all,
    persistentListeners: listeners.count,
    /* v3.5.441：只统计目标仍在文档上的监听（真泄漏口径），见 INIT 里 elRef 的注释 */
    connectedListeners: Number.isFinite(listeners.connectedCount) ? listeners.connectedCount : -1,
    onceAdded: once.added,
    activeObservers: activeIO.length,
    activeDetachedObservers: activeDetachedIO.length,
    cycles,
    health,
  };
  samples.push(row);
  console.log(`SOAK ${sec}s heap=${row.heapMB}MB det=${row.detached} obs=${row.activeObservers}/${row.activeDetachedObservers} live=${row.connectedListeners}/${row.persistentListeners} once=${row.onceAdded} cycles=${cycles} health=${health}`);
  return row;
}

function linearSlope(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den ? num / den : 0;
}

const started = Date.now();
const durationSec = MINUTES * 60;
await sample(0);
let nextSampleAt = INTERVAL_SEC;
while (Date.now() - started < durationSec * 1000) {
  await cycle().catch(() => {});
  const elapsed = (Date.now() - started) / 1000;
  while (elapsed >= nextSampleAt && nextSampleAt <= durationSec) {
    await sample(nextSampleAt);
    nextSampleAt += INTERVAL_SEC;
  }
}
if (samples[samples.length - 1].sec < durationSec) await sample(durationSec);

const xs = samples.map((s) => s.sec / 60);
const heapSlope = linearSlope(xs, samples.map((s) => s.heapMB));
const detSlope = linearSlope(xs, samples.map((s) => s.detached));
const jumps = [];
for (let i = 1; i < samples.length; i += 1) {
  const dh = Math.round((samples[i].heapMB - samples[i - 1].heapMB) * 100) / 100;
  const dd = samples[i].detached - samples[i - 1].detached;
  if (dh > 0.3 || dd > 20) {
    jumps.push({ from: samples[i - 1].sec, to: samples[i].sec, heapDeltaMB: dh, detachedDelta: dd });
  }
}

const summary = {
  base: BASE,
  version,
  minutes: MINUTES,
  intervalSec: INTERVAL_SEC,
  cpuThrottle: CPU,
  samples: samples.length,
  cycles,
  heap: {
    firstMB: samples[0].heapMB,
    lastMB: samples[samples.length - 1].heapMB,
    minMB: Math.min(...samples.map((s) => s.heapMB)),
    maxMB: Math.max(...samples.map((s) => s.heapMB)),
    slopeMBPerMin: Math.round(heapSlope * 1000) / 1000,
    endpointDeltaMB: Math.round((samples[samples.length - 1].heapMB - samples[0].heapMB) * 100) / 100,
  },
  detached: {
    first: samples[0].detached,
    last: samples[samples.length - 1].detached,
    min: Math.min(...samples.map((s) => s.detached)),
    max: Math.max(...samples.map((s) => s.detached)),
    slopeNodesPerMin: Math.round(detSlope * 100) / 100,
    endpointDelta: samples[samples.length - 1].detached - samples[0].detached,
  },
  observer: {
    maxActive: Math.max(...samples.map((s) => s.activeObservers)),
    maxActiveDetached: Math.max(...samples.map((s) => s.activeDetachedObservers)),
  },
  listeners: {
    first: samples[0].connectedListeners,
    last: samples[samples.length - 1].connectedListeners,
    max: Math.max(...samples.map((s) => s.connectedListeners)),
    delta: samples[samples.length - 1].connectedListeners - samples[0].connectedListeners,
    /* 账本全量（含目标已回收的条目），只做报告，不进门禁 */
    ledgerFirst: samples[0].persistentListeners,
    ledgerLast: samples[samples.length - 1].persistentListeners,
  },
  jumps,
  errors: [...pageErrors, ...consoleErrors].slice(0, 20),
  pageErrors: pageErrors.slice(0, 20),
  consoleErrors: consoleErrors.slice(0, 20),
};
// 去掉首轮预热后的稳态斜率；首轮包含模块初始化，会放大全程斜率。
const steady = samples.slice(1);
const steadyXs = steady.map((s) => s.sec / 60);
summary.steadyFromSec = steady.length ? steady[0].sec : 0;
summary.heap.steadySlopeMBPerMin = Math.round(linearSlope(steadyXs, steady.map((s) => s.heapMB)) * 1000) / 1000;
summary.detached.steadySlopeNodesPerMin = Math.round(linearSlope(steadyXs, steady.map((s) => s.detached)) * 100) / 100;
const gate = evaluateSoakGate({ version, base: BASE, cycles, samples });
await writeFile(OUT, JSON.stringify({ summary, samples, gate }, null, 2));
console.log(`SUMMARY heap=${summary.heap.slopeMBPerMin}MB/min det=${summary.detached.slopeNodesPerMin}nodes/min jumps=${jumps.length} listeners(connected) ${summary.listeners.first}->${summary.listeners.last} (ledger ${summary.listeners.ledgerFirst}->${summary.listeners.ledgerLast}) obsMax=${summary.observer.maxActive}`);
console.log(formatSoakGate(gate));
console.log(`OUT ${OUT}`);
await browser.close();
// console 的 404 可能是本地无 /api/health 的环境噪声；pageerror 才是脚本异常。
if (!gate.pass || pageErrors.length) process.exitCode = 1;
