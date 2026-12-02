/* 首访冷启动 / 首屏分段测量（v3.4.90）
 *
 * 目的：把“单机 P95”变成可复现分布：每次记录 remoteIP、最慢资源、
 * age/x-cache、DNS/TCP/TLS/TTFB/下载，以及 app 内 performance mark
 * （dcl、首屏 JS 加载完、首图、可交互）。
 *
 * 运行：
 *   node tools/cold-connection.mjs --url <URL> --label vm-3489 --runs 5
 *   node tools/cold-connection.mjs --url <URL> --flow=story --label vm-story --runs 5
 *   node tools/cold-connection.mjs --url <URL> --flow=story --browser=firefox --throttle=none --label xb-firefox --runs 5
 *   node tools/cold-connection.mjs --url http://127.0.0.1:8123/ --allow-private \
 *     --label local20 --runs 20
 *
 * story 流程：点击“开始新游戏”后推进到首张 CG/立绘，单独记 story-first-image；
 * 标题页 first-image 仍为 null；找不到首图时本轮失败，不用假图凑数。
 *
 * 约束：
 * - 每次冷启动新开浏览器，清 HTTP 缓存、屏蔽 SW；固定 4G：1.6Mbps / 750kbps / RTT150；
 * - 默认拒绝私网 remoteIP；本地静态服务器需显式 `--allow-private`；
 * - 输出 qa-results/cold-connection-<VERSION>-<label>.json 与 worst-run SVG；
 * - 历史 JSON/SVG 保留 7 天，当前这一轮不清理；
 * - 浏览器：chromium / firefox / webkit；Chromium 默认 4G 节流，
 *   Firefox/WebKit 无 CDP 节流，跨浏览器对照显式传 --throttle=none；
 * - macOS 上 Playwright 自带的 Chromium 版本不匹配时，用
 *   CHROME_PATH="/path/to/Google Chrome for Testing" 指定浏览器可执行文件；
 *   Firefox/WebKit 可分别用 FIREFOX_PATH / WEBKIT_PATH 覆盖。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARGV = process.argv.slice(2);
function arg(name, fallback) {
  const at = ARGV.indexOf(name);
  if (at >= 0 && ARGV[at + 1]) return ARGV[at + 1];
  const eq = ARGV.find((v) => v.startsWith(name + "="));
  return eq ? eq.slice(name.length + 1) : fallback;
}
const BASE = arg("--url", process.env.BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/");
const VERSION = arg("--version", fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim());
const RUNS = Number(arg("--runs", process.env.RUNS || 5));
const RESULT_LABEL = arg("--label", process.env.RESULT_LABEL || "");
const ALLOW_PRIVATE = ARGV.includes("--allow-private");
const RETENTION_DAYS = Number(arg("--retention-days", 7));
const FLOW = arg("--flow", "title");
const BROWSER = arg("--browser", "chromium");
const THROTTLE = arg("--throttle", BROWSER === "chromium" ? "4g" : "none");
const CHROME_PATH = process.env.CHROME_PATH || "";
const FIREFOX_PATH = process.env.FIREFOX_PATH || "";
const WEBKIT_PATH = process.env.WEBKIT_PATH || "";
if (!["title", "story"].includes(FLOW)) {
  console.error(`未知 --flow=${FLOW}（只支持 title / story）`);
  process.exit(2);
}
if (!["chromium", "firefox", "webkit"].includes(BROWSER)) {
  console.error(`未知 --browser=${BROWSER}（只支持 chromium / firefox / webkit）`);
  process.exit(2);
}
if (!["4g", "none"].includes(THROTTLE)) {
  console.error(`未知 --throttle=${THROTTLE}（只支持 4g / none）`);
  process.exit(2);
}
if (THROTTLE === "4g" && BROWSER !== "chromium") {
  console.error("--throttle=4g 只有 Chromium 的 CDP 能实现；Firefox/WebKit 请显式用 --throttle=none");
  process.exit(2);
}
const DOWN = (1.6 * 1024 * 1024) / 8;
const UP = (750 * 1024) / 8;
const RTT = 150;
const PROXY_KEYS = ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "all_proxy"];

function directEnv() {
  const env = { ...process.env };
  for (const key of PROXY_KEYS) delete env[key];
  return env;
}
function isPrivateIp(ip) {
  return !!ip && /^(?:10\.|127\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
}
function median(values) {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
}
function percentile(values, p) {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo));
}

async function readMarks(page, names) {
  return page.evaluate((wanted) => {
    const out = {};
    for (const name of wanted) {
      const entry = performance.getEntriesByName("gayme:" + name)[0];
      out[name] = entry ? Math.round(entry.startTime * 10) / 10 : null;
    }
    return out;
  }, names).catch(() => ({}));
}

async function playToStoryFirstImage(page) {
  // v3.4.89：点新游戏 → 过教程 → 推进剧情 → 等首张立绘真正加载。
  // 最多 100 步/60s；找不到就抛错，绝不拿标题页或假图凑数。
  const deadline = Date.now() + 60000;
  for (let step = 0; step < 100 && Date.now() < deadline; step++) {
    const state = await page.evaluate(() => {
      const img = document.querySelector("#char-layer img");
      return {
        hasImage: !!img,
        ready: !!img && img.complete && img.naturalWidth > 0,
        marked: performance.getEntriesByName("gayme:story-first-image").length > 0,
        tutorial: !!document.querySelector(".tutorial-ok"),
        choices: !!document.querySelector("#choices:not(.hidden) button"),
        dialog: !!document.querySelector("#dialog-box:not(.hidden)"),
      };
    });
    if (state.ready && state.marked) return;
    if (state.hasImage) {
      // v3.4.89：首张立绘已挂到 DOM，哪怕还没下载完也不能继续点对话，
      // 否则会冲过首图场景，最后误判“没有首图”。
      await page.waitForTimeout(250);
      continue;
    }
    const action = await page.evaluate(() => {
      const tutorial = document.querySelector(".tutorial-ok");
      if (tutorial) { tutorial.click(); return "tutorial"; }
      const choices = document.querySelector("#choices");
      if (choices && !choices.classList.contains("hidden")) {
        const btn = choices.querySelector("button");
        if (btn) { btn.click(); return "choice"; }
      }
      const dialog = document.querySelector("#dialog-box");
      if (dialog && !dialog.classList.contains("hidden")) { dialog.click(); return "dialog"; }
      return "none";
    });
    await page.waitForTimeout(action === "none" ? 220 : 160);
  }
  throw new Error("STORY_FLOW_NO_IMAGE: 60s/100 步内没有首张 CG/立绘");
}

function storyP95(runs) {
  const values = runs.map((r) => r.story?.storyFirstImageMs ?? r.storyFirstImageMs)
    .filter((v) => Number.isFinite(v));
  if (!values.length) throw new Error("STORY_FLOW_NO_IMAGE");
  return { p50: percentile(values, 0.5), p95: percentile(values, 0.95), count: values.length };
}

async function runCold(i) {
  const types = { chromium, firefox, webkit };
  const launchOpts = { headless: true, env: directEnv() };
  if (BROWSER === "chromium") {
    launchOpts.executablePath = CHROME_PATH || undefined;
    launchOpts.args = [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-background-networking",
      "--no-proxy-server",
      "--proxy-server=direct://",
      "--proxy-bypass-list=*",
    ];
  } else if (BROWSER === "firefox") {
    launchOpts.executablePath = FIREFOX_PATH || undefined;
  } else {
    launchOpts.executablePath = WEBKIT_PATH || undefined;
  }
  const browser = await types[BROWSER].launch(launchOpts);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const pageErrors = [];
  const failedResources = [];
  page.on("pageerror", (err) => pageErrors.push(String(err).slice(0, 300)));
  page.on("requestfailed", (req) => {
    const failure = req.failure()?.errorText || "";
    failedResources.push({
      url: req.url(),
      method: req.method(),
      failure,
      // v3.4.90：切换 BGM 等主动取消不算失败资源，单独归类。
      cancelled: /cancelled|canceled|ERR_ABORTED/i.test(failure),
    });
  });

  let cdp = null;
  const responses = new Map();
  const headersByPath = new Map();
  if (BROWSER === "chromium") {
    cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    if (THROTTLE === "4g") {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: RTT,
        downloadThroughput: DOWN,
        uploadThroughput: UP,
        connectionType: "cellular4g",
      });
    }
    cdp.on("Network.responseReceived", (event) => {
      const url = new URL(event.response.url);
      if (url.origin === new URL(BASE).origin) responses.set(event.requestId, event.response);
      // v3.4.87：记录边缘缓存头，区分“边缘冷缓存”与“本地出口慢”
      const h = event.response.headers || {};
      headersByPath.set(url.pathname, {
        age: h.age ?? h.Age ?? "",
        xCache: h["x-cache"] ?? h["X-Cache"] ?? "",
        cfCache: h["cf-cache-status"] ?? h["CF-Cache-Status"] ?? "",
        via: h.via ?? h.Via ?? "",
      });
    });
  } else {
    // Firefox/WebKit 无 CDP：用 Playwright 的 response headers 补缓存头；remoteIP 可能为空。
    page.on("response", (resp) => {
      try {
        const url = new URL(resp.url());
        if (url.origin !== new URL(BASE).origin) return;
        const h = resp.headers();
        headersByPath.set(url.pathname, {
          age: h.age ?? "",
          xCache: h["x-cache"] ?? "",
          cfCache: h["cf-cache-status"] ?? "",
          via: h.via ?? "",
        });
      } catch (e) { /* 忽略个别响应头读取失败 */ }
    });
  }

  const startedAt = Date.now();
  let error = null;
  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => {
      const title = document.querySelector("#title-screen");
      const start = document.querySelector('[data-action="new"]');
      return !!window.__game
        && !!title
        && getComputedStyle(title).display !== "none"
        && !!start
        && start.getBoundingClientRect().width > 0;
    }, null, { timeout: 60000 });
  } catch (e) {
    error = String(e).slice(0, 300);
  }
  const interactiveMs = Date.now() - startedAt;

  // v3.4.88：app 内 performance mark（由 js/sw-register.js 与 js/engine.js 写入）。
  // 标题页 marks 必须在点“开始新游戏”前抓取，first-image 才能保持 null。
  const marks = await readMarks(page, ["dcl", "first-screen-js", "first-image", "interactive"]);

  // v3.4.89：story 流程——点新游戏，推进到首张 CG/立绘，单独记 story-first-image。
  let story = null;
  let storyError = null;
  if (FLOW === "story" && !error) {
    try {
      await page.click('[data-action="new"]');
      await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 15000 });
      await playToStoryFirstImage(page);
      const storyMarks = await readMarks(page, ["story-start", "story-first-image", "first-image"]);
      const startMark = storyMarks["story-start"];
      const imageMark = storyMarks["story-first-image"];
      story = {
        marks: storyMarks,
        firstImageSrc: await page.evaluate(() => document.querySelector("#char-layer img")?.src || null),
        storyFirstImageMs: Number.isFinite(startMark) && Number.isFinite(imageMark)
          ? Math.round((imageMark - startMark) * 10) / 10
          : null,
      };
      if (story.storyFirstImageMs === null) {
        throw new Error("STORY_FLOW_NO_IMAGE: story-first-image 未落 timeline");
      }
    } catch (e) {
      storyError = String(e).slice(0, 300);
      error = storyError;
      story = story || { marks: {}, storyFirstImageMs: null };
    }
  }

  const nav = await page.evaluate(() => {
    const e = performance.getEntriesByType("navigation")[0];
    if (!e) return null;
    return {
      duration: e.duration,
      dns: e.domainLookupEnd - e.domainLookupStart,
      connect: e.connectEnd - e.connectStart,
      tls: e.secureConnectionStart ? e.connectEnd - e.secureConnectionStart : 0,
      ttfb: e.responseStart - e.requestStart,
      download: e.responseEnd - e.responseStart,
      protocol: e.nextHopProtocol,
      transfer: e.transferSize,
      encoded: e.encodedBodySize,
    };
  }).catch(() => null);

  const rawResources = await page.evaluate(() => performance.getEntriesByType("resource")
    .filter((e) => /\.(js|css|webp|jpe?g|png|gif|svg|avif)$/i.test(new URL(e.name).pathname))
    .map((e) => ({
      path: new URL(e.name).pathname,
      start: e.startTime,
      duration: e.duration,
      queue: e.requestStart - e.startTime,
      ttfb: e.responseStart - e.requestStart,
      download: e.responseEnd - e.responseStart,
      protocol: e.nextHopProtocol,
      transfer: e.transferSize,
      encoded: e.encodedBodySize,
    }))).catch(() => []);
  const resources = rawResources.map((e) => ({ ...e, ...(headersByPath.get(e.path) || {}) }));

  const remoteIps = [...new Set([...responses.values()]
    .map((r) => r.remoteIPAddress)
    .filter(Boolean))];
  // v3.4.84：script.js 已并入 app.bundle.js；取最慢的 js/css 资源作为“最慢段”。
  const slowResource = [...resources].sort((a, b) => b.duration - a.duration)[0] || null;
  const connOwner = [...responses.values()].find((r) => new URL(r.url).pathname === "/") || null;
  const out = {
    run: i,
    interactiveMs,
    error,
    marks,
    story,
    storyError,
    pageErrors,
    failedResources,
    browser: BROWSER,
    throttle: THROTTLE,
    nav,
    remoteIps,
    proxyLeak: !ALLOW_PRIVATE && remoteIps.some(isPrivateIp),
    connectionOwner: connOwner ? {
      protocol: connOwner.protocol,
      reused: connOwner.connectionReused,
      connectionId: connOwner.connectionId,
      remote: connOwner.remoteIPAddress,
    } : null,
    script: slowResource,
    slowResource,
    requestCount: resources.length + 1, // + HTML
    resources,
    edgeCacheHeaders: [...headersByPath.values()].filter((h) => h.age || h.xCache || h.via).length,
  };
  await browser.close();
  return out;
}

async function warmCacheHitRate() {
  const types = { chromium, firefox, webkit };
  const launchOpts = { headless: true, env: directEnv() };
  if (BROWSER === "chromium") {
    launchOpts.executablePath = CHROME_PATH || undefined;
    launchOpts.args = ["--no-sandbox", "--disable-dev-shm-usage", "--no-proxy-server", "--proxy-server=direct://", "--proxy-bypass-list=*"];
  } else if (BROWSER === "firefox") {
    launchOpts.executablePath = FIREFOX_PATH || undefined;
  } else {
    launchOpts.executablePath = WEBKIT_PATH || undefined;
  }
  const browser = await types[BROWSER].launch(launchOpts);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  async function load() {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => {
      const title = document.querySelector("#title-screen");
      return !!window.__game && title && getComputedStyle(title).display !== "none";
    }, null, { timeout: 60000 });
    return page.evaluate(() => performance.getEntriesByType("resource")
      .filter((e) => /\.(js|css)$/.test(new URL(e.name).pathname))
      .map((e) => ({ path: new URL(e.name).pathname, transfer: e.transferSize })));
  }
  const first = await load();
  const second = await load();
  await browser.close();
  return {
    firstTotal: first.length,
    firstCached: first.filter((x) => x.transfer === 0).length,
    secondTotal: second.length,
    secondCached: second.filter((x) => x.transfer === 0).length,
  };
}

function waterfallSvg(run) {
  const width = 980;
  const left = 230;
  const rowH = 26;
  const top = 54;
  const rows = [
    { label: "HTML 首连接", start: 0, duration: run.nav ? run.nav.dns + (run.nav.connect - run.nav.tls) + run.nav.tls + run.nav.ttfb + run.nav.download : 0, color: "#7c6cff" },
    ...(run.slowResource ? [{ label: run.slowResource.path, start: run.slowResource.start, duration: run.slowResource.duration, color: "#ff6b9a" }] : []),
    ...run.resources.filter((r) => r.path !== run.slowResource?.path).map((r) => ({ label: r.path, start: r.start, duration: r.duration, color: "#42b6a2" })),
  ];
  const max = Math.max(1, ...rows.map((r) => r.start + r.duration));
  const scale = (width - left - 30) / max;
  const height = top + rows.length * rowH + 30;
  const bars = rows.map((r, idx) => {
    const x = left + r.start * scale;
    const w = Math.max(2, r.duration * scale);
    const y = top + idx * rowH;
    const label = r.label.length > 30 ? r.label.slice(0, 28) + "…" : r.label;
    return `<text x="${left - 8}" y="${y + 17}" text-anchor="end" font-size="12" fill="#ddd">${label}</text>`
      + `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="17" rx="3" fill="${r.color}"><title>${r.label} start=${Math.round(r.start)}ms duration=${Math.round(r.duration)}ms</title></rect>`
      + `<text x="${(x + w + 5).toFixed(1)}" y="${y + 13}" font-size="11" fill="#aaa">${Math.round(r.duration)}ms</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<rect width="100%" height="100%" fill="#14121f"/>`
    + `<text x="24" y="30" font-size="18" fill="#fff" font-family="sans-serif">首访冷启动瀑布 · run ${run.run} · 可交互 ${run.interactiveMs}ms</text>`
    + `<text x="24" y="46" font-size="11" fill="#999" font-family="sans-serif">4G 1.6Mbps / RTT150 / 禁缓存 / 禁 SW；remote=${run.remoteIps.join(",")}</text>`
    + `<line x1="${left}" y1="${top - 8}" x2="${left}" y2="${height - 18}" stroke="#444"/>`
    + bars
    + `</svg>`;
}

// 测试夹具：无首图时必须走同一失败分支（静态门禁调用，不启动浏览器）。
if (ARGV.includes("--story-selftest-empty")) {
  try {
    storyP95([{ storyFirstImageMs: null }]);
    console.error("STORY_FLOW_NO_IMAGE 未触发");
  } catch (e) {
    console.error(e.message || String(e));
  }
  process.exit(1);
}

const runs = [];
for (let i = 1; i <= RUNS; i++) {
  const run = await runCold(i);
  runs.push(run);
  console.log(`COLD ${i}/${RUNS} ${run.interactiveMs}ms remote=${run.remoteIps.join(",") || "?"}${run.proxyLeak ? " PROXY_LEAK" : ""}${run.error ? " ERROR " + run.error : ""}`);
}
const valid = runs.filter((r) => !r.error && !r.proxyLeak);
const interactive = valid.map((r) => r.interactiveMs);
let storyStats = null;
let storyError = null;
if (FLOW === "story") {
  try {
    storyStats = storyP95(valid);
  } catch (e) {
    storyError = String(e).message || String(e);
  }
}
const result = {
  generatedAt: new Date().toISOString(),
  version: VERSION,
  base: BASE,
  flow: FLOW,
  browser: BROWSER,
  throttle: THROTTLE,
  conditions: {
    runs: RUNS,
    browser: BROWSER,
    throttle: THROTTLE,
    downMbps: THROTTLE === "4g" ? 1.6 : null,
    upKbps: THROTTLE === "4g" ? 750 : null,
    rttMs: THROTTLE === "4g" ? RTT : null,
    cacheDisabled: BROWSER === "chromium",
    serviceWorkers: "blocked",
    direct: true,
  },
  target: { p50Ms: 4500, p95Ms: 5200 },
  p50Ms: percentile(interactive, 0.5),
  p95Ms: percentile(interactive, 0.95),
  markP50Ms: Object.fromEntries(["dcl", "first-screen-js", "first-image", "interactive"].map((name) => [name, percentile(valid.map((r) => r.marks?.[name]).filter((v) => Number.isFinite(v)), 0.5)])),
  markP95Ms: Object.fromEntries(["dcl", "first-screen-js", "first-image", "interactive"].map((name) => [name, percentile(valid.map((r) => r.marks?.[name]).filter((v) => Number.isFinite(v)), 0.95)])),
  storyP50Ms: storyStats?.p50 ?? null,
  storyP95Ms: storyStats?.p95 ?? null,
  storyCount: storyStats?.count ?? 0,
  storyError,
  htmlTtfbMedianMs: median(valid.map((r) => r.nav?.ttfb).filter((v) => Number.isFinite(v))),
  scriptTtfbMedianMs: median(valid.map((r) => r.script?.ttfb).filter((v) => Number.isFinite(v))),
  scriptDownloadMedianMs: median(valid.map((r) => r.script?.download).filter((v) => Number.isFinite(v))),
  proxyLeak: runs.some((r) => r.proxyLeak),
  pageErrors: runs.flatMap((r) => r.pageErrors || []),
  failedResources: runs.flatMap((r) => (r.failedResources || []).filter((x) => !x.cancelled)),
  cancelledResources: runs.flatMap((r) => (r.failedResources || []).filter((x) => x.cancelled)),
  cache: null,
  runs,
};
const storyPassed = FLOW !== "story" || (result.storyP95Ms !== null && !result.storyError);
result.passed = result.p50Ms !== null && result.p95Ms !== null
  && result.p50Ms <= result.target.p50Ms
  && result.p95Ms <= result.target.p95Ms
  && !result.proxyLeak
  && storyPassed;

// 热缓存命中率单独跑；冷启动按定义是 0/13，热载必须 13/13 才说明 immutable 生效。
// v3.4.90：热缓存命中率只在 Chromium + 4G 基线跑；跨浏览器对照不混入额外浏览器。
result.cache = BROWSER === "chromium" && THROTTLE === "4g" ? await warmCacheHitRate() : null;

function cleanupOld(dir) {
  const cutoff = Date.now() - RETENTION_DAYS * 86400 * 1000;
  let removed = 0;
  for (const name of fs.readdirSync(dir)) {
    if (!/^cold-(connection|waterfall)-/.test(name)) continue;
    const full = path.join(dir, name);
    try {
      if (fs.statSync(full).mtimeMs < cutoff) { fs.unlinkSync(full); removed += 1; }
    } catch {}
  }
  return removed;
}
const suffix = RESULT_LABEL ? `-${RESULT_LABEL.replace(/[^\w.-]+/g, "_")}` : "";
const outputPath = path.join(ROOT, "qa-results", `cold-connection-${VERSION}${suffix}.json`);
fs.writeFileSync(outputPath, JSON.stringify(result, null, 2) + "\n");
const worst = valid.reduce((a, b) => (a && a.interactiveMs >= b.interactiveMs ? a : b), null);
if (worst) {
  fs.writeFileSync(path.join(ROOT, "qa-results", `cold-waterfall-${VERSION}${suffix}.svg`), waterfallSvg(worst));
}
const removed = cleanupOld(path.join(ROOT, "qa-results"));
console.log("SUMMARY " + JSON.stringify({
  p50Ms: result.p50Ms,
  p95Ms: result.p95Ms,
  browser: result.browser,
  throttle: result.throttle,
  flow: result.flow,
  storyP50Ms: result.storyP50Ms,
  storyP95Ms: result.storyP95Ms,
  storyError: result.storyError,
  markP50Ms: result.markP50Ms,
  markP95Ms: result.markP95Ms,
  retentionDays: RETENTION_DAYS,
  removedOld: removed,
  htmlTtfbMedianMs: result.htmlTtfbMedianMs,
  scriptTtfbMedianMs: result.scriptTtfbMedianMs,
  scriptDownloadMedianMs: result.scriptDownloadMedianMs,
  cache: result.cache,
  pageErrors: result.pageErrors.length,
  failedResources: result.failedResources.length,
  cancelledResources: result.cancelledResources.length,
  proxyLeak: result.proxyLeak,
  passed: result.passed,
}));
process.exit(result.passed ? 0 : 1);
