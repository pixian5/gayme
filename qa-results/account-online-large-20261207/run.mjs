/* 线上正式账号大包闭环（v3.5.44，2026-12-07）
   目标：在主站真实账号服务上传 9 槽 × 200 条长历史的精确 6 MiB 存档：
   注册临时账号 → 上传 6 MiB → 云端字节/9 槽/1800 条历史核对 → 6 MiB+1 被拒 → 注销清云端。
   边界：6 MiB 包只在页面内构造后替换 Saves.exportData，不写 localStorage；不是本机容量证明。
   使用一次性生产账号，结束后必须注销。 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PROD_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const ROOT = "/home/user/gayme-v3470";
const OUT = join(ROOT, "qa-results/account-online-large-20261207");
const PASSWORD = "Passw0rd!";
const USER = `big${Date.now().toString().slice(-8)}`;
const SAVE_LIMIT = 6 * 1024 * 1024;
const SLOT_NODES = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
const dialogs = [];
const savesPutStatuses = [];
let browser = null;
let context = null;
let page = null;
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
}

async function seedNineSlots() {
  const base = await page.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i += 1) {
    await page.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `大包验收 ${i + 1}`;
      snap.dialogPreview = `大包验收-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `大包-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base, node: SLOT_NODES[i] });
  }
  await page.evaluate(() => Saves._loadSaves());
  const count = await page.evaluate(() => Saves.data.slots.filter(Boolean).length);
  if (count !== 9) throw new Error(`本机应有 9 槽，实际 ${count}`);
}

/* 构造 9 槽 × 200 条长历史，精确命中 targetBytes；只替换 exportData，不写 localStorage。 */
async function installPayload(targetBytes) {
  return page.evaluate((target) => {
    const original = window.__cloudLargeOriginalExport || Saves.exportData.bind(Saves);
    window.__cloudLargeOriginalExport = original;
    const base = original();
    const records = JSON.parse(JSON.stringify(base.records));
    const saves = records["sakura_letters_saves_v2"];
    if (!saves || !Array.isArray(saves.slots) || saves.slots.length !== 9) {
      throw new Error("前置：导出数据应包含 9 个槽位");
    }
    const slots = saves.slots;
    const perSlot = 200;
    for (const [i, slot] of slots.entries()) {
      slot.history = Array.from({ length: perSlot }, (_, j) => ({
        speaker: j % 2 ? "诗雨" : "旁白",
        text: "",
        nodeId: slot.nodeId || `prologue_${i + 1}`,
        ts: 1700000000000 + j,
      }));
    }
    const totalEntries = slots.length * perSlot;
    const build = (extra, remainder) => {
      let n = 0;
      for (const slot of slots) {
        for (const entry of slot.history) {
          entry.text = "x".repeat(extra + (n < remainder ? 1 : 0));
          n += 1;
        }
      }
      return { schemaVersion: base.schemaVersion, exportedAt: base.exportedAt, records };
    };
    const encoder = new TextEncoder();
    let payload = build(0, 0);
    let size = encoder.encode(JSON.stringify(payload)).length;
    const delta = target - size;
    if (delta < 0) throw new Error(`目标 ${target} 小于空历史基线 ${size}`);
    const per = Math.floor(delta / totalEntries);
    const remainder = delta % totalEntries;
    payload = build(per, remainder);
    size = encoder.encode(JSON.stringify(payload)).length;
    if (size !== target) throw new Error(`构造字节数 ${size} 不等于目标 ${target}`);
    window.__cloudLargePayload = payload;
    Saves.exportData = () => payload;
    return { bytes: size, slots: slots.length, historyEntries: totalEntries };
  }, targetBytes);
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

async function waitRevision(min, timeout = 90000) {
  await page.waitForFunction((wanted) => Number(window.AccountUI?.state?.cloud?.revision || 0) >= wanted, min, { timeout });
}

async function cloudMeta() {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null,
      slots: save?.progress?.slots ?? null, sha256: save?.sha256 || "" };
  });
}

async function cloudDataSummary() {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves/data", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const rec = body?.data?.records || {};
    const slots = rec.sakura_letters_saves_v2?.slots || [];
    return { status: r.status, revision: body?.save?.revision ?? null,
      slots: slots.filter(Boolean).length, histories: slots.filter(Boolean).map((s) => s.history?.length || 0),
      totalHistory: slots.filter(Boolean).reduce((n, s) => n + (s.history?.length || 0), 0) };
  });
}

async function shot(name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, name), animations: "disabled" });
}

async function messageViewport() {
  const msg = page.locator("#cfg-account .acct-message");
  if (!(await msg.count())) return { count: 0, inFirstScreen: false };
  return msg.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { count: 1, top: Math.round(r.top), bottom: Math.round(r.bottom), viewportHeight: innerHeight,
      inFirstScreen: r.top >= 0 && r.bottom <= innerHeight && r.height > 0, text: (el.textContent || "").trim() };
  });
}

async function deleteAccount() {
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
    if (r.request().method() === "PUT" && r.url().endsWith("/api/saves")) savesPutStatuses.push(r.status());
    if (r.status() < 400) return;
    if (r.url().includes("/api/saves") && (r.status() === 401 || r.status() === 404 || r.status() === 413)) return;
    if (r.url().includes("/api/me") && r.status() === 401) return;
    httpErrors.push(`http ${r.status()} ${r.url()}`);
  });
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame();

  await startGame(8);
  await seedNineSlots();
  await register();
  await openAccount();

  const exact = await installPayload(SAVE_LIMIT);
  const t1 = Date.now();
  await clickUpload();
  await waitRevision(1, 90000);
  const elapsed = Date.now() - t1;
  const exactStatus = savesPutStatuses.at(-1);
  const meta = await cloudMeta();
  const cloud = await cloudDataSummary();
  await shot("01-9slot-6mib-upload.png");
  addCase("large-upload", "9 槽 6 MiB 上传成功", exactStatus === 200 && meta.revision === 1 && meta.bytes === SAVE_LIMIT && meta.slots === 9
    && cloud.slots === 9 && cloud.totalHistory === exact.historyEntries,
    `PUT ${exactStatus}；耗时 ${elapsed}ms；rev ${meta.revision}；bytes ${meta.bytes}（目标 ${SAVE_LIMIT}）；云端 ${cloud.slots} 槽；历史 ${cloud.totalHistory} 条`,
    { exactStatus, elapsed, meta, cloud, exact });

  const over = await installPayload(SAVE_LIMIT + 1);
  await clickUpload();
  await page.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("存档超过云端大小上限"), null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const overStatus = savesPutStatuses.at(-1);
  const overMeta = await cloudMeta();
  const overMsg = await messageViewport();
  await shot("02-6mib-plus1-rejected.png");
  addCase("over-limit", "6 MiB+1 被拒且云端不变", overStatus === 413 && over.bytes === SAVE_LIMIT + 1 && overMeta.revision === 1
    && overMeta.bytes === SAVE_LIMIT && overMsg.inFirstScreen,
    `PUT ${overStatus}；包 ${over.bytes} bytes；云端仍 rev ${overMeta.revision}、${overMeta.bytes} bytes；提示 y=${overMsg.top}-${overMsg.bottom}/844`,
    { overStatus, over, overMeta, overMsg });

  await deleteAccount();
  await shot("03-account-deleted.png");
  const afterDelete = await page.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    return { status: r.status };
  });
  addCase("delete-account", "临时账号注销并清云端", deleted && afterDelete.status === 401,
    `删除后 /api/saves=${afterDelete.status}；dialogs=${dialogs.length}`);
}

let error = null;
try {
  await main();
} catch (e) {
  error = e;
  addCase("harness", "流程未抛异常", false, e?.stack || String(e));
  if (page) await page.screenshot({ path: join(OUT, "FAIL-harness.png") }).catch(() => {});
  if (registered && !deleted && page) {
    try { await deleteAccount(); addCase("cleanup", "异常后仍注销临时账号", true, "已注销"); }
    catch (cleanupError) { addCase("cleanup", "异常后仍注销临时账号", false, cleanupError?.message || String(cleanupError)); }
  }
} finally {
  const result = {
    version: (await fetch(`${BASE}/VERSION`, { cache: "no-store" }).then((r) => r.text()).catch(() => "unknown")).trim(),
    base: BASE, viewport: "390x844", user: USER, registered, deleted,
    saveLimit: SAVE_LIMIT, cases, dialogs, savesPutStatuses, pageErrors, consoleErrors, httpErrors,
    passed: cases.filter((c) => c.pass).length, total: cases.length,
    ok: !error && cases.every((c) => c.pass) && pageErrors.length === 0 && consoleErrors.length === 0 && httpErrors.length === 0 && deleted,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n").catch(() => {});
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n").catch(() => {});
  await writeFile(join(OUT, "console.txt"), JSON.stringify({ pageErrors, consoleErrors, httpErrors, dialogs, savesPutStatuses }, null, 2) + "\n").catch(() => {});
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length} httpErrors=${httpErrors.length} deleted=${deleted}`);
  await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
  if (!result.ok) process.exitCode = 1;
}
