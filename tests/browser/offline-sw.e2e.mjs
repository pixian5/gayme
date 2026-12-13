/* 离线与 Service Worker 更新回归（v3.4.93，7 条）
   4 条离线：
     1. 断网首屏：CDN 跨源 bundle + 预缓存 index 可启动，不白屏
        （测试起第二个 origin 模拟 jsDelivr，清 HTTP 缓存，断言 script 来自 SW）
     2. 资源 404 回退：带错误 ?v= 的 chunk 404 时按路径回退旧缓存
     3. SW 缓存版本与 /VERSION 一致
     4. 更新后旧 chunk 清理：旧核心缓存删除，新缓存只留当前版本 chunk
   3 条 SW 更新：
     5. 新 SW 安装后停在 waiting，不自动接管
     6. 点「刷新」发 SKIP_WAITING，controllerchange 后刷新到新版本
     7. 断网启动后恢复网络，仍能检测更新、提示并完成刷新（不白屏）

   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/offline-sw.e2e.mjs
*/
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const VERSION = (await readFile(join(ROOT, "VERSION"), "utf8")).trim();
const OLD_VERSION = "3.4.93";
const SW_SOURCE_RAW = await readFile(join(ROOT, "sw.js"), "utf8");
const INDEX_SOURCE = await readFile(join(ROOT, "index.html"), "utf8");
// 最终发布构建的 index/sw 指向 jsDelivr。离线 2–4 与 SW 更新用例只测同源逻辑，
// 因此把 CDN 前缀改回同源；离线 1 保留跨源形态，用第二个 origin 模拟 jsDelivr，
// 并清掉 HTTP 磁盘缓存，专门验证 SW 从 Cache Storage 回放 CDN bundle。
// 这样无论当前工作区是“相对构建”还是“CDN 构建”，7 条用例都能独立跑。
const CDN_PREFIX = /https:\/\/cdn\.jsdelivr\.net\/gh\/pixian5\/gayme@[^/]+\//g;
// 与 tools/build_bundles.py 的 all_urls 对齐：main/post/story/about-route 是 CDN 资源；
// CSS 与 games/* 仍由同源提供。漏掉 post/story 会让 SW 只缓存同源 URL，
// 离线时页面却向 CDN origin 请求，缓存回放不到，表现为 post bundle 加载失败。
const RELATIVE_CDN_ASSET = /(["'])js\/((?:vendor\.bundle|app\.bundle|main\.bundle|post\.bundle|story\.bundle|app\.chunk[0-2]|ui\/about-route)\.js)/g;
// 把相对构建的 CDN 资源改写成指定 CDN 前缀；已经绝对化的构建先换前缀，避免双写。
function withCdn(source, prefix) {
  return source
    .replace(CDN_PREFIX, prefix)
    .replace(RELATIVE_CDN_ASSET, (_m, quote, file) => `${quote}${prefix}js/${file}`);
}
const SW_SOURCE = SW_SOURCE_RAW.replace(CDN_PREFIX, "");
const LOCAL_INDEX = INDEX_SOURCE
  .replace(CDN_PREFIX, "")
  .replace(/\s+integrity="[^"]*"/g, "")
  .replace(/\s+crossorigin(?:="[^"]*")?/g, "");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
};

const { chromium } = await import("playwright");

function swForPhase(phase, cdnPrefix = "") {
  const source = cdnPrefix ? withCdn(SW_SOURCE_RAW, cdnPrefix) : SW_SOURCE;
  if (phase !== "old") return source;
  return source
    .replace(/const CACHE_VERSION = "[^"]+";/, `const CACHE_VERSION = "sakura-v${OLD_VERSION}";`)
    .replaceAll(`?v=${VERSION}`, `?v=${OLD_VERSION}`);
}

async function startSite(initialPhase = "old", cdnBase = "") {
  let phase = initialPhase;
  const cdnPrefix = cdnBase ? `${cdnBase}/gh/pixian5/gayme@test/` : "";
  const cdnOrigin = cdnBase ? new URL(cdnBase).origin : "";
  const localIndex = cdnPrefix
    ? withCdn(INDEX_SOURCE, cdnPrefix)
      .replaceAll("https://cdn.jsdelivr.net", cdnOrigin)
      .replace(/\s+integrity="[^"]*"/g, "")
    : LOCAL_INDEX;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;

      if (pathname === "/VERSION") {
        const body = phase === "old" ? OLD_VERSION : VERSION;
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
        res.end(body + "\n");
        return;
      }

      if (pathname === "/sw.js") {
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
        res.end(swForPhase(phase, cdnPrefix));
        return;
      }

      // 专门制造“版本查询串已更新、但服务器没有这个文件”的 404 场景。
      if (url.searchParams.get("v") === "404-probe") {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("not found by design");
        return;
      }

      const body = pathname === "/index.html"
        ? localIndex
        : await readFile(join(ROOT, decodeURIComponent(pathname)));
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
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  return {
    server,
    base: `http://127.0.0.1:${port}`,
    setPhase(next) { phase = next; },
    close: () => new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    }),
  };
}

// 跨源 CDN 测试服务器：模拟 jsDelivr 的另一个 origin，带 CORS。
// 只用来验证 SW 是否真的从 Cache Storage 回放 CDN bundle，不模拟 CDN 的缓存头。
async function startCdn() {
  const prefix = "/gh/pixian5/gayme@test/";
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
      if (!pathname.startsWith(prefix)) throw new Error("not a cdn asset");
      const rel = pathname.slice(prefix.length);
      const body = await readFile(join(ROOT, rel));
      res.writeHead(200, {
        "content-type": MIME[extname(rel)] || "application/octet-stream",
        "access-control-allow-origin": "*",
        "cache-control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" });
      res.end("cdn not found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  return {
    server,
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    }),
  };
}

async function launch() {
  return chromium.launch({ ...chromiumLaunchOptions(), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
}

async function waitForController(page) {
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30000 });
}

async function waitForWaiting(page, timeout = 30000) {
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && reg.waiting);
  }, null, { timeout });
}

async function clickRefreshAndWait(page) {
  // 先挂导航监听再点击，避免 location.reload() 太快导致 evaluate 落在被销毁的旧上下文。
  const navigated = page.waitForEvent("framenavigated", {
    predicate: (frame) => frame === page.mainFrame(),
    timeout: 30000,
  });
  await page.evaluate(() => document.querySelector('#sw-update-banner button[data-action="refresh"]')?.click());
  await navigated;
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await waitForController(page);
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!reg && !reg.waiting;
  }, null, { timeout: 30000 });
}

async function cacheSnapshot(page) {
  return page.evaluate(async () => {
    const keys = await caches.keys();
    const current = keys.find((key) => /^sakura-v\d/.test(key));
    const cache = current ? await caches.open(current) : null;
    const requests = cache ? await cache.keys() : [];
    return {
      keys,
      current,
      urls: requests.map((request) => request.url),
    };
  });
}

test("离线 1/4：断网首屏不白屏（CDN 跨源 bundle）", async () => {
  const cdn = await startCdn();
  const site = await startSite("old", cdn.base);
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const pageErrors = [];
  const swServed = [];
  const postResponses = [];
  const postFailures = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.url().includes("/js/post.bundle.js")) {
      postResponses.push(`${response.status()} sw=${response.fromServiceWorker()} ${response.url()}`);
    }
    if (response.url().startsWith(cdn.base) && response.fromServiceWorker()) swServed.push(response.url());
  });
  page.on("requestfailed", (request) => {
    if (request.url().includes("/js/post.bundle.js")) {
      postFailures.push(`${request.failure()?.errorText || "unknown"} ${request.url()}`);
    }
  });
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    // 先清 HTTP 磁盘缓存，只留下 SW 的 Cache Storage，避免“离线其实命中了浏览器缓存”的假通过。
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => {
      const title = document.getElementById("title-screen");
      const boot = document.getElementById("boot-screen");
      return !!title && !title.classList.contains("hidden")
        && document.body.textContent.includes("樱时信笺")
        && (!boot || boot.classList.contains("is-done"));
    }, null, { timeout: 15000 });

    const state = await page.evaluate(async () => ({
      controlled: !!navigator.serviceWorker?.controller,
      titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
      bootGone: !document.getElementById("boot-screen")
        || document.getElementById("boot-screen").classList.contains("is-done")
        || getComputedStyle(document.getElementById("boot-screen")).display === "none",
      versionText: document.querySelector(".title-version")?.textContent || "",
      cacheUrls: await (async () => {
        const key = (await caches.keys()).find((k) => /^sakura-v\d/.test(k));
        const cache = key ? await caches.open(key) : null;
        return cache ? (await cache.keys()).map((request) => request.url) : [];
      })(),
    }));
    const postCache = state.cacheUrls.filter((url) => url.includes("/js/post.bundle.js"));
    // 复现日志：离线失败时可直接看到 post bundle 缓存在哪个 origin、请求是否被 SW 回放。
    console.log(`OFFLINE_POST_DIAG cache=${postCache.join(",") || "(none)"} responses=${postResponses.join(",") || "(none)"} failures=${postFailures.join(",") || "(none)"}`);
    assert.equal(state.controlled, true, "离线时页面未被 SW 控制");
    assert.equal(state.titleVisible, true, "离线时标题页没有显示（白屏）");
    assert.equal(state.bootGone, true, "离线时启动遮罩没有退出");
    assert.match(state.versionText, new RegExp(VERSION.replaceAll(".", "\\.")));
    assert.ok(state.cacheUrls.some((url) => url.startsWith(cdn.base) && url.includes("js/main.bundle.js")),
      `SW 缓存里没有 CDN chunk：${state.cacheUrls.slice(0, 5).join(", ")}`);
    assert.ok(state.cacheUrls.some((url) => url.startsWith(cdn.base) && url.includes("/js/post.bundle.js")),
      `SW 缓存里没有 CDN post bundle：${state.cacheUrls.filter((url) => url.includes("post.bundle")).join(", ") || "(none)"}`);
    assert.ok(swServed.length > 0, "离线首屏的 CDN bundle 没有从 Service Worker 回放");
    assert.deepEqual(pageErrors, [], `离线首屏出现 pageerror：${pageErrors.join(" | ")}`);
    console.log("OFFLINE_CASE 1/4 cross-origin-cdn first-screen ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
    await cdn.close();
  }
});

test("离线 2/4：资源 404 按路径回退缓存", async () => {
  const site = await startSite("old");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    const result = await page.evaluate(async () => {
      const response = await fetch("js/games/craft.js?v=404-probe", { cache: "no-store" });
      const text = await response.text();
      return { status: response.status, bytes: text.length, hasOrigami: text.includes("origami") };
    });
    assert.equal(result.status, 200, `404 没有回退缓存，实际 ${result.status}`);
    assert.ok(result.bytes > 1000, `回退内容过短：${result.bytes} 字节`);
    assert.equal(result.hasOrigami, true, "回退到的不是 craft.js 缓存");
    console.log("OFFLINE_CASE 2/4 resource-404-fallback ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("离线 3/4：SW 缓存版本与 /VERSION 一致", async () => {
  const site = await startSite("current");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    const result = await page.evaluate(async () => {
      const version = (await (await fetch("VERSION?ts=" + Date.now(), { cache: "no-store" })).text()).trim();
      return { version, keys: await caches.keys() };
    });
    assert.equal(result.version, VERSION);
    assert.ok(result.keys.includes(`sakura-v${VERSION}`), `缺少缓存仓 sakura-v${VERSION}：${result.keys.join(", ")}`);
    assert.equal(result.keys.some((key) => /^sakura-v\d/.test(key) && key !== `sakura-v${VERSION}`), false,
      `存在与 /VERSION 不一致的核心缓存：${result.keys.join(", ")}`);
    console.log("OFFLINE_CASE 3/4 cache-version-match ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("离线 4/4：更新后旧 chunk 清理", async () => {
  const site = await startSite("old");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    site.setPhase("current");
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await waitForWaiting(page);
    await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 15000 });

    await clickRefreshAndWait(page);

    const snapshot = await cacheSnapshot(page);
    assert.equal(snapshot.keys.includes(`sakura-v${OLD_VERSION}`), false, "旧核心缓存没有清理");
    assert.equal(snapshot.keys.includes(`sakura-v${VERSION}`), true, "新核心缓存不存在");
    assert.equal(snapshot.urls.some((url) => url.includes(`v=${OLD_VERSION}`)), false,
      "新缓存里仍残留旧版本 chunk URL");
    assert.equal(snapshot.urls.some((url) => url.includes("js/games/craft.js")), true,
      "新缓存里没有当前版本 craft chunk");
    console.log("OFFLINE_CASE 4/4 old-chunk-cleanup ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("SW 更新 1/3：新 SW 停在 waiting，不自动接管", async () => {
  const site = await startSite("old");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    site.setPhase("current");
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await waitForWaiting(page);
    await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 15000 });

    const bannerText = (await page.textContent("#sw-update-banner")).replace(/\s+/g, " ");
    assert.match(bannerText, new RegExp(`v${VERSION.replaceAll(".", "\\.")}`), `提示条没有目标版本：${bannerText}`);
    assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true, "更新时控制器不应消失");

    // 给自动 skipWaiting 留出时间；如果还在 waiting，说明流程符合“先提示、后确认”。
    await page.waitForTimeout(1200);
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        waiting: !!reg?.waiting,
        active: !!reg?.active,
        reloadRequested: window.__GAME_SW__?.reloadRequested || false,
      };
    });
    assert.equal(state.waiting, true, "新 SW 没有停在 waiting（可能被自动 skipWaiting）");
    assert.equal(state.active, true, "旧 SW 不应被移除");
    assert.equal(state.reloadRequested, false, "未点刷新就触发了刷新标记");
    console.log("SW_UPDATE_CASE 1/3 waits-for-user ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("SW 更新 2/3：刷新发 SKIP_WAITING 并完成接管", async () => {
  const site = await startSite("old");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    site.setPhase("current");
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await waitForWaiting(page);
    await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 15000 });
    await clickRefreshAndWait(page);

    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        waiting: !!reg?.waiting,
        controller: !!navigator.serviceWorker.controller,
        keys: await caches.keys(),
        banner: !!document.querySelector("#sw-update-banner"),
      };
    });
    assert.equal(state.controller, true, "刷新后没有控制器");
    assert.equal(state.waiting, false, "刷新后仍有等待中的 SW");
    assert.ok(state.keys.includes(`sakura-v${VERSION}`), `新缓存不存在：${state.keys.join(", ")}`);
    assert.equal(state.keys.includes(`sakura-v${OLD_VERSION}`), false, "旧核心缓存未清理");
    assert.equal(state.banner, false, "刷新后仍残留更新提示条");
    console.log("SW_UPDATE_CASE 2/3 skipwaiting-reload ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("SW 更新 3/3：断网启动后恢复网络仍可更新且不白屏", async () => {
  const site = await startSite("old");
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await waitForController(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForController(page);

    // 先断网，确认缓存启动；再恢复网络并制造新版本。
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => !!document.querySelector(".title-version"), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.getElementById("title-screen")?.classList.contains("hidden")), false,
      "断网启动时标题页不可见");

    await context.setOffline(false);
    site.setPhase("current");
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await waitForWaiting(page);
    await page.waitForSelector("#sw-update-banner", { state: "visible", timeout: 15000 });
    await clickRefreshAndWait(page);
    const state = await page.evaluate(async () => ({
      title: document.querySelector(".title-version")?.textContent || "",
      titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
      keys: await caches.keys(),
      bodyText: document.body.textContent.slice(0, 200),
    }));
    assert.match(state.title, new RegExp(VERSION.replaceAll(".", "\\.")));
    assert.equal(state.titleVisible, true, "恢复更新后标题页不可见（白屏）");
    assert.ok(state.bodyText.includes("樱时信笺"), "恢复更新后页面没有正文");
    assert.ok(state.keys.includes(`sakura-v${VERSION}`), "恢复网络后没有新缓存");
    assert.deepEqual(pageErrors, [], `恢复更新出现 pageerror：${pageErrors.join(" | ")}`);
    console.log("SW_UPDATE_CASE 3/3 offline-recover-update ok");
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});
