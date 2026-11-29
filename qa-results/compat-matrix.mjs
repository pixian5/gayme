/* 樱时信笺 · P0 兼容矩阵（内部技术测试）
 * 同一套页面跑四种内核/设备形态：Android Chrome、iOS Safari（WebKit）、macOS Safari（WebKit）、Firefox。
 * 覆盖：标题页 → 开局 → 快存/读档 → 设置 → 账号入口 → 布局/溢出 → 音频能力 → 控制台错误。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/compat-matrix.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PORT = 42010 + Math.floor(Math.random() * 200);
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-compat-"));
const DB_PATH = path.join(TMP_DIR, "compat.db");
const BASE = `http://127.0.0.1:${PORT}`;
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const profiles = [
  { name: "Android Chrome", engine: chromium, opts: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA_ANDROID } },
  { name: "iOS Safari", engine: webkit, executablePath: "/home/user/.cache/ms-playwright/webkit-2388/pw_run.sh", opts: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA_IPHONE } },
  { name: "macOS Safari", engine: webkit, executablePath: "/home/user/.cache/ms-playwright/webkit-2388/pw_run.sh", opts: { viewport: { width: 1280, height: 800 } } },
  { name: "Firefox", engine: firefox, executablePath: "/home/user/.cache/ms-playwright/firefox-1572/firefox/firefox", opts: { viewport: { width: 1280, height: 800 } } },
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

async function runProfile(profile) {
  const browser = await profile.engine.launch({
    headless: true,
    executablePath: profile.executablePath,
    args: profile.engine === chromium ? ["--no-sandbox", "--disable-dev-shm-usage"] : [],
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
    const t0 = Date.now();
    await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
    await page.waitForSelector("#title-screen", { timeout: 10000 });
    const readyMs = Date.now() - t0;

    const initial = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      gameHeight: Math.round(document.getElementById("game").getBoundingClientRect().height),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    }));
    assert.ok(initial.overflow <= 0, `${profile.name} 标题页横向溢出 ${initial.overflow}px`);
    assert.equal(initial.gameHeight, initial.viewportHeight, `${profile.name} 100dvh 未撑满`);

    await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]').click());
    await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
    await page.waitForTimeout(100);
    const dialog = await page.locator("#dialog-box").boundingBox();
    assert.ok(dialog && dialog.x >= -0.5 && dialog.y >= -0.5, `${profile.name} 对白框越出左上`);
    assert.ok(dialog.x + dialog.width <= initial.viewportWidth + 0.5, `${profile.name} 对白框越出右侧`);
    assert.ok(dialog.y + dialog.height <= initial.viewportHeight + 0.5, `${profile.name} 对白框越出底部`);

    const saveLoad = await page.evaluate(() => {
      window.__game.quickSave();
      const data = Saves.load(0);
      if (!data) return { ok: false, nodeId: null };
      window.__game.loadFromSlot(0);
      return { ok: true, nodeId: data.nodeId, restored: window.__game.state.currentNode };
    });
    assert.equal(saveLoad.ok, true, `${profile.name} 快存失败`);
    assert.ok(saveLoad.nodeId, `${profile.name} 快存无节点`);

    await page.evaluate(() => document.querySelector('#top-bar button[data-menu="config"]').click());
    await page.waitForSelector("#cfg-account .acct-form, #cfg-account .acct-card", { timeout: 12000 });
    const account = await page.evaluate(() => ({
      hasAccount: Boolean(document.querySelector("#cfg-account .acct-form") || document.querySelector("#cfg-account .acct-card")),
      healthDown: Boolean(document.querySelector("#cfg-account .acct-card") && document.querySelector("#cfg-account").textContent.includes("账号服务未连接")),
    }));
    assert.equal(account.hasAccount, true, `${profile.name} 账号入口未显示`);
    assert.equal(account.healthDown, false, `${profile.name} 账号服务显示未连接`);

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
    assert.equal(audio.played, true, `${profile.name} 首次交互后音频未播放：${audio.error || "unknown"}`);

    const finalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(finalOverflow <= 0, `${profile.name} 设置/账号面板横向溢出 ${finalOverflow}px`);
    assert.deepEqual(errors, [], `${profile.name} 控制台错误：${errors.slice(0, 3).join(" | ")}`);
    return { name: profile.name, readyMs, audio: audio.support || "unknown", saveLoad, errors: 0 };
  } finally {
    await context.close();
    await browser.close();
  }
}

async function main() {
  child = spawn(process.execPath, [path.join(ROOT, "server/index.mjs")], {
    cwd: ROOT,
    env: { ...process.env, GAYME_ACCOUNT_PORT: String(PORT), GAYME_DB_PATH: DB_PATH, GAYME_LOG_REQUESTS: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
  await waitHealth();

  const results = [];
  for (const profile of profiles) {
    try {
      const result = await runProfile(profile);
      results.push(result);
      console.log(`ok ${results.length}/4 - ${profile.name}：可交互 ${result.readyMs}ms，音频 ${result.audio}，快存/读档/设置/账号入口通过，错误 0`);
    } catch (err) {
      console.error(`not ok - ${profile.name}`);
      console.error(err && err.stack || err);
      throw err;
    }
  }
  console.log(`\n兼容矩阵通过 ${results.length}/4；服务端日志末尾：\n${logs.slice(-800)}`);
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exitCode = 1;
}).finally(() => {
  if (child) child.kill("SIGTERM");
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});
