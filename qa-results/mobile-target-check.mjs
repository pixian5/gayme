/* 樱时信笺 · 移动端点按目标尺寸检查（内部技术测试）
 * WCAG 2.5.8 最低 24×24 CSS px；iOS 人机指南建议 44×44。低于 44 的只记录，低于 24 判失败。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/mobile-target-check.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 42910 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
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

const collect = (page) => page.evaluate(() => {
  const nodes = Array.from(document.querySelectorAll("button, a, [role='button'], input, select"));
  const small = [];
  for (const el of nodes) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (rect.bottom < 0 || rect.top > innerHeight) continue;
    if (rect.width < 24 || rect.height < 24) {
      small.push({
        label: (el.textContent || el.getAttribute("aria-label") || el.id || el.className || el.tagName).trim().slice(0, 24),
        w: Math.round(rect.width), h: Math.round(rect.height),
      });
    }
  }
  return small;
});

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });

  const titleSmall = await collect(page);
  console.log(`[target] 标题页：<24px 的控件 ${titleSmall.length} 个 ${JSON.stringify(titleSmall)}`);

  await page.evaluate(() => window.__game.newGame());
  await page.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
  await page.evaluate(() => window.__game.gotoNode("day2_choice"));
  await page.waitForSelector("#choices button", { timeout: 15000 });
  const choiceSmall = await collect(page);
  console.log(`[target] 选项页：<24px 的控件 ${choiceSmall.length} 个 ${JSON.stringify(choiceSmall)}`);

  await page.evaluate(() => {
    document.getElementById("btn-menu")?.click();
    window.__game.openPanel?.("settings");
  });
  await page.waitForTimeout(500);
  const panelSmall = await collect(page);
  console.log(`[target] 设置面板：<24px 的控件 ${panelSmall.length} 个 ${JSON.stringify(panelSmall.slice(0, 8))}`);

  const all = [...titleSmall, ...choiceSmall, ...panelSmall];
  assert.equal(all.length, 0, `存在 ${all.length} 个小于 24×24 的可点控件`);
  console.log("[target] 结果：全部可点控件 ≥ 24×24");
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
