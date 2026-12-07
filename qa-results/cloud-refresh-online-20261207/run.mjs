/* 线上验证：待核对上传跨刷新（v3.5.47）
   目标：在真实主站上复现“服务端已提交、客户端超时、第一次核对 GET 也失败”，
   刷新页面后由启动阶段用 /api/auth/me 的 revision+sha256 自动收尾：
   - PUT 只发 1 次，刷新后 revision 不重复前进；
   - 不弹 409 冲突，待核对键被清除；
   - 本机槽位不丢。
   结束后注销本次临时账号，并验证旧会话 401、重新登录 401。
   运行：node qa-results/cloud-refresh-online-20261207/run.mjs
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.GAYME_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const OUT = new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `rf${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const TIMEOUT_MS = 1200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const startedAt = new Date().toISOString();
let browser;
let ctx;
let page;
let deleted = false;

function addCase(name, ok, detail) {
  cases.push({ name, ok, detail });
  console.log(`CASE ${name} ${ok ? "PASS" : "FAIL"} ${detail || ""}`.trim());
}
function check(name, cond, detail) {
  addCase(name, Boolean(cond), detail);
  assert.ok(cond, `${name}: ${detail || "断言失败"}`);
}

async function waitForGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}

async function startGame(p, nodes = 8) {
  await p.evaluate(() => {
    Saves.setFlag("tutorialSeen", true);
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await p.waitForTimeout(350);
  for (let i = 0; i < nodes; i += 1) {
    await p.evaluate(() => {
      const d = document.getElementById("dialog-box");
      if (d && !d.classList.contains("hidden")) d.click();
    });
    await p.waitForTimeout(120);
    await p.evaluate(() => {
      const d = document.getElementById("dialog-box");
      if (d && !d.classList.contains("hidden")) d.click();
    });
    await p.waitForTimeout(330);
  }
  await p.evaluate(() => window.__game.quickSave());
  await p.waitForTimeout(250);
  return p.evaluate(() => {
    const slots = Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean) || [];
    return { filledSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
}

async function openAccount(p) {
  await p.evaluate(() => window.__game.openOverlay("config"));
  await p.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
}

async function register(p, username) {
  await openAccount(p);
  await p.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await p.fill(`${f} input[name="username"]`, username);
  await p.fill(`${f} input[name="password"]`, PASSWORD);
  await p.fill(`${f} input[name="confirm"]`, PASSWORD);
  await p.click(`${f} button[type="submit"]`);
  await p.locator(".acct-code").waitFor({ state: "visible", timeout: 10000 });
  await p.click('[data-acct-action="finish-register"]');
  await p.waitForSelector(".acct-block-title", { timeout: 20000 });
}

async function cloudInfo(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null };
  });
}

async function shot(p, name) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(OUT, name), animations: "disabled" });
}

async function cleanup() {
  if (!ctx || deleted) return;
  try {
    const headers = { "X-Requested-With": "gayme-account", "Content-Type": "application/json" };
    const del = await ctx.request.delete(`${BASE}/api/account`, {
      headers,
      data: { ack: true, password: PASSWORD },
    });
    const delText = await del.text().catch(() => "");
    check("cleanup-delete", del.status() === 200 && /"ok"\s*:\s*true/.test(delText), `DELETE HTTP ${del.status()}`);
    const after = await ctx.request.get(`${BASE}/api/saves`, { headers: { "X-Requested-With": "gayme-account" } });
    check("cleanup-session-401", after.status() === 401, `旧会话 /api/saves HTTP ${after.status()}`);
    const relogin = await ctx.request.post(`${BASE}/api/auth/login`, {
      headers,
      data: { username: USER, password: PASSWORD },
    });
    check("cleanup-relogin-401", relogin.status() === 401, `重新登录 HTTP ${relogin.status()}`);
    deleted = true;
  } catch (e) {
    addCase("cleanup", false, e?.stack || String(e));
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const versionRes = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
  const version = (await versionRes.text()).trim();
  const healthRes = await fetch(`${BASE}/api/health`, { cache: "no-store" });
  const health = await healthRes.json().catch(() => ({}));
  check("health", versionRes.ok && health.ok === true && health.version === version,
    `version=${version} health=${healthRes.status}/${health.version || "?"}/${health.database || "?"}`);

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: "zh-CN",
  });
  page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("console: " + m.text());
  });
  page.on("response", (r) => {
    if (r.status() < 400) return;
    const url = r.url();
    if (url.includes("/api/saves") && r.status() === 401) return;
    errors.push(`http ${r.status()} ${url}`);
  });

  await page.goto(BASE, { waitUntil: "load" });
  await waitForGame(page);
  const baseline = await startGame(page, 8);
  await register(page, USER);
  addCase("register", true, `user=${USER}`);

  await openAccount(page);
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => Number(window.AccountUI?.state?.cloud?.revision || 0) === 1, null, { timeout: 30000 });
  const first = await cloudInfo(page);
  check("initial-upload", first.status === 200 && first.revision === 1, `rev=${first.revision} bytes=${first.bytes}`);

  await page.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);
  const pendingSave = await startGame(page, 11);
  await openAccount(page);

  let putCount = 0;
  let committed = false;
  let getBlocked = false;
  const handler = async (route) => {
    if (route.request().method() === "PUT") {
      putCount += 1;
      const response = await route.fetch();       // 真实主站先提交
      committed = true;
      await sleep(TIMEOUT_MS + 1600);             // 让浏览器客户端先超时
      await route.fulfill({ response }).catch(() => {});
      return;
    }
    if (route.request().method() === "GET" && committed && !getBlocked) {
      getBlocked = true;
      await route.abort("failed").catch(() => {});
      return;
    }
    return route.continue();
  };
  await page.route("**/api/saves", handler);
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("上传超时，云端状态未确认"), null, { timeout: 20000 });
  for (let i = 0; i < 50 && !getBlocked; i += 1) await sleep(100);
  const before = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    pending: (() => { try { return JSON.parse(localStorage.getItem("gayme_upload_uncertain") || "null"); } catch (_) { return null; } })(),
    slots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
  }));
  check("pending-put-count", putCount === 1, `PUT=${putCount}`);
  check("pending-get-blocked", getBlocked === true, `GET blocked=${getBlocked}`);
  check("pending-state", before.uncertain === true && before.dirty === true && before.revision === 1,
    `rev=${before.revision} uncertain=${before.uncertain} dirty=${before.dirty}`);
  check("pending-storage", before.pending?.username === USER
    && /^[a-f0-9]{64}$/.test(String(before.pending?.sha256 || ""))
    && /^[a-f0-9]{64}$/.test(String(before.pending?.localKey || ""))
    && before.pending?.baseRevision === 1,
    `user=${before.pending?.username} base=${before.pending?.baseRevision}`);
  check("pending-slots", before.slots === pendingSave.filledSlots, `localSlots=${before.slots}`);
  await shot(page, "01-before-refresh-pending.png");

  await sleep(TIMEOUT_MS + 1400);
  await page.unroute("**/api/saves", handler);
  const committedCloud = await cloudInfo(page);
  check("server-committed", committed === true && committedCloud.revision === 2,
    `serverRev=${committedCloud.revision} committed=${committed}`);

  await page.reload({ waitUntil: "load" });
  await waitForGame(page);
  await openAccount(page);
  await page.waitForFunction(() => typeof window.AccountUI?._tune === "function", null, { timeout: 20000 });
  await page.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("已上传到云端（断网恢复后确认）"), null, { timeout: 25000 });
  const resolved = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    conflict: Boolean(window.AccountUI?.state?.conflict),
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    pending: localStorage.getItem("gayme_upload_uncertain"),
    slots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    message: (document.querySelector("#cfg-account .acct-message")?.textContent || "").trim(),
  }));
  check("refresh-put-count", putCount === 1, `PUT=${putCount}（刷新后不应再 PUT）`);
  check("refresh-revision", resolved.revision === 2, `rev=${resolved.revision}`);
  check("refresh-no-conflict", resolved.conflict === false, `conflict=${resolved.conflict}`);
  check("refresh-cleared", resolved.uncertain === false && resolved.dirty === false && resolved.pending === null,
    `uncertain=${resolved.uncertain} dirty=${resolved.dirty} pending=${resolved.pending}`);
  check("refresh-slots", resolved.slots === pendingSave.filledSlots, `localSlots=${resolved.slots}`);
  check("refresh-message", /已上传到云端（断网恢复后确认）/.test(resolved.message), resolved.message);
  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await shot(page, "02-after-refresh-resolved.png");

  const finalCloud = await cloudInfo(page);
  check("final-cloud", finalCloud.status === 200 && finalCloud.revision === 2, `rev=${finalCloud.revision}`);

  await cleanup();
  const ok = cases.every((c) => c.ok);
  await writeFile(join(OUT, "result.json"), JSON.stringify({
    ok,
    base: BASE,
    version,
    user: USER,
    startedAt,
    finishedAt: new Date().toISOString(),
    cases,
  }, null, 2) + "\n");
  console.log(`RESULT ${ok ? "PASS" : "FAIL"} ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER} version=${version}`);
  if (!ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  addCase("fatal", false, e?.stack || String(e));
  try { if (ctx) await cleanup(); } catch (cleanupError) { addCase("cleanup", false, cleanupError?.message || String(cleanupError)); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({
    ok: false, base: BASE, user: USER, startedAt, finishedAt: new Date().toISOString(), cases,
  }, null, 2) + "\n").catch(() => {});
  console.log(`RESULT FAIL ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
}
