import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";
const CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
const PAGES = "https://pixian5.github.io/gayme/fallback/?live=" + Date.now();
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  const orig = window.setTimeout;
  window.setTimeout = function (fn, ms, ...args) {
    return orig(fn, ms === 60000 ? 1200 : ms, ...args);
  };
});
const page = await ctx.newPage();
const errors = [], dialogs = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", async (d) => { dialogs.push(d.type() + ":" + d.message()); await d.dismiss(); });
await page.goto(PAGES, { waitUntil: "domcontentloaded" });
const beforeTitle = await page.title();
const fallbackText = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 80);
await page.waitForURL((u) => u.hostname.includes("instabox.tech"), { timeout: 15000 }).catch(() => {});
await page.waitForLoadState("domcontentloaded").catch(() => {});
const afterTitle = await page.title();
const afterUrl = page.url();
console.log(`before=${beforeTitle} | fallback="${fallbackText}"`);
console.log(`after=${afterUrl} | title=${afterTitle} | pageerrors=${errors.length} | dialogs=${dialogs.length}`);
await page.screenshot({ path: "/home/user/gayme-v3470/qa-results/recover-auto-20261206/live-auto-jump.png", fullPage: true }).catch(() => {});
await browser.close();
