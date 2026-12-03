// v3.4.94 安装验收截图与元数据（Chromium 设备模拟，非真机）
// 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node tools/install_verify.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, devices } from "playwright";

const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8099/";
const OUT = join(process.cwd(), "docs", "install-verify");
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function waitTitle(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 30_000 });
  await page.waitForFunction(() => {
    const boot = document.getElementById("boot-screen");
    return !boot || boot.classList.contains("is-done");
  }, null, { timeout: 15_000 });
  await page.waitForSelector("#title-screen:not(.hidden)", { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
}

async function waitController(page) {
  // 线上首访 SW 需要先安装并预缓存核心层；最多等 30s，超时记录为 false 而不是假装成功
  try {
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30_000 });
    return true;
  } catch {
    return false;
  }
}

async function shot(page, path) {
  // 用整页截图保留移动端标题页全部菜单；仅作为布局截图，不代表浏览器安装 UI
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
}

const report = {};

// Android Chrome：Pixel 7 设备描述符；只证明 Chromium 安装性与移动布局，不是 Android 真机。
{
  const androidDevice = devices["Pixel 7"];
  // 安装后 standalone 没有浏览器地址栏：用 Pixel 7 的整屏 412×915 作为 PWA 竖屏视口
  const context = await browser.newContext({
    ...androidDevice,
    viewport: { width: 412, height: 915 },
    screen: { width: 412, height: 915 },
  });
  const page = await context.newPage();
  await waitTitle(page);
  const controllerReady = await waitController(page);
  const cdp = await context.newCDPSession(page);
  const manifest = await cdp.send("Page.getAppManifest");
  const installability = await cdp.send("Page.getInstallabilityErrors");
  const state = await page.evaluate(async () => ({
    ua: navigator.userAgent,
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    display: getComputedStyle(document.documentElement).getPropertyValue("--none") || "",
    controller: !!navigator.serviceWorker?.controller,
    manifestLink: document.querySelector('link[rel="manifest"]')?.href || "",
    title: document.title,
  }));
  await shot(page, join(OUT, "android-pixel7-title.png"));
  report.android = {
    profile: "Chromium + Playwright Pixel 7 descriptor；PWA 整屏 412×915（模拟器，非真机）",
    ...state,
    controllerReady,
    manifestUrl: manifest.url,
    manifestErrors: manifest.errors,
    installabilityErrors: installability.installabilityErrors,
  };
  await context.close();
}

// iOS：Chromium 只能用 iPhone 视口/触控描述符模拟布局，不能模拟 Safari 的“添加到主屏幕”。
{
  const iosDevice = devices["iPhone 13"];
  // iPhone 13 整屏 390×844；安装后 standalone 竖屏视口与启动图 1170×2532 对应
  const context = await browser.newContext({
    ...iosDevice,
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await waitTitle(page);
  const controllerReady = await waitController(page);
  const state = await page.evaluate(() => ({
    ua: navigator.userAgent,
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    controller: !!navigator.serviceWorker?.controller,
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.href || "",
    startupImages: [...document.querySelectorAll('link[rel="apple-touch-startup-image"]')].length,
    title: document.title,
  }));
  await shot(page, join(OUT, "ios-iphone13-title.png"));
  report.ios = {
    profile: "Chromium + Playwright iPhone 13 descriptor；PWA 整屏 390×844（仅视口模拟，不是 Safari，不是真机）",
    ...state,
    controllerReady,
  };
  await context.close();
}

await writeFile(join(OUT, "install-check.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
await browser.close();
console.log(JSON.stringify(report, null, 2));
