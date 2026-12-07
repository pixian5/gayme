/* v3.5.51 弱网自动补传验收（不修改游戏源码）
   目标：真实主站 + 真实临时账号，在 600ms / 下行 100kbps / 上行 24kbps 的弱网下验证：
   1) 源标签在 5s 防抖内关闭，接收标签 8s 后自动补传；
   2) 源标签不关闭，自己上传耗时超过 8s，接收标签的补传定时器不应造成第二个 PUT。
   说明：CDP Network.emulateNetworkConditions 模拟弱网，不是真机运营商链路。 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.GAYME_ONLINE_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const OUT = "/home/user/gayme-v3470/qa-results/weaknet-message-fix-20261207";
const EXPECTED_VERSION = process.env.GAYME_ONLINE_VERSION || "3.5.52";
const username = "e2e_weak_" + Date.now().toString().slice(-9);
const password = "Passw0rd!";
const startedAt = new Date().toISOString();
const weak = {
  latency: 600,
  downloadThroughput: Math.round((100 * 1024) / 8),
  uploadThroughput: Math.round((24 * 1024) / 8),
  connectionType: "cellular3g",
};
const errors = [];
let browser;
let appCtx;
let page;
let tabB;
let pageC;
let cdpB;
let cdpC;
let accountDeleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitGame(target) {
  await target.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await target.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 40000 });
}

async function openAccount(target) {
  await target.evaluate(() => window.__game.openOverlay("config"));
  await target.waitForSelector("#cfg-account .acct-card", { timeout: 15000 });
}

async function waitLoggedIn(target) {
  await target.waitForFunction(() => /已登录/.test(document.querySelector("#cfg-account")?.innerText || ""), null, { timeout: 20000 });
}

async function setAuto(target, on) {
  await target.evaluate((want) => {
    const box = document.querySelector("[data-acct-auto]");
    if (!box) throw new Error("找不到自动同步开关");
    if (box.checked !== want) {
      box.checked = want;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, on);
  await target.waitForFunction((want) => Boolean(window.AccountUI?.state?.autoSync) === want, on, { timeout: 10000 });
}

async function makeDirty(target, tag, size) {
  await target.evaluate(({ t, n }) => {
    const slot = Saves.getQuickSave();
    if (!slot) throw new Error("没有快存槽，无法制造待同步");
    slot.dialogPreview = (slot.dialogPreview || "") + " " + t + " " + "x".repeat(n);
    Saves.quickSave(slot);
  }, { t: tag, n: size });
  await target.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
    && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 15000 });
}

async function shotAccount(target, name) {
  await target.evaluate(() => {
    const pane = document.querySelector("#cfg-account");
    let el = pane;
    while (el) {
      el.scrollTop = 0;
      el = el.parentElement;
    }
    pane.scrollIntoView({ block: "start" });
  });
  await target.waitForTimeout(400);
  await target.screenshot({ path: join(OUT, name), fullPage: false, timeout: 60000 });
}

async function weakSession(target) {
  const cdp = await target.context().newCDPSession(target);
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: weak.latency,
    downloadThroughput: weak.downloadThroughput,
    uploadThroughput: weak.uploadThroughput,
    connectionType: weak.connectionType,
  });
  return cdp;
}

async function onlineSession(cdp) {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: "wifi",
  });
}

function trackPuts() {
  const state = { requests: [], responseEnd: null };
  state.onRequest = (req) => {
    if (req.method() !== "PUT" || !req.url().includes("/api/saves")) return;
    state.requests.push(Date.now());
  };
  state.onResponse = (res) => {
    if (res.request().method() !== "PUT" || !res.url().includes("/api/saves")) return;
    state.responseEnd = Date.now();
  };
  appCtx.on("request", state.onRequest);
  appCtx.on("response", state.onResponse);
  return state;
}

function untrackPuts(state) {
  appCtx.off("request", state.onRequest);
  appCtx.off("response", state.onResponse);
}

try {
  const versionRes = await fetch(`${BASE}/VERSION`, { cache: "no-store" });
  const version = (await versionRes.text()).trim();
  const healthRes = await fetch(`${BASE}/api/health`, { cache: "no-store" });
  const health = await healthRes.json();
  assert.equal(version, EXPECTED_VERSION, `线上 VERSION 不是 ${EXPECTED_VERSION}`);
  assert.equal(health.ok, true, "线上 health.ok 不为 true");
  assert.equal(health.version, EXPECTED_VERSION, `线上 health.version 不是 ${EXPECTED_VERSION}`);
  assert.equal(health.database, "ok", "线上 database 不为 ok");
  await mkdir(OUT, { recursive: true });

  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  appCtx = ctx;
  page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("page pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("page console: " + m.text());
  });

  await waitGame(page);
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForFunction(() => Boolean(window.__game?.state?.inGame), null, { timeout: 60000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.quickSave());
  await openAccount(page);
  await page.click('[data-acct-action="tab-register"]');
  await page.fill('form[data-acct-form="register"] input[name="username"]', username);
  await page.fill('form[data-acct-form="register"] input[name="password"]', password);
  await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "弱网补传验收");
  await page.click('form[data-acct-form="register"] button[type="submit"]');
  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 15000 });
  const recoveryCode = (await page.locator(".acct-code").innerText()).trim();
  assert.match(recoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/, "找回码格式异常");
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 10000 });
  await setAuto(page, false);

  // 初始上传走正常网络，建立 rev1 基线。
  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => /已上传到云端/.test(window.AccountUI?.state?.message?.text || ""), null, { timeout: 20000 });
  const revision1 = await page.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  assert.ok(revision1 >= 1, "首次上传后应有云端修订号");

  // 第二标签：接收方。
  tabB = await ctx.newPage();
  tabB.on("pageerror", (e) => errors.push("tabB pageerror: " + e.message));
  tabB.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("tabB console: " + m.text());
  });
  await waitGame(tabB);
  await openAccount(tabB);
  await waitLoggedIn(tabB);
  await tabB.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0, uploadTimeoutMs: 90000 }));
  await setAuto(page, true);
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.autoSync), null, { timeout: 10000 });
  cdpB = await weakSession(tabB);

  // 场景 1：源标签在 5s 防抖内关闭，接收标签在弱网下补传。
  await page.evaluate(() => { window.AccountUI.state.autoPaused = true; });
  const before1 = await tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  const track1 = trackPuts();
  const closedAt = Date.now();
  await makeDirty(page, "weak-close", 45000);
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  await page.close();
  await tabB.waitForFunction((rev) => {
    const s = window.AccountUI?.state;
    return Boolean(s) && !s.dirty && Number(s.cloud?.revision || 0) > rev;
  }, before1, { timeout: 60000 });
  const done1 = Date.now();
  const msg1 = await tabB.evaluate(() => window.AccountUI?.state?.message?.text || "");
  const upload1 = track1.responseEnd && track1.requests[0]
    ? track1.responseEnd - track1.requests[0]
    : null;
  untrackPuts(track1);
  assert.equal(track1.requests.length, 1, "场景1：接收标签应只发 1 次 PUT");
  assert.match(msg1, /已自动补传另一标签的存档/, "场景1：应显示自动补传提示");
  assert.equal(await tabB.evaluate(() => localStorage.getItem("gayme_cloud_dirty")), null,
    "场景1：补传后应清掉待同步键");
  assert.ok(done1 - closedAt < 60000, "场景1：弱网补传超时");
  assert.ok(upload1 && upload1 > 3000, "场景1：弱网上传耗时应明显高于正常网络");
  await shotAccount(tabB, "01-weaknet-catchup.png");

  const catchUp = {
    puts: track1.requests.length,
    revisionBefore: before1,
    revisionAfter: await tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0)),
    closedToDoneMs: done1 - closedAt,
    uploadMs: upload1,
    message: msg1,
    dirty: false,
  };

  // 场景 2：源标签保持打开，自己上传耗时超过 8s；接收标签的 8s 定时器不能造成第二个 PUT。
  pageC = await ctx.newPage();
  pageC.on("pageerror", (e) => errors.push("pageC pageerror: " + e.message));
  pageC.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("pageC console: " + m.text());
  });
  await waitGame(pageC);
  await openAccount(pageC);
  await waitLoggedIn(pageC);
  await pageC.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0, uploadTimeoutMs: 90000 }));
  await tabB.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0, uploadTimeoutMs: 90000 }));
  await setAuto(pageC, true);
  cdpC = await weakSession(pageC);

  const before2 = await tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  const track2 = trackPuts();
  const t2 = Date.now();
  await makeDirty(pageC, "weak-open", 45000);
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  for (let i = 0; i < 8; i += 1) {
    await pageC.waitForTimeout(5000);
    const s = await pageC.evaluate(() => {
      const a = window.AccountUI?.state || {};
      return {
        autoSync: a.autoSync, autoPaused: a.autoPaused, autoError: a.autoError,
        dirty: a.dirty, busy: a.busy, uploadInFlight: a.uploadInFlight,
        revision: a.cloud?.revision, localRevision: a.localMeta?.revision,
        message: a.message?.text || "", lastUploadAt: a.lastUploadAt,
      };
    });
    const b = await tabB.evaluate(() => {
      const a = window.AccountUI?.state || {};
      return {
        autoSync: a.autoSync, autoPaused: a.autoPaused, autoError: a.autoError,
        dirty: a.dirty, catchUpPending: a.catchUpPending,
        revision: a.cloud?.revision,
        message: a.message?.text || "",
      };
    });
    console.log("WEAK2_STATE " + i + " " + JSON.stringify({ t: Date.now() - t2, pageC: s, tabB: b }));
    if (!s.dirty && Number(s.revision || 0) > before2) break;
  }
  await pageC.waitForFunction((rev) => {
    const s = window.AccountUI?.state;
    return Boolean(s) && !s.dirty && Number(s.cloud?.revision || 0) > rev;
  }, before2, { timeout: 90000 });
  const sourceDone = Date.now();
  await tabB.waitForFunction(() => {
    const s = window.AccountUI?.state;
    return Boolean(s) && !s.dirty;
  }, null, { timeout: 60000 });
  await tabB.waitForFunction(() => /另一标签已上传到云端/.test(window.AccountUI?.state?.message?.text || ""), null, { timeout: 15000 });
  const done2 = Date.now();
  const upload2 = track2.responseEnd && track2.requests[0]
    ? track2.responseEnd - track2.requests[0]
    : null;
  const sourceMsg = await pageC.evaluate(() => window.AccountUI?.state?.message?.text || "");
  const receiverMsg = await tabB.evaluate(() => window.AccountUI?.state?.message?.text || "");
  const receiverAutoError = await tabB.evaluate(() => window.AccountUI?.state?.autoError || null);
  untrackPuts(track2);
  assert.equal(track2.requests.length, 1, "场景2：源标签与接收标签合计只允许 1 次 PUT");
  assert.ok(upload2 && upload2 > 8000, "场景2：源标签上传应跨越 8s 补传窗口");
  assert.equal(await pageC.evaluate(() => Boolean(window.AccountUI?.state?.dirty)), false,
    "场景2：源标签应完成上传");
  assert.match(receiverMsg, /另一标签已上传到云端/, "场景2：接收标签应把待上传文案收尾");
  assert.equal(receiverAutoError, null, "场景2：接收标签不应出现等锁超时");
  assert.equal(await tabB.evaluate(() => localStorage.getItem("gayme_cloud_dirty")), null,
    "场景2：上传完成后应清掉待同步键");
  assert.ok(done2 - t2 < 60000, "场景2：弱网上传总耗时超时");
  await shotAccount(pageC, "02-weaknet-source-open.png");
  await shotAccount(tabB, "03-weaknet-receiver-synced.png");

  const sourceOpen = {
    puts: track2.requests.length,
    revisionBefore: before2,
    revisionAfter: await pageC.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0)),
    uploadMs: upload2,
    sourceToDoneMs: sourceDone - t2,
    receiverDoneMs: done2 - t2,
    sourceMessage: sourceMsg,
    receiverMessage: receiverMsg,
    receiverAutoError,
    dirty: false,
  };

  // 清理：先恢复网络，避免注销请求被弱网拖过超时。
  await onlineSession(cdpB);
  await pageC.close();
  const del = await tabB.evaluate(async (pwd) => {
    const r = await fetch("/api/account", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
      body: JSON.stringify({ password: pwd, ack: true }),
    });
    return { status: r.status, text: await r.text() };
  }, password);
  assert.equal(del.status, 200, "临时账号注销失败: " + del.text);
  accountDeleted = true;
  const afterDelete = await tabB.evaluate(async () => {
    const r = await fetch("/api/auth/me", { credentials: "same-origin" });
    return { status: r.status, body: await r.json() };
  });
  assert.equal(afterDelete.status, 200, "注销后 /api/auth/me 应可读");
  assert.equal(afterDelete.body.user, null, "注销后旧会话应已失效（user=null）");

  await mkdir(OUT, { recursive: true });
  const result = {
    checkedAt: new Date().toISOString(),
    startedAt,
    base: BASE,
    version,
    health,
    username,
    weak,
    revision1,
    catchUp,
    sourceOpen,
    accountDeleted,
    afterDelete,
    errors,
    screenshots: ["01-weaknet-catchup.png", "02-weaknet-source-open.png", "03-weaknet-receiver-synced.png"],
  };
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("WEAKNET_AUTO_CATCHUP_OK");
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  const result = {
    checkedAt: new Date().toISOString(),
    startedAt,
    base: BASE,
    username,
    accountDeleted,
    weak,
    errors,
    failure: String(err && err.stack || err),
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.error("WEAKNET_AUTO_CATCHUP_FAIL");
  console.error(result.failure);
  if (!accountDeleted && tabB && !tabB.isClosed()) {
    await tabB.evaluate(async (pwd) => {
      try {
        await fetch("/api/account", {
          method: "DELETE",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "gayme-account" },
          body: JSON.stringify({ password: pwd, ack: true }),
        });
      } catch {}
    }, password).catch(() => {});
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
}
