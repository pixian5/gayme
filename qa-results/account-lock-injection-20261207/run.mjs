/* v3.5.53 跨标签上传锁：localStorage 传播延迟注入测试。
   目的：不依赖真实浏览器的随机调度，人为让后拿锁标签在锁授予后的 N 毫秒内
   继续读到旧 gayme_cloud_meta，模拟 localStorage 跨渲染进程传播窗口。
   运行：
     INJECT_MS=40 GAYME_INJECT_OUT=... CHROME_PATH=... node run.mjs
   预期（修复前 50ms settle）：
     INJECT_MS <= 50 → 只 1 个 PUT，另一个标签跳过；
     INJECT_MS > 50  → 后拿锁标签用旧 baseRevision 再 PUT，409。
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.GAYME_ONLINE_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const EXPECTED_VERSION = process.env.GAYME_ONLINE_VERSION || "3.5.53";
const INJECT_MS = Number(process.env.INJECT_MS || 0);
const OUT = process.env.GAYME_INJECT_OUT || "/home/user/gayme-v3470/qa-results/account-lock-injection-20261207/out";
const username = "inj_lock_" + Date.now().toString().slice(-9);
const password = "Passw0rd!";
const errors = [];
let page;
let tabB;
let accountDeleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitMessage(target, timeout = 15000) {
  await target.waitForFunction(() => {
    const t = window.AccountUI?.state?.message?.text || "";
    return /已上传到云端|本机存档已是最新|云端已被其它设备更新|另一个标签正在上传/.test(t);
  }, null, { timeout, polling: 50 });
  return target.evaluate(() => window.AccountUI?.state?.message?.text || "");
}

async function makeDirty(target, tag) {
  await target.evaluate((t) => {
    const slot = Saves.getQuickSave();
    if (!slot) throw new Error("没有快存槽");
    slot.dialogPreview = (slot.dialogPreview || "") + " " + t;
    Saves.quickSave(slot);
  }, tag);
}

// 在 B 标签注入：
// 1) 包一层 navigator.locks.request，锁授予时记录时间；
// 2) 包 Storage.prototype.getItem，若当前在锁授予后的延迟窗口内，
//    对 gayme_cloud_meta:* 返回上传前捕获的旧值。
async function installStaleMetaInjection(target, delayMs) {
  await target.evaluate((delay) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("gayme_cloud_meta:"));
    window.__injectStaleMetaValue = key ? localStorage.getItem(key) : null;
    window.__injectStaleMs = delay;
    window.__injectStaleUntil = 0;
    if (!window.__injectOrigGetItem) {
      window.__injectOrigGetItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        if (this === window.localStorage
          && typeof k === "string"
          && k.startsWith("gayme_cloud_meta:")
          && window.__injectStaleUntil
          && performance.now() < window.__injectStaleUntil
          && window.__injectStaleMetaValue !== null) {
          return window.__injectStaleMetaValue;
        }
        return window.__injectOrigGetItem.call(this, k);
      };
    }
    if (!window.__injectOrigLocksRequest && navigator.locks && navigator.locks.request) {
      window.__injectOrigLocksRequest = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = (name, options, cb) => window.__injectOrigLocksRequest(name, options, async (lock) => {
        window.__injectStaleUntil = performance.now() + window.__injectStaleMs;
        return cb(lock);
      });
    }
  }, delayMs);
}

try {
  const versionRes = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
  const version = versionRes.ok ? (await versionRes.text()).trim() : "local";
  if (version !== "local" && version !== EXPECTED_VERSION) {
    throw new Error(`线上 VERSION=${version}，期望 ${EXPECTED_VERSION}`);
  }

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  const watch = (p, label) => {
    p.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() !== "error") return;
      if (m.text().includes("Navigated away from page")) return;
      errors.push(`${label} console: ${m.text()}`);
    });
  };
  watch(page, "A");

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForFunction(() => Boolean(window.__game?.state?.inGame), null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.quickSave());
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
  await page.click('[data-acct-action="tab-register"]');
  await page.fill('form[data-acct-form="register"] input[name="username"]', username);
  await page.fill('form[data-acct-form="register"] input[name="password"]', password);
  await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "锁注入测试");
  await page.click('form[data-acct-form="register"] button[type="submit"]');
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 15000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 10000 });
  if (await page.isChecked("[data-acct-auto]")) await page.click("[data-acct-auto]");
  await page.click('[data-acct-action="upload"]');
  await waitMessage(page);
  const revision1 = await page.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));

  tabB = await ctx.newPage();
  watch(tabB, "B");
  await tabB.goto(BASE, { waitUntil: "load" });
  await tabB.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await tabB.evaluate(() => window.__game.openOverlay("config"));
  await tabB.waitForSelector("#cfg-account .acct-card", { timeout: 12000 });
  await tabB.waitForFunction(() => Boolean(window.AccountUI) && !window.AccountUI.state.dirty, null, { timeout: 10000 });
  const staleMetaBefore = await tabB.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("gayme_cloud_meta:"));
    return k ? JSON.parse(localStorage.getItem(k)) : null;
  });
  if (!staleMetaBefore) throw new Error("第二标签没有本地同步锚点");

  await installStaleMetaInjection(tabB, INJECT_MS);
  await makeDirty(page, "inject-" + INJECT_MS);
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });

  let puts = 0;
  let active = 0;
  let maxActive = 0;
  await ctx.route("**/api/saves", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    puts += 1;
    active += 1;
    maxActive = Math.max(maxActive, active);
    try {
      await sleep(700);
      await route.continue();
    } finally {
      active -= 1;
    }
  });

  // 清旧提示，避免 waitMessage 被 storage 收尾文案立即满足。
  await Promise.all([
    page.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); }),
    tabB.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); }),
  ]);
  const beforeB = await tabB.evaluate(() => ({
    busy: Boolean(window.AccountUI?.state?.busy),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    autoSync: Boolean(window.AccountUI?.state?.autoSync),
    autoPaused: Boolean(window.AccountUI?.state?.autoPaused),
    uploadDisabled: Boolean(document.querySelector('[data-acct-action="upload"]')?.disabled),
    message: window.AccountUI?.state?.message?.text || "",
  }));
  // A 先点 100ms，确保 A 先拿锁、B 后拿锁；A 的 PUT 被延迟 700ms，B 一定在锁后读状态。
  await page.evaluate(() => document.querySelector('[data-acct-action="upload"]').click());
  await sleep(100);
  await tabB.evaluate(() => document.querySelector('[data-acct-action="upload"]').click());
  const [msgA, msgB] = await Promise.all([waitMessage(page, 15000), waitMessage(tabB, 15000)]);
  await ctx.unroute("**/api/saves");
  const [revA, revB, dirtyA, dirtyB] = await Promise.all([
    page.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0)),
    tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0)),
    page.evaluate(() => Boolean(window.AccountUI?.state?.dirty)),
    tabB.evaluate(() => Boolean(window.AccountUI?.state?.dirty)),
  ]);

  const conflict = /云端已被其它设备更新/.test(msgA + msgB);
  const expectedPuts = process.env.EXPECT_PUTS
    ? Number(process.env.EXPECT_PUTS)
    : (INJECT_MS <= 50 ? 1 : 2);
  const ok = puts === expectedPuts && (expectedPuts === 1 ? !conflict : conflict);
  const result = {
    checkedAt: new Date().toISOString(),
    base: BASE,
    version,
    injectMs: INJECT_MS,
    username,
    revision1,
    beforeB,
    staleMetaBefore: { revision: staleMetaBefore.revision, fingerprint: staleMetaBefore.fingerprint },
    puts,
    maxActive,
    msgA,
    msgB,
    revA,
    revB,
    dirtyA,
    dirtyB,
    conflict,
    expectedPuts,
    ok,
    errors,
  };

  // 清理临时账号（用仍在的 B）。
  const del = await tabB.evaluate(async (pwd) => {
    const r = await fetch("/api/account", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      body: JSON.stringify({ password: pwd, ack: true }),
    });
    return { status: r.status, text: await r.text() };
  }, password);
  accountDeleted = del.status === 200;
  result.accountDeleted = accountDeleted;
  result.deleteStatus = del.status;
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("INJECT_RESULT " + JSON.stringify(result));
  await browser.close();
  if (!ok) process.exitCode = 1;
} catch (err) {
  console.error("INJECT_FAIL " + (err && err.stack || err));
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({
    checkedAt: new Date().toISOString(),
    base: BASE,
    injectMs: INJECT_MS,
    username,
    accountDeleted,
    errors,
    failure: String(err && err.stack || err),
  }, null, 2) + "\n").catch(() => {});
  const p = (tabB && !tabB.isClosed()) ? tabB : (page && !page.isClosed() ? page : null);
  if (!accountDeleted && p) {
    await p.evaluate(async (pwd) => {
      try {
        await fetch("/api/account", {
          method: "DELETE",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
          body: JSON.stringify({ password: pwd, ack: true }),
        });
      } catch {}
    }, password).catch(() => {});
  }
  process.exitCode = 1;
}
