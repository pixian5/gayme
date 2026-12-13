/* 账号系统浏览器 e2e（v3.4.53 新增）
   覆盖：设置页账号 UI → 注册并展示一次性找回码 → 进入账号 →
        上传本机存档到云端 → 新浏览器上下文登录 → 从云端恢复 →
        退出登录。使用真实 Node 账号服务 + 临时 SQLite，不污染正式库。
   运行：npm run test:account:e2e */
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 19310 + Math.floor(Math.random() * 80);
const BASE = `http://127.0.0.1:${PORT}`;
let server = null;
let tmpDir = null;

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
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-account-e2e-"));
  server = spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: join(tmpDir, "e2e.db"),
      GAYME_LOG_LEVEL: "warn",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", () => {});
  server.stderr.on("data", (chunk) => {
    const text = String(chunk || "");
    if (text.trim()) console.error("[account-server]", text.trim());
  });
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
});

test("账号注册、云存档上传、换设备恢复与退出", { timeout: TEST_TIMEOUT.m2 }, async () => {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ ...chromiumLaunchOptions() });
  const username = "e2e_ui_" + Date.now().toString().slice(-9);
  const password = "Passw0rd!";
  const errors = [];

  try {
    // v3.5.43：用 390×844 手机视口，顺带锁住“上传结果必须在首屏可见”，防止提示再沉到面板底部。
    const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx1.newPage();
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      if (m.text().includes("Navigated away from page")) return;
      errors.push("console: " + m.text());
    });

    await page.goto(BASE, { waitUntil: "load" });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
    await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__game.quickSave());

    // 账号 UI 挂在设置页；开局后从顶栏进入。
    await page.click('#top-bar button[data-menu="config"]', { timeout: 8000 });
    await page.waitForSelector("#cfg-account .acct-card", { timeout: 8000 });
    assert.match(await page.locator("#cfg-account").innerText(), /登录账号/);

    await page.click('[data-acct-action="tab-register"]');
    await page.fill('form[data-acct-form="register"] input[name="username"]', username);
    await page.fill('form[data-acct-form="register"] input[name="password"]', password);
    await page.fill('form[data-acct-form="register"] input[name="confirm"]', password);
    await page.fill('form[data-acct-form="register"] input[name="nickname"]', "E2E 测试");
    await page.click('form[data-acct-form="register"] button[type="submit"]');

    const codeEl = page.locator(".acct-code");
    await codeEl.waitFor({ state: "visible", timeout: 8000 });
    const recoveryCode = (await codeEl.innerText()).trim();
    assert.match(recoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    await page.click('[data-acct-action="finish-register"]');
    await page.waitForSelector(".acct-block-title", { timeout: 8000 });
    assert.match(await page.locator("#cfg-account").innerText(), /@[\w]+/);

    await page.click('[data-acct-action="upload"]');
    await page.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已上传到云端"),
      null, { timeout: 10000 });
    // v3.5.43：提示紧贴云存档操作区，390×844 首屏内必须完整可见，不能要求玩家滚到底。
    const msgBox = await page.locator("#cfg-account .acct-message").boundingBox();
    const viewport = page.viewportSize();
    assert.ok(msgBox && msgBox.y >= 0 && msgBox.y + msgBox.height <= viewport.height,
      `上传提示不在首屏内：box=${JSON.stringify(msgBox)} viewport=${JSON.stringify(viewport)}`);
    const revision1 = await page.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null);
    assert.ok(revision1 === null || revision1 >= 1, "上传后应有云端修订号");

    // v3.5.49：同一浏览器上下文开第二个标签（共享 localStorage，不共享内存事件）。
    // 第一标签导入后，第二标签只能靠 storage 事件知道本机变了；必须同步显示“待同步”。
    const tabB = await ctx1.newPage();
    tabB.on("pageerror", (e) => errors.push("tabB pageerror: " + e.message));
    tabB.on("console", (m) => {
      if (m.type() !== "error") return;
      if (m.text().includes("Navigated away from page")) return;
      errors.push("tabB console: " + m.text());
    });
    await tabB.goto(BASE, { waitUntil: "load" });
    await tabB.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
    await tabB.evaluate(() => window.__game.openOverlay("config"));
    await tabB.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
    const tabBBefore = await tabB.evaluate(() => ({
      dirty: Boolean(window.AccountUI?.state?.dirty),
      gen: Number(window.AccountUI?.state?.dirtyGen || 0),
    }));
    assert.equal(tabBBefore.dirty, false, "第二标签初始不应显示待同步");

    // v3.5.48：本地备份导入成功必须立即标脏，显示“待同步”并进入自动同步候选。
    // 此前 importData 期间为防半成品上传关闭了逐键广播，导入成功后也没有补发，
    // 账号模块一直 dirty=false；只能等下一次普通存档或刷新后才被 hasUnsyncedLocal 发现。
    const importProbe = await page.evaluate(() => ({
      dirty: Boolean(window.AccountUI?.state?.dirty),
      gen: Number(window.AccountUI?.state?.dirtyGen || 0),
      backup: Saves.exportData(),
    }));
    const importBackup = importProbe.backup;
    const importSlots = importBackup.records["sakura_letters_saves_v2"]?.slots || [];
    assert.ok(importSlots.some(Boolean), "前置：本机应至少有一个存档槽");
    importSlots.find(Boolean).nodeId = "local_import_dirty";
    await page.setInputFiles("#cfg-import-file", {
      name: "local-import-dirty.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(importBackup)),
    });
    await page.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
      && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 8000 });
    assert.ok(await page.evaluate((gen) => Number(window.AccountUI.state.dirtyGen) > gen, importProbe.gen),
      "本地导入后 dirtyGen 应前进，刷新后才不会被当成旧同步状态");

    // 第二标签没有收到 sakura:saved，只能靠 storage 事件补标脏。
    await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty)
      && localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 8000 });
    assert.ok(await tabB.evaluate((gen) => Number(window.AccountUI.state.dirtyGen) > gen, tabBBefore.gen),
      "第二标签收到 storage 事件后 dirtyGen 也应前进");
    const tabBAccountText = await tabB.locator("#cfg-account").innerText();
    assert.match(tabBAccountText, /待同步/, "第二标签账号面板应显示待同步");
    if (process.env.GAYME_QA_SHOT_DIR) {
      await mkdir(process.env.GAYME_QA_SHOT_DIR, { recursive: true });
      await tabB.locator("#cfg-account .acct-kv", { hasText: "待同步" }).first().scrollIntoViewIfNeeded();
      await tabB.waitForTimeout(300);
      await tabB.screenshot({
        path: join(process.env.GAYME_QA_SHOT_DIR, "02-multitab-import-dirty.png"),
        fullPage: false,
      });
    }

    // 导入时若在游戏中，panels.js 会关闭设置页并回标题；重新打开账号面板继续退出流程。
    await page.evaluate(() => window.__game.openOverlay("config"));
    await page.waitForSelector("#cfg-account .acct-card", { timeout: 8000 });
    const importedAccountText = await page.locator("#cfg-account").innerText();
    assert.match(importedAccountText, /待同步/, "本地导入后账号面板应直接显示待同步");
    // v3.5.48 视觉证据：设了 QA_SHOT_DIR 才落盘，普通 e2e 不产生额外文件。
    if (process.env.GAYME_QA_SHOT_DIR) {
      await mkdir(process.env.GAYME_QA_SHOT_DIR, { recursive: true });
      await page.screenshot({
        path: join(process.env.GAYME_QA_SHOT_DIR, "01-local-import-dirty.png"),
        fullPage: false,
      });
    }

    // v3.5.50：跨标签上传锁。两个标签同时点“上传到云端”，
    // 只允许一个 PUT 在飞；后来的标签拿到锁后应发现本机已同步并跳过。
    let putCount = 0;
    let activePuts = 0;
    let maxActivePuts = 0;
    // v3.5.53：先清掉上一段留下的提示，避免 waitForFunction 被旧文案立即满足。
    await page.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); });
    await tabB.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); });
    await ctx1.route("**/api/saves", async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      putCount += 1;
      activePuts += 1;
      maxActivePuts = Math.max(maxActivePuts, activePuts);
      try {
        await new Promise((resolve) => setTimeout(resolve, 700));
        await route.continue();
      } finally {
        activePuts -= 1;
      }
    });
    await Promise.all([
      page.click('[data-acct-action="upload"]'),
      tabB.click('[data-acct-action="upload"]'),
    ]);
    // v3.5.53：用固定间隔轮询，并同时看 state.message 与面板文本。
    // rAF 轮询在后台标签可能被节流；DOM 文本又可能因为重绘短暂缺失，
    // 两者任一命中即可，避免把“已经出结果”误判成超时。
    const waitUploadMessage = async (target, label) => {
      try {
        await target.waitForFunction(() => {
          const stateText = window.AccountUI?.state?.message?.text || "";
          const panelText = document.querySelector("#cfg-account")?.innerText || "";
          return /已上传到云端|本机存档已是最新/.test(stateText + "\n" + panelText);
        }, null, { timeout: 20000, polling: 50 });
      } catch (e) {
        const debug = await target.evaluate(() => ({
          visibility: document.visibilityState,
          message: window.AccountUI?.state?.message?.text || "",
          busy: Boolean(window.AccountUI?.state?.busy),
          dirty: Boolean(window.AccountUI?.state?.dirty),
          inFlight: Boolean(window.AccountUI?.state?.uploadInFlight),
          catchUpPending: Boolean(window.AccountUI?.state?.catchUpPending),
          autoError: window.AccountUI?.state?.autoError || null,
          panel: (document.querySelector("#cfg-account")?.innerText || "").slice(-400),
        }));
        console.error(`UPLOAD_WAIT_TIMEOUT | ${label} | ${JSON.stringify(debug)}`);
        throw e;
      }
    };
    await Promise.all([waitUploadMessage(page, "A"), waitUploadMessage(tabB, "B")]);
    const [lockMessageA, lockMessageB] = await Promise.all([
      page.evaluate(() => window.AccountUI?.state?.message?.text || ""),
      tabB.evaluate(() => window.AccountUI?.state?.message?.text || ""),
    ]);
    const [lockRevisionA, lockRevisionB] = await Promise.all([
      page.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null),
      tabB.evaluate(() => window.AccountUI?.state?.cloud?.revision ?? null),
    ]);
    await ctx1.unroute("**/api/saves");
    assert.equal(putCount, 1, "两个标签同时上传时只能发一个 PUT");
    assert.equal(maxActivePuts, 1, "两个标签的 PUT 不允许同时在飞");
    assert.ok([lockMessageA, lockMessageB].some((text) => text.includes("已上传到云端")),
      "应有一个标签完成上传");
    assert.ok([lockMessageA, lockMessageB].some((text) => text.includes("本机存档已是最新")),
      "后拿到锁的标签应跳过重复上传");
    assert.equal(lockRevisionA, lockRevisionB, "跳过上传的标签也应显示同一个云端 revision");
    console.log("MULTI_TAB_LOCK_MESSAGES", JSON.stringify([lockMessageA, lockMessageB, lockRevisionA]));
    console.log(`MULTI_TAB_LOCK | puts=${putCount} | maxActive=${maxActivePuts} | skipped=1`);
    if (process.env.GAYME_QA_SHOT_DIR) {
      await mkdir(process.env.GAYME_QA_SHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(process.env.GAYME_QA_SHOT_DIR, "03-multitab-lock-web-locks-a.png"), fullPage: false });
      await tabB.screenshot({ path: join(process.env.GAYME_QA_SHOT_DIR, "03-multitab-lock-web-locks-b.png"), fullPage: false });
    }

    // v3.5.50：没有 Web Locks 的浏览器走 localStorage 租约锁，行为必须一致。
    // 同一对标签里禁用 navigator.locks，再制造一次待同步并同时点上传。
    await page.evaluate(() => {
      Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    });
    await tabB.evaluate(() => {
      Object.defineProperty(navigator, "locks", { configurable: true, get: () => undefined });
    });
    await page.evaluate(() => {
      const slot = Saves.getQuickSave();
      if (slot) {
        slot.dialogPreview = (slot.dialogPreview || "") + " lock-fallback";
        Saves.quickSave(slot);
      } else {
        // 极端兜底：没有槽位时也要让账号模块收到一次存档变化事件
        window.dispatchEvent(new CustomEvent("sakura:saved", { detail: { key: "sakura_letters_saves_v2" } }));
      }
    });
    await page.waitForFunction(() => localStorage.getItem("gayme_cloud_dirty") === "1", null, { timeout: 8000 });
    await tabB.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 8000 });

    let fallbackPutCount = 0;
    let fallbackActivePuts = 0;
    let fallbackMaxActivePuts = 0;
    // 清掉上一轮留下的提示，避免 waitForFunction 被旧文案立即满足（假通过/假失败）。
    await page.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); });
    await tabB.evaluate(() => { window.AccountUI.state.message = null; window.AccountUI.render(); });
    await ctx1.route("**/api/saves", async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      fallbackPutCount += 1;
      fallbackActivePuts += 1;
      fallbackMaxActivePuts = Math.max(fallbackMaxActivePuts, fallbackActivePuts);
      try {
        await new Promise((resolve) => setTimeout(resolve, 700));
        await route.continue();
      } finally {
        fallbackActivePuts -= 1;
      }
    });
    await Promise.all([
      page.click('[data-acct-action="upload"]'),
      tabB.click('[data-acct-action="upload"]'),
    ]);
    const waitFallbackMessage = (target) => target.waitForFunction(() => {
      const text = window.AccountUI?.state?.message?.text || "";
      return /已上传到云端|本机存档已是最新|另一个标签正在上传/.test(text);
    }, null, { timeout: 20000, polling: 50 });
    await Promise.all([waitFallbackMessage(page), waitFallbackMessage(tabB)]);
    const [fallbackMessageA, fallbackMessageB] = await Promise.all([
      page.evaluate(() => window.AccountUI?.state?.message?.text || ""),
      tabB.evaluate(() => window.AccountUI?.state?.message?.text || ""),
    ]);
    await ctx1.unroute("**/api/saves");
    console.log("MULTI_TAB_LOCK_FALLBACK_MESSAGES", JSON.stringify([fallbackMessageA, fallbackMessageB]));
    assert.equal(fallbackPutCount, 1, "localStorage 降级锁下也只能发一个 PUT");
    assert.equal(fallbackMaxActivePuts, 1, "localStorage 降级锁下 PUT 不允许同时在飞");
    assert.ok([fallbackMessageA, fallbackMessageB].some((text) => text.includes("已上传到云端")),
      "localStorage 降级锁下应有一个标签完成上传");
    assert.ok([fallbackMessageA, fallbackMessageB].some((text) => text.includes("本机存档已是最新")),
      "localStorage 降级锁下后拿到锁的标签应跳过重复上传");
    console.log(`MULTI_TAB_LOCK_FALLBACK | puts=${fallbackPutCount} | maxActive=${fallbackMaxActivePuts} | skipped=1`);
    if (process.env.GAYME_QA_SHOT_DIR) {
      await mkdir(process.env.GAYME_QA_SHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(process.env.GAYME_QA_SHOT_DIR, "04-multitab-lock-fallback-a.png"), fullPage: false });
      await tabB.screenshot({ path: join(process.env.GAYME_QA_SHOT_DIR, "04-multitab-lock-fallback-b.png"), fullPage: false });
    }
    await tabB.close();

    // v3.4.55：退出登录先让玩家选「是否一并清除本机存档」（公用电脑用）；这里选仅退出
    await page.click('[data-acct-action="logout"]');
    await page.waitForSelector('[data-acct-action="logout-keep"]', { timeout: 8000 });
    await page.click('[data-acct-action="logout-keep"]');
    await page.waitForSelector('form[data-acct-form="login"]', { timeout: 8000 });

    // 新浏览器上下文 = 换设备：本地无存档，登录后从云端恢复。
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page2 = await ctx2.newPage();
    page2.on("pageerror", (e) => errors.push("page2 pageerror: " + e.message));
    await page2.goto(BASE, { waitUntil: "load" });
    await page2.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
    await page2.evaluate(() => window.__game.openOverlay('config'));
    await page2.waitForSelector('form[data-acct-form="login"]', { timeout: 8000 });
    await page2.fill('form[data-acct-form="login"] input[name="username"]', username);
    await page2.fill('form[data-acct-form="login"] input[name="password"]', password);
    await page2.click('form[data-acct-form="login"] button[type="submit"]');
    await page2.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已登录"),
      null, { timeout: 10000 });
    assert.equal(await page2.evaluate(() => {
      const r = Saves.exportData().records;
      return Boolean(r.sakura_letters_saves_v2 || r.sakura_letters_autosave_v2);
    }), false, "新设备初始应无本地存档");

    await page2.click('[data-acct-action="download"]');
    await page2.waitForSelector('[data-acct-action="download-confirm"]', { timeout: 8000 });
    await page2.click('[data-acct-action="download-confirm"]');
    await page2.waitForFunction(() => {
      const r = Saves.exportData().records;
      return Boolean(r.sakura_letters_saves_v2 || r.sakura_letters_autosave_v2);
    }, null, { timeout: 12000 });

    assert.equal(await page2.evaluate(() => {
      const r = Saves.exportData().records;
      return Boolean(r.sakura_letters_saves_v2 || r.sakura_letters_autosave_v2);
    }), true, "恢复后本地应出现存档记录");
    // v3.5.48：云端恢复是“本机内容 == 云端最新”，不能因为补发的导入事件又标脏。
    assert.equal(await page2.evaluate(() => Boolean(window.AccountUI?.state?.dirty)), false,
      "云端恢复后不应显示待同步");

    // v3.5.51：接收标签自动补传。
    // 源标签在 5s 防抖内被关闭，第二标签收到 storage 事件后要接手上传。
    // 用 ctx2：page2 刚恢复完云端存档且仍登录；ctx1 的 page 已按流程登出。
    const tabC = await ctx2.newPage();
    tabC.on("pageerror", (e) => errors.push("tabC pageerror: " + e.message));
    tabC.on("console", (m) => {
      if (m.type() !== "error") return;
      if (m.text().includes("Navigated away from page")) return;
      errors.push("tabC console: " + m.text());
    });
    await tabC.goto(BASE, { waitUntil: "load" });
    await tabC.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
    await tabC.evaluate(() => window.__game.openOverlay("config"));
    await tabC.waitForSelector("#cfg-account .acct-card", { timeout: 10000 });
    await tabC.waitForFunction(() => document.querySelector("#cfg-account")?.innerText.includes("已登录"),
      null, { timeout: 10000 });

    // 两边都放开最小上传间隔，并开启自动同步；tabC 通过 storage 事件同步到偏好。
    await page2.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0 }));
    await tabC.evaluate(() => window.AccountUI._tune({ minUploadIntervalMs: 0 }));
    await page2.evaluate(() => {
      const box = document.querySelector("[data-acct-auto]");
      if (!box) throw new Error("找不到自动同步开关");
      if (!box.checked) {
        box.checked = true;
        box.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    await tabC.waitForFunction(() => Boolean(window.AccountUI?.state?.autoSync), null, { timeout: 8000 });
    const catchupRevisionBefore = await tabC.evaluate(
      () => Number(window.AccountUI?.state?.cloud?.revision || 0));

    let catchupPuts = 0;
    await ctx2.route("**/api/saves", async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      catchupPuts += 1;
      await route.continue();
    });

    // 源标签暂停自动同步，模拟它在 5s 防抖内直接关闭。
    await page2.evaluate(() => { window.AccountUI.state.autoPaused = true; });
    await page2.evaluate(() => {
      const slot = Saves.getQuickSave();
      if (!slot) throw new Error("没有快存槽，无法制造待补传");
      slot.dialogPreview = (slot.dialogPreview || "") + " auto-catchup";
      Saves.quickSave(slot);
    });
    await tabC.waitForFunction(() => Boolean(window.AccountUI?.state?.dirty), null, { timeout: 8000 });
    await page2.close();
    await tabC.waitForFunction((rev) => {
      const s = window.AccountUI?.state;
      return Boolean(s) && !s.dirty && Number(s.cloud?.revision || 0) > rev;
    }, catchupRevisionBefore, { timeout: 30000 });
    await ctx2.unroute("**/api/saves");
    assert.equal(catchupPuts, 1, "源标签关闭后，第二标签应只补传一次");
    assert.equal(await tabC.evaluate(() => localStorage.getItem("gayme_cloud_dirty")), null,
      "自动补传后应清掉待同步键");
    assert.match(await tabC.evaluate(() => window.AccountUI?.state?.message?.text || ""),
      /已自动补传另一标签的存档/, "自动补传成功后应给出提示");
    console.log(`AUTO_CATCHUP | puts=${catchupPuts} | revision=${catchupRevisionBefore + 1} | dirty=false`);

    await ctx1.close();
    await ctx2.close();
    assert.deepEqual(errors, [], "账号流程不应有控制台错误");
  } finally {
    await browser.close();
  }
});

test("前端按 Retry-After 退避：标准头优先、JSON 兜底、按钮禁用与倒计时恢复", { timeout: TEST_TIMEOUT.m1 }, async () => {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ ...chromiumLaunchOptions() });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  const username = "backoff_" + Date.now().toString().slice(-8);
  let mode = "header";

  try {
    await page.goto(BASE, { waitUntil: "load" });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 20000 });
    await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
    await page.waitForTimeout(300);
    await page.click('#top-bar button[data-menu="config"]', { timeout: 8000 });
    await page.waitForSelector('form[data-acct-form="login"]', { timeout: 8000 });

    // 故意让 JSON 值（99/9）和标准头（3/2）不一致：前端必须优先标准头。
    await page.route("**/api/auth/login", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const headers = { "Content-Type": "application/json" };
      const body = mode === "header"
        ? { error: { code: "rate_limited", message: "太频繁", data: { retryAfter: 99 } } }
        : { error: { code: "rate_limited", message: "太频繁", data: { retryAfter: 2 } } };
      if (mode === "header") headers["Retry-After"] = "3";
      await route.fulfill({ status: 429, headers, body: JSON.stringify(body) });
    });

    await page.fill('form[data-acct-form="login"] input[name="username"]', username);
    await page.fill('form[data-acct-form="login"] input[name="password"]', "Passw0rd!");
    const submit = page.locator('form[data-acct-form="login"] button[type="submit"]');
    await submit.click();

    await page.waitForFunction(() => /请 3 秒后再试/.test(
      document.querySelector("#cfg-account .acct-message")?.textContent || ""), null, { timeout: 5000 });
    assert.equal(await submit.isDisabled(), true, "429 后登录按钮必须禁用");
    assert.equal(await page.inputValue('form[data-acct-form="login"] input[name="username"]'), username,
      "退避倒计时期间用户名不能被重绘清空");
    assert.equal(await page.inputValue('form[data-acct-form="login"] input[name="password"]'), "Passw0rd!",
      "退避倒计时期间密码不能被重绘清空");

    // 倒计时必须每秒下降，而不是一直显示 3 秒。
    await page.waitForTimeout(1200);
    const countdown = await page.locator("#cfg-account .acct-message").innerText();
    assert.match(countdown, /请 [12] 秒后再试/, "倒计时应随时间下降；实际：" + countdown);
    assert.equal(await submit.isDisabled(), true, "倒计时未结束时按钮仍应禁用");

    // 3 秒到期后按钮恢复，提示清空。
    await page.waitForFunction(() => {
      const btn = document.querySelector('form[data-acct-form="login"] button[type="submit"]');
      const msg = document.querySelector("#cfg-account .acct-message");
      return btn && !btn.disabled && (!msg || msg.hidden || !msg.textContent);
    }, null, { timeout: 8000 });

    // 第二次响应故意不带标准头，只留 JSON retryAfter=2：前端应继续兼容。
    mode = "json";
    await submit.click();
    await page.waitForFunction(() => /请 2 秒后再试/.test(
      document.querySelector("#cfg-account .acct-message")?.textContent || ""), null, { timeout: 5000 });
    assert.equal(await submit.isDisabled(), true, "只有 JSON retryAfter 时也必须退避");
    await page.waitForFunction(() => {
      const btn = document.querySelector('form[data-acct-form="login"] button[type="submit"]');
      return btn && !btn.disabled;
    }, null, { timeout: 8000 });

    console.log("FRONTEND_BACKOFF | header=3 | jsonFallback=2 | buttonDisabled=true | countdown=ok | inputsKept=true");
    assert.deepEqual(errors, []);
  } finally {
    await ctx.close();
    await browser.close();
  }
});
