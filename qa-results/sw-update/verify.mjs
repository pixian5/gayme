/* Service Worker 连续发布验收（内部技术测试）
 * 同一个 origin 下依次模拟 v3.4.80 -> v3.4.81 -> v3.4.82：
 *   1) 首装不能误报“有新版本”；
 *   2) 切换到新 sw.js 后，旧页面能检测到并出现「有新版本，刷新后生效」常驻条；
 *   3) 点刷新后页面到新版本，旧核心缓存被清掉；
 *   4) 再来一次发布，仍能检测，不能卡在上一版缓存。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... node qa-results/sw-update/verify.mjs
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import pw from "../../node_modules/playwright/index.js";

const { chromium } = pw;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const PORT = Number(process.env.SW_TEST_PORT || 8120);
const BASE = `http://127.0.0.1:${PORT}/`;
const VERSIONS = ["3.4.80", "3.4.81", "3.4.82"];
const OUT_DIR = path.join(ROOT, "qa-results", "sw-update");
fs.mkdirSync(OUT_DIR, { recursive: true });
const indexTemplate = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const swTemplate = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const regSource = fs.readFileSync(path.join(ROOT, "js/sw-register.js"), "utf8");
const staticRoots = [ROOT];
let current = null;
const release = (v) => ({
  v,
  index: indexTemplate.replaceAll("3.4.80", v),
  sw: swTemplate.replaceAll("3.4.80", v),
});

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".woff2": "font/woff2", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
};
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, BASE);
    const rel = decodeURIComponent(url.pathname);
    if (rel === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ ok: true, version: current.v }));
      return;
    }
    if (rel === "/" || rel === "/index.html") {
      res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
      res.end(current.index); return;
    }
    if (rel === "/sw.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store", "Service-Worker-Allowed": "/" });
      res.end(current.sw); return;
    }
    if (rel === "/js/sw-register.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store" });
      res.end(regSource); return;
    }
    let file = null;
    for (const root of staticRoots) {
      const candidate = path.join(root, rel);
      if (candidate.startsWith(root + path.sep) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) { file = candidate; break; }
    }
    if (!file) { res.writeHead(404); res.end("not found"); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(fs.readFileSync(file));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

current = release(VERSIONS[0]);
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const checks = [];
const add = (id, pass, detail) => { checks.push({ id, pass: Boolean(pass), detail }); console.log(`${pass ? "PASS" : "FAIL"} ${id} ${detail}`); };
const titleVersion = async () => (await page.locator(".title-version").innerText()).trim();
const waitController = async () => page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

await page.goto(BASE, { waitUntil: "load", timeout: 45000 });
await waitController();
add("initial-version", (await titleVersion()).includes(VERSIONS[0]), await titleVersion());
add("initial-no-banner", (await page.locator("#sw-update-banner").count()) === 0, "首装无更新提示");

const measurements = [];
for (let i = 1; i < VERSIONS.length; i++) {
  const target = VERSIONS[i];
  current = release(target);
  const started = Date.now();
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  });
  await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 20000 });
  const detectMs = Date.now() - started;
  await page.screenshot({ path: path.join(OUT_DIR, `banner-${target}.png`) });
  measurements.push({ from: VERSIONS[i - 1], to: target, detectMs });
  const bannerText = await page.locator("#sw-update-banner").innerText();
  add(`detect-${target}`, bannerText.includes("有新版本") && bannerText.includes("刷新"), `${detectMs}ms ${bannerText.replace(/\s+/g, " ")}`);

  await page.locator("#sw-update-banner button").click();
  await page.waitForLoadState("load");
  await page.waitForFunction((v) => document.querySelector(".title-version")?.textContent?.includes(v), target, { timeout: 20000 });
  add(`reload-${target}`, (await titleVersion()).includes(target), await titleVersion());
  const caches = await page.evaluate(async () => await caches.keys());
  add(`cache-${target}`, caches.includes(`sakura-v${target}`) && !caches.includes(`sakura-v${VERSIONS[i - 1]}`), caches.join(","));
  await waitController();
}

const failed = checks.filter((c) => !c.pass).length;
const summary = { base: BASE, versions: VERSIONS, measurements, checks, passed: checks.length - failed, total: checks.length, failed };
fs.writeFileSync(path.join(OUT_DIR, "latest.json"), JSON.stringify(summary, null, 2) + "\n");
console.log("SUMMARY " + JSON.stringify({ passed: summary.passed, total: summary.total, failed, measurements }));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
