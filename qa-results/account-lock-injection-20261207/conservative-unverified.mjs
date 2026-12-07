/* v3.5.56 保守模式：锁后 GET /api/saves 失败时本次不得 PUT。
   流程：注册 → 上传 rev1 → 拦断 GET /api/saves → 本地写一槽并手动上传 →
   断言提示「云端状态未确认」、PUT 计数不增加、dirty 保留 → 解除拦截重试成功。 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
const BASE = process.env.BASE || "http://127.0.0.1:19402";
const OUT = process.env.GAYME_OUT || "/tmp/conservative";
const password = "Passw0rd!";
const username = "inj_unverified_" + Date.now().toString().slice(-9);
const { chromium } = await import("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
let puts = 0;
page.on("request", (r) => { if (r.method() === "PUT" && r.url().includes("/api/saves")) puts++; });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
const result = { base: BASE, username, putsBefore: 0, putsAfterBlocked: 0, putsAfterRetry: 0, errors };
try {
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__game.quickSave());
  await page.click('#top-bar button[data-menu="config"]', { timeout: 8000 });
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 8000 });
  await page.click('[data-acct-action="tab-register"]');
  await page.fill('form[data-acct-form="register"] input[name="username"]', username);
  await page.fill('form[data-acct-form="register"] input[name="password"]', password);
  await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "保守校验");
  await page.click('form[data-acct-form="register"] button[type="submit"]');
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 8000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 8000 });
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 12000 });
  result.putsBefore = puts;

  await page.route("**/api/saves", (route) => route.request().method() === "GET" ? route.abort() : route.continue());
  await page.evaluate(() => Saves.save(0, {
    nodeId: "local_changed_unverified", variables: {}, history: [], visitedNodes: {},
    sceneLabel: "", dialogPreview: "", day: 1, time: "morning", currentBg: "", loopCount: 0, playCount: 0,
  }));
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("云端状态未确认"), null, { timeout: 10000 });
  result.putsAfterBlocked = puts;
  result.message = await page.locator("#cfg-account .acct-message").innerText();
  result.dirty = await page.evaluate(() => Boolean(AccountUI.state.dirty));
  result.cloudRev = await page.evaluate(() => AccountUI.state.cloud?.revision ?? null);
  await page.unroute("**/api/saves");
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 12000 });
  result.putsAfterRetry = puts;
  result.revAfterRetry = await page.evaluate(() => AccountUI.state.cloud?.revision ?? null);
  result.ok = result.putsBefore === 1 && result.putsAfterBlocked === 1 && result.dirty === true
    && result.cloudRev === 1 && result.putsAfterRetry === 2 && result.revAfterRetry === 2 && errors.length === 0;
} catch (e) {
  result.fatal = e && (e.stack || String(e)); result.ok = false;
} finally {
  try {
    result.deleteStatus = await page.evaluate(async (pwd) => {
      const r = await fetch("/api/account", { method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
        body: JSON.stringify({ password: pwd, ack: true }) });
      return r.status;
    }, password);
  } catch (e) { result.deleteStatus = "ERR:" + (e.message || e); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("CONSERVATIVE_RESULT " + JSON.stringify(result));
  await browser.close();
}
if (!result.ok) process.exitCode = 1;
