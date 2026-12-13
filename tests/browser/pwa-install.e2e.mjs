/* PWA 安装能力验收（v3.4.94）
   覆盖：
   1) manifest 必填字段、192/512 的 any + maskable、三条 shortcuts；
   2) Chrome DevTools 安装性错误为空（等价 Android Chrome 的安装前置检查）；
   3) 快捷方式 ?action=new / ?action=load 真正进入游戏 / 打开读档；
   4) Service Worker 接管后，断网从 install 的 start_url + shortcut 启动仍可玩；
   5) iOS 主屏图标、24 张启动图的存在性、PNG 尺寸与 media 声明一致。

   真机边界：本轮无 Android/iOS 真机（历史记录 Android 0/8、iPhone 0/11），
   因此不把 Chromium 桌面模拟写成真机通过；安装性以 CDP + manifest + 离线启动为准，
   iOS 启动图做静态尺寸/媒体查询核对。

   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/pwa-install.e2e.mjs
*/
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
};

function startSite() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = await readFile(join(ROOT, decodeURIComponent(pathname)));
      res.writeHead(200, {
        "content-type": MIME[extname(pathname)] || "application/octet-stream",
        "cache-control": "no-cache",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("not found");
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({
      server,
      base: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise((done) => {
        server.closeAllConnections?.();
        server.close(() => done());
      }),
    }));
  });
}

function pngSize(buffer) {
  const signature = buffer.subarray(0, 8).toString("hex");
  assert.equal(signature, "89504e470d0a1a0a", "不是 PNG");
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

let site;
let browser;
test.before(async () => {
  site = await startSite();
  browser = await chromium.launch({ ...chromiumLaunchOptions(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
  });
});
test.after(async () => {
  await browser?.close();
  await site?.close();
});

async function newPage(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...options,
  });
  const page = await context.newPage();
  try {
    await page.goto(site.base + "/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 30_000 });
  } catch (error) {
    await context.close();
    throw error;
  }
  return { context, page };
}

async function readyWorker(page) {
  // 注意：waitForFunction 里返回 Promise 会被当成 truthy，必须直接返回布尔值，
  // 否则会在 SW 还没激活时就继续，离线断言必然失败。
  await page.waitForFunction(() => !!navigator.serviceWorker.controller,
    null, { timeout: 30_000 });
}

test("MANIFEST：start_url/standalone/id 与 192+512 any/maskable 齐全", async () => {
  const manifest = JSON.parse(await readFile(join(ROOT, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.start_url, "./index.html");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.id, "./");
  assert.equal(manifest.scope, "./");
  const icons = manifest.icons || [];
  for (const purpose of ["any", "maskable"]) {
    for (const size of [192, 512]) {
      const icon = icons.find((item) => item.sizes === `${size}x${size}`
        && String(item.purpose || "").split(/\s+/).includes(purpose));
      assert.ok(icon, `缺少 ${size} ${purpose} 图标`);
      const res = await fetch(new URL(icon.src, site.base + "/"));
      assert.equal(res.status, 200, `${icon.src} 不可访问`);
      const dims = pngSize(Buffer.from(await res.arrayBuffer()));
      assert.deepEqual(dims, { width: size, height: size }, `${icon.src} 尺寸不符`);
    }
  }
  const shortcuts = manifest.shortcuts || [];
  assert.equal(shortcuts.length, 3, "shortcuts 应为 3 条");
  for (const action of ["new", "continue", "load"]) {
    const item = shortcuts.find((shortcut) => shortcut.url.includes(`action=${action}`));
    assert.ok(item, `缺少 ${action} 快捷方式`);
    const target = new URL(item.url, site.base + "/");
    assert.equal(target.origin, new URL(site.base).origin);
    assert.equal(target.pathname, "/index.html");
    assert.equal(target.searchParams.get("action"), action);
    assert.ok(item.name && item.short_name, `${action} 缺少名称`);
    for (const icon of item.icons || []) {
      const res = await fetch(new URL(icon.src, site.base + "/"));
      assert.equal(res.status, 200, `${action} 快捷方式图标不可访问`);
    }
  }
  console.log(`PWA_MANIFEST ok：icons 4（192/512 × any/maskable），shortcuts ${shortcuts.length}`);
});

test("CHROME INSTALLABILITY：安装性错误 0", async () => {
  /* 安装性必须在「非 incognito」上下文里查：普通 browser.newContext() 是匿名上下文，
     旧版 Chromium 会稳定返回 in-incognito，把真正的安装性错误淹掉。
     这里单独开一个持久化 user-data 目录，查完即删，不影响其余用例。 */
  const userDataDir = await mkdtemp(join(tmpdir(), "gayme-pwa-install-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    ...chromiumLaunchOptions(),
    headless: true,
    viewport: { width: 390, height: 844 },
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = context.pages()[0] || await context.newPage();
  try {
    await page.goto(site.base + "/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 30_000 });
    await readyWorker(page);
    const cdp = await context.newCDPSession(page);
    const manifest = await cdp.send("Page.getAppManifest");
    assert.equal(manifest.errors.length, 0, `manifest 解析错误：${JSON.stringify(manifest.errors)}`);
    assert.equal(manifest.manifest.display, "kStandalone", "Chrome 未识别 standalone");
    const result = await cdp.send("Page.getInstallabilityErrors");
    assert.deepEqual(result.installabilityErrors, [],
      `安装性错误：${JSON.stringify(result.installabilityErrors)}`);
    console.log("PWA_INSTALLABILITY 0 errors；display=kStandalone");
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});

test("SHORTCUT new：?action=new 直接进入首屏剧情", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(site.base + "/index.html?action=new", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__game?.state?.inGame === true, null, { timeout: 20_000 });
    const state = await page.evaluate(() => ({
      inGame: window.__game.state.inGame,
      titleHidden: document.getElementById("title-screen").classList.contains("hidden"),
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
      search: location.search,
    }));
    assert.equal(state.inGame, true);
    assert.equal(state.titleHidden, true);
    assert.equal(state.dialogVisible, true);
    assert.equal(state.search, "", "快捷方式动作执行后应清掉 query，避免刷新重开");
    console.log("PWA_SHORTCUT new ok：进入剧情且 query 已清理");
  } finally {
    await context.close();
  }
});

test("SHORTCUT load：?action=load 打开读档浮层", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(site.base + "/index.html?action=load", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => {
      const overlay = document.getElementById("overlay");
      return overlay && !overlay.classList.contains("hidden");
    }, null, { timeout: 20_000 });
    const title = await page.locator("#overlay-title").textContent();
    assert.equal(title, "读档");
    assert.equal(await page.evaluate(() => location.search), "");
    console.log("PWA_SHORTCUT load ok：读档浮层可见");
  } finally {
    await context.close();
  }
});

test("OFFLINE START：SW 接管后断网从 start_url + shortcut 启动可玩", async () => {
  const { context, page } = await newPage();
  try {
    await readyWorker(page);
    const startUrl = await page.evaluate(async () => {
      const manifest = await fetch("manifest.webmanifest", { cache: "no-store" }).then((r) => r.json());
      return manifest.start_url;
    });
    // 先清 HTTP 磁盘缓存，只留 SW 的 Cache Storage；再用已有受控页面导航，
    // 等价于安装态从桌面快捷方式重新打开同一个 app window。
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await context.setOffline(true);
    await page.goto(new URL(startUrl + "?action=new", site.base + "/").href,
      { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForFunction(() => window.__game?.state?.inGame === true, null, { timeout: 20_000 });
    await page.waitForFunction(() => {
      const boot = document.getElementById("boot-screen");
      return !boot || boot.classList.contains("is-done")
        || getComputedStyle(boot).display === "none";
    }, null, { timeout: 15_000 });
    const result = await page.evaluate(() => ({
      controlled: !!navigator.serviceWorker.controller,
      titleHidden: document.getElementById("title-screen").classList.contains("hidden"),
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
      bootGone: (() => {
        const boot = document.getElementById("boot-screen");
        return !boot || boot.classList.contains("is-done")
          || getComputedStyle(boot).display === "none";
      })(),
      offlinePage: document.body.textContent.includes("暂时离线"),
    }));
    assert.equal(result.controlled, true, "离线页没有 SW 控制器");
    assert.equal(result.titleHidden, true, "离线快捷方式没有进入游戏");
    assert.equal(result.dialogVisible, true, "离线首屏没有对话框");
    assert.equal(result.bootGone, true, "启动遮罩未退出");
    assert.equal(result.offlinePage, false, "落到了离线兜底页");
    console.log("PWA_OFFLINE_START ok：controller=true，shortcut→对话首屏");
  } finally {
    await context.close();
  }
});

test("IOS HOME SCREEN：180 图标与 24 张启动图尺寸/media 对得上", async () => {
  const html = await readFile(join(ROOT, "index.html"), "utf8");
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="樱时信笺">/);
  const iconLink = html.match(/<link rel="apple-touch-icon" sizes="180x180" href="([^"]+)">/);
  assert.ok(iconLink, "缺少 180x180 apple-touch-icon");
  const iconRes = await fetch(new URL(iconLink[1], site.base + "/"));
  assert.equal(iconRes.status, 200);
  const iconDims = pngSize(Buffer.from(await iconRes.arrayBuffer()));
  assert.deepEqual(iconDims, { width: 180, height: 180 });

  const links = [...html.matchAll(/<link rel="apple-touch-startup-image" href="([^"]+)" media="([^"]+)">/g)];
  assert.equal(links.length, 24, "启动图应覆盖 24 个常见竖/横屏规格");
  const orientations = new Set();
  for (const [, href, media] of links) {
    const size = media.match(/device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d+)\)/);
    assert.ok(size, `media 解析失败：${media}`);
    const orientation = media.match(/orientation: (portrait|landscape)/)?.[1];
    assert.ok(orientation, `缺少 orientation：${media}`);
    orientations.add(orientation);
    const expect = { width: Number(size[1]) * Number(size[3]), height: Number(size[2]) * Number(size[3]) };
    const res = await fetch(new URL(href, site.base + "/"));
    assert.equal(res.status, 200, `${href} 不可访问`);
    assert.deepEqual(pngSize(Buffer.from(await res.arrayBuffer())), expect, `${href} 与 media 尺寸不符`);
  }
  assert.deepEqual([...orientations].sort(), ["landscape", "portrait"]);
  console.log("PWA_IOS ok：apple-touch-icon 180；startup images 24（portrait+landscape）");
});
