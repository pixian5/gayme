/* v3.5.57 localStorage 租约锁专项验收。
   目标：在没有 navigator.locks 的浏览器里，验证 localStorage 租约的
   获取/释放、过期接管、等待、超时、旧 owner 释放保护、损坏数据、写失败降级
   与双标签互斥。

   运行前先启动同代码临时服务（端口 19404）：
   GAYME_ACCOUNT_PORT=19404 GAYME_DB_PATH=/tmp/gayme-lease-20261208/test.db \
   GAYME_LOG_LEVEL=warn node server/index.mjs

   再运行：
   BASE=http://127.0.0.1:19404 \
   CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
   GAYME_OUT=$PWD/qa-results/account-lease-20261208 \
   node qa-results/account-lease-20261208/run.mjs
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://127.0.0.1:19404";
const OUT = process.env.GAYME_OUT || new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `lg${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const EXPECTED_VERSION = process.env.EXPECTED_VERSION || "3.5.57";
const LEASE_PREFIX = "gayme_cloud_upload_lock:";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const errors = [];
let browser;
let ctx;
let page;
let deleted = false;

function addCase(name, ok, detail, extra = {}) {
  cases.push({ name, ok: Boolean(ok), detail, ...extra });
  console.log(`CASE ${name} ${ok ? "PASS" : "FAIL"} ${detail || ""}`.trim());
}
function check(name, cond, detail, extra) {
  addCase(name, cond, detail, extra);
  assert.ok(cond, `${name}: ${detail || "断言失败"}`);
}

async function waitForGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}
async function openAccount(p) {
  await p.evaluate(() => window.__game.openOverlay("config"));
  await p.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
  await p.waitForFunction(() => window.AccountUI && AccountUI.state && AccountUI.state.ready, null, { timeout: 20000 });
}
async function register(p) {
  await openAccount(p);
  await p.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await p.fill(`${f} input[name="username"]`, USER);
  await p.fill(`${f} input[name="password"]`, PASSWORD);
  await p.fill(`${f} input[name="confirm"]`, PASSWORD);
  await p.click(`${f} button[type="submit"]`);
  await p.locator(".acct-code").waitFor({ state: "visible", timeout: 12000 });
  await p.click('[data-acct-action="finish-register"]');
  await p.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
}
async function cloudInfo(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return {
      status: r.status,
      revision: save ? save.revision : null,
      bytes: save ? save.bytes : null,
      sha256: save?.sha256 || "",
    };
  });
}

async function leaseKey(p) {
  return p.evaluate((prefix) => Object.keys(localStorage).find((k) => k.startsWith(prefix)) || "", LEASE_PREFIX);
}
async function readLease(p) {
  return p.evaluate((prefix) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(prefix));
    if (!key) return null;
    try { return { key, ...JSON.parse(localStorage.getItem(key)) }; }
    catch { return { key, raw: localStorage.getItem(key) }; }
  }, LEASE_PREFIX);
}
async function writeLease(p, owner, expires) {
  return p.evaluate(({ prefix, owner, expires }) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(prefix))
      || `${prefix}gayme_cloud_upload:${window.AccountUI.state.me.username.toLowerCase()}`;
    localStorage.setItem(key, JSON.stringify({ owner, expires }));
    return key;
  }, { prefix: LEASE_PREFIX, owner, expires });
}
async function removeLease(p) {
  return p.evaluate((prefix) => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix));
    keys.forEach((k) => localStorage.removeItem(k));
    return keys.length;
  }, LEASE_PREFIX);
}
async function mutate(p, tag) {
  await p.evaluate((tag) => {
    const slot = Saves.getQuickSave();
    if (!slot) throw new Error("前置：本机应有快速存档");
    slot.dialogPreview = `${slot.dialogPreview || ""} ${tag}`;
    if (!Saves.quickSave(slot)) throw new Error("写回快速存档失败");
  }, tag);
  await p.waitForFunction(() => localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 10000 });
}
async function clearMessage(p) {
  await p.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); });
}
async function clickUpload(p) {
  await p.waitForFunction(() => {
    const b = document.querySelector('[data-acct-action="upload"]');
    return b && !b.disabled;
  }, null, { timeout: 10000 });
  await p.evaluate(() => document.querySelector('[data-acct-action="upload"]').click());
}
async function waitMessage(p, pattern, timeout = 30000) {
  await p.waitForFunction((re) => new RegExp(re).test(document.querySelector("#cfg-account")?.innerText || ""),
    pattern, { timeout, polling: 50 });
}
async function waitIdle(p) {
  await p.waitForFunction(() => window.AccountUI && AccountUI.state && !AccountUI.state.busy, null, { timeout: 30000 });
}
async function uploadAndWait(p, pattern = "已上传到云端", timeout = 30000) {
  await clearMessage(p);
  await clickUpload(p);
  await waitMessage(p, pattern, timeout);
  await waitIdle(p);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const healthRes = await fetch(`${BASE}/api/health`, { cache: "no-store" });
  const health = await healthRes.json().catch(() => ({}));
  check("health", healthRes.ok && health.version === EXPECTED_VERSION && health.database === "ok",
    `version=${health.version || "?"} database=${health.database || "?"}`);

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("console: " + m.text());
  });

  // 统计所有 PUT；delayMs 用于制造“上传中的租约”窗口。
  let putDelayMs = 0;
  let putCount = 0;
  let activePuts = 0;
  let maxActivePuts = 0;
  const resetNet = (delayMs = 0) => {
    putDelayMs = delayMs;
    putCount = 0;
    activePuts = 0;
    maxActivePuts = 0;
  };
  await ctx.route("**/api/saves", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    putCount += 1;
    activePuts += 1;
    maxActivePuts = Math.max(maxActivePuts, activePuts);
    try {
      if (putDelayMs > 0) await sleep(putDelayMs);
      await route.continue();
    } finally {
      activePuts -= 1;
    }
  });

  await page.goto(BASE, { waitUntil: "load" });
  await waitForGame(page);
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__game.quickSave());
  await register(page);
  addCase("register", true, `user=${USER}`);

  // 基线上传：拿到 rev1，后续租约测试都在已登录、已有云存档的状态下做。
  await openAccount(page);
  await page.evaluate(() => { if (!AccountUI.state.dirty) localStorage.setItem("gayme_cloud_dirty", "1"); });
  await uploadAndWait(page);
  const baseInfo = await cloudInfo(page);
  check("baseline", baseInfo.status === 200 && Number(baseInfo.revision) >= 1,
    `rev=${baseInfo.revision} status=${baseInfo.status}`);
  const baseRev = Number(baseInfo.revision);

  // 关闭 Web Locks，走 localStorage 租约；关闭自动同步，避免 5 秒防抖干扰手动用例。
  await page.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    localStorage.setItem("gayme_account_autosync", "0");
    AccountUI.state.autoSync = false;
    AccountUI._tune({ minUploadIntervalMs: 0 });
  });
  await page.waitForFunction(() => !document.querySelector('[data-acct-action="upload"]').disabled, null, { timeout: 10000 });

  // 1) 正常获取/释放：上传中 lease 存在，成功后删除；owner 是随机 UUID。
  resetNet(900);
  await mutate(page, "lease-normal");
  await clearMessage(page);
  await clickUpload(page);
  await page.waitForFunction((prefix) => Object.keys(localStorage).some((k) => k.startsWith(prefix)), LEASE_PREFIX, { timeout: 5000 });
  const duringNormal = await readLease(page);
  const ttlLeft = duringNormal && Number(duringNormal.expires) - Date.now();
  await waitMessage(page, "已上传到云端");
  await waitIdle(page);
  const afterNormal = await readLease(page);
  check("lease-normal", Boolean(duringNormal?.owner) && ttlLeft > 100000 && ttlLeft <= 126000 && afterNormal === null && putCount === 1,
    `owner=${String(duringNormal?.owner).slice(0, 8)} ttlLeft=${ttlLeft}ms after=${afterNormal ? "exists" : "removed"} puts=${putCount}`);
  const revNormal = await cloudInfo(page);
  check("lease-normal-rev", revNormal.revision === baseRev + 1, `rev=${revNormal.revision} base=${baseRev}`);

  // 2) 过期租约接管：模拟标签崩溃后租约到期，下一次上传应无视 dead owner。
  resetNet(900);
  await mutate(page, "lease-expired");
  await writeLease(page, "dead-tab", Date.now() - 1000);
  await clearMessage(page);
  await clickUpload(page);
  await page.waitForFunction((prefix) => Object.keys(localStorage).some((k) => k.startsWith(prefix)), LEASE_PREFIX, { timeout: 5000 });
  const duringTakeover = await readLease(page);
  await waitMessage(page, "已上传到云端");
  await waitIdle(page);
  const afterTakeover = await readLease(page);
  const revExpired = await cloudInfo(page);
  check("lease-expired-takeover", duringTakeover?.owner !== "dead-tab" && afterTakeover === null && putCount === 1 && revExpired.revision === baseRev + 2,
    `owner=${String(duringTakeover?.owner).slice(0, 8)} after=${afterTakeover ? "exists" : "removed"} puts=${putCount} rev=${revExpired.revision}`);

  // 3) 未过期租约：上传应等待到租约到期再接管，不能抢写也不能直接失败。
  resetNet(300);
  await mutate(page, "lease-wait");
  await writeLease(page, "slow-tab", Date.now() + 1100);
  await clearMessage(page);
  const waitStart = Date.now();
  await clickUpload(page);
  await waitMessage(page, "已上传到云端", 30000);
  await waitIdle(page);
  const waitedMs = Date.now() - waitStart;
  const afterWait = await readLease(page);
  const revWait = await cloudInfo(page);
  check("lease-wait-expiry", waitedMs >= 900 && afterWait === null && putCount === 1 && revWait.revision === baseRev + 3,
    `waited=${waitedMs}ms after=${afterWait ? "exists" : "removed"} puts=${putCount} rev=${revWait.revision}`);

  // 4) 活跃租约等待超时：租约远未到期时，15 秒后应提示“另一个标签正在上传”，且不发 PUT。
  resetNet(0);
  await mutate(page, "lease-timeout");
  await writeLease(page, "held-tab", Date.now() + 60000);
  await page.evaluate(() => AccountUI._tune({ uploadTimeoutMs: 0 })); // deadline=max(15000, 15000)
  await clearMessage(page);
  const timeoutStart = Date.now();
  await clickUpload(page);
  await waitMessage(page, "另一个标签正在上传", 25000);
  await waitIdle(page);
  const timeoutMs = Date.now() - timeoutStart;
  const afterTimeout = await readLease(page);
  check("lease-timeout", timeoutMs >= 14000 && timeoutMs <= 19000 && putCount === 0 && afterTimeout?.owner === "held-tab",
    `timeout=${timeoutMs}ms puts=${putCount} afterOwner=${afterTimeout?.owner || "none"}`);
  await page.evaluate(() => AccountUI._tune({ uploadTimeoutMs: 30000 }));
  await removeLease(page);

  // 5) 旧 owner 释放保护：上传中 lease 被新 owner 覆盖，收尾不能删除新租约。
  resetNet(1500);
  await mutate(page, "lease-owner-guard");
  await clearMessage(page);
  await clickUpload(page);
  // 等 PUT 真正开始再覆盖 lease；否则可能在 20ms 自检窗口里把锁抢走，
  // 被测代码会继续等待新租约到期，而不是走到释放保护。
  const putDeadline = Date.now() + 10000;
  while (putCount === 0 && Date.now() < putDeadline) await sleep(20);
  const oldOwner = (await readLease(page))?.owner;
  await writeLease(page, "new-owner", Date.now() + 60000);
  await waitMessage(page, "已上传到云端", 30000);
  await waitIdle(page);
  const afterGuard = await readLease(page);
  const revGuard = await cloudInfo(page);
  check("lease-release-owner-guard", Boolean(oldOwner) && afterGuard?.owner === "new-owner" && putCount === 1 && revGuard.revision === baseRev + 4,
    `old=${String(oldOwner).slice(0, 8)} after=${afterGuard?.owner || "none"} puts=${putCount} rev=${revGuard.revision}`);
  await removeLease(page);

  // 6) 损坏租约：坏 JSON 应视为无锁，上传成功且留下的租约最终被释放。
  resetNet(300);
  await mutate(page, "lease-corrupt");
  const corruptKey = await page.evaluate((prefix) => {
    const key = `${prefix}gayme_cloud_upload:${window.AccountUI.state.me.username.toLowerCase()}`;
    localStorage.setItem(key, "{bad-json");
    return key;
  }, LEASE_PREFIX);
  await clearMessage(page);
  await clickUpload(page);
  await waitMessage(page, "已上传到云端", 30000);
  await waitIdle(page);
  const afterCorrupt = await readLease(page);
  const revCorrupt = await cloudInfo(page);
  check("lease-corrupt", afterCorrupt === null && putCount === 1 && revCorrupt.revision === baseRev + 5,
    `key=${corruptKey} after=${afterCorrupt ? "exists" : "removed"} puts=${putCount} rev=${revCorrupt.revision}`);

  // 7) localStorage 写失败降级：租约键写不进去时不能阻断上传。
  resetNet(300);
  await mutate(page, "lease-write-fallback");
  await page.evaluate((prefix) => {
    window.__origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (String(key).startsWith(prefix)) throw new DOMException("quota", "QuotaExceededError");
      return window.__origSetItem.call(this, key, value);
    };
  }, LEASE_PREFIX);
  await clearMessage(page);
  await clickUpload(page);
  await waitMessage(page, "已上传到云端", 30000);
  await waitIdle(page);
  const afterWriteFail = await readLease(page);
  const revAfterWriteFail = await cloudInfo(page);
  await page.evaluate(() => { if (window.__origSetItem) Storage.prototype.setItem = window.__origSetItem; });
  check("lease-write-fallback", afterWriteFail === null && putCount === 1 && revAfterWriteFail.revision === baseRev + 6,
    `after=${afterWriteFail ? "exists" : "removed"} puts=${putCount} rev=${revAfterWriteFail.revision} base=${baseRev}`);

  // 8) 双标签互斥：两个标签同时点上传，只能一个 PUT，另一个拿到锁后跳过。
  const tabB = await ctx.newPage();
  tabB.on("pageerror", (e) => errors.push("tabB pageerror: " + e.message));
  tabB.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("tabB console: " + m.text());
  });
  await tabB.goto(BASE, { waitUntil: "load" });
  await waitForGame(tabB);
  await openAccount(tabB);
  await tabB.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    localStorage.setItem("gayme_account_autosync", "0");
    AccountUI.state.autoSync = false;
    AccountUI._tune({ minUploadIntervalMs: 0 });
  });
  await tabB.waitForFunction(() => !document.querySelector('[data-acct-action="upload"]').disabled, null, { timeout: 10000 });

  resetNet(700);
  await mutate(page, "lease-two-tabs");
  await page.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  await Promise.all([clearMessage(page), clearMessage(tabB)]);
  await Promise.all([clickUpload(page), clickUpload(tabB)]);
  await Promise.all([
    waitMessage(page, "已上传到云端|本机存档已是最新|另一个标签正在上传", 30000),
    waitMessage(tabB, "已上传到云端|本机存档已是最新|另一个标签正在上传", 30000),
  ]);
  const [msgA, msgB] = await Promise.all([
    page.evaluate(() => AccountUI.state.message?.text || ""),
    tabB.evaluate(() => AccountUI.state.message?.text || ""),
  ]);
  const afterTwoTabs = await readLease(page);
  check("lease-two-tabs", putCount === 1 && maxActivePuts === 1 && afterTwoTabs === null
    && [msgA, msgB].some((t) => t.includes("已上传到云端")) && [msgA, msgB].some((t) => t.includes("已是最新")),
  `puts=${putCount} maxActive=${maxActivePuts} after=${afterTwoTabs ? "exists" : "removed"} msgs=${JSON.stringify([msgA, msgB])}`);
  await tabB.close();

  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  const result = {
    ok: cases.every((c) => c.ok),
    base: BASE,
    version: health.version,
    user: USER,
    cases,
    errors,
    finishedAt: new Date().toISOString(),
  };
  await cleanup();
  result.cases = cases;
  result.ok = cases.every((c) => c.ok);
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(`RESULT ${result.ok ? "PASS" : "FAIL"} ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  if (!result.ok) process.exitCode = 1;
}

async function cleanup() {
  if (!ctx || deleted) return;
  try {
    const status = await page.evaluate(async (pwd) => {
      const r = await fetch("/api/account", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
        body: JSON.stringify({ password: pwd, ack: true }),
      });
      return r.status;
    }, PASSWORD);
    check("cleanup-delete", status === 200, `DELETE HTTP ${status}`);
    deleted = true;
  } catch (e) {
    addCase("cleanup", false, e?.stack || String(e));
  }
}

try {
  await main();
} catch (e) {
  addCase("fatal", false, e?.stack || String(e));
  try { await cleanup(); } catch (cleanupError) { addCase("cleanup", false, cleanupError?.message || String(cleanupError)); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({ ok: false, base: BASE, user: USER, cases, errors, finishedAt: new Date().toISOString() }, null, 2) + "\n").catch(() => {});
  console.log(`RESULT FAIL ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
}
