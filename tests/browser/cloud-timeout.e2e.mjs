/* 云存档上传超时 · 浏览器端到端（v3.5.44）
   目标：验证客户端 30s 超时不会把“服务端已写入、响应丢失”误报成失败：
   1) 服务端已提交但响应被拖过超时：客户端超时后核对云端 sha256，按成功收尾，修订号只前进一次；
   2) 请求未到服务端就超时：提示“上传超时，云端状态未确认”，修订号不动、本机存档不丢；
      恢复网络后重试同一份存档成功，修订号只前进一次。
   使用真实 Node 账号服务 + 临时 SQLite + Chromium，不碰线上库。
   运行：npm run test:cloud:timeout（可加 GAYME_QA_OUT=qa-results/cloud-timeout-20261207 存截图） */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 19740 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Passw0rd!";
const TIMEOUT_MS = 1200;                  // 测试用短超时，产品默认仍是 30s
const OUT = process.env.GAYME_QA_OUT ? join(ROOT, process.env.GAYME_QA_OUT) : "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let server = null;
let tmpDir = null;
let browser = null;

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

test.before(async () => {
  const { chromium } = await import("playwright");
  const localChromium = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
    "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
  ].find((p) => existsSync(p));
  browser = await chromium.launch({ ...(localChromium ? { executablePath: localChromium } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-cloud-timeout-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: join(tmpDir, "e2e.db"),
      GAYME_LOG_REQUESTS: "0",
      GAYME_RATE_SAVE_USER: "50",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", () => {});
  server.stderr.on("data", () => {});
  await waitHealth();
  if (OUT) await mkdir(OUT, { recursive: true });
});

test.after(async () => {
  try {
    server?.kill("SIGTERM");
    await new Promise((resolve) => {
      if (!server || server.exitCode !== null) return resolve();
      server.once("exit", resolve);
      setTimeout(resolve, 3000);
    });
  } catch { /* 已退出则忽略 */ }
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  await browser?.close();
});

async function newDevice() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  const page = await ctx.newPage();
  const errors = [];
  const saveStatuses = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    // 超时/主动 abort 会触发预期的网络错误提示。
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("console: " + m.text());
  });
  page.on("response", (r) => {
    const url = r.url();
    if (url.includes("/api/saves") && r.request().method() === "PUT") saveStatuses.push(r.status());
    if (r.status() < 400) return;
    if (url.includes("/api/saves") && (r.status() === 401 || r.status() === 404)) return;
    errors.push(`http ${r.status()} ${url}`);
  });
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 20000 });
  return { ctx, page, errors, saveStatuses };
}

async function startGame(page, nodes = 8) {
  await page.evaluate(() => {
    Saves.setFlag("tutorialSeen", true);
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await page.waitForTimeout(350);
  for (let i = 0; i < nodes; i += 1) {
    await page.evaluate(() => {
      const d = document.getElementById("dialog-box");
      if (d && !d.classList.contains("hidden")) d.click();
    });
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const d = document.getElementById("dialog-box");
      if (d && !d.classList.contains("hidden")) d.click();
    });
    await page.waitForTimeout(330);
  }
  await page.evaluate(() => window.__game.quickSave());
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const slots = Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean) || [];
    return { filledSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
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
}

async function waitRevision(page, revision, timeout = 20000) {
  await page.waitForFunction((want) => Number(window.AccountUI?.state?.cloud?.revision || 0) === want, revision, { timeout });
  await page.waitForTimeout(250);
}

async function cloudInfo(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null };
  });
}

async function messageViewport(page) {
  return page.locator("#cfg-account .acct-message").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), viewportHeight: innerHeight,
      inFirstScreen: r.top >= 0 && r.bottom <= innerHeight && r.height > 0, text: (el.textContent || "").trim() };
  });
}

async function shot(page, name) {
  if (!OUT) return;
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(OUT, name), animations: "disabled" });
}

test("上传超时：响应丢失可核对，未达服务端可重试", { timeout: 120000 }, async () => {
  const A = await newDevice();
  const user = `to${Date.now().toString().slice(-8)}`;
  const baseline = await startGame(A.page, 8);
  await register(A.page, user);
  await openAccount(A.page);
  await A.page.click('[data-acct-action="upload"]');
  await waitRevision(A.page, 1);
  assert.equal((await cloudInfo(A.page)).revision, 1, "前置：首次上传应为 rev1");

  await A.page.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);

  // 1) 服务端已提交，但响应被拖过客户端超时（模拟“提交成功、响应丢失”）
  let held = 0;
  const holdHandler = async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    held += 1;
    const response = await route.fetch();       // 服务端先真实提交
    await sleep(TIMEOUT_MS + 1600);             // 再把响应压过客户端的 30s/测试 1.2s 上限
    await route.fulfill({ response }).catch(() => {});
  };
  await A.page.route("**/api/saves", holdHandler);
  const committedSave = await startGame(A.page, 11);
  await openAccount(A.page);
  const t1 = Date.now();
  await A.page.click('[data-acct-action="upload"]');
  await A.page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("已上传到云端（超时后确认）"), null, { timeout: 15000 });
  const elapsed1 = Date.now() - t1;
  await waitRevision(A.page, 2);
  const meta1 = await cloudInfo(A.page);
  const msg1 = await messageViewport(A.page);
  const state1 = await A.page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    conflict: Boolean(window.AccountUI?.state?.conflict),
    localSlots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    slot0: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean)[0]?.nodeId || null,
  }));
  await shot(A.page, "01-timeout-committed.png");
  assert.equal(held, 1, "应只拦截一次 PUT");
  assert.ok(elapsed1 >= TIMEOUT_MS && elapsed1 < 6000, `超时确认耗时应约 ${TIMEOUT_MS}ms，实际 ${elapsed1}ms`);
  assert.equal(meta1.revision, 2, "响应丢失但服务端已提交，云端应为 rev2");
  assert.equal(state1.revision, 2, "客户端核对后应同步到 rev2");
  assert.equal(state1.conflict, false, "哈希一致时不应弹冲突");
  assert.equal(state1.localSlots, committedSave.filledSlots, "本机槽位不应丢");
  assert.match(msg1.text, /已上传到云端（超时后确认）/);
  assert.equal(msg1.inFirstScreen, true, "超时确认提示应在 390×844 首屏内");
  console.log(`CASE timeout-commit elapsed=${elapsed1}ms rev=${meta1.revision} localSlots=${state1.localSlots} conflict=${state1.conflict} msgY=${msg1.top}-${msg1.bottom}/${msg1.viewportHeight}`);
  await sleep(TIMEOUT_MS + 2000);
  await A.page.unroute("**/api/saves", holdHandler);

  // 2) 请求没有到服务端就超时：提示未确认，云端不动；恢复后重试成功
  let aborted = 0;
  const abortHandler = async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    aborted += 1;
    await sleep(TIMEOUT_MS + 1400);
    await route.abort("timedout").catch(() => {});
  };
  await A.page.route("**/api/saves", abortHandler);
  const pendingSave = await startGame(A.page, 14);
  await openAccount(A.page);
  const before = await cloudInfo(A.page);
  const t2 = Date.now();
  await A.page.click('[data-acct-action="upload"]');
  await A.page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("上传超时，云端状态未确认"), null, { timeout: 15000 });
  const elapsed2 = Date.now() - t2;
  const meta2 = await cloudInfo(A.page);
  const msg2 = await messageViewport(A.page);
  const state2 = await A.page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    localSlots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    slot0: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean)[0]?.nodeId || null,
  }));
  await shot(A.page, "02-timeout-unconfirmed.png");
  assert.equal(aborted, 1, "应只拦截一次 PUT");
  assert.ok(elapsed2 >= TIMEOUT_MS && elapsed2 < 6000, `超时提示耗时应约 ${TIMEOUT_MS}ms，实际 ${elapsed2}ms`);
  assert.equal(meta2.revision, before.revision, "请求未达服务端时云端修订号不应前进");
  assert.equal(state2.localSlots, pendingSave.filledSlots, "超时后本机槽位不应丢");
  assert.equal(state2.slot0, pendingSave.slot0, "超时后本机推进内容不应丢");
  assert.match(msg2.text, /上传超时，云端状态未确认/);
  assert.equal(msg2.inFirstScreen, true, "超时失败提示应在 390×844 首屏内");
  console.log(`CASE timeout-unconfirmed elapsed=${elapsed2}ms rev=${meta2.revision} localSlots=${state2.localSlots} msgY=${msg2.top}-${msg2.bottom}/${msg2.viewportHeight}`);
  await sleep(TIMEOUT_MS + 1800);
  await A.page.unroute("**/api/saves", abortHandler);

  await openAccount(A.page);
  await A.page.click('[data-acct-action="upload"]');
  await waitRevision(A.page, before.revision + 1, 30000);
  const retry = await cloudInfo(A.page);
  const retryLocal = await A.page.evaluate(() => {
    const slots = Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean) || [];
    return { localSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
  await shot(A.page, "03-timeout-retry-success.png");
  assert.equal(retry.revision, before.revision + 1, "恢复后重试应只前进一个修订号");
  assert.equal(retryLocal.localSlots, pendingSave.filledSlots, "重试后本机槽位应保持");
  assert.equal(retryLocal.slot0, pendingSave.slot0, "重试后本机推进内容应保持");
  assert.deepEqual(A.errors, [], "不应有页面/控制台/HTTP 异常");
  assert.ok(A.saveStatuses.every((s) => s === 200), `PUT 不应出现非 200：${A.saveStatuses.join(",")}`);
  assert.equal((await cloudInfo(A.page)).revision, 3, "最终云端应为 rev3");
  assert.equal((await A.page.evaluate(() => window.AccountUI.state.dirty)), false, "重试成功后不应仍待同步");
  console.log(`CASE timeout-retry rev=${retry.revision} localSlots=${retryLocal.localSlots} putStatuses=${A.saveStatuses.join(",")} errors=${A.errors.length}`);
  await A.ctx.close();
});
