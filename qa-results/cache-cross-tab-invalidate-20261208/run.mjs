/* v3.5.58 跨标签缓存失效专项：
   A/B 两标签共享 localStorage，A 改设置（非存档键），B 必须让本机 payload 缓存失效，
   且不能被误标成“待上传存档”；B 下一次手动上传必须带上 A 改后的设置。
   另验证 A 清空本机后，B 也会因云端记录键被删除而失效。 */
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const PORT = 19410 + Math.floor(Math.random() * 40);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
const OUT = process.env.GAYME_OUT || new URL(".", import.meta.url).pathname;
const USER = `ci${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const cases = [];
const errors = [];
let server;
let browser;
let tmpDir;
let pageA;
let pageB;
let deleted = false;

function check(name, ok, detail) {
  cases.push({ name, ok: Boolean(ok), detail });
  console.log(`CASE ${name} ${ok ? "PASS" : "FAIL"} ${detail || ""}`.trim());
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitHealth() {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) return; } catch {}
    await sleep(200);
  }
  throw new Error("服务启动超时");
}
async function waitGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}
async function openAccount(p) {
  await p.evaluate(() => window.__game.openOverlay("config"));
  await p.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
  await p.waitForFunction(() => window.AccountUI && AccountUI.state && AccountUI.state.ready, null, { timeout: 20000 });
}
async function clickUpload(p) {
  await p.evaluate(() => document.querySelector('[data-acct-action="upload"]')?.click());
}
async function waitRevision(p, rev) {
  await p.waitForFunction((n) => Number(AccountUI?.state?.cloud?.revision || 0) === n, rev, { timeout: 30000 });
}
async function stats(p) {
  return p.evaluate(() => AccountUI._cacheStats());
}
async function cloudSetting(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves/data", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const rec = body?.data?.records || {};
    return { status: r.status, revision: body?.save?.revision ?? null,
      textSpeed: rec["sakura_letters_settings_v2"]?.textSpeed ?? null };
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  if (!process.env.BASE) {
    tmpDir = await mkdtemp(join(tmpdir(), "gayme-cache-inv-"));
    server = spawn(process.execPath, ["server/index.mjs"], {
      cwd: ROOT,
      env: { ...process.env, GAYME_ACCOUNT_PORT: String(PORT), GAYME_DB_PATH: join(tmpDir, "qa.db"), GAYME_LOG_LEVEL: "warn" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    server.stderr.on("data", (c) => { const t = String(c || "").trim(); if (t) console.error("[server]", t); });
  }
  await waitHealth();

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  pageA = await ctx.newPage();
  pageA.on("pageerror", (e) => errors.push("A pageerror: " + e.message));
  pageA.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED/.test(m.text())) return;
    errors.push("A console: " + m.text());
  });
  await pageA.goto(BASE, { waitUntil: "load" });
  await waitGame(pageA);
  await pageA.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await pageA.waitForTimeout(350);
  await pageA.evaluate(() => window.__game.quickSave());
  await openAccount(pageA);
  await pageA.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await pageA.fill(`${f} input[name="username"]`, USER);
  await pageA.fill(`${f} input[name="password"]`, PASSWORD);
  await pageA.fill(`${f} input[name="confirm"]`, PASSWORD);
  await pageA.click(`${f} button[type="submit"]`);
  await pageA.locator(".acct-code").waitFor({ state: "visible", timeout: 12000 });
  await pageA.click('[data-acct-action="finish-register"]');
  await pageA.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
  await pageA.evaluate(() => { localStorage.setItem("gayme_cloud_dirty", "1"); });
  await clickUpload(pageA);
  await waitRevision(pageA, 1);
  check("baseline-upload", true, "rev=1");

  pageB = await ctx.newPage();
  pageB.on("pageerror", (e) => errors.push("B pageerror: " + e.message));
  pageB.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED/.test(m.text())) return;
    errors.push("B console: " + m.text());
  });
  await pageB.goto(BASE, { waitUntil: "load" });
  await waitGame(pageB);
  await openAccount(pageB);
  await pageB.waitForFunction(() => Boolean(AccountUI?.state?.me), null, { timeout: 20000 });

  // 先让 B 走一次完整上传，把 buildCloudPayload 缓存热起来。
  await pageB.evaluate(() => {
    localStorage.setItem("gayme_cloud_dirty", "1");
    AccountUI.state.dirty = true;
  });
  await clickUpload(pageB);
  await waitRevision(pageB, 2);
  const warm = await stats(pageB);
  check("b-cache-warm", warm.payloadMiss >= 1, `payloadMiss=${warm.payloadMiss} epoch=${warm.epoch}`);

  const genBefore = await pageB.evaluate(() => Number(AccountUI.state.dirtyGen || 0));
  const invBefore = warm.invalidations;
  const missBefore = warm.payloadMiss;

  // A 改设置：同源 storage 事件会到 B；B 必须失效，但不能标脏。
  await pageA.evaluate(() => { if (!Saves.updateSetting("textSpeed", 43)) throw new Error("设置写入失败"); });
  await pageB.waitForFunction((n) => AccountUI._cacheStats().invalidations > n, invBefore, { timeout: 5000 });
  const after = await stats(pageB);
  const genAfter = await pageB.evaluate(() => Number(AccountUI.state.dirtyGen || 0));
  const dirtyAfter = await pageB.evaluate(() => Boolean(AccountUI.state.dirty));
  check("cross-tab-invalidate", after.invalidations > invBefore,
    `invalidations ${invBefore}->${after.invalidations}`);
  check("cross-tab-not-dirty", genAfter === genBefore && dirtyAfter === false,
    `dirtyGen ${genBefore}->${genAfter} dirty=${dirtyAfter}`);

  // B 再上传：必须重新打包，并把 A 写的 43 带上云端。
  await pageB.evaluate(() => {
    localStorage.setItem("gayme_cloud_dirty", "1");
    AccountUI.state.dirty = true;
  });
  await clickUpload(pageB);
  await waitRevision(pageB, 3);
  const afterMiss = await stats(pageB);
  const remote = await cloudSetting(pageB);
  check("rebuild-after-invalidate", afterMiss.payloadMiss > missBefore,
    `payloadMiss ${missBefore}->${afterMiss.payloadMiss}`);
  check("remote-settings-updated", remote.revision === 3 && remote.textSpeed === 43,
    `rev=${remote.revision} textSpeed=${remote.textSpeed}`);

  // A 清空本机：删除云端记录键也应让 B 失效（不是只有 dirty=1 才失效）。
  const clearInv = await stats(pageB);
  await pageA.evaluate(() => { if (!Saves.clearAll()) throw new Error("clearAll 失败"); });
  await pageB.waitForFunction((n) => AccountUI._cacheStats().invalidations > n, clearInv.invalidations, { timeout: 5000 });
  const afterClear = await stats(pageB);
  check("cross-tab-clear-invalidate", afterClear.invalidations > clearInv.invalidations,
    `invalidations ${clearInv.invalidations}->${afterClear.invalidations}`);

  const status = await pageA.evaluate(async (pwd) => {
    const r = await fetch("/api/account", {
      method: "DELETE", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      body: JSON.stringify({ password: pwd, ack: true }),
    });
    return r.status;
  }, PASSWORD);
  deleted = status === 200;
  check("cleanup-delete", deleted, `DELETE HTTP ${status}`);
  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  const result = { ok: cases.every((c) => c.ok), version: "3.5.58", user: USER, cases, errors, finishedAt: new Date().toISOString() };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(`RESULT ${result.ok ? "PASS" : "FAIL"} ${cases.filter((c) => c.ok).length}/${cases.length}`);
  if (!result.ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  check("fatal", false, e?.stack || String(e));
  try {
    if (pageA && !deleted) {
      const status = await pageA.evaluate(async (pwd) => {
        const r = await fetch("/api/account", { method: "DELETE", credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
          body: JSON.stringify({ password: pwd, ack: true }) });
        return r.status;
      }, PASSWORD).catch(() => null);
      deleted = status === 200;
    }
  } catch {}
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({ ok: false, cases, errors, finishedAt: new Date().toISOString() }, null, 2) + "\n").catch(() => {});
  console.log(`RESULT FAIL ${cases.filter((c) => c.ok).length}/${cases.length}`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  try { server?.kill("SIGTERM"); } catch {}
  await new Promise((r) => { if (!server || server.exitCode !== null) return r(); server.once("exit", r); setTimeout(r, 3000); });
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
}
