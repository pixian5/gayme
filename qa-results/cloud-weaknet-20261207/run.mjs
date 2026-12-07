/* 云存档弱网冒烟（v3.5.41，2026-12-07）
   目标：真实 Node 账号服务 + 临时 SQLite + Chromium/CDP，验证：
   1) 弱网（600ms 延迟 / 100kbps 下行 / 24kbps 上行）手动上传能在 30s 超时内成功；
   2) 离线时上传失败会显示“账号服务连接失败”，云端修订号不前进；
   3) 恢复网络后重试同一份本机存档成功，修订号前进，本机槽位不丢。
   边界：CDP 近似，不等于真机运营商网络；只跑单槽，不代表 9 槽/大包。 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = "/home/user/gayme-v3470";
const PORT = 19810 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = join(ROOT, "qa-results/cloud-weaknet-20261207");
const PASSWORD = "Passw0rd!";
const USER = `wn${Date.now().toString().slice(-8)}`;
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const responseErrors = [];
let server = null;
let tmpDir = null;
let browser = null;
let page = null;
let context = null;
let cdp = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const panelText = () => page.evaluate(() => document.querySelector("#cfg-account")?.innerText.replace(/\s+/g, " ") || "");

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

async function waitGame() {
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game)
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}

async function startGame(nodes) {
  await page.evaluate(() => {
    Saves.setFlag("tutorialSeen", true);
    Saves.updateSetting("bgm", false);
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);
    window.__game.newGame();
  });
  await page.waitForTimeout(300);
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

async function openAccount() {
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
}

async function register() {
  await openAccount();
  await page.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await page.fill(`${f} input[name="username"]`, USER);
  await page.fill(`${f} input[name="password"]`, PASSWORD);
  await page.fill(`${f} input[name="confirm"]`, PASSWORD);
  await page.click(`${f} button[type="submit"]`);
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 8000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 20000 });
  await page.waitForTimeout(400);
}

async function clickUpload() {
  await page.click('[data-acct-action="upload"]');
}

async function shotWithMessage(name) {
  // v3.5.43：不再 scrollIntoView；提示必须自己出现在 390×844 首屏里，截图才可信。
  const msg = page.locator("#cfg-account .acct-message");
  if (await msg.count()) {
    await msg.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: join(OUT, name), animations: "disabled" });
}

async function messageViewport() {
  const msg = page.locator("#cfg-account .acct-message");
  if (!(await msg.count())) return { count: 0, inFirstScreen: false };
  return msg.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      count: 1,
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      height: Math.round(r.height),
      viewportHeight: innerHeight,
      inFirstScreen: r.top >= 0 && r.bottom <= innerHeight && r.height > 0,
      text: (el.textContent || "").trim(),
    };
  });
}

async function waitRevision(min, timeout = 45000) {
  await page.waitForFunction((wanted) => Number(window.AccountUI?.state?.cloud?.revision || 0) >= wanted, min, { timeout });
}

async function cloudInfo() {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves/data", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json();
    const rec = (body && body.data && body.data.records) || {};
    const slots = rec.sakura_letters_saves_v2 ? rec.sakura_letters_saves_v2.slots.filter(Boolean) : [];
    return { status: r.status, revision: body?.save?.revision ?? null, cloudSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
}

async function setSlow() {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 600,
    downloadThroughput: Math.round((100 * 1024) / 8),
    uploadThroughput: Math.round((24 * 1024) / 8),
    connectionType: "cellular3g",
  });
}

async function setOffline() {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: "none",
  });
}

async function setOnline() {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: "wifi",
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const chrome = process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
  browser = await chromium.launch({ headless: true, executablePath: existsSync(chrome) ? chrome : undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-cloud-weaknet-"));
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

  context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED/.test(m.text())) return;
    consoleErrors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() < 400) return;
    if (r.url().includes("/api/saves/data") && r.status() === 404) return;
    responseErrors.push(`http ${r.status()} ${r.url()}`);
  });
  cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame();

  const initialSave = await startGame(8);
  await register();
  await openAccount();
  await clickUpload();
  await waitRevision(1);
  const firstCloud = await cloudInfo();
  addCase("normal-upload", "正常网络首次上传", firstCloud.revision >= 1 && firstCloud.cloudSlots === initialSave.filledSlots,
    `rev ${firstCloud.revision}；云端 ${firstCloud.cloudSlots} 槽；本机 ${initialSave.filledSlots} 槽`);

  // 1) 弱网手动上传
  await setSlow();
  const slowSave = await startGame(11);
  await openAccount();
  const slowStart = Date.now();
  await clickUpload();
  await waitRevision(2, 45000);
  const slowMs = Date.now() - slowStart;
  const slowCloud = await cloudInfo();
  await shotWithMessage("01-slow-upload.png");
  addCase("slow-upload", "弱网手动上传成功", slowCloud.revision >= 2 && slowMs < 30000,
    `rev ${slowCloud.revision}；耗时 ${slowMs}ms；云端 ${slowCloud.cloudSlots} 槽；本机 ${slowSave.filledSlots} 槽`, { slowMs });

  // 2) 离线失败
  await setOffline();
  const offlineSave = await startGame(14);
  await openAccount();
  const beforeOffline = await page.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  await clickUpload();
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("账号服务连接失败"), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  const offlineText = await panelText();
  const offlineState = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    localSlots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    slot0: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean)[0]?.nodeId || null,
  }));
  const offlineMsg = await messageViewport();
  await shotWithMessage("02-offline-upload-failed.png");
  addCase("offline-upload", "离线上传失败可提示且不改云端", /账号服务连接失败/.test(offlineText) && offlineState.revision === beforeOffline && offlineState.localSlots === offlineSave.filledSlots && offlineMsg.inFirstScreen,
    `提示“账号服务连接失败”；rev ${offlineState.revision}（前 ${beforeOffline}）；本机 ${offlineState.localSlots} 槽 ${offlineState.slot0}；提示 y=${offlineMsg.top}-${offlineMsg.bottom} / 视口 ${offlineMsg.viewportHeight}`, { offlineState, offlineMsg });

  // 3) 恢复网络后重试
  await setOnline();
  await openAccount();
  await clickUpload();
  await waitRevision(beforeOffline + 1, 45000);
  const retryCloud = await cloudInfo();
  const retryLocal = await page.evaluate(() => {
    const slots = Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean) || [];
    return { localSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
  await shotWithMessage("03-retry-upload-success.png");
  addCase("retry-upload", "恢复网络后重试成功", retryCloud.revision === beforeOffline + 1 && retryCloud.cloudSlots === retryLocal.localSlots,
    `rev ${retryCloud.revision}（前 ${beforeOffline}）；云端 ${retryCloud.cloudSlots} 槽 ${retryCloud.slot0}；本机 ${retryLocal.localSlots} 槽 ${retryLocal.slot0}`, { retryCloud, retryLocal });

  const result = {
    version: "3.5.43",
    base: BASE,
    viewport: "390x844",
    throttle: { latencyMs: 600, downloadKbps: 100, uploadKbps: 24 },
    user: USER,
    cases,
    pageErrors,
    consoleErrors,
    responseErrors,
    passed: cases.filter((c) => c.pass).length,
    total: cases.length,
    ok: cases.every((c) => c.pass) && pageErrors.length === 0 && consoleErrors.length === 0 && responseErrors.length === 0,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n");
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length} responseErrors=${responseErrors.length}`);
  if (!result.ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  addCase("harness", "流程未抛异常", false, e?.stack || String(e));
  if (page) await page.screenshot({ path: join(OUT, "FAIL-harness.png") }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({ cases, pageErrors, consoleErrors, responseErrors, ok: false }, null, 2) + "\n").catch(() => {});
  process.exitCode = 1;
} finally {
  await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
  try {
    server?.kill("SIGTERM");
    await new Promise((resolve) => { if (!server || server.exitCode !== null) return resolve(); server.once("exit", resolve); setTimeout(resolve, 3000); });
  } catch {}
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
}
