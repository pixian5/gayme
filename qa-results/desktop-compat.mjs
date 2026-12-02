/* 樱时信笺 · 桌面引擎兼容复核（内部技术测试）
 * 目的：只跑桌面 WebKit 与 Firefox，复核桌面 Safari / Firefox 两项清单。
 * 重要：Playwright WebKit 是桌面 WebKit 引擎，不是 Safari.app，更不是 iOS 真机；
 *       结果不得混算进 iPhone 真机验收。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/desktop-compat.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PORT = 42110 + Math.floor(Math.random() * 200);
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-desktop-"));
const DB_PATH = path.join(TMP_DIR, "desktop.db");
const BASE = process.env.DESKTOP_BASE_URL || `http://127.0.0.1:${PORT}`;
const EXTERNAL_BASE = Boolean(process.env.DESKTOP_BASE_URL);

const profiles = [
  {
    name: "WebKit 桌面引擎",
    note: "Safari 内核近似；不是 Safari.app，不是 iOS 真机",
    engine: webkit,
    executablePath: "/home/user/.cache/ms-playwright/webkit-2388/pw_run.sh",
    opts: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  },
  {
    name: "Firefox 桌面引擎",
    note: "Firefox 桌面版；不是 iOS 真机",
    engine: firefox,
    executablePath: "/home/user/.cache/ms-playwright/firefox-1572/firefox/firefox",
    opts: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  },
  {
    name: "Firefox 桌面引擎 · 125% 等效",
    note: "1024×640 CSS 视口等效 1280×800 的 125% 缩放；不是物理浏览器缩放，也不是 iOS 真机",
    engine: firefox,
    executablePath: "/home/user/.cache/ms-playwright/firefox-1572/firefox/firefox",
    opts: { viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1.25 },
  },
];

let child = null;

async function waitHealth() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("账号服务未能启动");
}

async function openGame(page) {
  const t0 = Date.now();
  await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  const readyMs = Date.now() - t0;
  await page.waitForTimeout(80);
  const layout = await page.evaluate(() => {
    const start = document.querySelector('#title-screen button[data-action="new"]');
    const rect = start ? start.getBoundingClientRect() : null;
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      titleVisible: Boolean(document.querySelector("#title-screen")),
      startVisible: Boolean(rect && rect.width > 0 && rect.height > 0),
      startInViewport: Boolean(rect && rect.left >= 0 && rect.top >= 0
        && rect.right <= window.innerWidth + 0.5 && rect.bottom <= window.innerHeight + 0.5),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  });
  assert.equal(layout.titleVisible, true, "标题页不可见");
  assert.equal(layout.startVisible, true, "开始按钮不可见");
  assert.equal(layout.startInViewport, true, "开始按钮不在视口内");
  assert.ok(layout.overflow <= 0, `标题页横向溢出 ${layout.overflow}px`);
  return { readyMs, layout };
}

async function runProfile(profile) {
  const browser = await profile.engine.launch({
    headless: true,
    executablePath: profile.executablePath,
    args: profile.engine === firefox ? [] : [],
  });
  const context = await browser.newContext(profile.opts);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push("pageerror: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().includes("Navigated away from page")) return;
    errors.push("console: " + msg.text());
  });

  try {
    const loaded = await openGame(page);

    await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]').click());
    await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
    await page.waitForTimeout(100);
    const dialog = await page.locator("#dialog-box").boundingBox();
    assert.ok(dialog && dialog.x >= -0.5 && dialog.y >= -0.5, "对白框越出左上");
    assert.ok(dialog.x + dialog.width <= loaded.layout.viewport.width + 0.5, "对白框越出右侧");
    assert.ok(dialog.y + dialog.height <= loaded.layout.viewport.height + 0.5, "对白框越出底部");

    const save = await page.evaluate(() => {
      window.__game.quickSave();
      const data = Saves.load(0);
      return data ? { ok: true, nodeId: data.nodeId } : { ok: false, nodeId: null };
    });
    assert.equal(save.ok, true, "快存失败");

    await page.reload({ waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
    const restored = await page.evaluate(() => {
      const before = window.__game.state.currentNode;
      window.__game.loadFromSlot(0);
      return { before, after: window.__game.state.currentNode };
    });
    assert.equal(restored.after, save.nodeId, `刷新后读档节点不一致：${restored.after} != ${save.nodeId}`);

    await page.evaluate(() => document.querySelector('#top-bar button[data-menu="config"]').click());
    await page.waitForSelector("#cfg-account .acct-form, #cfg-account .acct-card", { timeout: 12000 });
    const account = await page.evaluate(() => ({
      hasAccount: Boolean(document.querySelector("#cfg-account .acct-form") || document.querySelector("#cfg-account .acct-card")),
      healthDown: Boolean(document.querySelector("#cfg-account .acct-card") && document.querySelector("#cfg-account").textContent.includes("账号服务未连接")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    assert.equal(account.hasAccount, true, "账号入口未显示");
    assert.equal(account.healthDown, false, "账号服务显示未连接");
    assert.ok(account.overflow <= 0, `设置/账号面板横向溢出 ${account.overflow}px`);

    const audio = await page.evaluate(async () => {
      const support = new Audio().canPlayType("audio/ogg");
      const a = new Audio("/audio/sfx/click.ogg");
      a.volume = 0;
      try {
        await a.play();
        a.pause();
        return { support, played: true, error: null };
      } catch (err) {
        return { support, played: false, error: err.name };
      }
    });
    assert.equal(audio.played, true, `首次交互后音频未播放：${audio.error || "unknown"}`);
    assert.deepEqual(errors, [], `控制台错误：${errors.slice(0, 3).join(" | ")}`);

    return {
      name: profile.name,
      note: profile.note,
      readyMs: loaded.readyMs,
      viewport: loaded.layout.viewport,
      overflow: loaded.layout.overflow,
      startInViewport: loaded.layout.startInViewport,
      dialogInViewport: true,
      reloadRestore: restored,
      account,
      audio,
      errors: 0,
      result: "PASS",
    };
  } finally {
    await context.close();
    await browser.close();
  }
}

async function main() {
  let logs = "";
  if (!EXTERNAL_BASE) {
    child = spawn(process.execPath, [path.join(ROOT, "server/index.mjs")], {
      cwd: ROOT,
      env: { ...process.env, GAYME_ACCOUNT_PORT: String(PORT), GAYME_DB_PATH: DB_PATH, GAYME_LOG_REQUESTS: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
    child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
    await waitHealth();
  }

  const results = [];
  for (const profile of profiles) {
    try {
      const result = await runProfile(profile);
      results.push(result);
      console.log(`PASS ${profile.name}：${result.readyMs}ms，视口 ${result.viewport.width}×${result.viewport.height}，刷新读档 ${result.reloadRestore.after}，错误 0`);
    } catch (err) {
      const failed = {
        name: profile.name,
        note: profile.note,
        result: "FAIL",
        error: err && err.message ? err.message : String(err),
      };
      results.push(failed);
      console.error(`FAIL ${profile.name}：${failed.error}`);
    }
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    disclaimer: "桌面引擎结果，不等于 iOS 真机；Playwright WebKit 不是 Safari.app。",
    profiles: results,
    passed: results.filter((r) => r.result === "PASS").length,
    total: results.length,
  };
  const outPath = path.join(ROOT, "qa-results", "desktop-compat-latest.json");
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + "\n");
  console.log(`\n结果写入 ${outPath}`);
  if (summary.passed !== summary.total) process.exitCode = 1;
  if (logs.trim()) console.log(`服务端日志末尾：\n${logs.slice(-600)}`);
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exitCode = 1;
}).finally(() => {
  if (child) child.kill("SIGTERM");
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});
