/* 临时线上多标签验收脚本（不修改游戏源码）
   目标：真实主站 + 真实临时账号，复现 A 标签导入后 B 标签靠 storage 事件显示待同步。 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.GAYME_ONLINE_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const OUT = "/home/user/gayme-v3470/qa-results/local-import-dirty-20261207";
const username = "e2e_online_" + Date.now().toString().slice(-9);
const password = "Passw0rd!";
const startedAt = new Date().toISOString();
const errors = [];
let browser;
let accountDeleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitText(page, selector, regex, timeout = 12000) {
  await page.waitForFunction(({ selector, regex }) => {
    const el = document.querySelector(selector);
    return el && new RegExp(regex).test(el.innerText);
  }, { selector, regex: regex.source }, { timeout });
}

try {
  const versionRes = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
  const version = (await versionRes.text()).trim();
  const healthRes = await fetch(`${BASE}/api/health`, { cache: "no-store" });
  const health = await healthRes.json();
  assert.equal(version, "3.5.49", "线上 VERSION 不是 3.5.49");
  assert.equal(health.ok, true, "线上 health.ok 不为 true");
  assert.equal(health.version, "3.5.49", "线上 health.version 不是 3.5.49");
  assert.equal(health.database, "ok", "线上 database 不为 ok");

  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx1.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("console: " + m.text());
  });

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });

  // 先造一个本机存档，再注册真实临时账号并上传。
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForFunction(() => Boolean(window.__game?.state?.inGame), null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.quickSave());
  assert.equal(await page.evaluate(() => Boolean(window.__game.state.inGame)), true, "新游戏未进入 inGame");
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
  await page.click('[data-acct-action="tab-register"]');
  await page.fill('form[data-acct-form="register"] input[name="username"]', username);
  await page.fill('form[data-acct-form="register"] input[name="password"]', password);
  await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "线上多标签验收");
  await page.click('form[data-acct-form="register"] button[type="submit"]');

  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 15000 });
  const recoveryCode = (await page.locator(".acct-code").innerText()).trim();
  assert.match(recoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/, "找回码格式异常");
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 10000 });
  assert.match(await page.locator("#cfg-account").innerText(), /@[\w]+/, "注册后未显示账号");

  await page.click('[data-acct-action="upload"]');
  await waitText(page, "#cfg-account", /已上传到云端/, 15000);
  const revision1 = await page.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null);
  assert.ok(revision1 === null || revision1 >= 1, "首次上传后应有云端修订号");

  // 第二标签与 A 共享 localStorage，但不共享内存事件。
  const tabB = await ctx1.newPage();
  tabB.on("pageerror", (e) => errors.push("tabB pageerror: " + e.message));
  tabB.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("tabB console: " + m.text());
  });
  await tabB.goto(BASE, { waitUntil: "load" });
  await tabB.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await tabB.evaluate(() => window.__game.openOverlay("config"));
  await tabB.waitForSelector("#cfg-account .acct-card", { timeout: 12000 });
  const tabBBefore = await tabB.evaluate(() => ({
    dirty: Boolean(window.AccountUI?.state?.dirty),
    gen: Number(window.AccountUI?.state?.dirtyGen || 0),
    text: document.querySelector("#cfg-account")?.innerText || "",
  }));
  assert.equal(tabBBefore.dirty, false, "第二标签初始不应显示待同步");
  assert.match(tabBBefore.text, /已登录|登录账号/, "第二标签账号面板未加载");

  // 导入一份只改槽位 nodeId 的备份；A 标签会补发 sakura:saved，B 标签只能靠 storage。
  const importBackup = await page.evaluate(() => Saves.exportData());
  const slots = importBackup.records["sakura_letters_saves_v2"]?.slots || [];
  assert.ok(slots.some(Boolean), "前置：本机应至少有一个存档槽");
  slots.find(Boolean).nodeId = "online_import_dirty";
  const importProbe = await page.evaluate(() => ({
    dirty: Boolean(window.AccountUI?.state?.dirty),
    gen: Number(window.AccountUI?.state?.dirtyGen || 0),
  }));
  await page.setInputFiles("#cfg-import-file", {
    name: "online-import-dirty.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(importBackup)),
  });
  await page.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
    && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 10000 });
  const aAfter = await page.evaluate(() => ({
    dirty: Boolean(window.AccountUI?.state?.dirty),
    gen: Number(window.AccountUI?.state?.dirtyGen || 0),
    dirtyKey: localStorage.getItem("gayme_cloud_dirty"),
  }));
  assert.equal(aAfter.dirty, true, "A 标签导入后应标脏");
  assert.equal(aAfter.dirtyKey, "1", "A 标签导入后 gayme_cloud_dirty 应为 1");
  assert.ok(aAfter.gen > importProbe.gen, "A 标签导入后 dirtyGen 应前进");

  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
    && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 10000 });
  const bAfter = await tabB.evaluate(() => ({
    dirty: Boolean(window.AccountUI?.state?.dirty),
    gen: Number(window.AccountUI?.state?.dirtyGen || 0),
    dirtyKey: localStorage.getItem("gayme_cloud_dirty"),
    text: document.querySelector("#cfg-account")?.innerText || "",
  }));
  assert.equal(bAfter.dirty, true, "B 标签收到 storage 事件后应标脏");
  assert.equal(bAfter.dirtyKey, "1", "B 标签 gayme_cloud_dirty 应为 1");
  assert.ok(bAfter.gen > tabBBefore.gen, "B 标签 dirtyGen 应前进");
  assert.match(bAfter.text, /待同步/, "B 标签账号面板应显示待同步");

  await mkdir(OUT, { recursive: true });
  await tabB.locator("#cfg-account .acct-kv", { hasText: "待同步" }).first().scrollIntoViewIfNeeded();
  await tabB.waitForTimeout(300);
  await tabB.screenshot({ path: join(OUT, "online-02-multitab-import-dirty.png"), fullPage: false });

  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
  assert.match(await page.locator("#cfg-account").innerText(), /待同步/, "A 标签导入后账号面板应显示待同步");
  await page.screenshot({ path: join(OUT, "online-01-local-import-dirty.png"), fullPage: false });

  // 换设备恢复，确认云端仍可读、恢复后不标脏。
  await page.click('[data-acct-action="logout"]');
  await page.waitForSelector('[data-acct-action="logout-keep"]', { timeout: 10000 });
  await page.click('[data-acct-action="logout-keep"]');
  await page.waitForSelector('form[data-acct-form="login"]', { timeout: 10000 });

  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page2 = await ctx2.newPage();
  page2.on("pageerror", (e) => errors.push("page2 pageerror: " + e.message));
  await page2.goto(BASE, { waitUntil: "load" });
  await page2.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await page2.evaluate(() => window.__game.openOverlay("config"));
  await page2.waitForSelector('form[data-acct-form="login"]', { timeout: 10000 });
  assert.equal(await page2.evaluate(() => {
    const r = Saves.exportData().records;
    return Boolean(r.sakura_letters_saves_v2 || r.sakura_letters_autosave_v2);
  }), false, "新设备初始应无本地存档");
  await page2.fill('form[data-acct-form="login"] input[name="username"]', username);
  await page2.fill('form[data-acct-form="login"] input[name="password"]', password);
  await page2.click('form[data-acct-form="login"] button[type="submit"]');
  await waitText(page2, "#cfg-account", /已登录/, 15000);
  await page2.click('[data-acct-action="download"]');
  await page2.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 10000 });
  await page2.click('[data-acct-action="download-confirm"]');
  await page2.waitForFunction(() => {
    const r = Saves.exportData().records;
    return Boolean(r.sakura_letters_saves_v2 || r.sakura_letters_autosave_v2);
  }, null, { timeout: 20000 });
  const restore = await page2.evaluate(() => ({
    hasSave: Boolean(Saves.exportData().records.sakura_letters_saves_v2 || Saves.exportData().records.sakura_letters_autosave_v2),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    slots: (Saves.exportData().records.sakura_letters_saves_v2?.slots || []).filter(Boolean).length,
  }));
  assert.equal(restore.hasSave, true, "第二设备应恢复出存档");
  assert.equal(restore.dirty, false, "云端恢复后不应显示待同步");

  // 清理临时账号，避免线上残留。
  const del = await page2.evaluate(async (pwd) => {
    const r = await fetch("/api/account", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      body: JSON.stringify({ password: pwd, ack: true }),
    });
    return { status: r.status, text: await r.text() };
  }, password);
  assert.equal(del.status, 200, "临时账号注销失败: " + del.text);
  accountDeleted = true;
  const afterDelete = await page2.evaluate(async () => {
    const r = await fetch("/api/auth/me", { credentials: "same-origin" });
    return { status: r.status, body: await r.json() };
  });
  assert.equal(afterDelete.status, 200, "注销后 /api/auth/me 应可读");
  assert.equal(afterDelete.body.user, null, "注销后旧会话应已失效（user=null）");

  await ctx1.close();
  await ctx2.close();

  const result = {
    checkedAt: new Date().toISOString(),
    startedAt,
    base: BASE,
    version,
    health,
    username,
    accountDeleted,
    afterDelete,
    revision1,
    before: tabBBefore,
    afterA: aAfter,
    afterB: bAfter,
    restore,
    errors,
    screenshots: ["online-01-local-import-dirty.png", "online-02-multitab-import-dirty.png"],
  };
  await writeFile(join(OUT, "online-result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("ONLINE_MULTITAB_OK");
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  const result = {
    checkedAt: new Date().toISOString(),
    startedAt,
    base: BASE,
    username,
    accountDeleted,
    errors,
    failure: String(err && err.stack || err),
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "online-result.json"), JSON.stringify(result, null, 2) + "\n");
  console.error("ONLINE_MULTITAB_FAIL");
  console.error(result.failure);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
