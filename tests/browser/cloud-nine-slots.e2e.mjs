/* 云存档 9 槽全量 · 浏览器端到端（v3.5.40 测试补洞）
   目标：验证 9 个手动存档槽能整体上传、整体恢复、逐槽读回，并且只改其中一槽时
   其余 8 槽不被覆盖。使用真实 Node 账号服务 + 临时 SQLite + Chromium，不碰线上库。
   运行：npm run test:cloud:slots */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 19620 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Passw0rd!";
const SLOT_NODES = [
  "prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5",
  "prologue_6", "prologue_7", "prologue_9", "prologue_10",
];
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
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("账号服务启动超时");
}

test.before(async () => {
  const { chromium } = await import("playwright");
  const localChromium = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
    "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
  ].find((p) => existsSync(p));
  browser = await chromium.launch({ ...(localChromium ? { executablePath: localChromium } : {}) });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-nine-slots-"));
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
  const ctx = await browser.newContext();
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
    const url = r.url();
    if (url.includes("/api/saves/data") && r.status() === 404) return;
    errors.push(`http ${r.status()} ${url}`);
  });
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 20000 });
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

async function openAccount(page) {
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
}

const panelText = (page) => page.evaluate(() => document.querySelector("#cfg-account").innerText.replace(/\s+/g, " "));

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
  await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"), null, { timeout: 20000 });
  await page.waitForTimeout(400);
}

async function download(page) {
  await page.click('[data-acct-action="download"]');
  await page.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 20000 });
  await page.click('[data-acct-action="download-confirm"]');
  await page.waitForFunction(() => {
    const slots = Saves.data && Saves.data.slots;
    return Array.isArray(slots) && slots.length === 9 && slots.every(Boolean);
  }, null, { timeout: 20000 });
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
      revision: body && body.save ? body.save.revision : null,
      bytes: body && body.save ? body.save.bytes : null,
      lastSlot: data.lastSlot,
      slots: data.slots.map((s) => s && ({
        slot: s.slot,
        nodeId: s.nodeId,
        name: s.name,
        preview: s.dialogPreview,
      })),
    };
  });
}

async function localOf(page) {
  return page.evaluate(() => ({
    count: Saves.data.slots.filter(Boolean).length,
    lastSlot: Saves.data.lastSlot,
    slots: Saves.data.slots.map((s) => s && ({
      slot: s.slot,
      nodeId: s.nodeId,
      name: s.name,
      preview: s.dialogPreview,
    })),
  }));
}

async function seedNineSlots(page) {
  const base = await page.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < SLOT_NODES.length; i++) {
    const node = SLOT_NODES[i];
    await page.evaluate(({ i, node, base }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `九槽场景 ${i + 1}`;
      snap.dialogPreview = `九槽测试-${i + 1}-${node}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `九槽-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, node, base });
  }
  await page.evaluate(() => Saves._loadSaves());
}

async function overlaySlots(page, mode) {
  await page.evaluate((m) => window.__game.openOverlay(m), mode);
  await page.waitForSelector("#overlay-body .save-slot", { timeout: 20000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll("#overlay-body .save-slot")].map((el) => ({
    slot: Number(el.dataset.slot),
    title: el.querySelector(".slot-title")?.textContent || "",
  })));
  await page.evaluate(() => window.__game.closeOverlay());
  return rows;
}

const stamp = Date.now().toString().slice(-8);
const user = `nine${stamp}`.slice(0, 20);

test("9 槽全量：写入、上传、跨设备恢复、逐槽读回、单槽更新", { timeout: 180000 }, async () => {
  const A = await newDevice();
  await startGame(A.page);
  await seedNineSlots(A.page);

  const localA = await localOf(A.page);
  assert.equal(localA.count, 9, "本机应有 9 个存档槽");
  assert.equal(localA.lastSlot, 8, "最后写入的槽位应为第 9 槽");
  assert.deepEqual(localA.slots.map((s) => s.nodeId), SLOT_NODES, "9 槽节点顺序应完整保留");
  assert.deepEqual(localA.slots.map((s) => s.name), SLOT_NODES.map((_, i) => `九槽-${i + 1}`), "9 槽名称应完整保留");

  const saveRows = await overlaySlots(A.page, "save");
  assert.equal(saveRows.length, 9, "存档面板应渲染 9 个槽位");
  assert.deepEqual(saveRows.map((r) => r.slot), [0, 1, 2, 3, 4, 5, 6, 7, 8], "槽位序号应为 1-9");
  assert.deepEqual(saveRows.map((r) => r.title), SLOT_NODES.map((_, i) => `九槽-${i + 1}${i === 0 ? " · 快存" : ""}`),
    "存档面板标题应逐槽对应");

  await register(A.page, user);
  await manualUpload(A.page);
  const cloud1 = await cloudOf(A.page);
  assert.equal(cloud1.status, 200);
  assert.equal(cloud1.revision, 1, "首次上传应为 rev1");
  assert.equal(cloud1.lastSlot, 8, "云端 lastSlot 应为第 9 槽");
  assert.equal(cloud1.slots.length, 9, "云端应保存 9 个槽位");
  assert.deepEqual(cloud1.slots.map((s) => s.nodeId), SLOT_NODES, "云端 9 槽节点应与本机一致");
  assert.deepEqual(cloud1.slots.map((s) => s.name), SLOT_NODES.map((_, i) => `九槽-${i + 1}`), "云端 9 槽名称应与本机一致");
  assert.ok(cloud1.bytes > 0, "云端应记录存档字节数");

  const B = await newDevice();
  await login(B.page, user);
  const textB = await panelText(B.page);
  assert.match(textB, /还没有存档/, "新设备登录后本机应还没有存档；云端恢复前不能显示 9 / 9");
  await download(B.page);
  const localB = await localOf(B.page);
  assert.equal(localB.count, 9, "新设备恢复后应有 9 个槽位");
  assert.deepEqual(localB.slots.map((s) => s.nodeId), SLOT_NODES, "跨设备恢复后 9 槽节点应一致");
  assert.deepEqual(localB.slots.map((s) => s.name), SLOT_NODES.map((_, i) => `九槽-${i + 1}`), "跨设备恢复后 9 槽名称应一致");

  const loadRows = await overlaySlots(B.page, "load");
  assert.equal(loadRows.length, 9, "读档面板应渲染 9 个槽位");
  assert.deepEqual(loadRows.map((r) => r.slot), [0, 1, 2, 3, 4, 5, 6, 7, 8], "读档槽位序号应为 1-9");

  for (let i = 0; i < 9; i++) {
    await B.page.evaluate((slot) => window.__game.loadFromSlot(slot), i);
    await B.page.waitForFunction((node) => window.__game.state.currentNode === node, SLOT_NODES[i], { timeout: 10000 });
    assert.equal(await B.page.evaluate(() => window.__game.state.currentNode), SLOT_NODES[i], `第 ${i + 1} 槽应能读回`);
  }

  // 只改第 5 槽，再上传：其余 8 槽不得被顺手覆盖
  const baseB = await B.page.evaluate(() => window.__game.snapshot());
  await B.page.evaluate(({ base }) => {
    const snap = JSON.parse(JSON.stringify(base));
    snap.nodeId = "prologue_11";
    snap.sceneLabel = "九槽场景 5 更新";
    snap.dialogPreview = "九槽测试-5-更新";
    if (!Saves.save(4, snap)) throw new Error("更新第 5 槽失败");
    if (!Saves.renameSave(4, "九槽-5-更新")) throw new Error("重命名第 5 槽失败");
  }, { base: baseB });
  await openAccount(B.page);
  await manualUpload(B.page);
  const cloud2 = await cloudOf(B.page);
  assert.equal(cloud2.revision, 2, "单槽更新上传后应为 rev2");
  assert.equal(cloud2.slots.length, 9, "单槽更新后云端仍应有 9 个槽位");
  assert.equal(cloud2.slots[4].nodeId, "prologue_11", "第 5 槽应更新");
  assert.equal(cloud2.slots[4].name, "九槽-5-更新", "第 5 槽名称应更新");
  for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) {
    assert.equal(cloud2.slots[i].nodeId, SLOT_NODES[i], `第 ${i + 1} 槽不应被单槽更新影响`);
    assert.equal(cloud2.slots[i].name, `九槽-${i + 1}`, `第 ${i + 1} 槽名称不应被单槽更新影响`);
  }

  // 原设备重新取回 rev2：第 5 槽更新，其余 8 槽保持
  await openAccount(A.page);
  await download(A.page);
  const localA2 = await localOf(A.page);
  assert.equal(localA2.count, 9, "原设备恢复后仍应有 9 个槽位");
  assert.equal(localA2.slots[4].nodeId, "prologue_11", "原设备第 5 槽应更新为 rev2");
  for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) {
    assert.equal(localA2.slots[i].nodeId, SLOT_NODES[i], `原设备第 ${i + 1} 槽应保持原值`);
  }

  assert.deepEqual(A.errors, [], "设备 A 不应有页面/控制台错误");
  assert.deepEqual(B.errors, [], "设备 B 不应有页面/控制台错误");
  console.log("# NINE_SLOTS_RESULT " + JSON.stringify({
    slots: 9,
    cloudRevisionFirstUpload: 1,
    cloudRevisionAfterSingleSlotUpdate: 2,
    loadedSlots: 9,
    updatedSlot: 5,
    pageErrors: A.errors.length + B.errors.length,
  }));
  await A.ctx.close();
  await B.ctx.close();
});
