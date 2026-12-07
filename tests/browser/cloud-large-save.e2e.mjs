/* 云存档超大与请求体上限 · 浏览器端到端（v3.5.41 测试补洞）
   目标：验证 9 槽全部填满长历史时的三层边界——
   1) 序列化后正好 6 MiB：服务端接受，云端字节数精确等于 6 MiB；
   2) 6 MiB + 1 字节：413 saves_too_large，面板给出可见提示，云端保持上一版；
   3) 约 9 MiB 请求体：413 request_too_large，服务端仍存活，云端仍保持上一版；
      同一包再走真实上传按钮，面板必须显示“上传内容过大”，不能回落成网络错误；
   最后再用小存档恢复一次，确认超限拒绝没有把账号/数据库写坏。
   使用真实 Node 账号服务 + 临时 SQLite + Chromium，不碰线上库。
   运行：npm run test:cloud:large */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 19660 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Passw0rd!";
const SAVE_LIMIT = 6 * 1024 * 1024;       // 与 server/config.mjs 默认值一致
const JSON_LIMIT = 8 * 1024 * 1024;       // 请求体硬上限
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
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-cloud-large-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: join(tmpDir, "e2e.db"),
      GAYME_LOG_REQUESTS: "0",
      GAYME_RATE_SAVE_USER: "50",
      GAYME_RATE_SAVE_IP: "100",
      GAYME_MAX_SAVE_BYTES: String(SAVE_LIMIT),
      GAYME_MAX_JSON_BYTES: String(JSON_LIMIT),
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
  const savesStatuses = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    // 预期的 413 会触发浏览器的「Failed to load resource」；是否真的异常由状态码数组判定。
    if (/Failed to load resource/.test(m.text())) return;
    // 本机配额用例会主动触发一次 QuotaExceededError，并断言 Saves.save 返回 false。
    if (m.text().includes("写入本地存储失败 (sakura_letters_saves_v2)")) return;
    errors.push("console: " + m.text());
  });
  page.on("response", (r) => {
    const url = r.url();
    if (url.includes("/api/saves") && r.request().method() === "PUT") {
      savesStatuses.push(r.status());
    }
    if (r.status() < 400) return;
    // 本用例明确预期的 413：6 MiB+1 与 9 MiB 请求体
    if (url.includes("/api/saves") && r.status() === 413) return;
    errors.push(`http ${r.status()} ${url}`);
  });
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 20000 });
  return { ctx, page, errors, savesStatuses };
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
  await page.waitForTimeout(600);
}

async function seedNineSlots(page) {
  const base = await page.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < SLOT_NODES.length; i++) {
    await page.evaluate(({ i, base }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = `prologue_${[1, 2, 3, 4, 5, 6, 7, 9, 10][i]}`;
      snap.sceneLabel = `大存档场景 ${i + 1}`;
      snap.dialogPreview = `大存档测试-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `大存档-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base });
  }
  await page.evaluate(() => Saves._loadSaves());
  const count = await page.evaluate(() => Saves.data.slots.filter(Boolean).length);
  assert.equal(count, 9, "前置：本机应有 9 个存档槽");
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

async function uploadAndWaitRevision(page, revision) {
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction((want) => {
    const cloud = window.AccountUI && window.AccountUI.state && window.AccountUI.state.cloud;
    return Boolean(cloud && cloud.revision === want);
  }, revision, { timeout: 60000 });
  await page.waitForTimeout(300);
}

async function cloudMeta(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/saves", {
      headers: { "X-Requested-With": "gayme-account" },
      credentials: "include",
    });
    const body = await r.json();
    const save = body && body.save;
    return {
      status: r.status,
      revision: save ? save.revision : null,
      bytes: save ? save.bytes : null,
      progress: save ? save.progress : null,
    };
  });
}

async function health(page) {
  return page.evaluate(async () => {
    const r = await fetch("/api/health");
    let body = null;
    try { body = await r.json(); } catch { /* 保持 null */ }
    return { status: r.status, body };
  });
}

/* 在页面内构造 9 槽 × 200 条长历史，并精确命中目标字节数。
   不写入 localStorage，避免被浏览器 5–10MB 配额先行挡住；只替换 exportData 供上传。
   返回构造结果；window.__cloudLargePayload 留给 9MB 请求体用例直接 fetch。 */
async function installPayload(page, targetBytes) {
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
    const perSlot = 200;                       // 与引擎 MAX_HISTORY 一致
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
    // v3.5.58：本用例用桩替换 exportData，不写 localStorage、不触发存档事件；
    // 账号模块的包缓存可能已在首传时热起来，必须补一次“本机数据已变”的失效信号。
    window.dispatchEvent(new CustomEvent("sakura:local-changed", { detail: { key: "qa:export-override" } }));
    return {
      bytes: size,
      slots: slots.length,
      historyEntries: totalEntries,
      textBytesPerEntry: per,
    };
  }, targetBytes);
}

async function restoreExport(page) {
  await page.evaluate(() => {
    if (window.__cloudLargeOriginalExport) Saves.exportData = window.__cloudLargeOriginalExport;
    // 恢复真实 exportData 后同样失效，避免缓存继续返回桩包。
    window.dispatchEvent(new CustomEvent("sakura:local-changed", { detail: { key: "qa:export-restore" } }));
  });
}

const stamp = Date.now().toString().slice(-8);
const user = `lg${stamp}`.slice(0, 20);

test("超大存档：6 MiB 边界、6 MiB+1 提示、9 MiB 请求体 413 后恢复", { timeout: 240000 }, async () => {
  const A = await newDevice();
  await startGame(A.page);
  await seedNineSlots(A.page);
  await register(A.page, user);

  // 先上传一份小存档，建立 rev1 与云端进度基线
  await uploadAndWaitRevision(A.page, 1);
  const baseline = await cloudMeta(A.page);
  assert.equal(baseline.status, 200);
  assert.equal(baseline.revision, 1, "前置：小存档应为 rev1");
  assert.ok(baseline.bytes > 0 && baseline.bytes < 1024 * 1024, "前置：小存档应小于 1 MiB");

  // 1) 精确 6 MiB：服务端接受，字节数必须精确
  const exact = await installPayload(A.page, SAVE_LIMIT);
  assert.equal(exact.slots, 9, "构造数据应包含 9 槽");
  assert.equal(exact.historyEntries, 1800, "9 槽 × 200 条长历史");
  assert.equal(exact.bytes, SAVE_LIMIT, "构造数据应精确等于 6 MiB");
  await uploadAndWaitRevision(A.page, 2);
  const afterExact = await cloudMeta(A.page);
  assert.equal(afterExact.revision, 2, "6 MiB 精确边界应上传成功为 rev2");
  assert.equal(afterExact.bytes, SAVE_LIMIT, "云端记录的字节数应精确等于 6 MiB");
  assert.equal(afterExact.progress.slots, 9, "云端进度应仍为 9 槽");

  // 2) 6 MiB + 1：save 级 413，面板必须给出可见提示，云端保持 rev2
  const over = await installPayload(A.page, SAVE_LIMIT + 1);
  assert.equal(over.bytes, SAVE_LIMIT + 1);
  await A.page.click('[data-acct-action="upload"]');
  await A.page.waitForFunction(() => {
    const text = document.querySelector("#cfg-account")?.innerText || "";
    return text.includes("存档超过云端大小上限");
  }, null, { timeout: 60000 });
  const afterOver = await cloudMeta(A.page);
  assert.equal(afterOver.revision, 2, "6 MiB+1 被拒后云端应保持 rev2");
  assert.equal(afterOver.bytes, SAVE_LIMIT, "6 MiB+1 被拒后云端字节数不应变化");

  // 3) 约 9 MiB 请求体：请求体级 413，服务仍存活，云端仍为 rev2
  const huge = await installPayload(A.page, 9 * 1024 * 1024);
  assert.equal(huge.bytes, 9 * 1024 * 1024);
  const bodyReject = await A.page.evaluate(async () => {
    const body = JSON.stringify({ data: window.__cloudLargePayload, baseRevision: 2, force: false });
    const r = await fetch("/api/saves", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      credentials: "include",
      body,
    });
    let json = null;
    try { json = await r.json(); } catch { /* 服务端可能提前返回空体 */ }
    return {
      status: r.status,
      code: json && json.error ? json.error.code : null,
      bodyBytes: new TextEncoder().encode(body).length,
    };
  });
  assert.ok(bodyReject.bodyBytes > JSON_LIMIT, "请求体应超过 8 MiB 硬上限");
  assert.equal(bodyReject.status, 413, "约 9 MiB 请求体应返回 413");
  assert.equal(bodyReject.code, "request_too_large", "应返回 request_too_large");
  const afterHuge = await cloudMeta(A.page);
  assert.equal(afterHuge.revision, 2, "请求体超限后云端应保持 rev2");
  assert.equal(afterHuge.bytes, SAVE_LIMIT, "请求体超限后云端字节数不应变化");
  const healthAfter = await health(A.page);
  assert.equal(healthAfter.status, 200, "超限后 /api/health 应仍为 200");
  assert.equal(healthAfter.body.ok, true, "超限后服务应仍健康");
  assert.equal(healthAfter.body.database, "ok", "超限后数据库应仍 ok");

  // 3.2) 9 MiB 请求体走真实上传按钮：文案必须明确是“上传内容过大”，不能回落成网络错误
  await A.page.click('[data-acct-action="upload"]');
  await A.page.waitForFunction(() => {
    const text = document.querySelector("#cfg-account")?.innerText || "";
    return text.includes("上传内容过大");
  }, null, { timeout: 60000 });
  const afterUiHuge = await cloudMeta(A.page);
  assert.equal(afterUiHuge.revision, 2, "UI 9 MiB 请求体超限后云端应保持 rev2");
  assert.equal(afterUiHuge.bytes, SAVE_LIMIT, "UI 9 MiB 请求体超限后云端字节数不应变化");

  // 3.5) 本机配额：模拟 setItem 抛 QuotaExceededError，Saves.save 必须回滚并记录错误
  const quota = await A.page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function blocked() {
      throw new DOMException("quota", "QuotaExceededError");
    };
    let ok = null;
    try {
      ok = Saves.save(0, Saves.load(0));
    } finally {
      Storage.prototype.setItem = original;
      Saves.lastStorageError = null;
    }
    return { ok };
  });
  assert.equal(quota.ok, false, "本机配额满时 Saves.save 应返回 false，不能假装保存成功");
  assert.equal(await A.page.evaluate(() => Saves.data.slots.filter(Boolean).length), 9,
    "配额失败后不应破坏本机 9 槽");

  // 4) 恢复：小存档仍可上传，证明拒绝没有把账号/数据库写坏
  await restoreExport(A.page);
  await uploadAndWaitRevision(A.page, 3);
  const recovered = await cloudMeta(A.page);
  assert.equal(recovered.revision, 3, "超限后小存档应能恢复上传为 rev3");
  assert.ok(recovered.bytes < 1024 * 1024, "恢复后云端应回到小存档");

  assert.deepEqual(A.savesStatuses, [200, 200, 413, 413, 413, 200],
    "PUT 顺序应为：小存档 200 / 6 MiB 200 / 6 MiB+1 413 / 9 MiB 直接请求 413 / 9 MiB UI 413 / 恢复 200");
  assert.deepEqual(A.errors, [], "页面不应有非预期错误");

  console.log("# LARGE_SAVE_RESULT " + JSON.stringify({
    saveLimit: SAVE_LIMIT,
    jsonLimit: JSON_LIMIT,
    exactBytes: afterExact.bytes,
    exactRevision: afterExact.revision,
    overBytes: over.bytes,
    overRevision: afterOver.revision,
    hugeBodyBytes: bodyReject.bodyBytes,
    hugeStatus: bodyReject.status,
    hugeCode: bodyReject.code,
    health: healthAfter.status,
    localQuotaSave: quota.ok,
    recoveredRevision: recovered.revision,
    uiBodyText: true,
    savesStatuses: A.savesStatuses,
    pageErrors: A.errors.length,
  }));
  await A.ctx.close();
});
