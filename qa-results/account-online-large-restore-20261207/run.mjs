/* 线上 9 槽大包第二设备恢复验收（v3.5.44，2026-12-07）
   目标：在主站真实临时账号上传 9 槽 6 MiB 包，第二浏览器上下文登录后点“从云端恢复”：
   先验 6 MiB 在 Chromium 5 MiB localStorage 配额下的真实结果，再验 4 MiB 包能否完整恢复 9 槽/1800 条。
   不写线上正式用户数据；临时账号结束后注销。 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PROD_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const ROOT = "/home/user/gayme-v3470";
const OUT = join(ROOT, "qa-results/account-online-large-restore-20261207");
const PASSWORD = "Passw0rd!";
const USER = `rst${Date.now().toString().slice(-8)}`;
const SAVE_LIMIT = 6 * 1024 * 1024;
const FIT_BYTES = 4 * 1024 * 1024;
const SLOT_NODES = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
const dialogs = [];
let browser = null;
let contextA = null;
let contextB = null;
let pageA = null;
let pageB = null;
let registered = false;
let deleted = false;

function addCase(id, name, pass, detail, extra = {}) {
  cases.push({ id, name, pass: Boolean(pass), detail, ...extra });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${name}：${detail}`);
}

async function waitGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game)
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}

async function startGame(p, nodes) {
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

async function seedNineSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i += 1) {
    await p.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `恢复验收 ${i + 1}`;
      snap.dialogPreview = `恢复验收-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `恢复-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base, node: SLOT_NODES[i] });
  }
  await p.evaluate(() => Saves._loadSaves());
}

/* 9 槽 × 200 条历史，精确 targetBytes；只替换 exportData，不写 localStorage。 */
async function installPayload(p, targetBytes) {
  return p.evaluate((target) => {
    const original = window.__restoreOriginalExport || Saves.exportData.bind(Saves);
    window.__restoreOriginalExport = original;
    const base = original();
    const records = JSON.parse(JSON.stringify(base.records));
    const saves = records["sakura_letters_saves_v2"];
    if (!saves || !Array.isArray(saves.slots) || saves.slots.length !== 9) throw new Error("前置：导出数据应包含 9 个槽位");
    const slots = saves.slots;
    const perSlot = 200;
    for (const [i, slot] of slots.entries()) {
      slot.history = Array.from({ length: perSlot }, (_, j) => ({
        speaker: j % 2 ? "诗雨" : "旁白", text: "",
        nodeId: slot.nodeId || `prologue_${i + 1}`, ts: 1700000000000 + j,
      }));
    }
    const totalEntries = slots.length * perSlot;
    const build = (extra, remainder) => {
      let n = 0;
      for (const slot of slots) for (const entry of slot.history) {
        entry.text = "x".repeat(extra + (n < remainder ? 1 : 0));
        n += 1;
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
    Saves.exportData = () => payload;
    return { bytes: size, slots: slots.length, historyEntries: totalEntries };
  }, targetBytes);
}

async function openAccount(p) {
  await p.evaluate(() => window.__game.openOverlay("config"));
  await p.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
}

async function register(p) {
  await openAccount(p);
  await p.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await p.fill(`${f} input[name="username"]`, USER);
  await p.fill(`${f} input[name="password"]`, PASSWORD);
  await p.fill(`${f} input[name="confirm"]`, PASSWORD);
  await p.click(`${f} button[type="submit"]`);
  await p.locator(".acct-code").waitFor({ state: "visible", timeout: 10000 });
  await p.click('[data-acct-action="finish-register"]');
  await p.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
  await p.waitForTimeout(400);
  registered = true;
}

async function login(p) {
  await openAccount(p);
  if (await p.locator('[data-acct-action="tab-login"]').count()) {
    await p.click('[data-acct-action="tab-login"]');
  }
  const f = 'form[data-acct-form="login"]';
  await p.fill(`${f} input[name="username"]`, USER);
  await p.fill(`${f} input[name="password"]`, PASSWORD);
  await p.click(`${f} button[type="submit"]`);
  await p.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
  await p.waitForTimeout(500);
}

async function cloudMeta(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return { status: r.status, revision: save ? save.revision : null, bytes: save ? save.bytes : null,
      slots: save?.progress?.slots ?? null, sha256: save?.sha256 || "" };
  });
}

async function localSummary(p) {
  return p.evaluate(() => {
    const slots = Saves.data.slots || [];
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || "";
      bytes += new Blob([k, v]).size;
    }
    const stored = localStorage.getItem("sakura_letters_saves_v2") || "";
    let exportBytes = 0;
    try {
      const records = Saves.exportData().records || {};
      exportBytes = new Blob([JSON.stringify(records["sakura_letters_saves_v2"] || {})]).size;
    } catch (_) {}
    return { slots: slots.filter(Boolean).length, histories: slots.filter(Boolean).map((s) => s.history?.length || 0),
      totalHistory: slots.filter(Boolean).reduce((n, s) => n + (s.history?.length || 0), 0),
      localStorageBytes: bytes, storedPrefix: stored.slice(0, 4), storedLength: stored.length, exportBytes,
      message: window.AccountUI?.state?.message?.text || "",
      busy: Boolean(window.AccountUI?.state?.busy), autoPaused: Boolean(window.AccountUI?.state?.autoPaused) };
  });
}

async function shot(p, name) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(OUT, name), animations: "disabled" });
}

async function deleteAccount(p) {
  await openAccount(p);
  const form = p.locator('form[data-acct-form="delete"]');
  await form.waitFor({ state: "visible", timeout: 10000 });
  await form.scrollIntoViewIfNeeded();
  await form.locator('input[name="ack"]').evaluate((el) => el.click());
  await form.locator('input[name="password"]').fill(PASSWORD);
  await form.locator('button[type="submit"]').click();
  await p.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("账号已注销"), null, { timeout: 20000 });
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
  const contextOptions = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" };
  contextA = await browser.newContext(contextOptions);
  contextB = await browser.newContext(contextOptions);
  pageA = await contextA.newPage();
  pageB = await contextB.newPage();
  for (const p of [pageA, pageB]) {
    p.on("dialog", async (d) => { dialogs.push(d.message()); await d.accept(); });
    p.on("pageerror", (e) => pageErrors.push(String(e)));
    p.on("console", (m) => {
      if (m.type() !== "error") return;
      if (/Navigated away|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|Failed to load resource|QuotaExceededError|写入本地存储失败/.test(m.text())) return;
      consoleErrors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() < 400) return;
      if (r.url().includes("/api/saves") && (r.status() === 401 || r.status() === 404 || r.status() === 413)) return;
      if (r.url().includes("/api/me") && r.status() === 401) return;
      httpErrors.push(`http ${r.status()} ${r.url()}`);
    });
  }

  await pageA.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame(pageA);
  await startGame(pageA, 8);
  await seedNineSlots(pageA);
  await register(pageA);
  await openAccount(pageA);

  const exact = await installPayload(pageA, SAVE_LIMIT);
  await pageA.click('[data-acct-action="upload"]');
  await pageA.waitForFunction(() => Number(window.AccountUI?.state?.cloud?.revision || 0) >= 1, null, { timeout: 90000 });
  const meta6 = await cloudMeta(pageA);
  addCase("upload-6mib", "第一设备上传 9 槽 6 MiB", meta6.revision === 1 && meta6.bytes === SAVE_LIMIT,
    `rev ${meta6.revision}；${meta6.bytes} bytes；包 ${exact.bytes} bytes`, { meta6, exact });

  await pageB.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame(pageB);
  await login(pageB);
  const before6 = await localSummary(pageB);
  await pageB.click('[data-acct-action="download"]');
  await pageB.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 10000 });
  await pageB.click('[data-acct-action="download-confirm"]');
  await pageB.waitForTimeout(4000);
  const after6 = await localSummary(pageB);
  const metaAfter6 = await cloudMeta(pageB);
  await pageB.evaluate(() => window.__game.openOverlay("load"));
  await pageB.waitForSelector(".save-slot", { timeout: 10000 });
  await pageB.evaluate(() => { const body = document.querySelector("#overlay-body"); if (body) body.scrollTop = 0; });
  await shot(pageB, "01-second-device-restore-6mib.png");
  await pageB.evaluate(() => window.__game.closeOverlay());
  addCase("restore-6mib", "第二设备恢复 6 MiB", after6.slots === 9 && after6.totalHistory === 1800,
    `恢复前 ${before6.slots} 槽；恢复后 ${after6.slots} 槽/${after6.totalHistory} 条；localStorage ${after6.localStorageBytes} B；提示“${after6.message}”；rev ${metaAfter6.revision}`,
    { before6, after6, metaAfter6 });

  /* 4 MiB 在 Chromium 5 MiB 配额内，作为“恢复路径本身可用”的对照。 */
  await installPayload(pageA, FIT_BYTES);
  await pageA.click('[data-acct-action="upload"]');
  await pageA.waitForFunction(() => Number(window.AccountUI?.state?.cloud?.revision || 0) >= 2, null, { timeout: 90000 });
  const meta4 = await cloudMeta(pageA);
  await openAccount(pageB);
  await pageB.click('[data-acct-action="download"]');
  await pageB.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 10000 });
  await pageB.click('[data-acct-action="download-confirm"]');
  await pageB.waitForTimeout(3000);
  await pageB.waitForFunction(() => (Saves.data.slots || []).filter(Boolean).length === 9, null, { timeout: 30000 });
  const after4 = await localSummary(pageB);
  await pageB.evaluate(() => window.__game.openOverlay("load"));
  await pageB.waitForSelector(".save-slot", { timeout: 10000 });
  await pageB.evaluate(() => { const body = document.querySelector("#overlay-body"); if (body) body.scrollTop = body.scrollHeight; });
  await shot(pageB, "02-second-device-restore-4mib.png");
  await pageB.evaluate(() => window.__game.closeOverlay());
  addCase("restore-4mib", "第二设备恢复 4 MiB 对照", after4.slots === 9 && after4.totalHistory === 1800 && meta4.revision === 2,
    `rev ${meta4.revision}；${meta4.bytes} bytes；恢复后 ${after4.slots} 槽/${after4.totalHistory} 条；localStorage ${after4.localStorageBytes} B`,
    { meta4, after4 });

  await deleteAccount(pageA);
  await shot(pageA, "03-account-deleted.png");
  const afterDelete = await pageA.evaluate(async () => {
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
  if (pageA) await pageA.screenshot({ path: join(OUT, "FAIL-harness.png") }).catch(() => {});
  if (registered && !deleted && pageA) {
    try { await deleteAccount(pageA); addCase("cleanup", "异常后仍注销临时账号", true, "已注销"); }
    catch (cleanupError) { addCase("cleanup", "异常后仍注销临时账号", false, cleanupError?.message || String(cleanupError)); }
  }
} finally {
  const result = {
    version: (await fetch(`${BASE}/VERSION`, { cache: "no-store" }).then((r) => r.text()).catch(() => "unknown")).trim(),
    base: BASE, viewport: "390x844", user: USER, registered, deleted,
    saveLimit: SAVE_LIMIT, fitBytes: FIT_BYTES, cases, dialogs, pageErrors, consoleErrors, httpErrors,
    passed: cases.filter((c) => c.pass).length, total: cases.length,
    ok: !error && cases.every((c) => c.pass) && pageErrors.length === 0 && consoleErrors.length === 0 && httpErrors.length === 0 && deleted,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n").catch(() => {});
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n").catch(() => {});
  await writeFile(join(OUT, "console.txt"), JSON.stringify({ pageErrors, consoleErrors, httpErrors, dialogs }, null, 2) + "\n").catch(() => {});
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length} httpErrors=${httpErrors.length} deleted=${deleted}`);
  await contextA?.close().catch(() => {});
  await contextB?.close().catch(() => {});
  await browser?.close().catch(() => {});
  if (!result.ok) process.exitCode = 1;
}
