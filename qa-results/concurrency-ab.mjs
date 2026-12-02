/* v3.4.84 并发 A/B：4 / 6 / 8 三种上限各 5 轮，测 13 个旧首屏资源的下载段。
   为什么仍然测 13 个旧资源：v3.4.83 的 9s 尖峰就发生在这批同源 h2 流上；
   v3.4.84 已把它们合并成 2 个包，但平台边缘是否仍有“并发流一多就拖尾”的限制，
   必须用同一组资源做对照，才能决定构建里的 maxParallel。
   运行：BASE_URL=... PLAYWRIGHT_BROWSERS_PATH=... node qa-results/concurrency-ab.mjs
   输出：qa-results/concurrency-3.4.84.json */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const OUT = new URL("./concurrency-3.4.84.json", import.meta.url);
const PATHS = [
  "css/style.css",
  "js/saves.js",
  "js/script.js",
  "js/lifecycle.js",
  "js/minigames.js",
  "js/game-help.js",
  "js/media-cache.js",
  "js/gamekit.js",
  "js/games/lazy-loader.js",
  "js/engine.js",
  "js/ui/panels.js",
  "js/account.js",
  "js/sw-register.js",
];
const LIMITS = [4, 6, 8];
const RUNS = 5;

const percentile = (values, p) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return +sorted[idx].toFixed(1);
};

const directEnv = { ...process.env };
for (const key of ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "all_proxy"]) delete directEnv[key];
const browser = await chromium.launch({
  env: directEnv,
  args: [
    "--no-sandbox", "--disable-dev-shm-usage", "--disable-background-timer-throttling",
    "--no-proxy-server", "--proxy-server=direct://", "--proxy-bypass-list=*",
  ],
});

async function pageRun(tag, limit) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  // 与 v3.4.83 冷启动同条件：4G 1.6Mbps/750kbps、RTT150、禁缓存。
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
    connectionType: "cellular4g",
  });
  const errors = [];
  let edgeIp = null;
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (res) => {
    if (!edgeIp && res.url() === BASE_URL) {
      edgeIp = res.headers()["x-ve-vortex-ip"] || res.headers()["x-forwarded-for"] || null;
    }
  });
  const started = Date.now();
  await page.goto(BASE_URL, { waitUntil: "load", timeout: 90_000 });
  await page.waitForSelector("#boot-screen.is-done", { timeout: 30_000 }).catch(() => {});
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    return n ? { duration: n.duration, ttfb: n.responseStart, domContentLoaded: n.domContentLoadedEventEnd } : null;
  });
  const result = await page.evaluate(async ({ paths, limit, tag }) => {
    const queue = paths.map((path, i) => ({ path, i }));
    const out = [];
    const t0 = performance.now();
    async function one(item) {
      const url = `${item.path}?ab=${tag}-${item.i}`;
      const s = performance.now();
      const res = await fetch(url, { cache: "no-store" });
      await res.arrayBuffer();
      return { path: item.path, status: res.status, ms: +(performance.now() - s).toFixed(1) };
    }
    async function worker() {
      while (queue.length) {
        const item = queue.shift();
        out.push(await one(item));
      }
    }
    await Promise.all(Array.from({ length: limit }, () => worker()));
    out.sort((a, b) => b.ms - a.ms);
    return {
      total: +(performance.now() - t0).toFixed(1),
      requests: out,
      slowest: out[0] || null,
      failed: out.filter((x) => x.status !== 200).length,
    };
  }, { paths: PATHS, limit, tag });
  await context.close();
  return { limit, tag, wallMs: Date.now() - started, nav, edgeIp, errors, ...result };
}

const all = [];
for (const limit of LIMITS) {
  for (let run = 1; run <= RUNS; run++) {
    const tag = `v3484-${limit}-${run}-${Date.now()}`;
    try {
      const r = await pageRun(tag, limit);
      all.push(r);
      console.log(`[ab] limit=${limit} run=${run} total=${r.total}ms slow=${r.slowest?.path} ${r.slowest?.ms}ms nav=${r.nav?.duration?.toFixed?.(0)}ms`);
    } catch (e) {
      all.push({ limit, tag, error: e.message });
      console.log(`[ab] limit=${limit} run=${run} ERROR ${e.message}`);
    }
  }
}

const groups = {};
for (const limit of LIMITS) {
  const rows = all.filter((r) => r.limit === limit && !r.error);
  const totals = rows.map((r) => r.total);
  const reqs = rows.flatMap((r) => r.requests.map((x) => x.ms));
  const navs = rows.map((r) => r.nav?.duration).filter((x) => Number.isFinite(x));
  groups[limit] = {
    runs: rows.length,
    totalP50: percentile(totals, 50),
    totalP95: percentile(totals, 95),
    totalMax: totals.length ? +Math.max(...totals).toFixed(1) : null,
    requestP50: percentile(reqs, 50),
    requestP95: percentile(reqs, 95),
    requestMax: reqs.length ? +Math.max(...reqs).toFixed(1) : null,
    navP50: percentile(navs, 50),
    navP95: percentile(navs, 95),
    slowest: rows.map((r) => r.slowest).filter(Boolean).sort((a, b) => b.ms - a.ms).slice(0, 5),
  };
}

let serialParallel = null;
const spike = [4, 6, 8].every((l) => (groups[l].requestMax || 0) > 9000 || (groups[l].totalMax || 0) > 9000);
if (spike) {
  console.log("[ab] 三种并发都出现 >9s 尖峰，补同 URL 串行 vs 并行 5 次对照");
  const round = async (mode) => {
    const context = await browser.newContext({ serviceWorkers: "block", ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: "load", timeout: 90_000 });
    const out = await page.evaluate(async ({ mode, round: rid }) => {
      const url = `js/script.js?probe=${mode}-${rid}-${Date.now()}`;
      const t0 = performance.now();
      const one = async () => {
        const s = performance.now();
        const r = await fetch(url, { cache: "no-store" });
        await r.arrayBuffer();
        return +(performance.now() - s).toFixed(1);
      };
      const list = [];
      if (mode === "serial") {
        for (let i = 0; i < 5; i++) list.push(await one());
      } else {
        list.push(...(await Promise.all(Array.from({ length: 5 }, one))));
      }
      return { mode, total: +(performance.now() - t0).toFixed(1), list, max: Math.max(...list) };
    }, { mode, round: Date.now() });
    await context.close();
    return out;
  };
  const rows = [];
  for (let i = 0; i < 3; i++) {
    rows.push(await round("serial"));
    rows.push(await round("parallel"));
  }
  serialParallel = rows;
  console.log("[ab] serial/parallel", JSON.stringify(rows));
}

const report = {
  version: "3.4.84",
  baseUrl: BASE_URL,
  ranAt: new Date().toISOString(),
  paths: PATHS,
  groups,
  spike,
  serialParallel,
  raw: all,
};
fs.writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log("\n=== 汇总 ===");
for (const l of LIMITS) console.log(l, groups[l]);
console.log("spike=", spike, "json=", OUT.pathname);
await browser.close();
