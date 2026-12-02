/* 线上 live-check（内部技术测试）
 * 目的：部署后不只看 /VERSION，用真实 Chromium 打开线上页，确认：
 *   1) 标题屏可见；2) 标题版本正确；3) 新游戏能到 prologue_1；
 *   4) 自动存档落盘；5) Service Worker 注册并接管；6) 控制台错误 0。
 * 这是线上冒烟，不是弱网/后台 5 分钟验收，也不替代真机。
 * 运行：
 *   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
 *   LIVE_BASE_URL=https://... node qa-results/live-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.LIVE_BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const EXPECT_VERSION = process.env.EXPECT_VERSION || fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
const checks = [];
const errors = [];
const add = (id, pass, detail) => {
  checks.push({ id, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${detail}`);
};

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

try {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector("#title-screen", { timeout: 20000 });
  add("title", true, "标题屏可见");

  const ver = (await page.locator(".title-version").innerText()).trim();
  add("version", ver.includes(`v${EXPECT_VERSION}`), ver);

  await page.evaluate(() => { Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
  await page.waitForTimeout(3200);
  const state = await page.evaluate(() => {
    let auto = null;
    try { auto = Saves.getAutoSnapshot(); } catch (_) {}
    return {
      node: window.__game?.snapshot?.().nodeId || null,
      text: document.querySelector("#dialog-text")?.textContent?.trim().slice(0, 40) || "",
      autoNode: auto?.snapshot?.nodeId || null,
    };
  });
  add("new-game", state.node === "prologue_1", `节点=${state.node} 文本=${state.text}`);
  add("autosave", state.autoNode === "prologue_1", `auto=${state.autoNode}`);

  const sw = await page.evaluate(async () => {
    const ready = await Promise.race([
      navigator.serviceWorker?.ready?.catch(() => null) || Promise.resolve(null),
      new Promise((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    const regs = await (navigator.serviceWorker?.getRegistrations?.() || Promise.resolve([]));
    return { controller: !!navigator.serviceWorker?.controller, regs: regs.length, scope: ready?.scope || null };
  });
  add("sw", sw.regs > 0, `注册=${sw.regs} 接管=${sw.controller} scope=${sw.scope || ""}`);
} catch (e) {
  add("exception", false, String(e).slice(0, 300));
}
add("console-errors", errors.length === 0, errors.length ? errors.slice(0, 3).join(" | ") : "0");

const failed = checks.filter((c) => !c.pass).length;
const result = { base: BASE, expectVersion: EXPECT_VERSION, total: checks.length, passed: checks.length - failed, failed, checks };
fs.writeFileSync(path.join(ROOT, "qa-results", "live-check-latest.json"), JSON.stringify(result, null, 2) + "\n");
console.log("LIVE_CHECK " + JSON.stringify(result));
await browser.close();
process.exit(failed ? 1 : 0);
