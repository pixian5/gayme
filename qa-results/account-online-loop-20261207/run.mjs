/* 线上正式账号闭环（v3.5.43，2026-12-07）
   目标：在主站真实账号服务上跑一次完整闭环：
   注册临时账号 → 上传存档 → 断网后上传失败（提示必须在 390×844 首屏）→
   恢复网络重试成功 → 注销临时账号并清云端数据。
   边界：这是真实生产账号库，使用一次性临时账号；结束后必须注销。
   不是真机运营商网络，断网用 CDP Network.emulateNetworkConditions 模拟。 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PROD_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const ROOT = "/home/user/gayme-v3470";
const OUT = join(ROOT, "qa-results/account-online-loop-20261207");
const PASSWORD = "Passw0rd!";
const USER = `loop${Date.now().toString().slice(-8)}`;
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
const dialogs = [];
let browser = null;
let context = null;
let page = null;
let cdp = null;
let registered = false;
let deleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const panelText = () => page.evaluate(() => document.querySelector("#cfg-account")?.innerText.replace(/\s+/g, " ") || "");

function addCase(id, name, pass, detail, extra = {}) {
  cases.push({ id, name, pass: Boolean(pass), detail, ...extra });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${name}：${detail}`);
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
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 10000 });
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
  await page.waitForTimeout(400);
  registered = true;
}

async function clickUpload() {
  await page.click('[data-acct-action="upload"]');
}

async function shot(name) {
  // 不滚动到提示；提示必须自己出现在首屏，截图才可信。
  await page.waitForTimeout(250);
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
    const body = await r.json().catch(() => ({}));
    const rec = (body && body.data && body.data.records) || {};
    const slots = rec.sakura_letters_saves_v2 ? rec.sakura_letters_saves_v2.slots.filter(Boolean) : [];
    return { status: r.status, revision: body?.save?.revision ?? null, cloudSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
}

async function setOffline() {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0, connectionType: "none",
  });
}

async function setOnline() {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1, connectionType: "wifi",
  });
}

async function deleteAccount() {
  await setOnline().catch(() => {});
  await openAccount();
  const form = page.locator('form[data-acct-form="delete"]');
  await form.waitFor({ state: "visible", timeout: 10000 });
  await form.scrollIntoViewIfNeeded();
  const ack = form.locator('input[name="ack"]');
  await ack.evaluate((el) => el.click());
  await form.locator('input[name="password"]').fill(PASSWORD);
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("账号已注销"), null, { timeout: 20000 });
  deleted = true;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const version = (await (await fetch(`${BASE}/VERSION`, { cache: "no-store" })).text()).trim();
  const health = await (await fetch(`${BASE}/api/health`, { cache: "no-store" })).json();
  addCase("health", "主站健康与版本", health.ok === true && health.version === version,
    `version=${version}；health.version=${health.version}；database=${health.database}`);

  const chrome = process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
  browser = await chromium.launch({ headless: true, executablePath: existsSync(chrome) ? chrome : undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  page = await context.newPage();
  page.on("dialog", async (d) => { dialogs.push(d.message()); await d.accept(); });
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (/Navigated away|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|Failed to load resource/.test(m.text())) return;
    consoleErrors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() < 400) return;
    // 未登录/注销后的 401、无云端数据的 404 都是预期状态，不算异常。
    if (r.url().includes("/api/saves/data") && (r.status() === 404 || r.status() === 401)) return;
    if (r.url().includes("/api/me") && r.status() === 401) return;
    httpErrors.push(`http ${r.status()} ${r.url()}`);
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
  await shot("01-register-upload-success.png");
  addCase("normal-upload", "真实账号首次上传", firstCloud.revision >= 1 && firstCloud.cloudSlots === initialSave.filledSlots,
    `rev ${firstCloud.revision}；云端 ${firstCloud.cloudSlots} 槽；本机 ${initialSave.filledSlots} 槽`);

  await setOffline();
  const offlineSave = await startGame(14);
  await openAccount();
  const beforeOffline = await page.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  await clickUpload();
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("账号服务连接失败"), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const offlineText = await panelText();
  const offlineState = await page.evaluate(() => ({
    revision: Number(window.AccountUI?.state?.cloud?.revision || 0),
    localSlots: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean).length || 0,
    slot0: Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean)[0]?.nodeId || null,
  }));
  const offlineMsg = await messageViewport();
  await shot("02-offline-upload-failed.png");
  addCase("offline-upload", "离线上传失败且提示首屏可见", /账号服务连接失败/.test(offlineText)
    && offlineState.revision === beforeOffline && offlineState.localSlots === offlineSave.filledSlots && offlineMsg.inFirstScreen,
    `提示“账号服务连接失败”；rev ${offlineState.revision}（前 ${beforeOffline}）；本机 ${offlineState.localSlots} 槽 ${offlineState.slot0}；提示 y=${offlineMsg.top}-${offlineMsg.bottom} / 视口 ${offlineMsg.viewportHeight}`,
    { offlineState, offlineMsg });

  await setOnline();
  await openAccount();
  await clickUpload();
  await waitRevision(beforeOffline + 1, 45000);
  const retryCloud = await cloudInfo();
  const retryLocal = await page.evaluate(() => {
    const slots = Saves.exportData().records.sakura_letters_saves_v2?.slots.filter(Boolean) || [];
    return { localSlots: slots.length, slot0: slots[0]?.nodeId || null };
  });
  await shot("03-retry-upload-success.png");
  addCase("retry-upload", "恢复网络后重试成功", retryCloud.revision === beforeOffline + 1 && retryCloud.cloudSlots === retryLocal.localSlots,
    `rev ${retryCloud.revision}（前 ${beforeOffline}）；云端 ${retryCloud.cloudSlots} 槽 ${retryCloud.slot0}；本机 ${retryLocal.localSlots} 槽 ${retryLocal.slot0}`,
    { retryCloud, retryLocal });

  await deleteAccount();
  await shot("04-account-deleted.png");
  const afterDelete = await page.evaluate(async () => {
    const r = await fetch("/api/saves/data", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    return { status: r.status };
  });
  addCase("delete-account", "临时账号注销并清云端", deleted && afterDelete.status === 401,
    `删除后 /api/saves/data=${afterDelete.status}；dialogs=${dialogs.length}`);
}

let error = null;
try {
  await main();
} catch (e) {
  error = e;
  addCase("harness", "流程未抛异常", false, e?.stack || String(e));
  if (page) await page.screenshot({ path: join(OUT, "FAIL-harness.png") }).catch(() => {});
  // 尽力清理：只要进过注册流程，就尝试恢复网络并注销临时账号。
  if (registered && !deleted && page) {
    try { await deleteAccount(); addCase("cleanup", "异常后仍注销临时账号", true, "已注销"); }
    catch (cleanupError) { addCase("cleanup", "异常后仍注销临时账号", false, cleanupError?.message || String(cleanupError)); }
  }
} finally {
  const result = {
    version: (await fetch(`${BASE}/VERSION`, { cache: "no-store" }).then((r) => r.text()).catch(() => "unknown")).trim(),
    base: BASE,
    viewport: "390x844",
    user: USER,
    registered,
    deleted,
    cases,
    dialogs,
    pageErrors,
    consoleErrors,
    httpErrors,
    passed: cases.filter((c) => c.pass).length,
    total: cases.length,
    ok: !error && cases.every((c) => c.pass) && pageErrors.length === 0 && consoleErrors.length === 0 && httpErrors.length === 0 && deleted,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n").catch(() => {});
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n").catch(() => {});
  await writeFile(join(OUT, "console.txt"), JSON.stringify({ pageErrors, consoleErrors, httpErrors, dialogs }, null, 2) + "\n").catch(() => {});
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length} httpErrors=${httpErrors.length} deleted=${deleted}`);
  await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
  if (!result.ok) process.exitCode = 1;
}
