/* v3.4.84 首屏请求计数（禁 SW，只数关键路径）。
   本地：PLAYWRIGHT_BROWSERS_PATH=... node qa-results/first-screen-count.mjs
   线上：BASE_URL=https://.../ PLAYWRIGHT_BROWSERS_PATH=... node qa-results/first-screen-count.mjs
   输出：总请求数、HTML/JS/CSS/字体拆分、内联 CSS 与外链 CSS 数量。 */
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
const EXTERNAL = (process.env.BASE_URL || "").replace(/\/?$/, "/");
let server = null;
let target = EXTERNAL;
if (!EXTERNAL) {
  server = createServer(async (req, res) => {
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
  const port = 41821;
  await new Promise((resolve) => server.listen(port, resolve));
  target = `http://127.0.0.1:${port}/`;
}

const directEnv = { ...process.env };
for (const key of ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "all_proxy"]) delete directEnv[key];
const browser = await chromium.launch({
  env: directEnv,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--no-proxy-server", "--proxy-server=direct://", "--proxy-bypass-list=*"],
});
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const requests = [];
page.on("request", (req) => requests.push({ url: req.url(), type: req.resourceType() }));

try {
  await page.goto(target, { waitUntil: "load", timeout: 90_000 });
  await page.waitForSelector("#boot-screen.is-done", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const key = requests.filter((r) => !r.url.includes("/sw.js"));
  const scripts = key.filter((r) => r.type === "script");
  const styles = key.filter((r) => r.type === "stylesheet");
  const docs = key.filter((r) => r.type === "document");
  const fonts = key.filter((r) => r.type === "font");
  const other = key.filter((r) => !["script", "stylesheet", "document", "font"].includes(r.type));
  const report = {
    base: target,
    total: key.length,
    criticalWithoutFont: docs.length + scripts.length + styles.length,
    document: docs.map((r) => r.url),
    scripts: scripts.map((r) => r.url),
    stylesheets: styles.map((r) => r.url),
    fonts: fonts.map((r) => r.url),
    other: other.map((r) => `${r.type} ${r.url}`),
    inlineCss: await page.locator("style#app-css").count(),
    externalCss: await page.locator('link[rel="stylesheet"]').count(),
  };
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    server.closeAllConnections?.();
  }
}
