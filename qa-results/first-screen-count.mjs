/* v3.4.84 首屏请求计数（本地静态服务，禁 SW，确保只数关键路径）。
   目的：验证 CSS 内联 + vendor/app 两包后，首屏关键请求从 13 降到 ≤5。
   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/first-screen-count.mjs */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".webp": "image/webp", ".ogg": "audio/ogg", ".webmanifest": "application/manifest+json",
};
const server = createServer(async (req, res) => {
  const p = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(p)));
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
const PORT = 41821;
await new Promise((resolve) => server.listen(PORT, resolve));

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const requests = [];
page.on("request", (req) => {
  requests.push({ url: req.url(), type: req.resourceType() });
});

try {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load", timeout: 60_000 });
  await page.waitForSelector("#boot-screen.is-done", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const key = requests.filter((r) => !r.url.includes("/sw.js"));
  const scripts = key.filter((r) => r.type === "script");
  const styles = key.filter((r) => r.type === "stylesheet");
  const docs = key.filter((r) => r.type === "document");
  const other = key.filter((r) => !["script", "stylesheet", "document"].includes(r.type));
  const report = {
    total: key.length,
    document: docs.map((r) => r.url),
    scripts: scripts.map((r) => r.url),
    stylesheets: styles.map((r) => r.url),
    other: other.map((r) => `${r.type} ${r.url}`),
    inlineCss: await page.locator("style#app-css").count(),
    externalCss: await page.locator('link[rel="stylesheet"]').count(),
  };
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  server.closeAllConnections?.();
}
