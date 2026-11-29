/* 樱时信笺 · P1 存储异常输入检查（内部技术测试）
 * 覆盖：自动存档 JSON 损坏、存档主键损坏、设置键损坏、写入配额满（setItem 抛错）。
 * 目标不是“功能正常”，而是“坏数据/写不进去时页面不崩、玩家能继续、错误可见”。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/storage-edge-check.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 42710 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};
const KEYS = {
  saves: "sakura_letters_saves_v2",
  autosave: "sakura_letters_autosave_v2",
  settings: "sakura_letters_settings_v2",
};

const server = createServer(async (req, res) => {
  const pathname = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, { "content-type": MIME[extname(pathname)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(PORT, resolve));

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`[storage] 通过：${name}`);
  } catch (err) {
    failures.push(`${name} → ${err.message}`);
    console.log(`[storage] 失败：${name} → ${err.message}`);
  }
}

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const boot = async () => {
    await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
  };

  await boot();
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.setFlag("tutorialSeen", true);
    window.__game.newGame();
  });
  await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });

  await check("自动存档 JSON 损坏：刷新后仍能启动并开新局", async () => {
    await page.evaluate((key) => localStorage.setItem(key, "{broken-json"), KEYS.autosave);
    await boot();
    const state = await page.evaluate(() => ({
      titleVisible: !document.getElementById("title-screen").classList.contains("hidden"),
      hasGame: !!window.__game,
    }));
    assert.equal(state.hasGame, true, "window.__game 不存在");
    assert.equal(state.titleVisible, true, "标题页未显示");
    await page.evaluate(() => window.__game.newGame());
    await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
  });

  await check("存档主键损坏：读档返回空、写入仍可用", async () => {
    await page.evaluate((key) => localStorage.setItem(key, "not-json-at-all"), KEYS.saves);
    await boot();
    const result = await page.evaluate(() => {
      window.__game.newGame();
      const before = Saves.load(2);
      window.__game.gotoNode("day2_choice");
      const ok = Saves.save(2, window.__game.snapshot());
      return { before, ok, after: Saves.load(2)?.nodeId || null };
    });
    assert.equal(result.before, null, "损坏主键仍读出了存档");
    assert.equal(result.ok, true, "损坏后写入槽位失败");
    assert.equal(result.after, "day2_choice", `写入后节点异常：${result.after}`);
  });

  await check("设置键损坏：回落到默认设置且页面不崩", async () => {
    await page.evaluate((key) => localStorage.setItem(key, "###"), KEYS.settings);
    await boot();
    const settings = await page.evaluate(() => ({
      bgm: Saves.settings.bgm,
      blur: Saves.settings.blurEffects,
      type: typeof Saves.settings,
    }));
    assert.equal(settings.type, "object", "settings 不是对象");
    assert.equal(typeof settings.bgm, "boolean", "bgm 不是布尔");
    assert.equal(settings.blur, true, `blurEffects 未回落默认 true：${settings.blur}`);
  });

  await check("写入配额满：quickSave 返回 false、lastStorageError 有值、恢复后仍可玩", async () => {
    const result = await page.evaluate(() => {
      window.__game.newGame();
      window.__game.gotoNode("d2_library_1");
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function blocked() { throw new DOMException("quota", "QuotaExceededError"); };
      let ok = null;
      try {
        ok = Saves.save(0, window.__game.snapshot());
        window.__game.quickSave();   // 走 UI 路径，验提示
      } finally { Storage.prototype.setItem = original; }
      return { ok, error: String(Saves.lastStorageError || ""), hint: document.getElementById("flash-hint")?.textContent || "" };
    });
    assert.equal(result.ok, false, "配额满时 Saves.save 仍返回 true");
    assert.ok(/QuotaExceeded/i.test(result.error), `lastStorageError 未记录：${result.error}`);
    assert.ok(/保存失败|不可用/.test(result.hint), `配额满没有可见提示：${result.hint}`);
    const recover = await page.evaluate(() => {
      window.__game.gotoNode("d2_library_1");
      const ok = Saves.save(4, window.__game.snapshot());
      return { ok, node: Saves.load(4)?.nodeId || null };
    });
    assert.equal(recover.ok, true, "恢复后仍写不进存档");
    assert.equal(recover.node, "d2_library_1", `恢复后槽位节点异常：${recover.node}`);
  });

  await check("页面错误：不因坏数据产生未捕获异常", async () => {
    assert.deepEqual(pageErrors, [], pageErrors.slice(0, 3).join(" | "));
  });

  console.log(`[storage] 结果：通过 ${passed} 项，失败 ${failures.length} 项`);
  if (failures.length) {
    console.log(failures.map((line) => `[storage] - ${line}`).join("\n"));
    process.exitCode = 1;
  }
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
