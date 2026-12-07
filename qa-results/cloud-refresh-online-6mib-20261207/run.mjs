/* 线上验证：6 MiB 待核对上传跨刷新（v3.5.47）
   目标：真实主站、真实临时账号，构造并落盘 9 槽 × 200 条、精确 6 MiB 的存档；
   服务端已提交 rev2、客户端上传超时、第一次核对 GET 也被掐；刷新后启动用
   /api/auth/me 的 rev2+sha256 自动收尾：
   - PUT 只发 1 次，刷新后 revision 不重复前进；
   - 不弹 409 冲突，待核对键清除；
   - 9 槽 / 1800 条本机存档不丢。
   结束后注销临时账号并验证旧会话/重新登录 401。
   运行：node qa-results/cloud-refresh-online-6mib-20261207/run.mjs
*/
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.GAYME_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const OUT = new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `r6${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const SAVE_LIMIT = 6 * 1024 * 1024;
const TIMEOUT_MS = 8000;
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
}

const SLOT_NODES = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];

async function seedNineSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i += 1) {
    await p.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `六兆刷新 ${i + 1}`;
      snap.dialogPreview = `六兆-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `六兆-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base, node: SLOT_NODES[i] });
  }
  await p.evaluate(() => Saves._loadSaves());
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
  await p.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
}

async function cloudInfo(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null,
      slots: save?.progress?.slots ?? null, sha256: save?.sha256 || "" };
  });
}

async function shot(p, name) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(OUT, name), animations: "disabled" });
}

/* 构造 9 槽 × 200 条、落盘且可通过原生 exportData 复现的精确 6 MiB 存档。
   文本用重复 "a" 保证可压缩，localStorage 只存压缩后的 ZL1: 值；
   每次 import 后用 exportData 重新计量，按差值微调最后一条历史，直到精确 6291456 B。 */
async function installSixMiB(p, target) {
  return p.evaluate(async (target) => {
    const encoder = new TextEncoder();
    const base = Saves.exportData();
    const records = JSON.parse(JSON.stringify(base.records));
    const saves = records["sakura_letters_saves_v2"];
    if (!saves || !Array.isArray(saves.slots) || saves.slots.length !== 9) throw new Error("前置：导出数据应包含 9 个槽位");
    const perSlot = 200;
    for (const [i, slot] of saves.slots.entries()) {
      slot.history = Array.from({ length: perSlot }, (_, j) => ({
        speaker: j % 2 ? "诗雨" : "旁白", text: "a",
        nodeId: slot.nodeId || `prologue_${i + 1}`, ts: 1700000000000 + j,
      }));
    }
    const entries = saves.slots.flatMap((slot) => slot.history);
    const payload = { schemaVersion: base.schemaVersion, exportedAt: Date.now(), records };
    let bytes = encoder.encode(JSON.stringify(payload)).length;
    const delta = target - bytes;
    if (delta < 0) throw new Error(`目标 ${target} 小于空历史基线 ${bytes}`);
    const per = Math.floor(delta / entries.length);
    const rem = delta % entries.length;
    for (let i = 0; i < entries.length; i += 1) entries[i].text = "a".repeat(1 + per + (i < rem ? 1 : 0));

    let imported = false;
    let measured = 0;
    let attempts = 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      attempts = attempt + 1;
      payload.exportedAt = Date.now();
      imported = Saves.importData(payload);
      if (!imported) {
        const err = Saves.lastImportError;
        throw new Error(`importData 失败：${err?.key || "?"} ${err?.error?.name || ""} ${err?.error?.message || ""}`);
      }
      const actual = Saves.exportData();
      delete actual.currentSession;
      delete actual.incompleteKeys;
      measured = encoder.encode(JSON.stringify(actual)).length;
      const diff = target - measured;
      if (diff === 0) break;
      const last = entries[entries.length - 1];
      if (diff > 0) last.text += "a".repeat(diff);
      else last.text = last.text.slice(0, Math.max(0, last.text.length + diff));
    }
    const finalPayload = Saves.exportData();
    const exportBytes = encoder.encode(JSON.stringify(finalPayload)).length;
    const cloudPayload = JSON.parse(JSON.stringify(finalPayload));
    delete cloudPayload.currentSession;
    delete cloudPayload.incompleteKeys;
    const finalBytes = encoder.encode(JSON.stringify(cloudPayload)).length;
    const saveRaw = JSON.stringify(finalPayload.records["sakura_letters_saves_v2"]);
    const encoded = SavesCodec.encode(saveRaw);
    const slots = finalPayload.records["sakura_letters_saves_v2"].slots;
    return {
      imported,
      attempts,
      bytes: finalBytes,
      exportBytes,
      target,
      slots: slots.filter(Boolean).length,
      historyEntries: slots.reduce((n, s) => n + (s?.history?.length || 0), 0),
      saveRawBytes: encoder.encode(saveRaw).length,
      compressedLength: encoded.length,
      compressedPrefix: encoded.slice(0, 4),
    };
  }, target);
}

async function cleanup() {
  if (!ctx || deleted) return;
  try {
    const headers = { "X-Requested-With": "gayme-account", "Content-Type": "application/json" };
    const del = await ctx.request.delete(`${BASE}/api/account`, { headers, data: { ack: true, password: PASSWORD } });
    const text = await del.text().catch(() => "");
    check("cleanup-delete", del.status() === 200 && /"ok"\s*:\s*true/.test(text), `DELETE HTTP ${del.status()}`);
    const after = await ctx.request.get(`${BASE}/api/saves`, { headers: { "X-Requested-With": "gayme-account" } });
    check("cleanup-session-401", after.status() === 401, `旧会话 /api/saves HTTP ${after.status()}`);
    const relogin = await ctx.request.post(`${BASE}/api/auth/login`, { headers, data: { username: USER, password: PASSWORD } });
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
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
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
    if (r.url().includes("/api/saves") && r.status() === 401) return;
    errors.push(`http ${r.status()} ${r.url()}`);
  });

  await page.goto(BASE, { waitUntil: "load" });
  await waitForGame(page);
  await startGame(page, 8);
  await seedNineSlots(page);
  await register(page, USER);
  addCase("register", true, `user=${USER}`);

  await openAccount(page);
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => Number(window.AccountUI?.state?.cloud?.revision || 0) === 1, null, { timeout: 60000 });
  const baseline = await cloudInfo(page);
  check("baseline", baseline.status === 200 && baseline.revision === 1 && baseline.slots === 9,
    `rev=${baseline.revision} slots=${baseline.slots} bytes=${baseline.bytes}`);

  const payload = await installSixMiB(page, SAVE_LIMIT);
  check("payload-6mib", payload.imported && payload.bytes === SAVE_LIMIT && payload.slots === 9 && payload.historyEntries === 1800,
    `cloudBytes=${payload.bytes} exportBytes=${payload.exportBytes} slots=${payload.slots} entries=${payload.historyEntries} attempts=${payload.attempts} compressed=${payload.compressedLength}`);

  await openAccount(page);
  await page.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);

  let putCount = 0;
  let committed = false;
  let getBlocked = false;
  const handler = async (route) => {
    if (route.request().method() === "PUT") {
      putCount += 1;
      const response = await route.fetch();
      committed = true;
      await sleep(TIMEOUT_MS + 1600);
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
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("上传超时，云端状态未确认"), null, { timeout: 30000 });
  for (let i = 0; i < 80 && !getBlocked; i += 1) await sleep(100);
  const before = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    pending: (() => { try { return JSON.parse(localStorage.getItem("gayme_upload_uncertain") || "null"); } catch (_) { return null; } })(),
    slots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    histories: (Saves.exportData().records.sakura_letters_saves_v2?.slots || []).reduce((n, s) => n + (s?.history?.length || 0), 0),
  }));
  check("pending-put-count", putCount === 1, `PUT=${putCount}`);
  check("pending-get-blocked", getBlocked === true, `GET blocked=${getBlocked}`);
  check("pending-state", before.uncertain === true && before.revision === 1,
    `rev=${before.revision} uncertain=${before.uncertain} dirty=${before.dirty}`);
  check("pending-storage", before.pending?.username === USER
    && /^[a-f0-9]{64}$/.test(String(before.pending?.sha256 || ""))
    && /^[a-f0-9]{64}$/.test(String(before.pending?.localKey || ""))
    && before.pending?.baseRevision === 1,
    `user=${before.pending?.username} base=${before.pending?.baseRevision}`);
  check("pending-local", before.slots === 9 && before.histories === 1800, `slots=${before.slots} histories=${before.histories}`);
  await shot(page, "01-before-refresh-pending-6mib.png");

  await sleep(TIMEOUT_MS + 1600);
  await page.unroute("**/api/saves", handler);
  const committedCloud = await cloudInfo(page);
  check("server-committed", committed === true && committedCloud.revision === 2 && committedCloud.bytes === SAVE_LIMIT,
    `rev=${committedCloud.revision} bytes=${committedCloud.bytes} committed=${committed}`);
  check("server-sha", committedCloud.sha256 === before.pending?.sha256,
    `cloud=${String(committedCloud.sha256).slice(0, 12)}… pending=${String(before.pending?.sha256).slice(0, 12)}…`);

  await page.reload({ waitUntil: "load" });
  await waitForGame(page);
  await openAccount(page);
  await page.waitForFunction(() => typeof window.AccountUI?._tune === "function", null, { timeout: 20000 });
  await page.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("已上传到云端（断网恢复后确认）"), null, { timeout: 30000 });
  const resolved = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    conflict: Boolean(window.AccountUI?.state?.conflict),
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
    pending: localStorage.getItem("gayme_upload_uncertain"),
    slots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    histories: (Saves.exportData().records.sakura_letters_saves_v2?.slots || []).reduce((n, s) => n + (s?.history?.length || 0), 0),
    message: (document.querySelector("#cfg-account .acct-message")?.textContent || "").trim(),
  }));
  check("refresh-put-count", putCount === 1, `PUT=${putCount}`);
  check("refresh-revision", resolved.revision === 2, `rev=${resolved.revision}`);
  check("refresh-no-conflict", resolved.conflict === false, `conflict=${resolved.conflict}`);
  check("refresh-cleared", resolved.uncertain === false && resolved.dirty === false && resolved.pending === null,
    `uncertain=${resolved.uncertain} dirty=${resolved.dirty} pending=${resolved.pending}`);
  check("refresh-local", resolved.slots === 9 && resolved.histories === 1800, `slots=${resolved.slots} histories=${resolved.histories}`);
  check("refresh-message", /已上传到云端（断网恢复后确认）/.test(resolved.message), resolved.message);
  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await shot(page, "02-after-refresh-resolved-6mib.png");

  const finalCloud = await cloudInfo(page);
  check("final-cloud", finalCloud.status === 200 && finalCloud.revision === 2 && finalCloud.bytes === SAVE_LIMIT,
    `rev=${finalCloud.revision} bytes=${finalCloud.bytes}`);

  await cleanup();
  const ok = cases.every((c) => c.ok);
  await writeFile(join(OUT, "result.json"), JSON.stringify({ ok, base: BASE, version, user: USER, payload, startedAt, finishedAt: new Date().toISOString(), cases }, null, 2) + "\n");
  console.log(`RESULT ${ok ? "PASS" : "FAIL"} ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER} version=${version}`);
  if (!ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  addCase("fatal", false, e?.stack || String(e));
  try { if (ctx) await cleanup(); } catch (cleanupError) { addCase("cleanup", false, cleanupError?.message || String(cleanupError)); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({ ok: false, base: BASE, user: USER, startedAt, finishedAt: new Date().toISOString(), cases }, null, 2) + "\n").catch(() => {});
  console.log(`RESULT FAIL ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
}
