/* 云存档并发验收（v3.5.41，2026-12-07 11:xx）
   目标：
   1) 6 个客户端同一 baseRevision 同时 PUT：只能 1 个 200，其余 409 save_conflict，修订号只前进 1；
   2) PUT 与 20 个 GET 并发：每个 GET 只能看到完整的 revN 或 revN+1，不能看到半个包/串包；
   3) 两台真实浏览器同时上传：一台成功、一台冲突；冲突方显式“用本机覆盖云端”后 rev 再前进 1，内容为最后覆盖方。
   边界：本地 Node 账号服务 + 临时 SQLite + Chromium；不是线上账号/真机，不是多进程共享同一 DB。 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = "/home/user/gayme-v3470";
const PORT = 19960 + Math.floor(Math.random() * 30);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = join(ROOT, "qa-results/cloud-concurrent-20261207");
const PASSWORD = "Passw0rd!";
const USER = `cc${Date.now().toString().slice(-8)}`;
const cases = [];
const pageErrors = [];
let server = null;
let tmpDir = null;
let browser = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function addCase(id, name, pass, detail, extra = {}) {
  cases.push({ id, name, pass: Boolean(pass), detail, ...extra });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${name}：${detail}`);
}

async function waitHealth(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch { /* 服务尚未监听 */ }
    await sleep(200);
  }
  throw new Error("账号服务启动超时");
}

async function newDevice(label) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource/.test(m.text())) return;
    errors.push(`${label} console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() < 500 || r.url().includes("/api/saves")) return;
    errors.push(`${label} http ${r.status()} ${r.url()}`);
  });
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
  return { ctx, page, errors };
}

async function startGame(page) {
  await page.evaluate(() => {
    Saves.setFlag("tutorialSeen", true);
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await page.waitForFunction(() => window.__game.state.inGame, null, { timeout: 20000 });
  await page.waitForTimeout(700);
}

async function seedOne(page, name = "并发-base") {
  const base = await page.evaluate(() => window.__game.snapshot());
  await page.evaluate(({ base, name }) => {
    const snap = JSON.parse(JSON.stringify(base));
    snap.nodeId = "prologue_1";
    snap.sceneLabel = "并发场景";
    snap.dialogPreview = "并发测试-" + name;
    if (!Saves.save(0, snap)) throw new Error("保存槽 1 失败");
    if (!Saves.renameSave(0, name)) throw new Error("命名槽 1 失败");
  }, { base, name });
}

async function openAccount(page) {
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
}

async function register(page, username) {
  await openAccount(page);
  await page.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await page.fill(`${f} input[name="username"]`, username);
  await page.fill(`${f} input[name="password"]`, PASSWORD);
  await page.fill(`${f} input[name="confirm"]`, PASSWORD);
  await page.click(`${f} button[type="submit"]`);
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 8000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 20000 });
  await page.waitForTimeout(500);
}

async function login(page, username) {
  await openAccount(page);
  await page.waitForSelector('form[data-acct-form="login"]', { timeout: 20000 });
  const f = 'form[data-acct-form="login"]';
  await page.fill(`${f} input[name="username"]`, username);
  await page.fill(`${f} input[name="password"]`, PASSWORD);
  await page.click(`${f} button[type="submit"]`);
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已登录"), null, { timeout: 20000 });
  await page.waitForTimeout(600);
}

async function manualUpload(page) {
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 30000 });
  await page.waitForTimeout(350);
}

async function download(page, expectedCount) {
  await page.click('[data-acct-action="download"]');
  await page.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 20000 });
  await page.click('[data-acct-action="download-confirm"]');
  await page.waitForFunction(() => document.getElementById("flash-hint")?.textContent.includes("云端存档已恢复"), null, { timeout: 30000 });
  await page.waitForFunction((n) => {
    const slots = Saves.data && Saves.data.slots;
    return Array.isArray(slots) && slots.length === 9 && slots.filter(Boolean).length === n;
  }, expectedCount, { timeout: 30000 });
  await page.waitForTimeout(500);
}

async function cloudOf(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves/data", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const rec = body && body.data && body.data.records;
    const data = rec && rec.sakura_letters_saves_v2;
    return {
      status: r.status,
      revision: body?.save?.revision ?? null,
      name: data?.slots?.[0]?.name ?? null,
      nodeId: data?.slots?.[0]?.nodeId ?? null,
      slots: Array.isArray(data?.slots) ? data.slots.length : null,
      error: body?.error?.code ?? null,
    };
  });
}

async function versionsOf(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves/versions", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    return { status: r.status, currentRevision: body?.currentRevision ?? body?.data?.currentRevision ?? null, revisions: (body?.versions || body?.data?.versions || []).map((v) => v.revision) };
  });
}

async function apiRace(page, baseRevision) {
  const base = await page.evaluate(() => Saves.exportData());
  const payloads = await page.evaluate(({ base }) => {
    const out = [];
    for (let i = 0; i < 6; i++) {
      const p = JSON.parse(JSON.stringify(base));
      const slot = p.records.sakura_letters_saves_v2.slots[0];
      slot.name = `并发-${i}`;
      slot.nodeId = `prologue_${i + 1}`;
      p.records.sakura_letters_saves_v2.lastSlot = 0;
      out.push(p);
    }
    return out;
  }, { base });
  const results = await page.evaluate(async ({ payloads, baseRevision }) => Promise.all(payloads.map(async (p) => {
    const r = await fetch("/api/saves", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      credentials: "include",
      body: JSON.stringify({ data: p, baseRevision, force: false }),
    });
    const body = await r.json().catch(() => ({}));
    return { status: r.status, code: body?.error?.code ?? null, revision: body?.save?.revision ?? null, serverRevision: body?.error?.data?.serverRevision ?? null };
  })), { payloads, baseRevision });
  return { payloads, results };
}

async function readDuringPut(page, baseRevision, name) {
  const base = await page.evaluate(() => Saves.exportData());
  const payload = await page.evaluate(({ base, name }) => {
    const p = JSON.parse(JSON.stringify(base));
    p.records.sakura_letters_saves_v2.slots[0].name = name;
    p.records.sakura_letters_saves_v2.slots[0].nodeId = "prologue_9";
    return p;
  }, { base, name });
  return page.evaluate(async ({ payload, baseRevision }) => {
    const putPromise = fetch("/api/saves", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      credentials: "include",
      body: JSON.stringify({ data: payload, baseRevision, force: false }),
    }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
    const getPromises = Array.from({ length: 20 }, () => fetch("/api/saves/data", {
      headers: { "X-Requested-With": "gayme-account" }, credentials: "include",
    }).then(async (r) => {
      const body = await r.json().catch(() => ({}));
      const data = body?.data?.records?.sakura_letters_saves_v2;
      return { status: r.status, revision: body?.save?.revision ?? null, name: data?.slots?.[0]?.name ?? null, hasData: Boolean(data) };
    }));
    const [put, ...gets] = await Promise.all([putPromise, ...getPromises]);
    return { put: { status: put.status, revision: put.body?.save?.revision ?? null, code: put.body?.error?.code ?? null }, gets };
  }, { payload, baseRevision });
}

async function waitUploadOutcome(page) {
  await page.waitForFunction(() => {
    const t = document.querySelector("#cfg-account")?.innerText || "";
    return t.includes("已上传到云端") || t.includes("云端已被其它设备更新");
  }, null, { timeout: 30000 });
  await page.waitForTimeout(300);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const chrome = process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
  browser = await chromium.launch({ headless: true, executablePath: existsSync(chrome) ? chrome : undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-concurrent-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: { ...process.env, GAYME_ACCOUNT_PORT: String(PORT), GAYME_DB_PATH: join(tmpDir, "e2e.db"), GAYME_LOG_REQUESTS: "0", GAYME_RATE_SAVE_USER: "50" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", () => {});
  server.stderr.on("data", () => {});
  await waitHealth();

  const A = await newDevice("A");
  await startGame(A.page);
  await seedOne(A.page);
  await openAccount(A.page);
  await register(A.page, USER);
  await A.page.evaluate(() => window.__game.closeOverlay());
  await openAccount(A.page);
  await manualUpload(A.page);
  const base1 = await cloudOf(A.page);
  addCase("setup", "初始 rev1 与单槽", base1.status === 200 && base1.revision === 1 && base1.name === "并发-base" && base1.slots === 9,
    `rev ${base1.revision}；槽 1=${base1.name}；slots=${base1.slots}`);

  // 1) 6 个同 baseRevision 的 PUT 同时发出
  const race = await apiRace(A.page, 1);
  const ok = race.results.filter((r) => r.status === 200);
  const conflicts = race.results.filter((r) => r.status === 409 && r.code === "save_conflict");
  const winnerIndex = race.results.findIndex((r) => r.status === 200);
  const cloud2 = await cloudOf(A.page);
  const versions2 = await versionsOf(A.page);
  const expectedWinnerName = `并发-${winnerIndex}`;
  const raceOk = ok.length === 1 && conflicts.length === 5 && ok[0].revision === 2
    && cloud2.revision === 2 && cloud2.name === expectedWinnerName
    && versions2.currentRevision === 2 && versions2.revisions.length === 1 && versions2.revisions[0] === 1;
  addCase("api-race", "6 并发同 base PUT 只允许 1 个成功", raceOk,
    `200=${ok.length}、409=${conflicts.length}；rev2 胜者=${cloud2.name}；历史=${versions2.revisions.join(",")}`,
    { results: race.results, winnerIndex, cloud: cloud2, versions: versions2 });

  // 2) 1 个 PUT 与 20 个 GET 并发：只能看到完整旧版或完整新版
  const read = await readDuringPut(A.page, 2, "并发-读一致");
  const validReads = read.gets.filter((g) => g.status === 200 && g.hasData
    && ((g.revision === 2 && g.name === "并发-" + winnerIndex) || (g.revision === 3 && g.name === "并发-读一致")));
  const cloud3 = await cloudOf(A.page);
  const readOk = read.put.status === 200 && read.put.revision === 3
    && validReads.length === 20 && cloud3.revision === 3 && cloud3.name === "并发-读一致";
  addCase("read-consistency", "PUT 期间 20 个 GET 只读到完整 rev", readOk,
    `PUT=${read.put.status}/rev${read.put.revision}；GET 完整 ${validReads.length}/20（rev2/rev3 均可）；最终 rev${cloud3.revision}`,
    { read, cloud: cloud3 });

  // 3) 两台真实浏览器从同一 rev3 同时上传
  const C = await newDevice("C");
  const D = await newDevice("D");
  await login(C.page, USER);
  await login(D.page, USER);
  await download(C.page, 1);
  await download(D.page, 1);
  await C.page.evaluate(() => { Saves.renameSave(0, "双设备-C"); });
  await D.page.evaluate(() => { Saves.renameSave(0, "双设备-D"); });
  await C.page.evaluate(() => window.__game.closeOverlay());
  await D.page.evaluate(() => window.__game.closeOverlay());
  await openAccount(C.page);
  await openAccount(D.page);
  await Promise.all([
    C.page.click('[data-acct-action="upload"]'),
    D.page.click('[data-acct-action="upload"]'),
  ]);
  await Promise.all([waitUploadOutcome(C.page), waitUploadOutcome(D.page)]);
  const cText = await C.page.locator("#cfg-account").innerText();
  const dText = await D.page.locator("#cfg-account").innerText();
  const cWin = cText.includes("已上传到云端");
  const dWin = dText.includes("已上传到云端");
  const cConflict = cText.includes("云端已被其它设备更新");
  const dConflict = dText.includes("云端已被其它设备更新");
  const cloud4 = await cloudOf(C.page);
  const exactlyOne = cWin !== dWin && cConflict !== dConflict;
  const conflictPage = cWin ? D.page : C.page;
  const winnerName = cWin ? "双设备-C" : "双设备-D";
  const loserName = cWin ? "双设备-D" : "双设备-C";
  const uiConflictOk = exactlyOne && cloud4.revision === 4 && cloud4.name === winnerName
    && (cWin ? dConflict : cConflict);
  addCase("ui-conflict", "两台浏览器同时上传：1 成功 1 冲突", uiConflictOk,
    `C=${cWin ? "成功" : "冲突"}、D=${dWin ? "成功" : "冲突"}；云端 rev${cloud4.revision} 胜者=${cloud4.name}`);
  await conflictPage.screenshot({ path: join(OUT, "01-ui-conflict.png"), animations: "disabled" });

  // 4) 冲突方显式 force 覆盖
  const beforeForce = await cloudOf(conflictPage);
  await conflictPage.click('[data-acct-action="upload-force"]');
  await conflictPage.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 30000 });
  await conflictPage.waitForTimeout(400);
  const cloud5 = await cloudOf(conflictPage);
  const conflictTextAfter = await conflictPage.locator("#cfg-account").innerText();
  const forceOk = beforeForce.revision === 4 && cloud5.revision === 5 && cloud5.name === loserName
    && conflictTextAfter.includes("已上传到云端");
  addCase("ui-force", "冲突方显式覆盖推进 rev5", forceOk,
    `覆盖前 rev${beforeForce.revision}=${beforeForce.name}；覆盖后 rev${cloud5.revision}=${cloud5.name}`);
  await conflictPage.screenshot({ path: join(OUT, "02-ui-force.png"), animations: "disabled" });

  // 5) 两台设备自动同步同时触发：只能一台推进 rev，另一台自动暂停等选择
  const E = await newDevice("E");
  const F = await newDevice("F");
  await login(E.page, USER);
  await login(F.page, USER);
  await download(E.page, 1);
  await download(F.page, 1);
  await E.page.evaluate(() => AccountUI._tune({ minUploadIntervalMs: 0 }));
  await F.page.evaluate(() => AccountUI._tune({ minUploadIntervalMs: 0 }));
  await E.page.evaluate(() => document.querySelector("[data-acct-auto]").click());
  await F.page.evaluate(() => document.querySelector("[data-acct-auto]").click());
  await E.page.evaluate(() => { Saves.renameSave(0, "自动-E"); });
  await F.page.evaluate(() => { Saves.renameSave(0, "自动-F"); });
  await E.page.waitForTimeout(7000);
  const eState = await E.page.evaluate(() => ({ paused: AccountUI.state.autoPaused, conflict: Boolean(AccountUI.state.conflict), rev: AccountUI.state.cloud?.revision ?? null, dirty: AccountUI.state.dirty }));
  const fState = await F.page.evaluate(() => ({ paused: AccountUI.state.autoPaused, conflict: Boolean(AccountUI.state.conflict), rev: AccountUI.state.cloud?.revision ?? null, dirty: AccountUI.state.dirty }));
  const cloud6 = await cloudOf(E.page);
  const autoWinner = cloud6.name === "自动-E" ? "E" : cloud6.name === "自动-F" ? "F" : "?";
  const autoOk = cloud6.revision === 6 && autoWinner !== "?"
    && (autoWinner === "E" ? (!eState.paused && fState.paused) : (eState.paused && !fState.paused))
    && eState.conflict !== fState.conflict;
  addCase("auto-sync-race", "两台设备自动同步同时触发只推进一次", autoOk,
    `云端 rev${cloud6.revision}=${cloud6.name}；E paused=${eState.paused}/conflict=${eState.conflict}；F paused=${fState.paused}/conflict=${fState.conflict}`);
  const autoLoserPage = autoWinner === "E" ? F.page : E.page;
  await openAccount(autoLoserPage);
  await autoLoserPage.screenshot({ path: join(OUT, "03-auto-conflict.png"), animations: "disabled" });

  const result = {
    version: "3.5.41",
    base: BASE,
    user: USER,
    cases,
    pageErrors: [...A.errors, ...C.errors, ...D.errors, ...E.errors, ...F.errors],
    passed: cases.filter((c) => c.pass).length,
    total: cases.length,
    ok: cases.every((c) => c.pass) && A.errors.length === 0 && C.errors.length === 0 && D.errors.length === 0 && E.errors.length === 0 && F.errors.length === 0,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n");
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${result.pageErrors.length}`);
  await A.ctx.close();
  await C.ctx.close();
  await D.ctx.close();
  await E.ctx.close();
  await F.ctx.close();
  if (!result.ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  addCase("harness", "流程未抛异常", false, e?.stack || String(e));
  await writeFile(join(OUT, "result.json"), JSON.stringify({ cases, ok: false, error: String(e) }, null, 2) + "\n").catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  try {
    server?.kill("SIGTERM");
    await new Promise((resolve) => { if (!server || server.exitCode !== null) return resolve(); server.once("exit", resolve); setTimeout(resolve, 3000); });
  } catch {}
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
}
