/* v3.5.57 标签崩溃后的 localStorage 租约专项。
   目标：真实崩溃一个正在上传的标签，验证：
   1. 崩溃不会走 finally 释放租约，lease 仍归崩溃标签；
   2. 新标签立即上传会在默认 45s 等待上限内失败，提示“另一个标签正在上传”；
   3. 崩溃租约不会续租，等到 120s TTL 到期后新标签可接管并成功上传；
   4. 接管后 lease 释放，云端只多一个 revision。

   为了让“崩溃瞬间”可控，PUT 在 Playwright 路由层被扣住，不发给服务端；
   崩溃后主动 abort，确保服务端不会收到这个半途请求。

   运行前：
   GAYME_ACCOUNT_PORT=19406 GAYME_DB_PATH=/tmp/gayme-lease-crash-20261208/test.db \
   GAYME_LOG_LEVEL=warn node server/index.mjs

   再运行：
   BASE=http://127.0.0.1:19406 \
   CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
   GAYME_OUT=$PWD/qa-results/account-lease-crash-20261208 \
   node qa-results/account-lease-crash-20261208/run.mjs
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://127.0.0.1:19406";
const OUT = process.env.GAYME_OUT || new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `lc${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const EXPECTED_VERSION = process.env.EXPECTED_VERSION || "3.5.57";
const LEASE_PREFIX = "gayme_cloud_upload_lock:";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const errors = [];
let browser;
let ctx;
let pageA;
let pageB;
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
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null };
  });
}
async function readLease(p) {
  return p.evaluate((prefix) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(prefix));
    if (!key) return null;
    try { return { key, ...JSON.parse(localStorage.getItem(key)) }; }
    catch { return { key, raw: localStorage.getItem(key) }; }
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
  pageA = await ctx.newPage();
  pageA.on("pageerror", (e) => errors.push("A pageerror: " + e.message));
  pageA.on("crash", () => { /* 预期事件 */ });
  pageA.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT|Target crashed/.test(m.text())) return;
    errors.push("A console: " + m.text());
  });

  // 可控制的路由：holdPut=true 时把 PUT 扣在路由层，崩溃后 abort，服务端永远收不到。
  let putDelayMs = 0;
  let putCount = 0;
  let holdPut = false;
  let heldResolve = null;
  let heldCount = 0;
  const resetNet = (delayMs = 0) => { putDelayMs = delayMs; putCount = 0; };
  const releaseHeld = () => {
    const resolve = heldResolve;
    heldResolve = null;
    resolve?.();
  };
  await ctx.route("**/api/saves", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    putCount += 1;
    try {
      if (holdPut) {
        heldCount += 1;
        await new Promise((resolve) => { heldResolve = resolve; });
        await route.abort("failed");
        return;
      }
      if (putDelayMs > 0) await sleep(putDelayMs);
      await route.continue();
    } catch (_) { /* 页面崩溃后请求可能已取消 */ }
  });

  await pageA.goto(BASE, { waitUntil: "load" });
  await waitForGame(pageA);
  await pageA.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await pageA.waitForTimeout(350);
  await pageA.evaluate(() => window.__game.quickSave());
  await register(pageA);
  addCase("register", true, `user=${USER}`);

  // 基线上传 rev1。
  await openAccount(pageA);
  await pageA.evaluate(() => { if (!AccountUI.state.dirty) localStorage.setItem("gayme_cloud_dirty", "1"); });
  await uploadAndWait(pageA);
  const baseInfo = await cloudInfo(pageA);
  check("baseline", baseInfo.status === 200 && Number(baseInfo.revision) >= 1,
    `rev=${baseInfo.revision} status=${baseInfo.status}`);
  const baseRev = Number(baseInfo.revision);

  await pageA.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    localStorage.setItem("gayme_account_autosync", "0");
    AccountUI.state.autoSync = false;
    AccountUI._tune({ minUploadIntervalMs: 0 });
  });
  await pageA.bringToFront();

  // 1) A 标签拿租约并发起 PUT；PUT 被路由扣住，确认 lease 已写入。
  await mutate(pageA, "lease-crash");
  resetNet(0);
  holdPut = true;
  await clearMessage(pageA);
  await clickUpload(pageA);
  await pageA.waitForFunction((prefix) => Object.keys(localStorage).some((k) => k.startsWith(prefix)), LEASE_PREFIX, { timeout: 5000 });
  const waitPutDeadline = Date.now() + 10000;
  while (putCount === 0 && Date.now() < waitPutDeadline) await sleep(20);
  const beforeCrash = await readLease(pageA);
  const ttlAtAcquire = Number(beforeCrash?.expires) - Date.now();
  check("crash-lease-acquired", putCount === 1 && heldCount === 1 && Boolean(beforeCrash?.owner)
    && ttlAtAcquire > 100000,
  `puts=${putCount} held=${heldCount} owner=${String(beforeCrash?.owner).slice(0, 8)} ttlLeft=${ttlAtAcquire}ms`);

  // 2) 真正崩溃渲染进程；崩溃后不执行 finally，lease 必须留下。
  const cdp = await ctx.newCDPSession(pageA);
  let crashed = false;
  pageA.once("crash", () => { crashed = true; });
  await Promise.race([
    cdp.send("Page.crash").catch(() => {}),
    sleep(3000),
  ]);
  for (let i = 0; i < 100 && !crashed; i += 1) await sleep(20);
  releaseHeld();
  holdPut = false;
  await sleep(500);
  check("crash-event", crashed, `crashed=${crashed} puts=${putCount} held=${heldCount}`);

  // 3) 新标签 B 打开同一浏览器上下文；lease 仍在，owner 是已崩溃标签。
  pageB = await ctx.newPage();
  pageB.on("pageerror", (e) => errors.push("B pageerror: " + e.message));
  pageB.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT|Target crashed/.test(m.text())) return;
    errors.push("B console: " + m.text());
  });
  await pageB.goto(BASE, { waitUntil: "load" });
  await waitForGame(pageB);
  await openAccount(pageB);
  // B 也必须禁用 Web Locks，否则它拿到的是浏览器在崩溃时自动释放的 Web Lock，
  // 会直接上传成功，绕开要验证的 localStorage 崩溃租约。
  await pageB.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    localStorage.setItem("gayme_account_autosync", "0");
    AccountUI.state.autoSync = false;
  });
  await pageB.bringToFront();
  const leaseAfterCrash = await readLease(pageB);
  const dirtyAfterCrash = await pageB.evaluate(() => Boolean(AccountUI.state.dirty));
  check("crash-lease-survives", Boolean(leaseAfterCrash?.owner) && leaseAfterCrash.owner === beforeCrash?.owner
    && Number(leaseAfterCrash.expires) === Number(beforeCrash?.expires) && dirtyAfterCrash,
  `ownerSame=${leaseAfterCrash?.owner === beforeCrash?.owner} expiresSame=${Number(leaseAfterCrash?.expires) === Number(beforeCrash?.expires)} dirty=${dirtyAfterCrash}`);

  // 4) B 立刻手动上传：默认等待上限 45s，小于 120s TTL，所以在租约到期前失败。
  resetNet(0);
  await clearMessage(pageB);
  const firstAttemptStart = Date.now();
  await clickUpload(pageB);
  await waitMessage(pageB, "另一个标签正在上传", 55000);
  const firstAttemptMs = Date.now() - firstAttemptStart;
  const leaseAfterTimeout = await readLease(pageB);
  check("crash-immediate-timeout", firstAttemptMs >= 44000 && firstAttemptMs <= 50000 && putCount === 0
    && leaseAfterTimeout?.owner === beforeCrash?.owner,
  `timeout=${firstAttemptMs}ms puts=${putCount} owner=${String(leaseAfterTimeout?.owner).slice(0, 8)}`);

  // 5) 等 TTL 到期。崩溃标签不会续租，expires 应保持不变。
  const remaining = Math.max(0, Number(beforeCrash.expires) - Date.now() + 700);
  await sleep(remaining);
  const leaseAtExpiry = await readLease(pageB);
  check("crash-no-heartbeat", leaseAtExpiry?.owner === beforeCrash?.owner
    && Number(leaseAtExpiry.expires) === Number(beforeCrash.expires)
    && Number(leaseAtExpiry.expires) <= Date.now(),
  `ownerSame=${leaseAtExpiry?.owner === beforeCrash?.owner} expiresSame=${Number(leaseAtExpiry?.expires) === Number(beforeCrash?.expires)} expired=${Number(leaseAtExpiry?.expires) <= Date.now()}`);

  // 6) TTL 到期后 B 重试：接管 lease，上传成功，云端只多一个 revision。
  resetNet(300);
  await clearMessage(pageB);
  const retryStart = Date.now();
  await clickUpload(pageB);
  await waitMessage(pageB, "已上传到云端", 30000);
  await waitIdle(pageB);
  const retryMs = Date.now() - retryStart;
  const afterRetryLease = await readLease(pageB);
  const finalInfo = await cloudInfo(pageB);
  check("crash-takeover", retryMs < 10000 && putCount === 1 && afterRetryLease === null
    && finalInfo.revision === baseRev + 1,
  `retry=${retryMs}ms puts=${putCount} afterLease=${afterRetryLease ? "exists" : "removed"} rev=${finalInfo.revision} base=${baseRev}`);

  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  const result = {
    ok: cases.every((c) => c.ok),
    base: BASE,
    version: health.version,
    user: USER,
    timing: {
      leaseTtlMs: ttlAtAcquire,
      immediateTimeoutMs: firstAttemptMs,
      waitedForExpiryMs: remaining,
      retryMs,
    },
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
    if (!pageB || pageB.isClosed()) throw new Error("没有可用的 B 标签执行注销");
    const status = await pageB.evaluate(async (pwd) => {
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
