/* 云存档空槽验收（v3.5.41，2026-12-07）
   目标：验证 9 个槽位中出现空槽时，UI、上传、跨设备恢复、删除传播都不串槽：
   1) 空槽显示“空槽位 / — 空 —”，没有删除/导出按钮；
   2) 删除中间槽后，其他槽位不动；
   3) 上传空槽包，云端保持 9 个位置（null 不被压紧）；
   4) 第二设备恢复后空槽仍为空，已填槽位内容不变；
   5) 删除一个已填槽再上传，第二设备恢复后该槽清空，其余槽位保留；
   6) 全部手动槽清空但自动进度仍在时，仍可上传/恢复，不误触 empty_overwrite。
   边界：本地 Node 账号服务 + 临时 SQLite；不是线上正式账号，不是真机。 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = "/home/user/gayme-v3470";
const PORT = 19860 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = join(ROOT, "qa-results/cloud-empty-slot-20261207");
const PASSWORD = "Passw0rd!";
const USER = `es${Date.now().toString().slice(-8)}`;
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const responseErrors = [];
const nodes = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];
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

async function newDevice() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource/.test(m.text())) return;
    errors.push("console: " + m.text());
  });
  page.on("response", (r) => {
    if (r.status() < 400) return;
    if (r.url().includes("/api/saves/data") && r.status() === 404) return;
    errors.push(`http ${r.status()} ${r.url()}`);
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
  await page.waitForTimeout(900);
  // 等待自动存档落盘，确保“全部手动槽为空”阶段仍算有进度。
  await page.waitForFunction(() => Boolean(Saves.getAutoSnapshot()), null, { timeout: 10000 }).catch(() => {});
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
  await page.waitForTimeout(450);
}

async function download(page, expectedCount) {
  await page.click('[data-acct-action="download"]');
  await page.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 20000 });
  await page.click('[data-acct-action="download-confirm"]');
  // 先等恢复成功的提示，避免 expectedCount=0 时“本机本来就是 0 槽”提前满足条件。
  await page.waitForFunction(() => document.getElementById("flash-hint")?.textContent.includes("云端存档已恢复"), null, { timeout: 30000 });
  await page.waitForFunction((n) => {
    const slots = Saves.data && Saves.data.slots;
    return Array.isArray(slots) && slots.length === 9 && slots.filter(Boolean).length === n;
  }, expectedCount, { timeout: 30000 });
  await page.waitForTimeout(600);
}

async function cloudOf(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves/data", {
      headers: { "X-Requested-With": "gayme-account" },
      credentials: "include",
    });
    const body = await r.json();
    const rec = (body && body.data && body.data.records) || {};
    const data = rec.sakura_letters_saves_v2 || { slots: [] };
    return {
      status: r.status,
      revision: body?.save?.revision ?? null,
      progress: body?.save?.progress || null,
      lastSlot: data.lastSlot,
      slots: data.slots.map((s) => s ? ({ slot: s.slot, nodeId: s.nodeId, name: s.name }) : null),
    };
  });
}

async function localOf(page) {
  return page.evaluate(() => ({
    count: Saves.data.slots.filter(Boolean).length,
    lastSlot: Saves.data.lastSlot,
    slots: Saves.data.slots.map((s) => s ? ({ slot: s.slot, nodeId: s.nodeId, name: s.name }) : null),
  }));
}

async function seedNine(page) {
  const base = await page.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i++) {
    await page.evaluate(({ i, node, base }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `空槽场景 ${i + 1}`;
      snap.dialogPreview = `空槽测试-${i + 1}-${node}`;
      if (!Saves.save(i, snap)) throw new Error(`保存槽 ${i + 1} 失败`);
      if (!Saves.renameSave(i, `空槽-${i + 1}`)) throw new Error(`命名槽 ${i + 1} 失败`);
    }, { i, node: nodes[i], base });
  }
  // 留出 1/3/5/7 四个空槽，形成不连续的空位。
  await page.evaluate(() => {
    for (const i of [1, 3, 5, 7]) if (!Saves.deleteSave(i)) throw new Error(`删除槽 ${i + 1} 失败`);
  });
  await page.evaluate(() => Saves._loadSaves());
}

async function overlayRows(page, mode) {
  await page.evaluate((m) => window.__game.openOverlay(m), mode);
  await page.waitForSelector("#overlay-body .save-slot", { timeout: 20000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll("#overlay-body .save-slot")].map((el) => ({
    slot: Number(el.dataset.slot),
    title: el.querySelector(".slot-title")?.textContent || "",
    meta: el.querySelector(".slot-meta")?.textContent || "",
    buttons: [...el.querySelectorAll("button[data-act]")].map((b) => b.dataset.act),
  })));
  return rows;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const chrome = process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
  browser = await chromium.launch({ headless: true, executablePath: existsSync(chrome) ? chrome : undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-empty-slot-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: { ...process.env, GAYME_ACCOUNT_PORT: String(PORT), GAYME_DB_PATH: join(tmpDir, "e2e.db"), GAYME_LOG_REQUESTS: "0", GAYME_RATE_SAVE_USER: "50" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", () => {});
  server.stderr.on("data", () => {});
  await waitHealth();

  const A = await newDevice();
  await startGame(A.page);
  await seedNine(A.page);

  // 1) UI：空槽有“空槽位”文案，且没有删除/导出按钮
  const saveRows = await overlayRows(A.page, "save");
  const emptyIdx = [1, 3, 5, 7];
  const emptyOk = emptyIdx.every((i) => saveRows[i].title === "空槽位" && saveRows[i].meta.includes("空") && !saveRows[i].buttons.includes("del") && !saveRows[i].buttons.includes("export"));
  const filledOk = [0, 2, 4, 6, 8].every((i) => saveRows[i].title.startsWith("空槽-") && saveRows[i].buttons.includes("del") && saveRows[i].buttons.includes("export"));
  addCase("ui-empty", "空槽显示与按钮", emptyOk && filledOk && saveRows.length === 9,
    `9 行；空槽 ${emptyIdx.map((i) => i + 1).join("/")}“空槽位”；已填槽按钮含删除/导出`);

  // 2) 空槽“存档”：只填目标槽，不影响其他空槽
  const beforeSaveNode = await A.page.evaluate(() => window.__game.state.currentNode);
  await A.page.click('#overlay-body button[data-act="save"][data-slot="1"]');
  await A.page.waitForFunction(() => Boolean(Saves.data.slots[1]), null, { timeout: 5000 });
  const afterSave = await localOf(A.page);
  const saveEmptyOk = afterSave.count === 6 && afterSave.slots[1]?.nodeId === beforeSaveNode
    && [3, 5, 7].every((i) => afterSave.slots[i] === null)
    && [0, 2, 4, 6, 8].every((i) => afterSave.slots[i]?.name === `空槽-${i + 1}`);
  addCase("ui-save-empty", "空槽存档只填目标槽", saveEmptyOk,
    `已填 ${afterSave.count}/9；槽 2 节点 ${afterSave.slots[1]?.nodeId}；其余空槽仍为空`);
  await A.page.click('#overlay-body button[data-act="del"][data-slot="1"]');
  await A.page.waitForFunction(() => document.querySelector('#overlay-body .save-slot[data-slot="1"] .slot-title')?.textContent === "空槽位", null, { timeout: 5000 });

  // 3) UI 删除中间槽：只清空目标槽
  await A.page.click('#overlay-body button[data-act="del"][data-slot="4"]');
  await A.page.waitForFunction(() => document.querySelector('#overlay-body .save-slot[data-slot="4"] .slot-title')?.textContent === "空槽位", null, { timeout: 5000 });
  const afterDelete = await localOf(A.page);
  const deleteOk = afterDelete.count === 4 && afterDelete.slots[4] === null
    && [0, 2, 6, 8].every((i) => afterDelete.slots[i]?.name === `空槽-${i + 1}`);
  addCase("ui-delete", "UI 删除中间槽只清空目标", deleteOk,
    `已填 ${afterDelete.count}/9；槽 5 为空；其余已填槽保持`);
  await A.page.screenshot({ path: join(OUT, "01-empty-slots.png"), animations: "disabled" });
  await A.page.evaluate(() => window.__game.closeOverlay());

  // 3) 空槽读档与导出：不改当前节点、不产生文件
  const beforeNode = await A.page.evaluate(() => window.__game.state.currentNode);
  await A.page.evaluate(() => window.__game.loadFromSlot(1));
  await A.page.waitForTimeout(250);
  const afterNode = await A.page.evaluate(() => window.__game.state.currentNode);
  const flash = await A.page.evaluate(() => document.getElementById("flash-hint")?.textContent || "");
  const exportEmpty = await A.page.evaluate(() => Saves.exportSlot(1));
  addCase("empty-load", "空槽读档提示且不改节点", beforeNode === afterNode && /该槽位为空/.test(flash) && exportEmpty === null,
    `节点 ${beforeNode}→${afterNode}；提示“${flash}”；exportSlot=${exportEmpty}`);

  // 4) 上传带洞的 9 槽包
  await openAccount(A.page);
  await register(A.page, USER);
  await A.page.evaluate(() => window.__game.closeOverlay());
  await openAccount(A.page);
  await manualUpload(A.page);
  const cloud1 = await cloudOf(A.page);
  const c1Empty = [1, 3, 4, 5, 7].every((i) => cloud1.slots[i] === null);
  const c1Filled = [0, 2, 6, 8].every((i) => cloud1.slots[i]?.name === `空槽-${i + 1}`);
  addCase("upload-holes", "带空槽上传保持 9 个位置", cloud1.revision === 1 && cloud1.slots.length === 9 && c1Empty && c1Filled && cloud1.progress?.slots === 4,
    `rev ${cloud1.revision}；9 个位置；空槽 ${[1, 3, 4, 5, 7].map((i) => i + 1).join("/")}；progress.slots=${cloud1.progress?.slots}`);

  // 5) 第二设备恢复：空槽仍为空，已填槽不串位
  const B = await newDevice();
  await login(B.page, USER);
  await download(B.page, 4);
  const localB = await localOf(B.page);
  const bEmpty = [1, 3, 4, 5, 7].every((i) => localB.slots[i] === null);
  const bFilled = [0, 2, 6, 8].every((i) => localB.slots[i]?.name === `空槽-${i + 1}`);
  addCase("restore-holes", "第二设备恢复空槽不压紧", localB.count === 4 && localB.slots.length === 9 && bEmpty && bFilled,
    `本机 ${localB.count}/9；空槽 ${[1, 3, 4, 5, 7].map((i) => i + 1).join("/")}；已填槽保持`);

  // 6) 删除一个已填槽后上传 rev2，第二设备恢复后该槽清空
  await A.page.evaluate(() => window.__game.closeOverlay());
  await A.page.evaluate(() => { if (!Saves.deleteSave(0)) throw new Error("删除槽 1 失败"); });
  await openAccount(A.page);
  await manualUpload(A.page);
  const cloud2 = await cloudOf(A.page);
  const c2Ok = cloud2.revision === 2 && cloud2.slots[0] === null && [2, 6, 8].every((i) => cloud2.slots[i]?.name === `空槽-${i + 1}`);
  addCase("delete-upload", "删除已填槽后上传 rev2", c2Ok, `rev ${cloud2.revision}；槽 1 为空；槽 3/7/9 保持`);
  await B.page.evaluate(() => window.__game.closeOverlay());
  await openAccount(B.page);
  await download(B.page, 3);
  const localB2 = await localOf(B.page);
  addCase("delete-restore", "第二设备恢复 rev2 槽 1 清空", localB2.count === 3 && localB2.slots[0] === null && [2, 6, 8].every((i) => localB2.slots[i]?.name === `空槽-${i + 1}`),
    `本机 ${localB2.count}/9；槽 1 为空；槽 3/7/9 保持`);

  // 7) 全部手动槽清空、自动进度仍在：不应误触 empty_overwrite
  await A.page.evaluate(() => window.__game.closeOverlay());
  await A.page.evaluate(() => { for (const i of [2, 6, 8]) Saves.deleteSave(i); });
  const autoExists = await A.page.evaluate(() => Boolean(Saves.getAutoSnapshot()));
  await openAccount(A.page);
  await manualUpload(A.page);
  const cloud3 = await cloudOf(A.page);
  const allEmpty = cloud3.slots.every((s) => s === null);
  addCase("all-empty", "全部手动槽为空仍可上传", autoExists && cloud3.revision === 3 && allEmpty && cloud3.progress?.slots === 0 && cloud3.progress?.hasAutosave === true,
    `自动进度 ${autoExists}；rev ${cloud3.revision}；云端 9 个空位；progress.slots=${cloud3.progress?.slots}；hasAutosave=${cloud3.progress?.hasAutosave}`);

  await B.page.evaluate(() => window.__game.closeOverlay());
  await openAccount(B.page);
  await download(B.page, 0);
  const localB3 = await localOf(B.page);
  addCase("all-empty-restore", "第二设备恢复全空槽", localB3.count === 0 && localB3.slots.every((s) => s === null),
    `本机 ${localB3.count}/9；9 个位置均为空`);

  await B.page.evaluate(() => window.__game.closeOverlay());
  await B.page.evaluate(() => window.__game.openOverlay("load"));
  await B.page.waitForSelector("#overlay-body .save-slot", { timeout: 20000 });
  await B.page.screenshot({ path: join(OUT, "02-restored-empty.png"), animations: "disabled" });

  // 8) 空槽导入：只填目标槽，不压紧其他空位
  const imported = {
    nodeId: "prologue_2",
    variables: { affection: { shiyu: 0, xiazhi: 0, sunian: 0 } },
    sceneLabel: "导入场景",
    dialogPreview: "空槽导入测试",
    name: "导入空槽",
    timestamp: Date.now(),
    history: [],
    visitedNodes: {},
    loopCount: 0,
    playCount: 0,
  };
  const [chooser] = await Promise.all([
    B.page.waitForEvent("filechooser", { timeout: 10000 }),
    B.page.click('#overlay-body button[data-act="import"][data-slot="4"]'),
  ]);
  await chooser.setFiles({ name: "import-empty.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(imported)) });
  await B.page.waitForFunction(() => document.querySelector('#overlay-body .save-slot[data-slot="4"] .slot-title')?.textContent === "导入空槽", null, { timeout: 10000 });
  const importedLocal = await localOf(B.page);
  addCase("empty-import", "空槽导入只填目标槽", importedLocal.count === 1 && importedLocal.slots[4]?.nodeId === "prologue_2"
    && importedLocal.slots.filter((s, i) => i !== 4).every((s) => s === null),
    `已填 ${importedLocal.count}/9；槽 5=导入空槽/${importedLocal.slots[4]?.nodeId}；其余 8 槽仍为空`);
  await B.page.screenshot({ path: join(OUT, "03-import-empty.png"), animations: "disabled" });

  const result = {
    version: "3.5.41",
    base: BASE,
    user: USER,
    cases,
    pageErrors: [...A.errors, ...B.errors],
    consoleErrors,
    responseErrors,
    passed: cases.filter((c) => c.pass).length,
    total: cases.length,
    ok: cases.every((c) => c.pass) && A.errors.length === 0 && B.errors.length === 0,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  await writeFile(join(OUT, "run.txt"), cases.map((c) => `${c.pass ? "PASS" : "FAIL"} ${c.id} ${c.name}: ${c.detail}`).join("\n") + "\n");
  console.log(`\n结果：${result.passed}/${result.total}；pageErrors=${A.errors.length + B.errors.length}`);
  await A.ctx.close();
  await B.ctx.close();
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
