// v3.5.40 fallback 镜像本地冒烟：按 /fallback/ 子路径提供，验证标题、版本、开局与第二句。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const MIRROR = join(ROOT, "dist/mirror-c");
const OUT = join(ROOT, "qa-results/fallback-3.5.40-20261207");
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

await mkdir(OUT, { recursive: true });
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (!url.pathname.startsWith("/fallback/")) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  const rel = decodeURIComponent(url.pathname.slice("/fallback/".length)) || "index.html";
  try {
    const body = await readFile(join(MIRROR, rel));
    res.writeHead(200, {
      "content-type": MIME[extname(rel)] || "application/octet-stream",
      "cache-control": "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/fallback/`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const result = { base, pageErrors: [], consoleErrors: [], failedRequests: [] };
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow" });
  const page = await context.newPage();
  page.on("pageerror", (err) => result.pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") result.consoleErrors.push(msg.text());
  });
  page.on("requestfailed", (req) => result.failedRequests.push({ url: req.url(), error: req.failure()?.errorText || "" }));

  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(() => document.body?.innerText.includes("开始新游戏"), { timeout: 20000 });
  result.title = await page.title();
  result.version = await page.locator('meta[name="gayme-version"]').getAttribute("content");
  result.versionText = (await page.locator("body").innerText()).match(/v\d+\.\d+\.\d+\s*·\s*Demo/)?.[0] || "";
  await page.screenshot({ path: join(OUT, "local-title.png"), fullPage: true });

  const start = page.getByText("开始新游戏", { exact: false }).first();
  const box = await start.boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else await start.click({ force: true });
  await page.waitForTimeout(600);
  const tutorial = page.locator("button.tutorial-ok").first();
  await tutorial.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  if (await tutorial.count()) {
    await tutorial.click({ force: true });
    await tutorial.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(() => document.body?.innerText.includes("四月"), { timeout: 20000 });
  result.started = true;

  for (let i = 0; i < 10; i += 1) {
    if ((await page.locator("body").innerText()).includes("我，沈屿")) { result.advanced = true; break; }
    await page.mouse.click(195, 620);
    await page.waitForTimeout(250);
    if ((await page.locator("body").innerText()).includes("我，沈屿")) { result.advanced = true; break; }
    await page.keyboard.press("Space");
    await page.waitForTimeout(250);
  }
  result.body = (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 500);
  await page.screenshot({ path: join(OUT, "local-play.png"), fullPage: true });
  await context.close();
  await writeFile(join(OUT, "smoke.json"), JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(result, null, 2));
  if (!result.started || !result.advanced || result.version !== "3.5.40") process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
