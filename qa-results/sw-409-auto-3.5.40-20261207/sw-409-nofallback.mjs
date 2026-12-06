// v3.5.40：验证 409 分支在 fallback HEAD 不可达时仍回退 503 冷却页。
// 测试时仅在本进程内把 sw.js 的 COOLDOWN_PAGE 指向本地 404 路径，不改仓库源文件。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const OUT = "/home/user/gayme-v3470/qa-results/sw-409-auto-3.5.40-20261207";
const CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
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

const INDEX = (await readFile(join(ROOT, "index.html"), "utf8"))
  .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/pixian5\/gayme@[^/]+\//g, "")
  .replace(/\s+integrity="[^"]*"/g, "")
  .replace(/\s+crossorigin(?:="[^"]*")?/g, "");
const SW_TEMPLATE = await readFile(join(ROOT, "sw.js"), "utf8");
const PLATFORM_BODY = JSON.stringify({
  error: { code: "machine_cooldown", message: "machine is cooling down", retryAfterSeconds: 7200 },
});

let phase = "ok";
let base = "";
let cooldownPage = "";
await mkdir(OUT, { recursive: true });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const navigation = (req.headers.accept || "").includes("text/html") && !url.pathname.startsWith("/api/");

  if (url.pathname === "/sw.js") {
    const body = SW_TEMPLATE.replace(
      'const COOLDOWN_PAGE = "https://pixian5.github.io/gayme/fallback/";',
      `const COOLDOWN_PAGE = ${JSON.stringify(cooldownPage)};`,
    );
    res.writeHead(200, { "content-type": MIME[".js"], "cache-control": "no-cache" });
    res.end(body);
    return;
  }

  if (navigation && phase === "cooldown") {
    res.writeHead(409, {
      "content-type": "application/json; charset=utf-8",
      "retry-after": "7200",
      "cache-control": "no-store",
    });
    res.end(PLATFORM_BODY);
    return;
  }

  try {
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const body = pathname === "/index.html" ? INDEX : await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, { "content-type": MIME[extname(pathname)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("missing fallback (test)");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
base = `http://127.0.0.1:${server.address().port}`;
cooldownPage = `${base}/missing-fallback/`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const result = {
  base,
  cooldownPage,
  version: "3.5.40",
  online: {},
  cooldown409: { navResponses: [] },
  pageErrors: [],
  consoleErrors: [],
};

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  cdp.on("Network.requestWillBeSent", (event) => {
    if (event.type !== "Document" || !event.redirectResponse) return;
    const r = event.redirectResponse;
    result.cooldown409.navResponses.push({
      status: r.status,
      fromServiceWorker: !!r.fromServiceWorker,
      location: r.headers.location || r.headers.Location || null,
      nextUrl: event.request.url,
    });
  });
  cdp.on("Network.responseReceived", (event) => {
    if (event.type !== "Document") return;
    result.cooldown409.navResponses.push({
      status: event.response.status,
      fromServiceWorker: !!event.response.fromServiceWorker,
      url: event.response.url,
      resourceType: "Document",
    });
  });
  page.on("pageerror", (err) => result.pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") result.consoleErrors.push(msg.text());
  });

  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  let controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  if (!controlled) {
    await page.reload({ waitUntil: "networkidle", timeout: 30000 });
    controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  }
  result.online = { status: 200, title: await page.title(), controlled };
  if (!controlled) throw new Error("SW 未接管，无法测试 409 无 fallback 分支");

  phase = "cooldown";
  result.cooldown409.navResponses = [];
  const resp = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((err) => {
    result.cooldown409.gotoError = String(err);
    return null;
  });
  await page.waitForTimeout(1500);
  const text = (await page.locator("body").innerText()).replace(/\n+/g, " | ").trim();
  result.cooldown409 = {
    ...result.cooldown409,
    finalUrl: page.url(),
    finalStatus: resp?.status() ?? null,
    title: await page.title(),
    body: text.slice(0, 600),
    stayedOnMain: page.url().startsWith(base),
    is503Page: text.includes("稍后再会") || text.includes("服务暂时休息"),
    hasFallbackUrl: text.includes("pixian5.github.io"),
  };
  await page.screenshot({ path: `${OUT}/409-fallback-unavailable-503.png`, fullPage: true });

  const ok = controlled
    && result.cooldown409.finalStatus === 503
    && result.cooldown409.stayedOnMain
    && result.cooldown409.is503Page
    && !result.cooldown409.hasFallbackUrl;
  await writeFile(`${OUT}/result-nofallback.json`, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(result, null, 2));
  if (!ok) process.exitCode = 1;
  await context.close();
} finally {
  phase = "ok";
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
