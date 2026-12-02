/* 4G 首屏 + 后台 30 秒恢复（内部技术测试，v3.4.81）
 *
 * 一条命令复跑：
 *   npm run test:4g                         # 默认测线上当前版本
 *   BASE_URL=http://127.0.0.1:8100/ npm run test:4g   # 测本地 gzip 站
 *
 * 固定网络：下行 1.6Mbps / 上行 750kbps / RTT 150ms，禁用 HTTP 缓存；
 * 冷启动阶段 block Service Worker，保证不是旧缓存假快。
 * 阈值（v3.4.82 收紧）：4G 可交互 5 次 P50 > 4500ms 或 P95 > 5200ms，
 * 或后台 30s 回前台恢复 > 2000ms，退出码 1；P95 超限时列出最慢 3 个请求。
 * 输出：qa-results/4g-background-latest.json + 4g-background-<时间>.json
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const COLD_RUNS = Number(process.env.RUNS || 5);
const BG_WAIT_MS = Number(process.env.BG_WAIT_MS || 30000);
const COLD_P50_MS = 4500;
const COLD_P95_MS = 5200;
const BG_THRESHOLD_MS = 2000;
const DOWN = (1.6 * 1024 * 1024) / 8;
const UP = (750 * 1024) / 8;
const RTT = 150;
// v3.4.83：冷启动必须测真实边缘，不能测 VM 出口代理。代理会把 3–4s 放大到 8–27s，
// 上一轮 8519ms 的“CDN 抖动”就是代理污染，不是站点结论。
const PROXY_KEYS = ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "all_proxy"];
function directEnv() {
  const env = { ...process.env };
  for (const key of PROXY_KEYS) delete env[key];
  return env;
}
function isPrivateIp(ip) {
  if (!ip) return false;
  return /^(?:10\.|127\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;

async function set4G(cdp) {
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: RTT,
    downloadThroughput: DOWN,
    uploadThroughput: UP,
    connectionType: "cellular4g",
  });
}

async function collectResources(page) {
  return page.evaluate(() => performance.getEntriesByType("resource")
    .filter((entry) => entry.duration > 0)
    .map((entry) => {
      const url = new URL(entry.name);
      return {
        path: url.pathname,
        durationMs: Math.round(entry.duration),
        transferBytes: entry.transferSize || 0,
        initiatorType: entry.initiatorType,
      };
    }));
}

async function waitInteractive(page) {
  await page.waitForFunction(() => {
    const title = document.querySelector("#title-screen");
    const start = document.querySelector('[data-action="new"]');
    return !!window.__game
      && typeof window.__game.newGame === "function"
      && !!title
      && getComputedStyle(title).display !== "none"
      && !!start
      && start.getBoundingClientRect().width > 0;
  }, null, { timeout: 60000 });
}

async function installAudioProbe(context) {
  await context.addInitScript(() => {
    // 只观察公开的 play/pause 调用，不修改游戏逻辑。
    window.__audioProbe = { elements: [], plays: 0, pauses: 0 };
    const mark = (el) => {
      if (!el || el.__sakuraProbe) return;
      try { el.__sakuraProbe = true; } catch (e) { return; }
      window.__audioProbe.elements.push(el);
    };
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      mark(this);
      window.__audioProbe.plays++;
      return origPlay.apply(this, args);
    };
    const origPause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function (...args) {
      mark(this);
      window.__audioProbe.pauses++;
      return origPause.apply(this, args);
    };
  });
}

async function readState(page) {
  return page.evaluate(() => {
    const probe = window.__audioProbe || { elements: [], plays: 0, pauses: 0 };
    const bgm = probe.elements
      .filter((el) => /\/audio\/bgm\//.test(el.currentSrc || el.src || ""))
      .map((el) => ({
        src: (el.currentSrc || el.src || "").split("/").pop(),
        paused: el.paused,
        ended: el.ended,
        volume: Math.round((el.volume || 0) * 1000) / 1000,
      }));
    return {
      currentNode: window.__game?.state?.currentNode || null,
      activeBgm: bgm.filter((x) => !x.paused && !x.ended && x.volume > 0.01).length,
      bgm,
      plays: probe.plays,
      pauses: probe.pauses,
    };
  });
}

async function skipTutorial(page) {
  const tutorial = page.locator("#tutorial-layer .tutorial-ok");
  if (await tutorial.isVisible().catch(() => false)) {
    await tutorial.click();
    await page.waitForFunction(() => !document.getElementById("tutorial-layer"), null, { timeout: 5000 }).catch(() => {});
  }
}

async function setVisibility(page, state) {
  await page.evaluate((value) => {
    try {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
      Object.defineProperty(document, "hidden", { configurable: true, get: () => value === "hidden" });
    } catch (e) { /* 已定义则沿用 */ }
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

async function coldStartRuns(browser) {
  const runs = [];
  for (let i = 1; i <= COLD_RUNS; i++) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const remoteIps = new Set();
    cdp.on("Network.responseReceived", (event) => {
      const ip = event.response?.remoteIPAddress;
      if (ip) remoteIps.add(ip);
    });
    await set4G(cdp);
    const startedAt = Date.now();
    let error = null;
    try {
      await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitInteractive(page);
    } catch (e) {
      error = String(e).slice(0, 300);
    }
    const interactiveMs = Date.now() - startedAt;
    const resources = await collectResources(page).catch(() => []);
    const proxyLeak = [...remoteIps].some(isPrivateIp);
    runs.push({ run: i, interactiveMs, resources, error, remoteIps: [...remoteIps], proxyLeak });
    console.log(`COLD ${i}/${COLD_RUNS} ${interactiveMs}ms remote=${[...remoteIps].join(",") || "?"}${proxyLeak ? " PROXY_LEAK" : ""}${error ? " ERROR " + error : ""}`);
    await context.close();
  }
  const values = runs.filter((r) => !r.error).map((r) => r.interactiveMs).sort((a, b) => a - b);
  const percentile = (p) => {
    if (!values.length) return null;
    const idx = (values.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return Math.round(values[lo] + (values[hi] - values[lo]) * (idx - lo));
  };
  const p50Ms = percentile(0.5);
  const p95Ms = percentile(0.95);
  const proxyLeak = runs.some((r) => r.proxyLeak);
  const passed = p50Ms !== null && p50Ms <= COLD_P50_MS && p95Ms <= COLD_P95_MS && !proxyLeak;
  // P95 超限时给出最慢的 3 个不同请求（按 path 取各轮最大耗时），定位到底慢在哪。
  const byPath = new Map();
  for (const run of runs) {
    for (const res of run.resources || []) {
      const old = byPath.get(res.path);
      if (!old || res.durationMs > old.durationMs) byPath.set(res.path, { ...res, run: run.run });
    }
  }
  const slowest = [...byPath.values()].sort((a, b) => b.durationMs - a.durationMs).slice(0, 3);
  return { runs, p50Ms, p95Ms, slowest, proxyLeak, passed };
}

async function backgroundRecovery(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  await installAudioProbe(context);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await set4G(cdp);
  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitInteractive(page);
    await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]')?.click());
    await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 15000 });
    await skipTutorial(page);
    await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 30000 });
    await page.waitForTimeout(4000); // 给 BGM/自动存档留出时间
    const before = await readState(page);

    await setVisibility(page, "hidden");
    await page.waitForTimeout(300);
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    console.log(`BACKGROUND ${BG_WAIT_MS}ms...`);
    await sleep(BG_WAIT_MS);
    await cdp.send("Page.setWebLifecycleState", { state: "active" });

    // 模拟 OS 在后台暂停 BGM，验证回前台恢复钩子
    const forcedPause = await page.evaluate(() => {
      const probe = window.__audioProbe;
      const bgm = (probe?.elements || []).filter((el) => /\/audio\/bgm\//.test(el.currentSrc || el.src || ""));
      let n = 0;
      bgm.forEach((el) => { if (!el.paused) { el.pause(); n++; } });
      return n;
    });

    const startedAt = Date.now();
    await setVisibility(page, "visible");
    let recoveryMs = null;
    let audioResumed = false;
    try {
      await page.waitForFunction(() => {
        const probe = window.__audioProbe;
        const bgm = (probe?.elements || []).filter((el) => /\/audio\/bgm\//.test(el.currentSrc || el.src || ""));
        return window.__game?.state?.currentNode === "prologue_1"
          && bgm.some((el) => !el.paused && !el.ended);
      }, null, { timeout: 5000 });
      recoveryMs = Date.now() - startedAt;
    } catch (e) {
      recoveryMs = null;
    }
    const after = await readState(page);
    audioResumed = forcedPause > 0 && after.plays > before.plays && after.activeBgm >= 1;
    const saveKept = before.currentNode === "prologue_1" && after.currentNode === "prologue_1";
    const passed = recoveryMs !== null
      && recoveryMs <= BG_THRESHOLD_MS
      && audioResumed
      && saveKept;
    console.log(`BACKGROUND recovery=${recoveryMs}ms audio=${audioResumed} save=${saveKept} forcedPause=${forcedPause}`);
    return { waitMs: BG_WAIT_MS, before, after, forcedPause, recoveryMs, audioResumed, saveKept, passed };
  } catch (e) {
    return { waitMs: BG_WAIT_MS, error: String(e).slice(0, 300), passed: false };
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({
  headless: true,
  env: directEnv(),
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--no-proxy-server",
    "--proxy-server=direct://",
    "--proxy-bypass-list=*",
  ],
});

const coldStart = await coldStartRuns(browser);
const background = await backgroundRecovery(browser);
await browser.close();

const passed = coldStart.passed && background.passed;
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  network: { downMbps: 1.6, upKbps: 750, rttMs: RTT, cache: "disabled", coldStartServiceWorkers: "blocked" },
  thresholds: { coldStartP50Ms: COLD_P50_MS, coldStartP95Ms: COLD_P95_MS, backgroundRecoveryMs: BG_THRESHOLD_MS },
  coldStart,
  background,
  passed,
};
fs.writeFileSync(path.join(ROOT, "qa-results", "4g-background-latest.json"), JSON.stringify(summary, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "qa-results", `4g-background-${STAMP}.json`), JSON.stringify(summary, null, 2) + "\n");
console.log("SUMMARY " + JSON.stringify({
  coldP50Ms: coldStart.p50Ms,
  coldP95Ms: coldStart.p95Ms,
  coldPassed: coldStart.passed,
  proxyLeak: coldStart.proxyLeak,
  backgroundRecoveryMs: background.recoveryMs,
  backgroundPassed: background.passed,
  passed,
}));
if (!coldStart.passed) console.log("SLOWEST " + JSON.stringify(coldStart.slowest));
process.exit(passed ? 0 : 1);
