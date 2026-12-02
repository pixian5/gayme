/* 樱时信笺 · PWA 可安装性与离线检查（内部技术测试）
 * 目的：Lighthouse 13 已移除 PWA 分类，这里用 Chrome DevTools Protocol 补：
 *       - manifest 可解析、display=standalone、图标可访问
 *       - Page.getInstallabilityErrors 为空
 *       - Service Worker 已接管、缓存版本正确
 *       - 离线 reload 能进标题页并开新局到 prologue_1
 * 边界：Chromium 移动视口模拟，不是 iPhone/Android 真机。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... node qa-results/pwa-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.PWA_BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const OUT = path.join(ROOT, "qa-results", "pwa-check-latest.json");

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  locale: "zh-CN",
});
const page = await context.newPage();
const errors = [];
const failedRequests = [];
page.on("requestfailed", (req) => failedRequests.push({ url: req.url(), error: req.failure()?.errorText || "unknown" }));
page.on("pageerror", (err) => errors.push("pageerror: " + err.message));
page.on("console", (msg) => {
  if (msg.type() !== "error") return;
  if (msg.text().includes("Navigated away from page")) return;
  errors.push("console: " + msg.text());
});
const cdp = await context.newCDPSession(page);
await cdp.send("Page.enable");

const result = { base: BASE, generatedAt: new Date().toISOString(), errors };
try {
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
  await page.waitForTimeout(3000);

  const manifest = await cdp.send("Page.getAppManifest");
  const installability = await cdp.send("Page.getInstallabilityErrors").catch((err) => ({ error: String(err) }));
  let parsed = {};
  try { parsed = JSON.parse(manifest.data || "{}"); } catch (_) {}
  result.manifest = {
    url: manifest.url,
    parseErrors: manifest.errors,
    name: parsed.name || null,
    short_name: parsed.short_name || null,
    start_url: parsed.start_url || null,
    scope: parsed.scope || null,
    display: parsed.display || null,
    icons: parsed.icons || [],
    cdpDisplay: manifest.manifest?.display || null,
    cdpStartUrl: manifest.manifest?.startUrl || null,
  };
  result.installability = installability;

  result.icons = [];
  for (const icon of parsed.icons || []) {
    const iconUrl = new URL(icon.src, manifest.url || BASE).href;
    const res = await fetch(iconUrl);
    const buf = Buffer.from(await res.arrayBuffer());
    result.icons.push({ src: icon.src, sizes: icon.sizes, purpose: icon.purpose || "any", status: res.status, bytes: buf.length });
  }

  // 等 SW 接管（最多 8 轮；线上首次可能已被旧 SW 控制）
  let controlled = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
  for (let i = 0; i < 8 && !controlled; i += 1) {
    await page.waitForTimeout(1200);
    controlled = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
    if (!controlled) await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  }
  result.serviceWorker = await page.evaluate(async () => ({
    controlled: Boolean(navigator.serviceWorker?.controller),
    ready: Boolean(await navigator.serviceWorker.ready.then(() => true).catch(() => false)),
    cacheKeys: typeof caches !== "undefined" ? await caches.keys() : [],
  }));
  result.swVersion = await fetch(new URL("sw.js", BASE)).then(async (r) => ({
    status: r.status,
    version: (await r.text()).match(/sakura-v[0-9.]+/)?.[0] || null,
  }));

  // 离线：断网 reload → 标题页 → 开始 → prologue_1
  result.onlineErrors = [...errors];
  result.onlineFailedRequests = [...failedRequests];
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game) && Boolean(document.getElementById("title-screen")), null, { timeout: 15000 });
  const offlineTitle = await page.evaluate(() => ({
    version: document.querySelector(".title-version")?.textContent?.trim() || null,
    controlled: Boolean(navigator.serviceWorker?.controller),
  }));
  await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]')?.click());
  await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 10000 });
  const tutorial = page.locator("#tutorial-layer .tutorial-ok");
  if (await tutorial.isVisible().catch(() => false)) {
    await tutorial.click();
    await page.waitForFunction(() => !document.getElementById("tutorial-layer"), null, { timeout: 5000 }).catch(() => {});
  }
  await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 15000 });
  const offlineFlow = await page.evaluate(() => ({
    node: window.__game?.state?.currentNode || null,
    titleHidden: document.getElementById("title-screen")?.classList.contains("hidden") || false,
  }));
  await page.screenshot({ path: path.join(ROOT, "qa-results", "pwa-offline-prologue_1.png"), animations: "disabled" });
  await context.setOffline(false);

  result.offline = { title: offlineTitle, flow: offlineFlow };
  result.offlineConsoleErrors = errors.filter((e) => e.includes("ERR_INTERNET_DISCONNECTED"));
  result.offlineFailedRequests = failedRequests.filter((r) => !result.onlineFailedRequests.some((o) => o.url === r.url && o.error === r.error));
  result.pass = result.installability?.installabilityErrors?.length === 0
    && result.manifest.parseErrors?.length === 0
    && result.manifest.display === "standalone"
    && result.icons.every((i) => i.status === 200 && i.bytes > 0)
    && result.serviceWorker.controlled
    && result.offline.title?.version?.includes("3.4.78")
    && result.offline.flow.node === "prologue_1"
    && result.onlineErrors.length === 0;
} catch (err) {
  result.error = err && err.message ? err.message : String(err);
  result.pass = false;
} finally {
  await context.close();
  await browser.close();
}

fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
console.log(result.pass ? "PWA_CHECK_PASS" : "PWA_CHECK_FAIL");
if (!result.pass) process.exitCode = 1;
