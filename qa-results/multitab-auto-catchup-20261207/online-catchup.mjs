/* v3.5.51 线上跨标签验收（不修改游戏源码）
   目标：真实主站 + 真实临时账号，同一 BrowserContext 两标签；
   覆盖 Web Locks、localStorage 降级锁，以及源标签关闭后的自动补传。 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.GAYME_ONLINE_BASE || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech";
const OUT = process.env.GAYME_ONLINE_OUT || "/home/user/gayme-v3470/qa-results/multitab-auto-catchup-20261207";
const EXPECTED_VERSION = process.env.GAYME_ONLINE_VERSION || "3.5.53";
const username = "e2e_lock_" + Date.now().toString().slice(-9);
const password = "Passw0rd!";
const startedAt = new Date().toISOString();
const errors = [];
let browser;
let page;
let tabB;
let accountDeleted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitStateMessage(target, timeout = 20000, label = "") {
  try {
    await target.waitForFunction(() => {
      const text = window.AccountUI?.state?.message?.text || "";
      return /已上传到云端|本机存档已是最新|另一个标签正在上传/.test(text);
    }, null, { timeout, polling: 50 });
  } catch (e) {
    const debug = await target.evaluate(() => ({
      message: window.AccountUI?.state?.message?.text || "",
      busy: Boolean(window.AccountUI?.state?.busy),
      dirty: Boolean(window.AccountUI?.state?.dirty),
      inFlight: Boolean(window.AccountUI?.state?.uploadInFlight),
      autoError: window.AccountUI?.state?.autoError || null,
    }));
    console.error(`ONLINE_WAIT_TIMEOUT | ${label} | ${JSON.stringify(debug)}`);
    throw e;
  }
  return target.evaluate(() => window.AccountUI?.state?.message?.text || "");
}

async function clearMessage(target) {
  await target.evaluate(() => {
    if (!window.AccountUI) return;
    window.AccountUI.state.message = null;
    window.AccountUI.render();
  });
}

// 截图前把焦点移出输入框，并点一下面板内非输入区域，避免浏览器自动填充气泡挡住标题。
async function blurForShot(target) {
  const title = target.locator("#cfg-account .acct-block-title").first();
  if (await title.count()) await title.click({ force: true }).catch(() => {});
  await target.evaluate(() => {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
  });
  // 鼠标移到面板外，原生 title 提示会自动消失；等待其淡出后再截图。
  await target.mouse.move(2, 838);
  await target.waitForTimeout(600);
}

async function makeDirty(target, tag) {
  await target.evaluate((t) => {
    const slot = Saves.getQuickSave();
    if (!slot) throw new Error("没有快存槽，无法制造待同步");
    slot.dialogPreview = (slot.dialogPreview || "") + " " + t;
    Saves.quickSave(slot);
  }, tag);
  await target.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
    && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 10000 });
}

async function runLockPhase(ctx, phase) {
  await Promise.all([clearMessage(page), clearMessage(tabB)]);
  let puts = 0;
  let active = 0;
  let maxActive = 0;
  const routes = [];
  await ctx.route("**/api/saves", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    puts += 1;
    active += 1;
    maxActive = Math.max(maxActive, active);
    try {
      await sleep(700);
      await route.continue();
      routes.push({ phase, method: "PUT", status: "continued" });
    } catch (err) {
      routes.push({ phase, method: "PUT", status: "error", error: String(err && err.message || err) });
      throw err;
    } finally {
      active -= 1;
    }
  });

  await Promise.all([
    page.click('[data-acct-action="upload"]'),
    tabB.click('[data-acct-action="upload"]'),
  ]);
  const [msgA, msgB] = await Promise.all([waitStateMessage(page, 20000, "A"), waitStateMessage(tabB, 20000, "B")]);
  const [revA, revB] = await Promise.all([
    page.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null),
    tabB.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null),
  ]);
  await ctx.unroute("**/api/saves");
  assert.equal(puts, 1, `${phase}: 只允许一个 PUT`);
  assert.equal(maxActive, 1, `${phase}: PUT 不允许同时在飞`);
  assert.ok([msgA, msgB].some((t) => t.includes("已上传到云端")), `${phase}: 应有一个标签上传成功`);
  assert.ok([msgA, msgB].some((t) => t.includes("本机存档已是最新")), `${phase}: 后拿到锁的标签应跳过`);
  assert.equal(revA, revB, `${phase}: 跳过标签的云端 revision 应与另一标签一致`);
  return { phase, puts, maxActive, msgA, msgB, revA, revB };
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

  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page = await ctx1.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("console: " + m.text());
  });

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });

  // 先造一个本机存档，再注册真实临时账号并上传。
  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForFunction(() => Boolean(window.__game?.state?.inGame), null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.quickSave());
  await page.evaluate(() => window.__game.openOverlay("config"));
  await page.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
  await page.click('[data-acct-action="tab-register"]');
  await page.fill('form[data-acct-form="register"] input[name="username"]', username);
  await page.fill('form[data-acct-form="register"] input[name="password"]', password);
  await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
  await page.fill('form[data-acct-form="register"] input[name="nickname"]', "线上上传锁验收");
  await page.click('form[data-acct-form="register"] button[type="submit"]');

  await page.locator(".acct-code").waitFor({ state: "visible", timeout: 15000 });
  const recoveryCode = (await page.locator(".acct-code").innerText()).trim();
  assert.match(recoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/, "找回码格式异常");
  await page.click('[data-acct-action="finish-register"]');
  await page.waitForSelector(".acct-block-title", { timeout: 10000 });
  assert.match(await page.locator("#cfg-account").innerText(), /@[\w]+/, "注册后未显示账号");

  // 确保自动同步关闭，避免改档后自动 PUT 抢在手动点击前。
  if (await page.isChecked("[data-acct-auto]")) await page.click("[data-acct-auto]");

  await page.click('[data-acct-action="upload"]');
  await page.waitForFunction(() => /已上传到云端/.test(window.AccountUI?.state?.message?.text || ""), null, { timeout: 15000 });
  const revision1 = await page.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null);
  assert.ok(revision1 === null || revision1 >= 1, "首次上传后应有云端修订号");

  // 第二标签共享 localStorage，不共享 JS 内存。
  tabB = await ctx1.newPage();
  tabB.on("pageerror", (e) => errors.push("tabB pageerror: " + e.message));
  tabB.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.text().includes("Navigated away from page")) return;
    errors.push("tabB console: " + m.text());
  });
  await tabB.goto(BASE, { waitUntil: "load" });
  await tabB.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await tabB.evaluate(() => window.__game.openOverlay("config"));
  await tabB.waitForSelector("#cfg-account .acct-card", { timeout: 12000 });
  assert.equal(await tabB.evaluate(() => Boolean(window.AccountUI?.state?.dirty)), false, "第二标签初始不应待同步");

  // 第一段：Web Locks。
  await makeDirty(page, "lock-weblocks");
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  const webLocks = await runLockPhase(ctx1, "web-locks");
  await Promise.all([blurForShot(page), blurForShot(tabB)]);
  await page.screenshot({ path: join(OUT, "05-online-lock-web-locks-a.png"), fullPage: false });
  await tabB.screenshot({ path: join(OUT, "05-online-lock-web-locks-b.png"), fullPage: false });

  // 第二段：强制没有 Web Locks，走 localStorage 租约锁。
  await page.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
  });
  await tabB.evaluate(() => {
    Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
  });
  await makeDirty(tabB, "lock-fallback");
  await page.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  const fallback = await runLockPhase(ctx1, "localstorage-fallback");
  await Promise.all([blurForShot(page), blurForShot(tabB)]);
  await page.screenshot({ path: join(OUT, "06-online-lock-fallback-a.png"), fullPage: false });
  await tabB.screenshot({ path: join(OUT, "06-online-lock-fallback-b.png"), fullPage: false });

  // 第三段：源标签在 5s 防抖内关闭，第二标签自动补传。
  // 两个标签的 Web Locks 已在上一段被禁用，这里顺带验证 localStorage 降级锁下的补传。
  await page.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0 }));
  await tabB.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0 }));
  await page.evaluate(() => {
    const box = document.querySelector("[data-acct-auto]");
    if (!box) throw new Error("找不到自动同步开关");
    if (!box.checked) {
      box.checked = true;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.autoSync), null, { timeout: 10000 });
  const catchupRevision = await tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0));
  let catchupPuts = 0;
  await ctx1.route("**/api/saves", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    catchupPuts += 1;
    await route.continue();
  });
  await page.evaluate(() => { window.AccountUI.state.autoPaused = true; });
  await makeDirty(page, "auto-catchup");
  await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 10000 });
  await page.close();
  await tabB.waitForFunction((rev) => {
    const s = window.AccountUI?.state;
    return Boolean(s) && !s.dirty && Number(s.cloud?.revision || 0) > rev;
  }, catchupRevision, { timeout: 45000 });
  await ctx1.unroute("**/api/saves");
  const catchupMessage = await tabB.evaluate(() => window.AccountUI?.state?.message?.text || "");
  assert.equal(catchupPuts, 1, "源标签关闭后，第二标签应只补传一次");
  assert.match(catchupMessage, /已自动补传另一标签的存档/, "自动补传成功后应给出提示");
  assert.equal(await tabB.evaluate(() => localStorage.getItem("gayme_cloud_dirty")), null,
    "自动补传后应清掉待同步键");
  await blurForShot(tabB);
  await tabB.screenshot({ path: join(OUT, "07-online-auto-catchup.png"), fullPage: false });
  const catchUp = {
    puts: catchupPuts,
    revisionBefore: catchupRevision,
    revisionAfter: await tabB.evaluate(() => Number(window.AccountUI?.state?.cloud?.revision || 0)),
    message: catchupMessage,
    dirty: false,
  };

  // 清理临时账号（源标签已关闭，用仍在的第二标签）。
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
    accountDeleted,
    afterDelete,
    revision1,
    webLocks,
    fallback,
    catchUp,
    errors,
    screenshots: [
      "05-online-lock-web-locks-a.png",
      "05-online-lock-web-locks-b.png",
      "06-online-lock-fallback-a.png",
      "06-online-lock-fallback-b.png",
      "07-online-auto-catchup.png",
    ],
  };
  await writeFile(join(OUT, "online-result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log("ONLINE_UPLOAD_LOCK_OK");
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  const result = {
    checkedAt: new Date().toISOString(),
    startedAt,
    base: BASE,
    username,
    accountDeleted,
    errors,
    failure: String(err && err.stack || err),
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "online-result.json"), JSON.stringify(result, null, 2) + "\n");
  console.error("ONLINE_UPLOAD_LOCK_FAIL");
  console.error(result.failure);
  // 尽量清理临时账号，避免线上残留。源标签可能已在自动补传阶段关闭。
  const cleanupPage = (page && !page.isClosed()) ? page : (tabB && !tabB.isClosed() ? tabB : null);
  if (!accountDeleted && cleanupPage) {
    await cleanupPage.evaluate(async (pwd) => {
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
  if (browser) await browser.close();
}
