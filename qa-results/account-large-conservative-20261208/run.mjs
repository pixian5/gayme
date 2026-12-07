/* v3.5.56 大包（精确 6 MiB）保守校验性能与正确性。
   场景：
   1. 6 MiB 首次上传（无云端存档，不发哈希比对）
   2. 6 MiB 云端已有同内容、本机锚点丢失：锁后 GET + 整包 sha256，应判定已同步、不发 PUT
   3. 6 MiB 正常增量上传（本机锚点 rev1、云端 rev1）：GET + PUT rev2
   4. 6 MiB 云端领先且内容不同：GET + 整包 sha256，应进入冲突、不发 PUT
   记录 click→完成总耗时、GET/PUT 网络耗时、crypto.subtle.digest 耗时与字节数。 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://127.0.0.1:19403";
const OUT = process.env.GAYME_OUT || new URL(".", import.meta.url).pathname;
const USER = process.env.GAYME_QA_USER || `lg${Date.now().toString().slice(-8)}`;
const PASSWORD = "Passw0rd!";
const EXPECTED_VERSION = process.env.EXPECTED_VERSION || "3.5.57";
const SAVE_LIMIT = 6 * 1024 * 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const errors = [];
let browser;
let ctx;
let page;
let putCount = 0;
let deleted = false;

function addCase(name, ok, detail, extra = {}) {
  cases.push({ name, ok: Boolean(ok), detail, ...extra });
  console.log(`CASE ${name} ${ok ? "PASS" : "FAIL"} ${detail || ""}`.trim());
}
function check(name, cond, detail, extra) {
  addCase(name, cond, detail, extra);
  assert.ok(cond, `${name}: ${detail || "断言失败"}`);
}
async function waitForGame(p) {
  await p.waitForFunction(() => typeof Saves !== "undefined" && window.__game
    && document.getElementById("title-screen") && !document.getElementById("title-screen").classList.contains("hidden"),
  null, { timeout: 30000 });
}
async function openAccount(p) {
  await p.evaluate(() => window.__game.openOverlay("config"));
  await p.waitForSelector("#cfg-account .acct-card", { timeout: 20000 });
  await p.waitForFunction(() => window.AccountUI && AccountUI.state && AccountUI.state.ready, null, { timeout: 20000 });
}
async function register(p, username) {
  await openAccount(p);
  await p.click('[data-acct-action="tab-register"]');
  const f = 'form[data-acct-form="register"]';
  await p.fill(`${f} input[name="username"]`, username);
  await p.fill(`${f} input[name="password"]`, PASSWORD);
  await p.fill(`${f} input[name="confirm"]`, PASSWORD);
  await p.click(`${f} button[type="submit"]`);
  await p.locator(".acct-code").waitFor({ state: "visible", timeout: 12000 });
  await p.click('[data-acct-action="finish-register"]');
  await p.waitForSelector("#cfg-account .acct-block-title", { timeout: 20000 });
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
async function seedNineSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  const nodes = ["prologue_1", "prologue_2", "prologue_3", "prologue_4", "prologue_5", "prologue_6", "prologue_7", "prologue_9", "prologue_10"];
  for (let i = 0; i < 9; i += 1) {
    await p.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `大包 ${i + 1}`;
      snap.dialogPreview = `大包-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
    }, { i, base, node: nodes[i] });
  }
  await p.evaluate(() => Saves._loadSaves());
}

/* 构造 9 槽 × 200 条、精确 6291456 B 的可压缩存档；逻辑同 v3.5.47 6 MiB 脚本。 */
async function installSixMiB(p, target) {
  return p.evaluate(async (target) => {
    const encoder = new TextEncoder();
    const base = Saves.exportData();
    const records = JSON.parse(JSON.stringify(base.records));
    const saves = records["sakura_letters_saves_v2"];
    if (!saves || !Array.isArray(saves.slots) || saves.slots.length !== 9) throw new Error("前置：导出数据应包含 9 个槽位");
    for (const [i, slot] of saves.slots.entries()) {
      slot.history = Array.from({ length: 200 }, (_, j) => ({
        speaker: j % 2 ? "诗雨" : "旁白", text: "a",
        nodeId: slot.nodeId || `prologue_${i + 1}`, ts: 1700000000000 + j,
      }));
    }
    const entries = saves.slots.flatMap((slot) => slot.history);
    const payload = { schemaVersion: base.schemaVersion, exportedAt: Date.now(), records };
    let bytes = encoder.encode(JSON.stringify(payload)).length;
    const delta = target - bytes;
    if (delta < 0) throw new Error(`目标 ${target} 小于空历史基线 ${bytes}`);
    const per = Math.floor(delta / entries.length);
    const rem = delta % entries.length;
    for (let i = 0; i < entries.length; i += 1) entries[i].text = "a".repeat(1 + per + (i < rem ? 1 : 0));
    let imported = false;
    let measured = 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      payload.exportedAt = Date.now();
      imported = Saves.importData(payload);
      if (!imported) throw new Error(`importData 失败：${Saves.lastImportError?.key || "?"}`);
      const actual = Saves.exportData();
      delete actual.currentSession;
      delete actual.incompleteKeys;
      measured = encoder.encode(JSON.stringify(actual)).length;
      const diff = target - measured;
      if (diff === 0) break;
      const last = entries[entries.length - 1];
      if (diff > 0) last.text += "a".repeat(diff);
      else last.text = last.text.slice(0, Math.max(0, last.text.length + diff));
    }
    const finalPayload = Saves.exportData();
    delete finalPayload.currentSession;
    delete finalPayload.incompleteKeys;
    const saveRaw = JSON.stringify(finalPayload.records["sakura_letters_saves_v2"]);
    const encoded = SavesCodec.encode(saveRaw);
    const slots = finalPayload.records["sakura_letters_saves_v2"].slots;
    return {
      imported,
      bytes: encoder.encode(JSON.stringify(finalPayload)).length,
      slots: slots.filter(Boolean).length,
      historyEntries: slots.reduce((n, s) => n + (s?.history?.length || 0), 0),
      compressedLength: encoded.length,
    };
  }, target);
}

async function installProbe(p) {
  await p.addInitScript(() => {
    window.__qaNet = [];
    window.__qaDigest = [];
    const origFetch = window.fetch;
    window.fetch = async (...args) => {
      const input = args[0];
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (!url.includes("/api/saves")) return origFetch.apply(window, args);
      const method = String((args[1] && args[1].method) || (input && input.method) || "GET").toUpperCase();
      const t0 = performance.now();
      try {
        const res = await origFetch.apply(window, args);
        window.__qaNet.push({ method, ms: +(performance.now() - t0).toFixed(1), status: res.status });
        return res;
      } catch (e) {
        window.__qaNet.push({ method, ms: +(performance.now() - t0).toFixed(1), error: String(e && (e.name || e.message) || e) });
        throw e;
      }
    };
    try {
      const subtle = crypto.subtle;
      const origDigest = subtle.digest.bind(subtle);
      subtle.digest = async (...args) => {
        const t0 = performance.now();
        const digest = await origDigest(...args);
        const data = args[1];
        window.__qaDigest.push({
          ms: +(performance.now() - t0).toFixed(1),
          bytes: data && (data.byteLength || data.length) || 0,
        });
        return digest;
      };
    } catch (e) {
      window.__qaDigestError = String(e && e.message || e);
    }
  });
}

async function clearMetrics(p) {
  await p.evaluate(() => { window.__qaNet.length = 0; window.__qaDigest.length = 0; });
}
async function readMetrics(p) {
  return p.evaluate(() => ({
    net: window.__qaNet.slice(),
    digest: window.__qaDigest.slice(),
    digestError: window.__qaDigestError || "",
  }));
}
async function measureUpload(p, action, waitFor, timeout = 120000) {
  await clearMetrics(p);
  const t0 = Date.now();
  await action();
  await waitFor();
  const totalMs = Date.now() - t0;
  const metrics = await readMetrics(p);
  return {
    totalMs,
    net: metrics.net,
    digest: metrics.digest,
    digestError: metrics.digestError,
    puts: metrics.net.filter((x) => x.method === "PUT").length,
    gets: metrics.net.filter((x) => x.method === "GET").length,
  };
}
function clickUpload(p) {
  // 用页面内 click，避免 Playwright 的可操作性等待把耗时算进产品路径。
  return p.evaluate(() => document.querySelector('[data-acct-action="upload"]').click());
}
async function waitText(p, text, timeout = 120000) {
  await p.waitForFunction((t) => (document.querySelector("#cfg-account")?.innerText || "").includes(t), text, { timeout });
}

async function cleanup() {
  if (!ctx || deleted) return;
  try {
    const status = await page.evaluate(async (pwd) => {
      const r = await fetch("/api/account", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
        body: JSON.stringify({ password: pwd, ack: true }),
      });
      return r.status;
    }, PASSWORD);
    check("cleanup-delete", status === 200, `DELETE HTTP ${status}`);
    deleted = true;
  } catch (e) {
    addCase("cleanup", false, e?.stack || String(e));
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const healthRes = await fetch(`${BASE}/api/health`, { cache: "no-store" });
  const health = await healthRes.json().catch(() => ({}));
  check("health", healthRes.ok && health.version === EXPECTED_VERSION && health.database === "ok",
    `version=${health.version || "?"} database=${health.database || "?"}`);

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "zh-CN" });
  page = await ctx.newPage();
  await installProbe(page);
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().includes("Navigated away")) return;
    if (/Failed to load resource|ERR_ABORTED|ERR_FAILED|ERR_TIMED_OUT/.test(m.text())) return;
    errors.push("console: " + m.text());
  });
  page.on("request", (r) => { if (r.method() === "PUT" && r.url().includes("/api/saves")) putCount += 1; });
  page.on("response", (r) => {
    if (r.status() < 400 || !r.url().includes("/api/")) return;
    if (r.url().includes("/api/saves") && r.status() === 401) return;
    errors.push(`http ${r.status()} ${r.url()}`);
  });

  await page.goto(BASE, { waitUntil: "load" });
  await waitForGame(page);
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForTimeout(350);
  await seedNineSlots(page);
  await register(page, USER);
  addCase("register", true, `user=${USER}`);

  const payload = await installSixMiB(page, SAVE_LIMIT);
  check("payload-6mib", payload.imported && payload.bytes === SAVE_LIMIT && payload.slots === 9 && payload.historyEntries === 1800,
    `bytes=${payload.bytes} slots=${payload.slots} entries=${payload.historyEntries} compressed=${payload.compressedLength}`);

  await openAccount(page);
  await page.evaluate(() => { if (!AccountUI.state.dirty) localStorage.setItem("gayme_cloud_dirty", "1"); });
  await page.waitForFunction(() => document.querySelector('[data-acct-action="upload"]') && !document.querySelector('[data-acct-action="upload"]').disabled, null, { timeout: 10000 });

  // 1) 首次 6 MiB 上传：无云端存档，不走哈希比对。
  const baseline = await measureUpload(page,
    () => clickUpload(page),
    () => page.waitForFunction(() => Number(AccountUI?.state?.cloud?.revision || 0) === 1, null, { timeout: 120000 }));
  const baseInfo = await cloudInfo(page);
  check("baseline-6mib", baseInfo.status === 200 && baseInfo.revision === 1 && baseInfo.bytes === SAVE_LIMIT && baseline.puts === 1,
    `rev=${baseInfo.revision} bytes=${baseInfo.bytes} puts=${baseline.puts}`);

  // 2) 云端同内容、本机锚点丢失：GET + 6 MiB sha256，应判定 synced，不发 PUT。
  await page.evaluate((u) => {
    localStorage.removeItem("gayme_cloud_meta:" + u);
    localStorage.setItem("gayme_cloud_dirty", "1");
  }, USER);
  const hashNoop = await measureUpload(page,
    () => clickUpload(page),
    () => waitText(page, "本机存档已是最新", 120000));
  const noopInfo = await cloudInfo(page);
  check("hash-noop-6mib", hashNoop.puts === 0 && hashNoop.gets >= 1 && noopInfo.revision === 1 && noopInfo.bytes === SAVE_LIMIT,
    `puts=${hashNoop.puts} gets=${hashNoop.gets} rev=${noopInfo.revision} bytes=${noopInfo.bytes}`);
  const cacheAfterNoop = await page.evaluate(() => AccountUI._cacheStats());
  check("cache-hit-6mib", cacheAfterNoop.payloadHit > 0 && cacheAfterNoop.fingerprintHit > 0,
    `payloadHit=${cacheAfterNoop.payloadHit} fingerprintHit=${cacheAfterNoop.fingerprintHit} misses=${cacheAfterNoop.payloadMiss}/${cacheAfterNoop.fingerprintMiss}`);

  // 3) 正常 6 MiB 增量上传：同长度改一个字符，保持 6291456 B，rev1→2。
  await page.evaluate(() => {
    const slot = Saves.data.slots[0];
    slot.history[0].text = "b" + slot.history[0].text.slice(1);
    if (!Saves._saveSaves()) throw new Error("写回 6 MiB 存档失败");
    localStorage.setItem("gayme_cloud_dirty", "1");
  });
  const incremental = await measureUpload(page,
    () => clickUpload(page),
    () => page.waitForFunction(() => Number(AccountUI?.state?.cloud?.revision || 0) === 2, null, { timeout: 120000 }));
  const incInfo = await cloudInfo(page);
  check("incremental-6mib", incInfo.revision === 2 && incInfo.bytes === SAVE_LIMIT && incremental.puts === 1,
    `rev=${incInfo.revision} bytes=${incInfo.bytes} puts=${incremental.puts}`);

  // 4) 云端 GET 失败：保守模式应直接 unverified，不打包、不哈希、不 PUT。
  await page.evaluate(() => {
    const slot = Saves.data.slots[2];
    slot.history[0].text = "d" + slot.history[0].text.slice(1);
    if (!Saves._saveSaves()) throw new Error("写回断网存档失败");
    localStorage.setItem("gayme_cloud_dirty", "1");
  });
  await page.route("**/api/saves", (route) => route.request().method() === "GET" ? route.abort("failed") : route.continue());
  const unverified = await measureUpload(page,
    () => clickUpload(page),
    () => waitText(page, "云端状态未确认", 120000));
  await page.unroute("**/api/saves");
  const unverifiedInfo = await cloudInfo(page);
  check("unverified-6mib", unverified.puts === 0 && unverifiedInfo.revision === 2 && unverifiedInfo.bytes === SAVE_LIMIT,
    `puts=${unverified.puts} gets=${unverified.gets} rev=${unverifiedInfo.revision} bytes=${unverifiedInfo.bytes}`);

  // 5) 云端领先且内容不同：GET + 6 MiB sha256，应冲突、不发 PUT。
  await page.evaluate(() => {
    const slot = Saves.data.slots[1];
    slot.history[0].text = "c" + slot.history[0].text.slice(1);
    if (!Saves._saveSaves()) throw new Error("写回冲突存档失败");
    localStorage.setItem("gayme_cloud_dirty", "1");
  });
  // 显式按账号清同步锚点，避免依赖 UI 内部键。
  await page.evaluate((u) => localStorage.removeItem("gayme_cloud_meta:" + u), USER);
  const conflict = await measureUpload(page,
    () => clickUpload(page),
    () => page.waitForFunction(() => Boolean(AccountUI?.state?.conflict), null, { timeout: 120000 }));
  const conflictInfo = await cloudInfo(page);
  check("conflict-6mib", conflict.puts === 0 && conflictInfo.revision === 2 && conflictInfo.bytes === SAVE_LIMIT,
    `puts=${conflict.puts} gets=${conflict.gets} rev=${conflictInfo.revision} bytes=${conflictInfo.bytes}`);

  check("put-count-total", putCount === 2, `PUT=${putCount}`);
  // 6 MiB 包已在容量上限，末尾不再上传；这里只验证“非存档键写入只失效、不标脏”。
  const invBeforeSetting = await page.evaluate(() => AccountUI._cacheStats().invalidations);
  const genBeforeSetting = await page.evaluate(() => Number(AccountUI.state.dirtyGen || 0));
  await page.evaluate(() => Saves.updateSetting("textSpeed", 44));
  const afterSetting = await page.evaluate(() => ({ stats: AccountUI._cacheStats(), gen: Number(AccountUI.state.dirtyGen || 0) }));
  check("cache-invalidate-settings", afterSetting.stats.invalidations > invBeforeSetting && afterSetting.gen === genBeforeSetting,
    `invalidations ${invBeforeSetting}->${afterSetting.stats.invalidations} dirtyGen ${genBeforeSetting}->${afterSetting.gen}`);
  const invBeforeClear = await page.evaluate(() => AccountUI._cacheStats().invalidations);
  await page.evaluate(() => { Saves.clearAll(); AccountUI.onLocalCleared(); });
  const invAfterClear = await page.evaluate(() => AccountUI._cacheStats().invalidations);
  check("cache-invalidate-clear", invAfterClear > invBeforeClear, `invalidations ${invBeforeClear}->${invAfterClear}`);
  check("page-errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  const result = {
    ok: cases.every((c) => c.ok),
    base: BASE,
    version: health.version,
    user: USER,
    payload,
    metrics: { baseline, hashNoop, incremental, unverified, conflict },
    cache: cacheAfterNoop,
    server: { baseline: baseInfo, noop: noopInfo, incremental: incInfo, unverified: unverifiedInfo, conflict: conflictInfo },
    putCount,
    cases,
    errors,
    finishedAt: new Date().toISOString(),
  };
  await cleanup();
  result.cases = cases;
  result.ok = cases.every((c) => c.ok);
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(`RESULT ${result.ok ? "PASS" : "FAIL"} ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  if (!result.ok) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  addCase("fatal", false, e?.stack || String(e));
  try { await cleanup(); } catch (cleanupError) { addCase("cleanup", false, cleanupError?.message || String(cleanupError)); }
  await mkdir(OUT, { recursive: true }).catch(() => {});
  await writeFile(join(OUT, "result.json"), JSON.stringify({ ok: false, base: BASE, user: USER, cases, errors, finishedAt: new Date().toISOString() }, null, 2) + "\n").catch(() => {});
  console.log(`RESULT FAIL ${cases.filter((c) => c.ok).length}/${cases.length} user=${USER}`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
}
