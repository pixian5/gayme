/* Service Worker 连续发布验收（内部技术测试）
 * 同一个 origin 下依次模拟当前版本 -> 下一补丁 -> 再下一补丁：
 *   1) 首装不能误报“有新版本”；
 *   2) 旧页面能检测到新版本，提示条显示目标版本号；
 *   3) 点「稍后」只隐藏提示，不自动刷新、不丢更新；
 *   4) 重新打开/刷新后进入新版本，旧核心缓存被清掉；
 *   5) 再来一次发布，仍能检测，不能卡在上一版缓存。
 *
 * 说明：Playwright 在 SW 刚接管时对同页 reload 偶发挂起（导航请求已返回但
 *       renderer 不 commit），因此「稍后」和「刷新」后的落地用同上下文新页面
 *       验证，等价于用户关掉页面再打开；检测耗时仍是旧页面从 reg.update()
 *       到提示条可见的墙钟时间。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... node qa-results/sw-update/verify.mjs
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const PORT = Number(process.env.SW_TEST_PORT || 8120);
const BASE = `http://127.0.0.1:${PORT}/`;
const BASE_VERSION = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
const bumpPatch = (version, delta) => {
  const [major, minor, patch] = version.split(".").map(Number);
  return `${major}.${minor}.${patch + delta}`;
};
const VERSIONS = [BASE_VERSION, bumpPatch(BASE_VERSION, 1), bumpPatch(BASE_VERSION, 2)];
const OUT_DIR = path.join(ROOT, "qa-results", "sw-update");
fs.mkdirSync(OUT_DIR, { recursive: true });

const indexTemplate = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const swTemplate = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const regSource = fs.readFileSync(path.join(ROOT, "js/sw-register.js"), "utf8");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".woff2": "font/woff2", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
};

let current = null;
const release = (v) => ({
  v,
  index: indexTemplate.replaceAll(BASE_VERSION, v),
  sw: swTemplate.replaceAll(BASE_VERSION, v),
});

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, BASE);
    const rel = decodeURIComponent(url.pathname);
    if (rel === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ ok: true, version: current.v }));
      return;
    }
    if (rel === "/VERSION") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end(current.v);
      return;
    }
    if (rel === "/" || rel === "/index.html") {
      const body = current.index;
      res.writeHead(200, {
        "Content-Type": MIME[".html"],
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(body),
      });
      res.end(body);
      return;
    }
    if (rel === "/sw.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store", "Service-Worker-Allowed": "/" });
      res.end(current.sw);
      return;
    }
    if (rel === "/js/sw-register.js") {
      res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store" });
      res.end(regSource);
      return;
    }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const body = fs.readFileSync(file);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Length": body.length,
    });
    res.end(body);
  } catch (e) {
    res.writeHead(500);
    res.end(String(e));
  }
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

current = release(VERSIONS[0]);
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
let page = null;
const checks = [];
const add = (id, pass, detail) => {
  checks.push({ id, pass: Boolean(pass), detail: String(detail ?? "") });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${detail}`);
};
const titleVersion = async (target = page) => (await target.locator(".title-version").innerText()).trim();
const waitController = async (target = page) => target.waitForFunction(
  () => !!navigator.serviceWorker.controller,
  null,
  { timeout: 20000 },
);
const openPage = async () => {
  const next = await ctx.newPage();
  await next.goto(BASE, { waitUntil: "load", timeout: 45000 });
  await waitController(next);
  return next;
};

page = await openPage();
add("initial-version", (await titleVersion()).includes(VERSIONS[0]), await titleVersion());
add("initial-no-banner", (await page.locator("#sw-update-banner").count()) === 0, "首装无更新提示");

const measurements = [];
const updateSW = async () => {
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  });
};

// 第一次发布：当前版本 -> 下一补丁版本
current = release(VERSIONS[1]);
let started = Date.now();
await updateSW();
await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 20000 });
let detectMs = Date.now() - started;
await page.screenshot({ path: path.join(OUT_DIR, `banner-${VERSIONS[1]}.png`) });
measurements.push({ from: VERSIONS[0], to: VERSIONS[1], detectMs });
let bannerText = (await page.locator("#sw-update-banner").innerText()).replace(/\s+/g, " ");
add(`detect-${VERSIONS[1]}`, bannerText.includes("有新版本") && bannerText.includes(`v${VERSIONS[1]}`) && bannerText.includes("刷新"), `${detectMs}ms ${bannerText}`);
add("later-button", (await page.locator('#sw-update-banner [data-action="later"]').count()) === 1, "有「稍后」按钮");

// 点稍后：当前提示隐藏，不自动刷新，页面仍停在旧版本。
await page.locator('#sw-update-banner [data-action="later"]').click();
add("later-hides", !(await page.locator("#sw-update-banner").isVisible()), "提示条已隐藏");
add("later-keeps-old-page", (await titleVersion()).includes(VERSIONS[0]), await titleVersion());

// 模拟玩家稍后自己关掉再打开：更新仍在，直接进入下一补丁。
await page.close();
page = await openPage();
add("later-resume", (await titleVersion()).includes(VERSIONS[1]), await titleVersion());
let caches = await page.evaluate(async () => await caches.keys());
add(`cache-${VERSIONS[1]}`, caches.includes(`sakura-v${VERSIONS[1]}`) && !caches.includes(`sakura-v${VERSIONS[0]}`), caches.join(","));

// 第二次发布：下一补丁 -> 再下一补丁，验证不会卡在上一版。
current = release(VERSIONS[2]);
started = Date.now();
await updateSW();
await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 20000 });
detectMs = Date.now() - started;
await page.screenshot({ path: path.join(OUT_DIR, `banner-${VERSIONS[2]}.png`) });
measurements.push({ from: VERSIONS[1], to: VERSIONS[2], detectMs });
bannerText = (await page.locator("#sw-update-banner").innerText()).replace(/\s+/g, " ");
add(`detect-${VERSIONS[2]}`, bannerText.includes("有新版本") && bannerText.includes(`v${VERSIONS[2]}`) && bannerText.includes("刷新"), `${detectMs}ms ${bannerText}`);
add("refresh-button", (await page.locator('#sw-update-banner [data-action="refresh"]').count()) === 1, "有「刷新」按钮");

// 点刷新后重新打开落地页面；Playwright 同页导航在 SW 接管瞬间会挂起，见文件头说明。
await page.locator('#sw-update-banner [data-action="refresh"]').click({ noWaitAfter: true });
await page.waitForTimeout(500);
await page.close();
page = await openPage();
await page.waitForFunction((v) => document.querySelector(".title-version")?.textContent?.includes(v), VERSIONS[2], { timeout: 20000 });
add(`reload-${VERSIONS[2]}`, (await titleVersion()).includes(VERSIONS[2]), await titleVersion());
caches = await page.evaluate(async () => await caches.keys());
add(`cache-${VERSIONS[2]}`, caches.includes(`sakura-v${VERSIONS[2]}`) && !caches.includes(`sakura-v${VERSIONS[1]}`), caches.join(","));

const failed = checks.filter((c) => !c.pass).length;
const summary = { base: BASE, versions: VERSIONS, measurements, checks, passed: checks.length - failed, total: checks.length, failed };
fs.writeFileSync(path.join(OUT_DIR, "latest.json"), JSON.stringify(summary, null, 2) + "\n");
console.log("SUMMARY " + JSON.stringify({ passed: summary.passed, total: summary.total, failed, measurements }));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
