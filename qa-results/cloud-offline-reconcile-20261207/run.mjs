/* 6 MiB 云存档长断网自动核对验收（v3.5.46，2026-12-07）
   目标：
   1) 第一设备断网上传 6 MiB：提示网络失败，云端 revision 不前进，本机 9 槽不丢；
   2) 恢复网络重试：6 MiB 只前进一个 revision，字节数/槽数/sha256 正确；
   3) 服务端已提交但响应丢失：客户端超时后 GET /api/saves + sha256 核对成功，
      不重复推进 revision；
   4) 客户端超时且断网持续到核对失败：恢复网络后重试前先再拉云端比对 sha256，
      一致则直接按成功收尾，不重复 PUT、不进入 409；
   5) 第二设备断网恢复 6 MiB：请求失败时本机旧档不变，联网后恢复 9 槽。
   使用真实 Node 账号服务 + 临时 SQLite + Chromium，不碰线上库。 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = "/home/user/gayme-v3470";
const OUT = join(ROOT, "qa-results/cloud-offline-reconcile-20261207");
const PORT = 19850 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Passw0rd!";
const USER = `off${Date.now().toString().slice(-8)}`;
const SAVE_LIMIT = 6 * 1024 * 1024;
const TIMEOUT_MS = 5000;
const SLOT_NODES = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];
const cases = [];
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
let server = null;
let tmpDir = null;
let browser = null;
let ctxA = null;
let pageA = null;
let ctxB = null;
let pageB = null;
let cdpA = null;
let cdpB = null;
let registered = false;
let deleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function addCase(id, name, pass, detail, extra = {}) {
  cases.push({ id, name, pass: Boolean(pass), detail, ...extra });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${name}：${detail}`);
}

function unexpectedHttp() {
  // 401 是注销后的预期；新逻辑下长断网重试不应再出现 409。
  return httpErrors.filter((x) => !/ 401 /.test(x));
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

async function waitGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game)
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

async function seedNineSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i += 1) {
    await p.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `断网验收 ${i + 1}`;
      snap.dialogPreview = `断网-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `断网-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base, node: SLOT_NODES[i] });
  }
  await p.evaluate(() => Saves._loadSaves());
}

async function seedTwoOldSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 2; i += 1) {
    await p.evaluate(({ i, base }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = `local_keep_${i + 1}`;
      snap.sceneLabel = `本机旧档 ${i + 1}`;
      snap.dialogPreview = `本机旧档-${i + 1}`;
      snap.history = Array.from({ length: 40 }, (_, j) => ({
        speaker: "旁白", text: `旧档-${i + 1}-${j}`, nodeId: snap.nodeId, ts: 1700000000000 + j,
      }));
      if (!Saves.save(i, snap)) throw new Error(`旧槽 ${i + 1} 写入失败`);
      if (!Saves.renameSave(i, `本机旧档-${i + 1}`)) throw new Error(`旧槽 ${i + 1} 命名失败`);
    }, { i, base });
  }
  await p.evaluate(() => Saves._loadSaves());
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

async function setOffline(cdp) {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0, connectionType: "none",
  });
}

async function setOnline(cdp) {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1, connectionType: "wifi",
  });
}

async function waitRevision(p, want, timeout = 60000) {
  await p.waitForFunction((n) => Number(window.AccountUI?.state?.cloud?.revision || 0) === n, want, { timeout });
  await p.waitForTimeout(300);
}

async function waitMessage(p, text, timeout = 30000) {
  await p.waitForFunction((t) => (document.querySelector("#cfg-account")?.innerText || "").includes(t), text, { timeout });
}

async function panelText(p) {
  return p.evaluate(() => (document.querySelector("#cfg-account")?.innerText || "").replace(/\s+/g, " "));
}

async function cloudInfo(p) {
  return p.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    const body = await r.json().catch(() => ({}));
    const save = body && body.save;
    return {
      status: r.status,
      revision: save ? save.revision : null,
      bytes: save ? save.bytes : null,
      slots: save?.progress?.slots ?? null,
      sha256: save?.sha256 || "",
    };
  });
}

async function localInfo(p) {
  return p.evaluate(() => {
    const slots = (Saves.data.slots || []).filter(Boolean);
    return {
      slots: slots.length,
      nodeIds: slots.map((s) => s.nodeId),
      cloudRevision: Number(window.AccountUI?.state?.cloud?.revision || 0),
      conflict: Boolean(window.AccountUI?.state?.conflict),
      uploadInFlight: Boolean(window.AccountUI?.state?.uploadInFlight),
    };
  });
}

async function messageViewport(p) {
  return p.locator("#cfg-account .acct-message").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height),
      viewportHeight: innerHeight, inFirstScreen: r.top >= 0 && r.bottom <= innerHeight && r.height > 0,
      text: (el.textContent || "").trim(),
    };
  });
}

async function shot(p, name) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(OUT, name), animations: "disabled" });
}

/* 构造 9 槽 × 200 条、精确 6 MiB 的高熵包；不写 localStorage，只替换 exportData。 */
async function installPayload(p, targetBytes) {
  return p.evaluate(async (target) => {
    const alphabet = (() => {
      let s = "";
      for (let i = 32; i < 127; i += 1) if (i !== 34 && i !== 92) s += String.fromCharCode(i);
      return s;
    })();
    const randomString = (len) => {
      const bytes = new Uint8Array(len);
      for (let off = 0; off < len; off += 65536) {
        crypto.getRandomValues(bytes.subarray(off, Math.min(len, off + 65536)));
      }
      const chunks = [];
      for (let off = 0; off < len; off += 8192) {
        const part = [];
        const end = Math.min(len, off + 8192);
        for (let i = off; i < end; i += 1) part.push(alphabet[bytes[i] % alphabet.length]);
        chunks.push(part.join(""));
      }
      return chunks.join("");
    };
    const original = window.__offlineOriginalExport || Saves.exportData.bind(Saves);
    window.__offlineOriginalExport = original;
    const base = original();
    const records = JSON.parse(JSON.stringify(base.records));
    const saves = records["sakura_letters_saves_v2"];
    if (!saves || !Array.isArray(saves.slots) || saves.slots.length !== 9) throw new Error("前置：导出数据应包含 9 个槽位");
    const perSlot = 200;
    for (const [i, slot] of saves.slots.entries()) {
      slot.history = Array.from({ length: perSlot }, (_, j) => ({
        speaker: j % 2 ? "诗雨" : "旁白", text: "",
        nodeId: slot.nodeId || `prologue_${i + 1}`, ts: 1700000000000 + j,
      }));
    }
    const entries = saves.slots.flatMap((slot) => slot.history);
    const build = (lens) => {
      let n = 0;
      for (const entry of entries) {
        entry.text = "x".repeat(lens[n]);
        n += 1;
      }
      return { schemaVersion: base.schemaVersion, exportedAt: base.exportedAt, records };
    };
    const encoder = new TextEncoder();
    let lens = entries.map(() => 0);
    let payload = build(lens);
    let size = encoder.encode(JSON.stringify(payload)).length;
    const delta = target - size;
    if (delta < 0) throw new Error(`目标 ${target} 小于空历史基线 ${size}`);
    const per = Math.floor(delta / entries.length);
    const rem = delta % entries.length;
    lens = entries.map((_, i) => per + (i < rem ? 1 : 0));
    const random = randomString(delta);
    let pos = 0;
    for (let i = 0; i < entries.length; i += 1) {
      entries[i].text = random.slice(pos, pos + lens[i]);
      pos += lens[i];
    }
    payload = { schemaVersion: base.schemaVersion, exportedAt: base.exportedAt, records };
    size = encoder.encode(JSON.stringify(payload)).length;
    if (size !== target) throw new Error(`构造字节数 ${size} 不等于目标 ${target}`);
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(JSON.stringify(payload)));
    Saves.exportData = () => payload;
    return {
      bytes: size,
      slots: saves.slots.length,
      historyEntries: entries.length,
      sha256: Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(""),
    };
  }, targetBytes);
}

async function uploadAndWait(p, expectedRevision, timeout = 90000) {
  await p.click('[data-acct-action="upload"]');
  await waitRevision(p, expectedRevision, timeout);
}

async function deleteAccount(p) {
  const dialogs = [];
  p.on("dialog", async (d) => { dialogs.push(d.message()); await d.accept(); });
  await openAccount(p);
  const form = p.locator('form[data-acct-form="delete"]');
  await form.waitFor({ state: "visible", timeout: 10000 });
  await form.scrollIntoViewIfNeeded();
  await p.fill('form[data-acct-form="delete"] input[name="password"]', PASSWORD);
  await p.check('form[data-acct-form="delete"] input[name="ack"]');
  await p.click('form[data-acct-form="delete"] button[type="submit"]');
  await p.waitForFunction(() => (document.querySelector("#cfg-account")?.innerText || "").includes("账号已注销"), null, { timeout: 20000 });
  deleted = true;
  return dialogs;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const chrome = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
    "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
  ].find((p) => existsSync(p));
  browser = await chromium.launch({
    ...(chrome ? { executablePath: chrome } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-offline-large-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: join(tmpDir, "e2e.db"),
      GAYME_LOG_REQUESTS: "0",
      GAYME_RATE_SAVE_USER: "80",
      GAYME_RATE_SAVE_IP: "160",
      GAYME_MAX_SAVE_BYTES: String(SAVE_LIMIT),
      GAYME_MAX_JSON_BYTES: String(8 * 1024 * 1024),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", () => {});
  server.stderr.on("data", () => {});
  await waitHealth();

  ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  pageA = await ctxA.newPage();
  pageA.on("pageerror", (e) => pageErrors.push("A pageerror: " + e.message));
  pageA.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_ABORTED|ERR_TIMED_OUT/.test(m.text())) return;
    consoleErrors.push("A console: " + m.text());
  });
  pageA.on("response", (r) => {
    if (r.status() < 400) return;
    if (r.url().includes("/api/saves") && (r.status() === 409 || r.status() === 401 || r.status() === 404)) return;
    if (r.url().includes("/api/saves") && r.status() === 413) return;
    httpErrors.push(`A http ${r.status()} ${r.url()}`);
  });
  cdpA = await ctxA.newCDPSession(pageA);
  await cdpA.send("Network.enable");
  await pageA.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame(pageA);
  await startGame(pageA, 8);
  await seedNineSlots(pageA);
  await register(pageA);
  await openAccount(pageA);

  // 先上传一个小存档，建立 rev1 基线。
  await uploadAndWait(pageA, 1);
  const base = await cloudInfo(pageA);
  addCase("baseline", "6 MiB 前置：小存档 rev1", base.revision === 1 && base.slots === 9,
    `rev ${base.revision}；云端 ${base.slots} 槽；${base.bytes} B`);

  const payload1 = await installPayload(pageA, SAVE_LIMIT);
  addCase("payload", "构造精确 6 MiB 高熵包", payload1.bytes === SAVE_LIMIT && payload1.slots === 9 && payload1.historyEntries === 1800,
    `${payload1.bytes} B；${payload1.slots} 槽/${payload1.historyEntries} 条；sha256 ${payload1.sha256.slice(0, 12)}…`);

  await pageA.evaluate((ms) => window.AccountUI._tune({ uploadTimeoutMs: ms }), TIMEOUT_MS);

  // 1) 断网上传：请求未发出，提示网络失败，云端不动。
  await setOffline(cdpA);
  await pageA.click('[data-acct-action="upload"]');
  await waitMessage(pageA, "账号服务连接失败", 20000);
  const offlineMsg = await messageViewport(pageA);
  const offlineLocal = await localInfo(pageA);
  await shot(pageA, "01-offline-upload-6mib.png");
  addCase("offline-upload", "6 MiB 断网上传安全失败", offlineLocal.slots === 9 && offlineLocal.cloudRevision === 1
    && /账号服务连接失败/.test(offlineMsg.text) && offlineMsg.inFirstScreen,
  `本机 ${offlineLocal.slots} 槽；state rev ${offlineLocal.cloudRevision}；提示“${offlineMsg.text}” y=${offlineMsg.top}-${offlineMsg.bottom}/${offlineMsg.viewportHeight}`,
  { offlineMsg, offlineLocal });

  // 2) 恢复网络重试：只前进一个 revision。
  await setOnline(cdpA);
  await pageA.waitForTimeout(500);
  const beforeRetry = await cloudInfo(pageA);
  await uploadAndWait(pageA, 2);
  const retryCloud = await cloudInfo(pageA);
  const retryLocal = await localInfo(pageA);
  const retryMsg = await messageViewport(pageA);
  await shot(pageA, "02-online-retry-6mib.png");
  addCase("retry-upload", "恢复网络重试 6 MiB 成功", beforeRetry.revision === 1 && retryCloud.revision === 2
    && retryCloud.bytes === SAVE_LIMIT && retryCloud.slots === 9 && retryCloud.sha256 === payload1.sha256
    && retryLocal.slots === 9 && /已上传到云端/.test(retryMsg.text),
  `rev ${beforeRetry.revision}→${retryCloud.revision}；${retryCloud.bytes} B；${retryCloud.slots} 槽；sha256 ${retryCloud.sha256.slice(0, 12)}…；本机 ${retryLocal.slots} 槽`,
  { retryCloud, retryLocal, retryMsg });

  // 3) 服务端已提交、响应被拖过客户端超时：GET + sha256 核对成功。
  const payload2 = await installPayload(pageA, SAVE_LIMIT);
  let held = 0;
  const holdHandler = async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    held += 1;
    const response = await route.fetch();      // 先让服务端真实提交
    await sleep(TIMEOUT_MS + 1600);            // 再把响应压过客户端超时
    await route.fulfill({ response }).catch(() => {});
  };
  await pageA.route("**/api/saves", holdHandler);
  const t1 = Date.now();
  await pageA.click('[data-acct-action="upload"]');
  await waitMessage(pageA, "已上传到云端（超时后确认）", 20000);
  const elapsed1 = Date.now() - t1;
  await waitRevision(pageA, 3);
  const timeoutCloud = await cloudInfo(pageA);
  const timeoutMsg = await messageViewport(pageA);
  const timeoutLocal = await localInfo(pageA);
  await shot(pageA, "03-timeout-reconcile-6mib.png");
  addCase("timeout-reconcile", "6 MiB 超时后哈希核对成功", held === 1 && timeoutCloud.revision === 3
    && timeoutCloud.bytes === SAVE_LIMIT && timeoutCloud.slots === 9 && timeoutCloud.sha256 === payload2.sha256
    && timeoutLocal.slots === 9 && /已上传到云端（超时后确认）/.test(timeoutMsg.text),
  `held ${held}；耗时 ${elapsed1}ms；rev ${timeoutCloud.revision}；${timeoutCloud.bytes} B；sha256 ${timeoutCloud.sha256.slice(0, 12)}…；提示 y=${timeoutMsg.top}-${timeoutMsg.bottom}/${timeoutMsg.viewportHeight}`,
  { timeoutCloud, timeoutMsg, timeoutLocal, elapsed1 });
  await pageA.unroute("**/api/saves", holdHandler);

  // 4) 服务端已提交，但客户端超时后的核对 GET 也失败：恢复网络重试前先比对 sha256，
  //    一致则直接按成功收尾；不应重复 PUT，也不应进入 409。
  const payload3 = await installPayload(pageA, SAVE_LIMIT);
  let longHeld = 0;
  let longCommitted = false;
  let longGetBlocked = false;
  const longHandler = async (route) => {
    if (route.request().method() === "PUT") {
      longHeld += 1;
      const response = await route.fetch();      // 服务端先提交
      longCommitted = true;
      await sleep(TIMEOUT_MS + 1200);            // 拖过客户端超时
      await route.fulfill({ response }).catch(() => {});
      return;
    }
    // 只掐掉超时后的第一次核对 GET，模拟长断网持续到核对也失败
    if (route.request().method() === "GET" && longCommitted && !longGetBlocked) {
      longGetBlocked = true;
      await route.abort("failed").catch(() => {});
      return;
    }
    return route.continue();
  };
  await pageA.route("**/api/saves", longHandler);
  const t2 = Date.now();
  await pageA.click('[data-acct-action="upload"]');
  await waitMessage(pageA, "上传超时，云端状态未确认", 30000);
  const longMsg = await pageA.locator("#cfg-account .acct-message").innerText().catch(() => "");
  const elapsed2 = Date.now() - t2;
  const longState = await pageA.evaluate(() => ({
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
  }));
  // route handler 还在 sleep 中；等它完成延迟响应后再解除拦截。
  await pageA.waitForTimeout(TIMEOUT_MS + 2500);
  await pageA.unroute("**/api/saves", longHandler);
  const afterLongCloud = await cloudInfo(pageA);
  const afterLongLocal = await localInfo(pageA);
  await shot(pageA, "04-long-offline-uncertain.png");

  // 恢复网络后重试：先 GET 比对，哈希一致直接成功；不应再发 PUT，也不应弹冲突。
  await pageA.click('[data-acct-action="upload"]');
  await waitMessage(pageA, "已上传到云端（断网恢复后确认）", 30000);
  const resolvedCloud = await cloudInfo(pageA);
  const resolvedLocal = await localInfo(pageA);
  const resolvedState = await pageA.evaluate(() => ({
    conflict: Boolean(window.AccountUI?.state?.conflict),
    uncertain: Boolean(window.AccountUI?.state?.uploadUncertain),
    dirty: Boolean(window.AccountUI?.state?.dirty),
  }));
  await shot(pageA, "05-long-offline-reconcile.png");
  addCase("long-offline-reconcile", "长断网后重试前自动比对 sha256",
    longHeld === 1 && longCommitted && longGetBlocked
      && afterLongCloud.revision === 4 && afterLongCloud.bytes === SAVE_LIMIT
      && afterLongCloud.sha256 === payload3.sha256 && afterLongLocal.slots === 9
      && longState.uncertain
      && resolvedCloud.revision === 4 && resolvedCloud.bytes === SAVE_LIMIT
      && resolvedCloud.sha256 === payload3.sha256 && resolvedLocal.slots === 9
      && resolvedState.conflict === false && resolvedState.uncertain === false && resolvedState.dirty === false,
    `长断网耗时 ${elapsed2}ms；提示“${longMsg.slice(0, 80)}”；服务端 rev${afterLongCloud.revision}；待核对=${longState.uncertain}；重试后 rev${resolvedCloud.revision}，未再 PUT，冲突=${resolvedState.conflict}；本机 ${resolvedLocal.slots} 槽`,
    { afterLongCloud, afterLongLocal, resolvedCloud, resolvedLocal, resolvedState, elapsed2, longMsg, longState });

  // 5) 第二设备断网恢复：请求失败时本机旧档不变；联网后恢复 9 槽。
  ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  pageB = await ctxB.newPage();
  pageB.on("pageerror", (e) => pageErrors.push("B pageerror: " + e.message));
  pageB.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_ABORTED/.test(m.text())) return;
    consoleErrors.push("B console: " + m.text());
  });
  pageB.on("response", (r) => {
    if (r.status() >= 400 && !/\/api\/saves\/(data|versions)/.test(r.url())) {
      httpErrors.push(`B http ${r.status()} ${r.url()}`);
    }
  });
  cdpB = await ctxB.newCDPSession(pageB);
  await cdpB.send("Network.enable");
  await pageB.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame(pageB);
  await seedTwoOldSlots(pageB);
  await login(pageB);
  const beforeRestore = await localInfo(pageB);
  await setOffline(cdpB);
  await pageB.click('[data-acct-action="download"]');
  await pageB.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 10000 });
  await pageB.click('[data-acct-action="download-confirm"]');
  await waitMessage(pageB, "账号服务连接失败", 20000);
  const offlineRestoreMsg = await messageViewport(pageB);
  const offlineRestoreLocal = await localInfo(pageB);
  await shot(pageB, "06-offline-restore-6mib.png");
  addCase("offline-restore", "第二设备断网恢复不覆盖旧档", beforeRestore.slots === 2
    && offlineRestoreLocal.slots === 2 && offlineRestoreLocal.nodeIds.join(",") === beforeRestore.nodeIds.join(",")
    && /账号服务连接失败/.test(offlineRestoreMsg.text),
  `本机 ${beforeRestore.slots}→${offlineRestoreLocal.slots} 槽；旧档 ${offlineRestoreLocal.nodeIds.join(",")}；提示“${offlineRestoreMsg.text}”`,
  { beforeRestore, offlineRestoreLocal, offlineRestoreMsg });

  await setOnline(cdpB);
  await pageB.waitForTimeout(500);
  await pageB.click('[data-acct-action="download"]');
  await pageB.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 10000 });
  await pageB.click('[data-acct-action="download-confirm"]');
  await pageB.waitForFunction(() => (Saves.data.slots || []).filter(Boolean).length === 9, null, { timeout: 60000 });
  const restored = await localInfo(pageB);
  const restoredMsg = await pageB.evaluate(() => window.AccountUI?.state?.message?.text
    || document.querySelector("#flash-hint")?.innerText || "");
  await shot(pageB, "07-online-restore-6mib.png");
  addCase("online-restore", "联网后恢复 6 MiB 为 9 槽", restored.slots === 9 && restored.nodeIds.join(",") === SLOT_NODES.join(",")
    && /云端存档已恢复/.test(restoredMsg),
  `本机 ${restored.slots} 槽；${restored.nodeIds.join(",")}；提示“${restoredMsg}”`,
  { restored, restoredMsg });

  // 6) 注销临时账号，清理本地临时库。
  const dialogs = await deleteAccount(pageA);
  const afterDelete = await pageA.evaluate(async () => {
    const r = await fetch("/api/saves", { headers: { "X-Requested-With": "gayme-account" }, credentials: "include" });
    return { status: r.status };
  });
  await shot(pageA, "08-account-deleted.png");
  addCase("delete-account", "临时账号注销并清云端", deleted && afterDelete.status === 401,
    `deleted=${deleted}；注销后 /api/saves=${afterDelete.status}；dialogs=${dialogs.length}`);

  const ok = cases.every((c) => c.pass) && pageErrors.length === 0 && consoleErrors.length === 0 && unexpectedHttp().length === 0;
  const result = {
    version: "3.5.46", base: BASE, viewport: "390x844", user: USER, registered, deleted,
    saveLimit: SAVE_LIMIT, timeoutMs: TIMEOUT_MS,
    cases, pageErrors, consoleErrors, httpErrors, unexpectedHttp: unexpectedHttp(),
    passed: cases.filter((c) => c.pass).length, total: cases.length, ok,
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(`# RESULT ${JSON.stringify({ ok, passed: result.passed, total: result.total, pageErrors: pageErrors.length, consoleErrors: consoleErrors.length, unexpectedHttp: unexpectedHttp().length })}`);
  if (!ok) process.exitCode = 1;
}

try {
  await main();
} finally {
  try {
    if (server) {
      server.kill("SIGTERM");
      await new Promise((resolve) => {
        if (server.exitCode !== null) return resolve();
        server.once("exit", resolve);
        setTimeout(resolve, 3000);
      });
    }
  } catch { /* 已退出则忽略 */ }
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  await ctxA?.close().catch(() => {});
  await ctxB?.close().catch(() => {});
  await browser?.close().catch(() => {});
}
