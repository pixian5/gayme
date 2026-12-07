/* v3.5.55 自动路径冲突重绘验证。
   流程：注册临时账号 → 上传 rev1 → 页面内直接 PUT 一份不同内容的 rev2 →
   本地存档写入触发自动同步 → 自动上传前置检查发现云端领先且哈希不同 →
   必须进入冲突并整块重绘，页面上出现「用本机覆盖云端」按钮。
   运行：BASE=http://127.0.0.1:19401 CHROME_PATH=... node ... */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.BASE || "http://127.0.0.1:19401";
const OUT = process.env.GAYME_OUT || "/tmp/auto-conflict";
const password = "Passw0rd!";
const username = "inj_conflict_" + Date.now().toString().slice(-9);
const errors = [];

const { chromium } = await import("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("409")) errors.push("console: " + m.text()); });

const result = { base: BASE, username, checks: {}, errors };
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
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "冲突重绘");
  await page.click('form[data-acct-form="register"] button[type="submit"]');
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 8000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 8000 });

  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 12000 });
  result.checks.rev1 = await page.evaluate(() => AccountUI.state.cloud?.revision);

  // 页面内直接发一份不同内容的 rev2，模拟另一台设备/另一个标签抢先上传。
  const ext = await page.evaluate(async () => {
    const payload = Saves.exportData();
    delete payload.currentSession;
    delete payload.incompleteKeys;
    const slots = payload.records?.["sakura_letters_saves_v2"]?.slots || [];
    const slot = slots.find(Boolean);
    if (slot) slot.nodeId = "external_device_rev2";
    const r = await fetch("/api/saves", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      body: JSON.stringify({ data: payload, baseRevision: 1 }),
    });
    return { status: r.status, text: await r.text() };
  });
  result.checks.externalPut = ext.status;
  if (ext.status !== 200) throw new Error("外部 PUT 失败: " + ext.status + " " + ext.text);

  // 让自动同步可用，并把最小上传间隔降到 0；然后写一个新的本机存档触发自动上传。
  await page.evaluate(() => {
    AccountUI._tune({ minUploadIntervalMs: 0 });
    AccountUI.state.autoSync = true;
    AccountUI.state.autoPaused = false;
    AccountUI.state.lastUploadAt = 0;
    Saves.save(0, {
      nodeId: "local_after_external",
      variables: {}, history: [], visitedNodes: {}, sceneLabel: "", dialogPreview: "",
      day: 1, time: "morning", currentBg: "", loopCount: 0, playCount: 0,
    });
  });

  await page.waitForFunction(() => Boolean(AccountUI.state.conflict), null, { timeout: 15000 });
  result.checks.conflict = await page.evaluate(() => ({
    serverRevision: AccountUI.state.conflict?.serverRevision,
    autoPaused: AccountUI.state.autoPaused,
    dirty: AccountUI.state.dirty,
  }));
  result.checks.forceButtonVisible = await page.locator('[data-acct-action="upload-force"]').isVisible().catch(() => false);
  result.checks.panelText = (await page.locator("#cfg-account").innerText()).slice(-300);
  result.ok = result.checks.conflict?.serverRevision === 2
    && result.checks.forceButtonVisible === true
    && result.checks.conflict?.autoPaused === true
    && errors.length === 0;
} catch (e) {
  result.fatal = e && (e.stack || String(e));
  result.ok = false;
} finally {
  try {
    result.deleteStatus = await page.evaluate(async (pwd) => {
      const r = await fetch("/api/account", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
        body: JSON.stringify({ password: pwd, ack: true }),
      });
      return r.status;
    }, password);
  } catch (e) { result.deleteStatus = "ERR:" + (e.message || e); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("CONFLICT_RESULT " + JSON.stringify(result));
  await browser.close();
}
if (!result.ok) process.exitCode = 1;
