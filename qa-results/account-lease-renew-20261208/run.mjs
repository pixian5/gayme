/* v3.5.57 localStorage 租约续租（heartbeat）专项。
   目的：把上传拉长到超过 40s 心跳间隔，确认租约 expires 会被续到 now+120s，
   而不是只靠初始 120s TTL 硬撑；同时确认任务结束后心跳停止、租约释放。

   默认产品 PUT 超时是 30s，小于 40s 心跳，因此正常路径不会触发续租。
   本脚本通过 AccountUI._tune({ uploadTimeoutMs: 60000 }) 把上限放宽，
   并用 46s 的 PUT 延迟制造可观察的续租窗口。这是故障注入/边界验证，
   不代表默认 30s 超时下会走到心跳。

   运行前：
   GAYME_ACCOUNT_PORT=19405 GAYME_DB_PATH=/tmp/gayme-lease-renew-20261208/test.db \
   GAYME_LOG_LEVEL=warn node server/index.mjs

   再运行：
   BASE=http://127.0.0.1:19405 \
   CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
   GAYME_OUT=$PWD/qa-results/account-lease-renew-20261208 \
   node qa-results/account-lease-renew-20261208/run.mjs
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://127.0.0.1:19405";
const OUT = process.env.GAYME_OUT || new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `lr${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const EXPECTED_VERSION = process.env.EXPECTED_VERSION || "3.5.57";
const LEASE_PREFIX = "gayme_cloud_upload_lock:";
const PUT_DELAY_MS = Number(process.env.PUT_DELAY_MS || 46000);
const MID_WAIT_MS = Number(process.env.MID_WAIT_MS || 42000);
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
  page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("console: " + m.text());
  });

  // 在页面脚本运行前包住 setItem，记录每一次租约写入的时间与 expires。
  await page.addInitScript((prefix) => {
    window.__leaseWrites = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (String(key).startsWith(prefix)) {
        let expires = null;
        try { expires = JSON.parse(String(value)).expires; } catch { /* 坏值也记录 */ }
        window.__leaseWrites.push({
          t: performance.now(),
          wall: Date.now(),
          key: String(key),
          owner: (() => { try { return JSON.parse(String(value)).owner || ""; } catch { return ""; } })(),
          expires,
          value: String(value).slice(0, 160),
        });
      }
      return orig.call(this, key, value);
    };
  }, LEASE_PREFIX);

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

  // 基线上传：先拿 rev1，随后关闭 Web Locks，只测 localStorage 心跳。
  await openAccount(page);
  await page.evaluate(() => { if (!AccountUI.state.dirty) localStorage.setItem("gayme_cloud_dirty", "1"); });
  await uploadAndWait(page);
  const baseInfo = await cloudInfo(page);
  check("baseline", baseInfo.status === 200 && Number(baseInfo.revision) >= 1,
    `rev=${baseInfo.revision} status=${baseInfo.status}`);
  const baseRev = Number(baseInfo.revision);

  await page.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    localStorage.setItem("gayme_account_autosync", "0");
    AccountUI.state.autoSync = false;
    AccountUI._tune({ uploadTimeoutMs: 60000, minUploadIntervalMs: 0 });
    window.__leaseWrites.length = 0;
  });
  await page.bringToFront();

  // 1) 46s PUT：40s 心跳应在请求仍进行时写入第二份租约，expires 往后推 120s。
  resetNet(PUT_DELAY_MS);
  await mutate(page, "lease-heartbeat");
  await clearMessage(page);
  const startedAt = Date.now();
  await clickUpload(page);
  await page.waitForFunction((prefix) => Object.keys(localStorage).some((k) => k.startsWith(prefix)), LEASE_PREFIX, { timeout: 5000 });
  const initialLease = await readLease(page);
  const initialWrite = await page.evaluate(() => window.__leaseWrites[0] || null);
  check("heartbeat-initial", Boolean(initialLease?.owner) && Number(initialLease.expires) - Date.now() > 100000,
    `owner=${String(initialLease?.owner).slice(0, 8)} ttlLeft=${Number(initialLease?.expires) - Date.now()}ms writes=${await page.evaluate(() => window.__leaseWrites.length)}`);

  await page.waitForTimeout(MID_WAIT_MS);
  const mid = await page.evaluate((prefix) => ({
    writes: window.__leaseWrites.slice(),
    lease: (() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith(prefix));
      if (!key) return null;
      try { return { key, ...JSON.parse(localStorage.getItem(key)) }; } catch { return { key, raw: localStorage.getItem(key) }; }
    })(),
  }), LEASE_PREFIX);
  const heartbeatWrites = mid.writes.filter((w) => w.t >= (initialWrite?.t || 0) + 35000);
  const heartbeat = heartbeatWrites[0];
  const renewDelta = heartbeat && initialLease ? Number(heartbeat.expires) - Number(initialLease.expires) : 0;
  check("heartbeat-renewed", mid.writes.length >= 2 && Boolean(heartbeat) && renewDelta >= 30000
    && mid.lease?.owner === initialLease?.owner && Number(mid.lease?.expires) > Number(initialLease?.expires) + 20000,
  `writes=${mid.writes.length} heartbeatAt=${heartbeat ? Math.round(heartbeat.t - (initialWrite?.t || 0)) : "none"}ms renewDelta=${renewDelta}ms leaseOwner=${String(mid.lease?.owner).slice(0, 8)}`);

  // 2) 请求完成后应释放租约、心跳停止；再等 2s 不应出现新的租约写入。
  await waitMessage(page, "已上传到云端", 30000);
  await waitIdle(page);
  const finishedAt = Date.now();
  const afterLease = await readLease(page);
  const writesAtFinish = await page.evaluate(() => window.__leaseWrites.length);
  await page.waitForTimeout(2000);
  const writesAfterWait = await page.evaluate(() => window.__leaseWrites.length);
  const finalInfo = await cloudInfo(page);
  check("heartbeat-finish", afterLease === null && putCount === 1 && finalInfo.revision === baseRev + 1
    && writesAfterWait === writesAtFinish && finishedAt - startedAt >= 44000,
  `afterLease=${afterLease ? "exists" : "removed"} puts=${putCount} rev=${finalInfo.revision} writes=${writesAtFinish}->${writesAfterWait} elapsed=${finishedAt - startedAt}ms`);

  // 3) 心跳写入的 expires 应比初始值晚约一个心跳周期，而不是不变。
  check("heartbeat-timing", Number(heartbeat?.t || 0) - Number(initialWrite?.t || 0) >= 38000
    && Number(heartbeat?.t || 0) - Number(initialWrite?.t || 0) <= 46000,
  `heartbeatAt=${heartbeat ? Math.round(heartbeat.t - (initialWrite?.t || 0)) : "none"}ms`);

  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  const result = {
    ok: cases.every((c) => c.ok),
    base: BASE,
    version: health.version,
    user: USER,
    tuning: { uploadTimeoutMs: 60000, putDelayMs: PUT_DELAY_MS, midWaitMs: MID_WAIT_MS },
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
