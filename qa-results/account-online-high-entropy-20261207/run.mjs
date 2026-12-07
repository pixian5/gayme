/* 线上高熵 6 MiB 云存档恢复失败验收（v3.5.45，2026-12-07）
   目标：构造接近不可压缩的 9 槽 / 6 MiB 包，上传到真实主站临时账号；
   第二设备先放 2 个本机旧槽，再尝试从云端恢复，验证：
   1) 压缩后仍超过 Chromium localStorage 配额；
   2) 恢复失败提示为“本机存储空间不足”，不是格式损坏；
   3) 本机旧存档逐字节不变；
   4) 云端 revision 不被失败恢复推进；临时账号结束后注销。 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PROD_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const ROOT = "/home/user/gayme-v3470";
const OUT = join(ROOT, "qa-results/account-online-high-entropy-20261207");
const PASSWORD = "Passw0rd!";
const USER = `rnd${Date.now().toString().slice(-8)}`;
const SAVE_LIMIT = 6 * 1024 * 1024;
const SKIP_LOCAL = process.env.SKIP_LOCAL_SEED === "1"; // 空设备对照：不写本机旧档/自动进度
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

async function seedNineSlots(p) {
  const base = await p.evaluate(() => window.__game.snapshot());
  for (let i = 0; i < 9; i += 1) {
    await p.evaluate(({ i, base, node }) => {
      const snap = JSON.parse(JSON.stringify(base));
      snap.nodeId = node;
      snap.sceneLabel = `高熵验收 ${i + 1}`;
      snap.dialogPreview = `高熵-${i + 1}`;
      if (!Saves.save(i, snap)) throw new Error(`槽位 ${i + 1} 保存失败`);
      if (!Saves.renameSave(i, `高熵-${i + 1}`)) throw new Error(`槽位 ${i + 1} 命名失败`);
    }, { i, base, node: SLOT_NODES[i] });
  }
  await p.evaluate(() => Saves._loadSaves());
}

/* 第二设备预先放 2 个本机旧槽；每个约 50KB，模拟真实已有进度。 */
async function seedLocalSaves(p) {
  await p.evaluate(() => {
    for (let i = 0; i < 2; i += 1) {
      const nodeId = `local_keep_${i + 1}`;
      const history = Array.from({ length: 3000 }, (_, j) => ({
        speaker: "旁白", text: `本机旧档-${i + 1}-${j}-` + "x".repeat(80), nodeId, ts: 1700000000000 + j,
      }));
      if (!Saves.save(i, { nodeId, sceneLabel: `本机旧档 ${i + 1}`, dialogPreview: `本机旧档-${i + 1}`, variables: {}, history })) {
        throw new Error(`本机旧槽 ${i + 1} 写入失败`);
      }
      if (!Saves.renameSave(i, `本机旧档-${i + 1}`)) throw new Error(`本机旧槽 ${i + 1} 命名失败`);
    }
    // 本机另有一份较大的自动进度：导入大存档时它仍在 localStorage 中，
    // 使“高熵压缩包 + 已有本机数据”超过配额，模拟真实第二设备的剩余空间不足。
    const autoHistory = Array.from({ length: 3000 }, (_, j) => ({
      speaker: "旁白", text: `本机自动进度-${j}-` + "y".repeat(80), nodeId: "local_auto", ts: 1700000000000 + j,
    }));
    if (!Saves.autoSave({ nodeId: "local_auto", variables: {}, history: autoHistory })) {
      throw new Error("本机自动进度写入失败");
    }
    Saves._loadSaves();
  });
}

/* 构造 9 槽 × 200 条、精确 6 MiB 的高熵包；只替换 exportData，不写本机。 */
async function installEntropyPayload(p, targetBytes) {
  return p.evaluate((target) => {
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
    const original = window.__restoreOriginalExport || Saves.exportData.bind(Saves);
    window.__restoreOriginalExport = original;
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
    const saveRaw = JSON.stringify(records["sakura_letters_saves_v2"]);
    const encoded = SavesCodec.encode(saveRaw);
    Saves.exportData = () => payload;
    return {
      bytes: size,
      slots: saves.slots.length,
      historyEntries: entries.length,
      saveRawBytes: new TextEncoder().encode(saveRaw).length,
      compressedLength: encoded.length,
      compressedPrefix: encoded.slice(0, 4),
    };
  }, targetBytes);
}

async function localSummary(p) {
  return p.evaluate(() => {
    const slots = (Saves.data.slots || []).filter(Boolean);
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || "";
      bytes += new Blob([k, v]).size;
    }
    const message = window.AccountUI?.state?.message?.text || "";
    return {
      slots: slots.length,
      nodeIds: slots.map((s) => s.nodeId),
      names: slots.map((s) => s.name || ""),
      histories: slots.map((s) => s.history?.length || 0),
      localStorageBytes: bytes,
      message,
      flash: document.querySelector("#flash-hint")?.innerText || "",
      busy: Boolean(window.AccountUI?.state?.busy),
      lastImportError: Saves.lastImportError ? {
        key: Saves.lastImportError.key,
        name: Saves.lastImportError.error?.name || "",
        message: Saves.lastImportError.error?.message || "",
      } : null,
    };
  });
}

/* 只记录每个键的长度和 SHA-256，避免把 1.5MB 原始存档塞进 result.json；
   前后摘要完全一致即可证明逐字节未变。 */
async function storageSnapshot(p) {
  return p.evaluate(async () => {
    const out = {};
    const enc = new TextEncoder();
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      const value = localStorage.getItem(key);
      const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
      out[key] = {
        length: value.length,
        sha256: Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(""),
      };
    }
    return out;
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
  const versionRes = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
  const versionText = versionRes.ok ? (await versionRes.text()).trim() : "";
  const health = await (await fetch(`${BASE}/api/health`, { cache: "no-store" })).json();
  const version = versionText || health.version;
  addCase("health", "站点健康与版本", health.ok === true && health.version === version,
    `version=${version}${versionText ? "" : "（本地服务无 /VERSION，取 health.version）"}；health.version=${health.version}；database=${health.database}`);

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
  await pageA.evaluate(() => window.__game.newGame());
  await pageA.waitForTimeout(500);
  await seedNineSlots(pageA);
  await register(pageA);
  await openAccount(pageA);

  const entropy = await installEntropyPayload(pageA, SAVE_LIMIT);
  const ratio = entropy.compressedLength / entropy.bytes;
  addCase("entropy-package", "高熵包压缩后接近/超过本机配额", entropy.compressedLength > 5_000_000 && ratio > 0.8,
    `包 ${entropy.bytes} B；存档原始 ${entropy.saveRawBytes} B；压缩后 ${entropy.compressedLength} chars（${ratio.toFixed(3)}，${entropy.compressedPrefix}）`,
    { entropy, ratio });
  await pageA.click('[data-acct-action="upload"]');
  await pageA.waitForFunction(() => Number(window.AccountUI?.state?.cloud?.revision || 0) >= 1, null, { timeout: 90000 });
  const meta = await cloudMeta(pageA);
  addCase("upload-entropy", "第一设备上传高熵 6 MiB", meta.revision === 1 && meta.bytes === SAVE_LIMIT,
    `rev ${meta.revision}；${meta.bytes} bytes；slots ${meta.slots}；sha256 ${String(meta.sha256).slice(0, 12)}…`,
    { meta });

  await pageB.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await waitGame(pageB);
  if (!SKIP_LOCAL) await seedLocalSaves(pageB);
  await login(pageB);
  const before = await localSummary(pageB);
  const beforeStorage = await storageSnapshot(pageB);
  await pageB.click('[data-acct-action="download"]');
  // 本机为空时可能直接下载，不出现“确认覆盖”；有本机数据时才需要二次确认。
  try {
    await pageB.locator('[data-acct-action="download-confirm"]').waitFor({ state: "visible", timeout: 1500 });
    await pageB.locator('[data-acct-action="download-confirm"]').click();
  } catch (_) { /* 空设备直接恢复 */ }
  await pageB.waitForFunction(() => {
    const t = window.AccountUI?.state?.message?.text || "";
    const flash = document.querySelector("#flash-hint")?.innerText || "";
    return t.includes("本机存储空间不足") || t.includes("云端存档格式异常")
      || flash.includes("云端存档已恢复") || (Saves.data.slots || []).filter(Boolean).length === 9;
  }, null, { timeout: 60000 });
  await pageB.waitForTimeout(600);
  const after = await localSummary(pageB);
  const afterStorage = await storageSnapshot(pageB);
  const metaAfter = await cloudMeta(pageB);
  const storageSame = JSON.stringify(beforeStorage) === JSON.stringify(afterStorage);
  const localSame = before.slots === after.slots && before.nodeIds.join("|") === after.nodeIds.join("|")
    && before.names.join("|") === after.names.join("|");
  if (!SKIP_LOCAL) {
    const quotaMessage = after.message.includes("本机存储空间不足") && after.message.includes("本机存档未改变");
    addCase("restore-quota", "第二设备恢复高熵包触发配额失败", quotaMessage && after.lastImportError?.name === "QuotaExceededError",
      `提示“${after.message}”；lastImportError=${after.lastImportError?.key || "无"}/${after.lastImportError?.name || "无"}`,
      { before: { slots: before.slots, nodeIds: before.nodeIds, names: before.names, histories: before.histories }, after: { slots: after.slots, nodeIds: after.nodeIds, names: after.names, histories: after.histories }, metaAfter });
    addCase("local-preserved", "失败后本机旧存档保持不变", localSame && storageSame && metaAfter.revision === meta.revision,
      `本机 ${before.slots} 槽 → ${after.slots} 槽；localStorage ${before.localStorageBytes} B → ${after.localStorageBytes} B；云端 rev ${meta.revision} → ${metaAfter.revision}`,
      { localSame, storageSame, beforeStorage, afterStorage });

    const msg = pageB.locator("#cfg-account .acct-message").first();
    const box = await msg.boundingBox().catch(() => null);
    const messageBox = box ? { x: box.x, y: box.y, width: box.width, height: box.height, viewport: 844, visible: box.y >= 0 && box.y + box.height <= 844 } : null;
    addCase("message-visible", "配额提示在 390×844 首屏可见", Boolean(messageBox?.visible), JSON.stringify(messageBox), { messageBox });
    await pageB.locator("#cfg-account .acct-message").first().scrollIntoViewIfNeeded().catch(() => {});
    await shot(pageB, "01-high-entropy-restore-failed.png");
  } else {
    const restoredSlots = (after.slots || 0);
    const restoredEntries = (after.histories || []).reduce((a, b) => a + b, 0);
    addCase("restore-entropy-empty", "空第二设备恢复高熵 6 MiB", restoredSlots === 9 && restoredEntries === 1800,
      `本机 ${before.slots} 槽 → ${after.slots} 槽；历史 ${restoredEntries} 条；localStorage ${before.localStorageBytes} B → ${after.localStorageBytes} B；云端 rev ${meta.revision} → ${metaAfter.revision}`,
      { before: { slots: before.slots, localStorageBytes: before.localStorageBytes }, after: { slots: after.slots, histories: after.histories, localStorageBytes: after.localStorageBytes }, metaAfter, lastImportError: after.lastImportError });
    await openAccount(pageB);
    await pageB.waitForTimeout(300);
    await shot(pageB, "03-empty-device-restore.png");
  }

  await deleteAccount(pageA);
  await shot(pageA, "02-account-deleted.png");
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
    version: await (async () => {
      try {
        const r = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
        if (r.ok) return (await r.text()).trim();
        const h = await (await fetch(`${BASE}/api/health`, { cache: "no-store" })).json();
        return h.version || "unknown";
      } catch (_) { return "unknown"; }
    })(),
    base: BASE, viewport: "390x844", user: USER, registered, deleted,
    saveLimit: SAVE_LIMIT, cases, dialogs, pageErrors, consoleErrors, httpErrors,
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
