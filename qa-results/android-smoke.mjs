/* 樱时信笺 · Android 模拟器冒烟（内部技术测试）
 * 目的：在已启动的 Android 模拟器上用 Chrome + CDP 跑「标题页 → 新游戏 → 跳过教程 → prologue_1」，
 *       截标题页与 prologue_1，记录横向溢出、控制台错误。
 * 边界：这是 Android 模拟器，非真机；报告首行必须标明，不能替代 Android 真机验收。
 * 运行：
 *   node qa-results/android-smoke.mjs
 *   ANDROID_SERIAL=emulator-5554 ANDROID_URL=https://... node qa-results/android-smoke.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ADB = process.env.ADB || "/home/user/android-sdk/platform-tools/adb";
const BASE = process.env.ANDROID_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const SERIAL = process.env.ANDROID_SERIAL || "";
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const OUT_DIR = path.join(ROOT, "qa-results", `android-emulator-${STAMP}`);
const SHOT_DIR = path.join(OUT_DIR, "screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

function adb(...args) {
  const full = SERIAL ? ["-s", SERIAL, ...args] : args;
  return execFileSync(ADB, full, { encoding: "utf8", timeout: 60000 }).trim();
}

function adbRaw(...args) {
  const full = SERIAL ? ["-s", SERIAL, ...args] : args;
  return execFileSync(ADB, full, { encoding: "buffer", timeout: 60000 });
}

const result = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  device: {},
  result: "FAIL",
  errors: [],
  shots: [],
};

function collectErrors(page) {
  page.on("pageerror", (err) => result.errors.push("pageerror: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().includes("Navigated away from page")) return;
    result.errors.push("console: " + msg.text());
  });
}

async function measure(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    let maxOverhang = 0;
    document.querySelectorAll("#game *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      maxOverhang = Math.max(maxOverhang, Math.round(r.right - vw), Math.round(-r.left));
    });
    return {
      viewport: { width: vw, height: window.innerHeight },
      docOverflow,
      maxOverhang,
      currentNode: window.__game?.state?.currentNode || null,
    };
  });
}

try {
  const devices = adb("devices", "-l");
  const line = devices.split("\n").find((l) => /\sdevice\s/.test(l));
  if (!line) throw new Error("没有 online 的 Android 设备；先启动模拟器并等 boot_completed=1。\n" + devices);
  result.device.serial = line.split(/\s+/)[0];
  result.device.model = adb("shell", "getprop", "ro.product.model");
  result.device.release = adb("shell", "getprop", "ro.build.version.release");
  result.device.sdk = adb("shell", "getprop", "ro.build.version.sdk");
  result.device.qemu = adb("shell", "getprop", "ro.kernel.qemu");
  result.device.isEmulator = result.device.qemu === "1" || /emulator|sdk_gphone/i.test(result.device.model);
  if (!result.device.isEmulator) {
    throw new Error("检测到物理设备；本脚本只跑 Android 模拟器冒烟，真机请用 scripts/android-acceptance.sh。");
  }

  const packages = adb("shell", "pm", "list", "packages");
  if (!/package:com\.android\.chrome/.test(packages)) {
    throw new Error("模拟器未安装 com.android.chrome；无法用 Chrome CDP 跑同一套冒烟。已安装包：\n" + packages.split("\n").filter((p) => /chrome|webview|browser/i.test(p)).join("\n"));
  }

  adb("shell", "am", "force-stop", "com.android.chrome");
  adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", BASE);
  adb("forward", "tcp:9222", "localabstract:chrome_devtools_remote");
  await new Promise((r) => setTimeout(r, 3000));

  const browser = await chromium.connectOverCDP("http://127.0.0.1:9222", { timeout: 30000 });
  const context = browser.contexts()[0];
  if (!context) throw new Error("Chrome CDP 已连接，但没有 context。");
  let page = context.pages().find((p) => /^https?:/.test(p.url())) || context.pages()[0];
  if (!page) page = await context.newPage();
  collectErrors(page);
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  result.title = await measure(page);
  await page.evaluate(() => { const h = document.querySelector("#flash-hint"); if (h) { h.textContent = ""; h.style.display = "none"; } });
  const titleShot = path.join(SHOT_DIR, "title.png");
  await page.screenshot({ path: titleShot, animations: "disabled" });
  result.shots.push(path.relative(ROOT, titleShot));

  await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]')?.click());
  await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 10000 });
  const tutorial = page.locator("#tutorial-layer .tutorial-ok");
  if (await tutorial.isVisible().catch(() => false)) {
    await tutorial.click();
    await page.waitForFunction(() => !document.getElementById("tutorial-layer"), null, { timeout: 5000 }).catch(() => {});
  }
  await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => { const h = document.querySelector("#flash-hint"); if (h) { h.textContent = ""; h.style.display = "none"; } });
  result.flow = await measure(page);
  const flowShot = path.join(SHOT_DIR, "prologue_1.png");
  await page.screenshot({ path: flowShot, animations: "disabled" });
  result.shots.push(path.relative(ROOT, flowShot));

  result.result = result.title.docOverflow <= 1 && result.flow.docOverflow <= 1
    && result.flow.currentNode === "prologue_1" && result.errors.length === 0 ? "PASS" : "FAIL";
  await browser.close();
} catch (err) {
  result.error = err && err.message ? err.message : String(err);
  try {
    const png = adbRaw("exec-out", "screencap", "-p");
    fs.writeFileSync(path.join(OUT_DIR, "FAIL-device.png"), png);
  } catch {}
}

fs.writeFileSync(path.join(OUT_DIR, "result.json"), JSON.stringify(result, null, 2) + "\n");
const shown = (v, suffix = "") => (v === undefined || v === null ? "未执行" : `${v}${suffix}`);
const lines = [
  "# Android 模拟器冒烟报告",
  "",
  "> **设备类型：Android 模拟器，非真机。本报告不能替代 Android 真机验收。**",
  "",
  `- 生成时间：${result.generatedAt}`,
  `- 测试站：${BASE}`,
  `- 设备：${result.device.serial || "未知"} / ${result.device.model || "未知"} / Android ${result.device.release || "?"}（API ${result.device.sdk || "?"}）`,
  `- 判定：**${result.result}**`,
  `- 标题页：DOC 溢出 ${shown(result.title?.docOverflow, "px")}，最大越界 ${shown(result.title?.maxOverhang, "px")}`,
  `- prologue_1：${result.flow?.currentNode || "未执行"}，DOC 溢出 ${shown(result.flow?.docOverflow, "px")}，最大越界 ${shown(result.flow?.maxOverhang, "px")}`,
  `- 控制台错误：${result.errors.length}`,
  "",
  "## 截图",
  "",
  ...(result.shots.length ? result.shots.map((s) => `- \`${s}\``) : ["- 无"]),
  "",
  "## 错误",
  "",
  ...(result.error ? [`\`\`\`\n${result.error}\n\`\`\``] : ["- 无"]),
  "",
  "## 边界",
  "",
  "- 这是 Android 模拟器（QEMU/TCG），不是物理 Android 手机；GPU、内存、触控、音频与真机不同。",
  "- 只跑标题页到 prologue_1；PWA 安装、离线冷启动、多任务、省电模式仍需真机人工。",
  "- 真机脚本见 `scripts/android-acceptance.sh`。",
];
fs.writeFileSync(path.join(OUT_DIR, "report.md"), lines.join("\n") + "\n");
console.log(`${result.result} ${result.device.model || ""}；报告 ${path.join(OUT_DIR, "report.md")}`);
if (result.result !== "PASS") process.exitCode = 1;
