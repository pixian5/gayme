/* 樱时信笺 · 屏幕矩阵冒烟（内部技术测试）
 * 目的：在云主机用 Playwright Chromium 跑 5 档视口，每档从标题页进入主流程到 prologue_1，
 *       截标题页 + prologue_1 截图，逐档记录文档横向溢出、可见元素最大横向越界、控制台错误。
 * 边界：这是桌面 Chromium 的视口模拟，不是 iPhone/Android 真机，也不冒充 Android 模拟器。
 * 运行：
 *   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
 *   MATRIX_BASE_URL=https://... node qa-results/screen-matrix.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.MATRIX_BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const OUT_DIR = path.join(ROOT, "qa-results", `screen-matrix-${STAMP}`);
const SHOT_DIR = path.join(OUT_DIR, "screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const profiles = [
  { name: "375x667", width: 375, height: 667, mobile: true, label: "iPhone SE 竖屏" },
  { name: "390x844", width: 390, height: 844, mobile: true, label: "iPhone 14 竖屏" },
  { name: "430x932", width: 430, height: 932, mobile: true, label: "iPhone Pro Max 竖屏" },
  { name: "768x1024", width: 768, height: 1024, mobile: true, label: "iPad 竖屏" },
  { name: "844x390", width: 844, height: 390, mobile: true, label: "iPhone 横屏" },
];

function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push("pageerror: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().includes("Navigated away from page")) return;
    errors.push("console: " + msg.text());
  });
  return errors;
}

async function measure(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    let maxOverhang = 0;
    const samples = [];
    document.querySelectorAll("#game *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const over = Math.max(0, Math.round(r.right - vw), Math.round(-r.left));
      if (over > maxOverhang) maxOverhang = over;
      if (over > 1 && samples.length < 5) {
        samples.push(`${(el.id || el.className || el.tagName).toString().slice(0, 40)}:${over}px`);
      }
    });
    const dialog = document.getElementById("dialog-box");
    const dr = dialog ? dialog.getBoundingClientRect() : null;
    return {
      viewport: { width: vw, height: vh },
      docOverflow,
      maxOverhang,
      overflowSamples: samples,
      dialogVisible: Boolean(dr && dr.width > 0 && dr.height > 0 && !dialog.classList.contains("hidden")),
      dialogInViewport: Boolean(dr && dr.left >= -0.5 && dr.top >= -0.5
        && dr.right <= vw + 0.5 && dr.bottom <= vh + 0.5),
      currentNode: window.__game?.state?.currentNode || null,
    };
  });
}

async function runProfile(profile) {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
  });
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
    isMobile: profile.mobile,
    hasTouch: profile.mobile,
    deviceScaleFactor: 2,
    locale: "zh-CN",
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  const result = {
    name: profile.name,
    label: profile.label,
    requested: { width: profile.width, height: profile.height },
    mobile: profile.mobile,
    result: "FAIL",
  };
  try {
    const t0 = Date.now();
    await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
    await page.waitForSelector("#title-screen", { timeout: 10000 });
    await page.waitForTimeout(150);
    result.readyMs = Date.now() - t0;
    result.title = await measure(page);
    await page.evaluate(() => { const h = document.querySelector("#flash-hint"); if (h) { h.textContent = ""; h.style.display = "none"; } });
    await page.screenshot({ path: path.join(SHOT_DIR, `${profile.name}-title.png`), animations: "disabled" });

    await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]')?.click());
    await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 10000 });
    const tutorial = page.locator("#tutorial-layer .tutorial-ok");
    if (await tutorial.isVisible().catch(() => false)) {
      await tutorial.click();
      await page.waitForFunction(() => !document.getElementById("tutorial-layer"), null, { timeout: 5000 }).catch(() => {});
    }
    await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const h = document.querySelector("#flash-hint"); if (h) { h.textContent = ""; h.style.display = "none"; } });
    result.flow = await measure(page);
    result.result = result.title.docOverflow <= 1 && result.flow.docOverflow <= 1
      && result.flow.currentNode === "prologue_1" && errors.length === 0 ? "PASS" : "FAIL";
    result.errors = errors;
    await page.screenshot({ path: path.join(SHOT_DIR, `${profile.name}-prologue_1.png`), animations: "disabled" });
    result.shots = [
      `screenshots/${profile.name}-title.png`,
      `screenshots/${profile.name}-prologue_1.png`,
    ];
    console.log(`${result.result} ${profile.name}：${result.readyMs}ms，标题溢出 ${result.title.docOverflow}px，流程溢出 ${result.flow.docOverflow}px，最大越界 ${result.flow.maxOverhang}px，错误 ${errors.length}`);
  } catch (err) {
    result.error = err && err.message ? err.message : String(err);
    result.errors = errors;
    await page.screenshot({ path: path.join(OUT_DIR, `FAIL-${profile.name}.png`), animations: "disabled" }).catch(() => {});
    console.error(`FAIL ${profile.name}：${result.error}`);
  } finally {
    await context.close();
    await browser.close();
  }
  return result;
}

const results = [];
for (const profile of profiles) {
  results.push(await runProfile(profile));
}

const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  disclaimer: "桌面 Chromium 视口矩阵，不是 iPhone/Android 真机；Android 模拟器结果另表，不混算。",
  profiles: results,
  passed: results.filter((r) => r.result === "PASS").length,
  total: results.length,
};
fs.writeFileSync(path.join(ROOT, "qa-results", "screen-matrix-latest.json"), JSON.stringify(summary, null, 2) + "\n");
fs.writeFileSync(path.join(OUT_DIR, "result.json"), JSON.stringify(summary, null, 2) + "\n");

const lines = [
  "# 屏幕矩阵冒烟报告",
  "",
  `- 生成时间：${summary.generatedAt}`,
  `- 测试站：${BASE}`,
  `- 边界：**桌面 Chromium 视口矩阵，不是 iPhone/Android 真机；Android 模拟器结果另表。**`,
  "",
  "| 档位 | 视口 | 首屏 | 标题溢出 | 流程到 prologue_1 | 流程溢出 | 最大横向越界 | 控制台错误 | 结果 |",
  "|---|---|---:|---:|---|---:|---:|---:|---|",
  ...results.map((r) => `| ${r.label} | ${r.name} | ${r.readyMs ?? "-"}ms | ${r.title?.docOverflow ?? "-"}px | ${r.flow?.currentNode ?? "-"} | ${r.flow?.docOverflow ?? "-"}px | ${r.flow?.maxOverhang ?? "-"}px | ${r.errors?.length ?? "-"} | **${r.result}** |`),
  "",
  `合计：${summary.passed}/${summary.total} PASS。截图目录：\`${path.relative(ROOT, SHOT_DIR)}\`。`,
  "",
  "## 说明",
  "",
  "- 每档新建独立 context，避免 localStorage 串档；标题页与 prologue_1 各一张截图。",
  "- 横向溢出只算文档 `scrollWidth - clientWidth` 与 `#game` 内可见元素的最大左右越界；纵向滚动不算。",
  "- 控制台错误排除 Playwright 的 `Navigated away from page` 噪声。",
  "- 这组结果不能替代物理 iPhone/Android 真机；真机脚本见 `scripts/ios-acceptance.sh` 与 `scripts/android-acceptance.sh`。",
];
fs.writeFileSync(path.join(OUT_DIR, "report.md"), lines.join("\n") + "\n");
console.log(`\n结果：${summary.passed}/${summary.total}；报告 ${path.join(OUT_DIR, "report.md")}`);
if (summary.passed !== summary.total) process.exitCode = 1;
