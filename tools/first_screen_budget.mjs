// v3.4.97 首屏传输预算实测（Chromium / CDP，4G 节流，禁用 SW 与 HTTP 缓存）
// 口径：navigationStart..loadEventEnd；load 之后的 story/route 预取不计入首屏。
// 输出：qa-results/first-screen-<线上版本>.json
// 只读测量，不改任何首屏资源。
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8099/";
const OUT_DIR = join(process.cwd(), "qa-results");
await mkdir(OUT_DIR, { recursive: true });

// 本机 Playwright 包与预装浏览器 revision 不一致时允许显式指定；CI 不传走默认。
const CHROMIUM = process.env.GAYME_CHROMIUM || process.env.CHROME_PATH || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));
const browser = await chromium.launch({
  headless: true,
  ...(CHROMIUM ? { executablePath: CHROMIUM } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  serviceWorkers: "block",
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

// 4G：RTT 150ms，下行 1.6Mbps，上行 750kbps；冷缓存
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
  connectionType: "cellular4g",
});

const requests = new Map();
cdp.on("Network.requestWillBeSent", (event) => {
  requests.set(event.requestId, {
    requestId: event.requestId,
    url: event.request.url,
    method: event.request.method,
    resourceType: event.type,
    startTime: event.timestamp,
    status: null,
    mimeType: "",
    encodedDataLength: 0,
    fromDiskCache: false,
  });
});
cdp.on("Network.responseReceived", (event) => {
  const row = requests.get(event.requestId);
  if (!row) return;
  row.status = event.response.status;
  row.mimeType = event.response.mimeType;
  row.fromDiskCache = !!event.response.fromDiskCache;
  row.protocol = event.response.protocol;
});
cdp.on("Network.loadingFinished", (event) => {
  const row = requests.get(event.requestId);
  if (row) row.encodedDataLength = event.encodedDataLength;
});

const startedAt = Date.now();
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60_000 });
// v3.5.0：loadEventEnd 是首屏窗口的右边界；只等 domcontentloaded 会在 load 未完成时
// 得到 loadEventEnd=0，把所有资源误判成“load 后”，线上曾出现 0 资源/5706B 的假结果。
await page.waitForLoadState("load", { timeout: 45_000 }).catch(() => {});
await page.waitForFunction(() => !!window.__game, null, { timeout: 30_000 });
await page.waitForFunction(() => {
  const boot = document.getElementById("boot-screen");
  return !boot || boot.classList.contains("is-done");
}, null, { timeout: 20_000 });
await page.waitForSelector("#title-screen:not(.hidden)", { timeout: 20_000 });
// v3.4.96：字体不在首屏加载；document.fonts.ready 正常立即返回。等待上限只防字体 CSS 迟到。
await page.evaluate(() => Promise.race([
  document.fonts.ready,
  new Promise((resolve) => setTimeout(resolve, 12_000)),
]));
await page.waitForTimeout(800);

const perf = await page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const res = performance.getEntriesByType("resource").map((entry) => ({
    name: entry.name,
    initiatorType: entry.initiatorType,
    startTime: Math.round(entry.startTime * 10) / 10,
    duration: Math.round(entry.duration * 10) / 10,
    transferSize: entry.transferSize,
    encodedBodySize: entry.encodedBodySize,
    decodedBodySize: entry.decodedBodySize,
    responseStatus: entry.responseStatus,
  }));
  return {
    navigation: nav ? {
      name: nav.name,
      duration: Math.round(nav.duration * 10) / 10,
      transferSize: nav.transferSize,
      encodedBodySize: nav.encodedBodySize,
      decodedBodySize: nav.decodedBodySize,
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd * 10) / 10,
      loadEventEnd: Math.round(nav.loadEventEnd * 10) / 10,
    } : null,
    resources: res,
    fonts: [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, status: f.status })),
    marks: window.__gaymePerfMarks ? window.__gaymePerfMarks() : null,
    titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
    version: document.querySelector('meta[name="gayme-version"]')?.content || "",
  };
});

// CDP 侧 body 字节（encodedDataLength）作为交叉校验
const cdpRows = [...requests.values()]
  .filter((row) => row.url.startsWith(BASE) || row.url.includes("cdn.jsdelivr.net"))
  .map((row) => ({ ...row }));

// v3.5.0：首屏右边界改用 gayme:first-screen-js（main 执行完、标题页首帧可点）。
// 线上慢网络下 loadEventEnd 会等到 post/about 懒加载（4G 下 +40KB），把首屏从 3 请求
// 误算成 5 请求；post/about 在 first-screen-js 之后才发起，必须单列 after，不能混入首屏。
const firstScreenJsEnd = Number(perf.marks?.["first-screen-js"]) || 0;
const windowEnd = firstScreenJsEnd || perf.navigation?.loadEventEnd || 0;
const firstScreenResources = perf.resources.filter((row) => {
  return windowEnd > 0 && row.startTime <= windowEnd + 1;
});
const afterLoadResources = perf.resources.filter((row) => !firstScreenResources.includes(row));
const pageBytes = (perf.navigation?.transferSize || 0)
  + firstScreenResources.reduce((sum, row) => sum + (row.transferSize || 0), 0);
const bodyBytes = (perf.navigation?.encodedBodySize || 0)
  + firstScreenResources.reduce((sum, row) => sum + (row.encodedBodySize || 0), 0);

const result = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  conditions: {
    browser: "Chromium (Playwright)",
    serviceWorkers: "block",
    cache: "disabled",
    network: "4G / RTT 150ms / down 1.6Mbps / up 750kbps",
    viewport: "1280x800 @1x",
    elapsedMs: Date.now() - startedAt,
    firstScreenWindow: firstScreenJsEnd ? "navigationStart..gayme:first-screen-js" : "navigationStart..loadEventEnd",
  },
  summary: {
    requestCount: (perf.navigation ? 1 : 0) + firstScreenResources.length,
    pageTransferBytes: pageBytes,
    bodyEncodedBytes: bodyBytes,
    navigation: perf.navigation,
    resourceCount: firstScreenResources.length,
    afterLoadRequestCount: afterLoadResources.length,
    afterLoadTransferBytes: afterLoadResources.reduce((sum, row) => sum + (row.transferSize || 0), 0),
  },
  titleVisible: perf.titleVisible,
  metaVersion: perf.version,
  fonts: perf.fonts,
  resources: firstScreenResources,
  afterLoadResources,
  cdpRequests: cdpRows,
};

await writeFile(join(OUT_DIR, `first-screen-${perf.version || "unknown"}.json`), JSON.stringify(result, null, 2) + "\n", "utf8");
await browser.close();
console.log(JSON.stringify({
  summary: result.summary,
  titleVisible: result.titleVisible,
  afterLoadRequestCount: result.summary.afterLoadRequestCount,
  resources: result.resources.map((r) => ({
    name: r.name.replace(BASE, ""),
    type: r.initiatorType,
    transferSize: r.transferSize,
    encodedBodySize: r.encodedBodySize,
    decodedBodySize: r.decodedBodySize,
  })),
}, null, 2));
