/* 首屏首包体积测量（v3.5.69）
 * 口径：导航到标题屏可交互，禁 SW、禁 HTTP 缓存，只统计首屏 4 个文本请求：
 *   index.html（含内联 critical CSS/JS） + main.bundle.js + title.bundle.js + style.min.css
 * 同一 URL 的 preload/script 按 pathname 去重；不统计 favicon/manifest/字体/图片。
 * 本地静态服务器分别按 gzip / br / identity 编码，读取 Resource Timing 的 transferSize
 * 与 encodedBodySize，避免把未压缩传输误当成线上体积。
 *
 * 运行：
 *   MODE=gzip node qa-results/first-packet-20261208/measure-first-packet.mjs
 *   MODE=br   node qa-results/first-packet-20261208/measure-first-packet.mjs
 *   MODE=identity node qa-results/first-packet-20261208/measure-first-packet.mjs
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createServer } from "node:http";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const OUT_DIR = path.dirname(new URL(import.meta.url).pathname);
const MODE = process.env.MODE || "gzip";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
};
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".webmanifest", ".svg"]);
const INITIAL_PATHS = new Set([
  "/index.html",
  "/js/main.bundle.js",
  "/js/title.bundle.js",
  "/css/style.min.css",
]);

function normalizePath(pathname) {
  return pathname === "/" ? "/index.html" : pathname;
}

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const pathname = normalizePath(decodeURIComponent(url.pathname));
    const file = path.join(ROOT, pathname);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end("not found"); return;
    }
    const ext = path.extname(file).toLowerCase();
    let body = fs.readFileSync(file);
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
      "Vary": "Accept-Encoding",
    };
    const accept = req.headers["accept-encoding"] || "";
    if (COMPRESSIBLE.has(ext) && MODE === "gzip" && /gzip/.test(accept)) {
      // 对齐线上 nginx：gzip_comp_level 5。
      body = zlib.gzipSync(body, { level: 5 });
      headers["Content-Encoding"] = "gzip";
    } else if (COMPRESSIBLE.has(ext) && MODE === "br" && /\bbr\b/.test(accept)) {
      body = zlib.brotliCompressSync(body, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
      });
      headers["Content-Encoding"] = "br";
    }
    headers["Content-Length"] = body.length;
    res.writeHead(200, headers);
    res.end(body);
  } catch (error) {
    res.writeHead(500); res.end(String(error));
  }
});
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const base = `http://127.0.0.1:${server.address().port}/`;

// 本机 Playwright 全局目录里可能只有旧 revision 的 full Chrome；
// 显式回退到可用路径，避免 headless shell revision 缺失导致测不到体积。
const LOCAL_CHROMIUM = process.env.GAYME_CHROMIUM || process.env.CHROME_PATH || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => p && fs.existsSync(p));
const browser = await chromium.launch({
  headless: true,
  ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  serviceWorkers: "block",
});
const page = await context.newPage();
const errors = [];
const observedRequests = [];
page.on("request", (req) => {
  observedRequests.push({ url: req.url(), type: req.resourceType() });
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
await page.addInitScript(() => {
  try { performance.setResourceTimingBufferSize(1000); } catch { /* 忽略 */ }
});
const cdp = await context.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

const startedAt = Date.now();
await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30_000 });
await page.waitForFunction(() => {
  const title = document.querySelector("#title-screen");
  const start = document.querySelector('[data-action="new"]');
  return !!window.__game
    && typeof window.__game.newGame === "function"
    && !!title
    && getComputedStyle(title).display !== "none"
    && !!start
    && start.getBoundingClientRect().width > 0;
}, null, { timeout: 30_000 });
const interactiveWallMs = Date.now() - startedAt;

// 等 4 个首屏文本资源都进入 Resource Timing，避免 CSS/title 仍在途时把 0 当体积。
await page.waitForFunction((paths) => {
  const got = new Set(performance.getEntriesByType("resource").map((e) => {
    try { return new URL(e.name).pathname; } catch { return ""; }
  }));
  return paths.every((p) => got.has(p));
}, [...INITIAL_PATHS], { timeout: 10_000 }).catch(() => {});
await page.waitForTimeout(300);

const result = await page.evaluate(([paths, observed]) => {
  const byPath = new Map();
  const addEntry = (e, forcedPath) => {
    let url;
    try { url = new URL(e.name); } catch { return; }
    if (url.origin !== location.origin) return;
    const pathname = forcedPath || (url.pathname === "/" ? "/index.html" : url.pathname);
    if (!paths.includes(pathname)) return;
    const old = byPath.get(pathname);
    // preload 与 script 会各生成一条 entry；保留真实走网络的那条。
    if (!old || (e.transferSize || 0) > (old.transferSize || 0)) {
      byPath.set(pathname, {
        path: pathname,
        transferSize: e.transferSize || 0,
        encodedBodySize: e.encodedBodySize || 0,
        decodedBodySize: e.decodedBodySize || 0,
        initiatorType: e.initiatorType,
        startTime: Math.round(e.startTime * 10) / 10,
        responseEnd: Math.round(e.responseEnd * 10) / 10,
      });
    }
  };
  // 导航文档的 HTML 在 navigation timing 里，不在 resource timing 里。
  const nav = performance.getEntriesByType("navigation")[0];
  if (nav) addEntry(nav, "/index.html");
  for (const e of performance.getEntriesByType("resource")) addEntry(e);
  const files = [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
  const interactiveMark = performance.getEntriesByName("gayme:interactive")[0]?.startTime ?? null;

  // 实际请求组成：把导航文档、4 个首屏文本请求以及 favicon/manifest 等一起列出。
  // 体积仍只统计 INITIAL_PATHS，避免把图标等静态资源混进“文本首包”。
  const allByPath = new Map();
  const addAll = (e, forcedPath, forcedType) => {
    let url;
    try { url = new URL(e.name); } catch { return; }
    if (url.origin !== location.origin) return;
    const pathname = forcedPath || (url.pathname === "/" ? "/index.html" : url.pathname);
    const old = allByPath.get(pathname);
    if (!old) {
      allByPath.set(pathname, {
        path: pathname,
        type: forcedType || e.initiatorType || "other",
        transferSize: e.transferSize || 0,
        startTime: Math.round(e.startTime * 10) / 10,
        inInitial: paths.includes(pathname),
        afterInteractive: interactiveMark == null ? null : e.startTime > interactiveMark,
      });
    } else {
      old.transferSize = Math.max(old.transferSize, e.transferSize || 0);
    }
  };
  const observedType = new Map();
  for (const r of observed) {
    try { observedType.set(new URL(r.url).pathname, r.type); } catch { /* 忽略 */ }
  }
  if (nav) addAll(nav, "/index.html", "document");
  for (const e of performance.getEntriesByType("resource")) {
    let pathname = "";
    try { pathname = new URL(e.name).pathname; } catch { /* 忽略 */ }
    addAll(e, undefined, observedType.get(pathname) || e.initiatorType);
  }
  const allRequests = [...allByPath.values()].sort((a, b) => a.startTime - b.startTime || a.path.localeCompare(b.path));

  return {
    files,
    allRequests,
    interactiveMark: interactiveMark == null ? null : Math.round(interactiveMark * 10) / 10,
    duringFirstScreenBytes: allRequests
      .filter((r) => r.afterInteractive === false)
      .reduce((n, r) => n + r.transferSize, 0),
    postInteractiveBytes: allRequests
      .filter((r) => r.afterInteractive === true)
      .reduce((n, r) => n + r.transferSize, 0),
    allRequestCount: allRequests.length,
    allTransferBytes: allRequests.reduce((n, r) => n + r.transferSize, 0),
    requestCount: files.length,
    transferBytes: files.reduce((n, f) => n + f.transferSize, 0),
    encodedBytes: files.reduce((n, f) => n + f.encodedBodySize, 0),
    decodedBytes: files.reduce((n, f) => n + f.decodedBodySize, 0),
  };
}, [[...INITIAL_PATHS], observedRequests]);

await browser.close();
await new Promise((resolve) => {
  server.closeAllConnections?.();
  server.close(() => resolve());
});

const summary = {
  generatedAt: new Date().toISOString(),
  mode: MODE,
  base,
  interactiveMs: result.interactiveMark ?? interactiveWallMs,
  interactiveWallMs,
  scope: "首屏 4 个文本请求：index.html（含内联 critical CSS/JS）+ main.bundle.js + title.bundle.js + style.min.css；禁 SW、禁 HTTP 缓存；preload/script 按 pathname 去重",
  ...result,
  transferKB: Math.round(result.transferBytes / 1024 * 10) / 10,
  encodedKB: Math.round(result.encodedBytes / 1024 * 10) / 10,
  decodedKB: Math.round(result.decodedBytes / 1024 * 10) / 10,
  errors,
};
fs.mkdirSync(path.join(OUT_DIR, "raw"), { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "raw", `${MODE}.json`), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary));
