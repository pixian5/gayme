/* SRI + CSP 下的 17 条玩法路由懒加载验证（v3.4.93）
   - 站点由本地静态服务器提供，CDN 请求由 Playwright 路由到仓库内真实文件；
     测试自己把 main bundle 改成外链并按仓库文件计算 sha384，因此浏览器会真正校验 SRI，
     不依赖当前工作区是相对构建还是 CDN 构建。
   - 17 条路由覆盖 8 个动态 chunk（afterword/senses/craft/nature/perception/mechanism/imagery/direct）。
   - 额外做一条 CSP 负例：插入被 script-src 禁止的脚本，必须 onerror 且
     securitypolicyviolation 报出具体指令（script-src / script-src-elem）。

   共享 harness（v3.5.180 拆分）：静态站、SRI/CSP 准备、CDN 路由回仓库、withApp 收尾。
   整套用例入口仍是 tests/browser/lazy-csp.e2e.mjs；各分区用例文件直接 import 本文件。
*/
import { browserLaunchOptions } from "./browser-paths.mjs";
import { closePageQuietly } from "./close-guard.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const VERSION = (await readFile(join(ROOT, "VERSION"), "utf8")).trim();
const INDEX_SOURCE = await readFile(join(ROOT, "index.html"), "utf8");
const EXTERNAL_FILES = ["js/main.bundle.js"];
const EXTERNAL_BASE = "https://cdn.jsdelivr.net/gh/pixian5/gayme@local-3.4.93/";

// 不依赖当前工作区是“相对构建”还是“CDN 构建”：测试自己把 vendor + app bundle
// 改成指向假 CDN 的外链，并按仓库内真实文件重新算 sha384。这样 17 条路由
// 在任何本地构建上都能真正经过浏览器 SRI 校验。
const SRI = Object.fromEntries(await Promise.all(EXTERNAL_FILES.map(async (file) => {
  const buf = await readFile(join(ROOT, file));
  return [file, "sha384-" + createHash("sha384").update(buf).digest("base64")];
})));
const CDN_PREFIX = /https:\/\/cdn\.jsdelivr\.net\/gh\/pixian5\/gayme@[^/]+\//g;
let LOCAL_INDEX = INDEX_SOURCE
  .replace(CDN_PREFIX, "")
  .replace(/\s+integrity="[^"]*"/g, "")
  .replace(/\s+crossorigin(?:="[^"]*")?/g, "");
for (const file of EXTERNAL_FILES) {
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  LOCAL_INDEX = LOCAL_INDEX.replace(
    new RegExp(`((?:src|href)=")${escaped}(\\?v=[^"]*)?(")`, "g"),
    (_match, pre, query, post) => `${pre}${EXTERNAL_BASE}${file}${query || ""}${post}`,
  );
}
LOCAL_INDEX = LOCAL_INDEX.replace(
  /<(script|link)\b([^>]*https:\/\/cdn\.jsdelivr\.net\/gh\/pixian5\/gayme@local-3\.4\.93\/js\/[^>]+)>/g,
  (tag) => {
    const match = tag.match(/\/js\/([^"?]+\.js)/);
    const integrity = match ? SRI[`js/${match[1]}`] : "";
    if (!integrity) return tag;
    return tag.replace(/>$/, ` integrity="${integrity}" crossorigin="anonymous">`);
  },
);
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

// 17 条玩法路由：每条都映射到一个真实 type，覆盖全部 8 个动态 chunk。
export const ROUTES = [
  { route: "afterword/postcard", type: "postcard", module: "afterword" },
  { route: "afterword/triage", type: "triage", module: "afterword" },
  { route: "senses/timecapsule", type: "timecapsule", module: "senses" },
  { route: "senses/mimic", type: "mimic", module: "senses" },
  { route: "craft/origami", type: "origami", module: "craft" },
  { route: "craft/jigsaw", type: "jigsaw", module: "craft" },
  { route: "craft/chess", type: "chess", module: "craft" },
  { route: "nature/astronomy", type: "astronomy", module: "nature" },
  { route: "nature/constellation", type: "constellation", module: "nature" },
  { route: "nature/eclipse", type: "eclipse", module: "nature" },
  { route: "perception/tarot", type: "tarot", module: "perception" },
  { route: "perception/rubbing", type: "rubbing", module: "perception" },
  { route: "perception/decode", type: "decode", module: "perception" },
  { route: "mechanism/lock", type: "lock", module: "mechanism" },
  { route: "mechanism/pendulum", type: "pendulum", module: "mechanism" },
  { route: "imagery/stamp", type: "stamp", module: "imagery" },
  { route: "direct/doodle", type: "doodle", module: "direct" },
];

const { chromium, firefox } = await import("playwright");
// 与 engine/graph 测试保持一致：默认 chromium，BROWSER=firefox 切到 Firefox。
// 本轮只改测试门禁，不改产品代码；两个内核共用同一套断言。
export const engineName = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const engine = engineName === "firefox" ? firefox : chromium;
// 本机 Playwright 包与预装浏览器 revision 不一致时允许显式指定；CI 不传走默认。
// v3.5.149：统一走 browser-paths（Firefox 回退顺序 + Chromium 专用参数隔离）。
const LAUNCH_OPTS = browserLaunchOptions(engineName, { firefox });
async function launchBrowser() {
  return engine.launch(LAUNCH_OPTS);
}


async function startSite() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = pathname === "/index.html"
        ? LOCAL_INDEX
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
  return {
    server,
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    }),
  };
}

async function routeCdnToRepo(page) {
  await page.route("https://cdn.jsdelivr.net/**", async (route) => {
    try {
      const url = new URL(route.request().url());
      const match = url.pathname.match(/^\/gh\/pixian5\/gayme@[^/]+\/(.+)$/);
      if (!match) throw new Error(`unexpected CDN path: ${url.pathname}`);
      const rel = decodeURIComponent(match[1]);
      const body = await readFile(join(ROOT, rel));
      await route.fulfill({
        status: 200,
        headers: {
          "content-type": MIME[extname(rel)] || "application/octet-stream",
          "access-control-allow-origin": "*",
          "cache-control": "no-cache",
        },
        body,
      });
    } catch (error) {
      await route.abort();
      console.error("[cdn-route] " + error.message);
    }
  });
}

async function openApp(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "block", // 本轮只验证页面资源加载，避免 SW 缓存干扰响应统计
  });
  const page = await context.newPage();
  await routeCdnToRepo(page);
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return { context, page, errors };
}

// 每个子测试独立起静态站和浏览器；无论启动/断言是否失败，都在 finally 里收尾，
// 避免浏览器内核缺失时静态服务器把 node 进程挂住。
export async function withApp(fn) {
  const site = await startSite();
  let browser;
  let app;
  try {
    browser = await launchBrowser();
    app = await openApp(browser);
    return await fn({ ...app, site });
  } finally {
    // v3.5.158：挂住类用例的 route 永不 fulfill，close() 会等 handler 落地；
    // 先摘路由再限时关闭，断言失败时进程也能正常退出（见 close-guard.mjs）。
    await closePageQuietly(app?.page, app?.context, browser);
    await site.close();
  }
}
