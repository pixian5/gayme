/* SRI + CSP 下的 17 条玩法路由懒加载验证（v3.4.93）
   - 站点由本地静态服务器提供，CDN 请求由 Playwright 路由到仓库内真实文件；
     测试自己把 main bundle 改成外链并按仓库文件计算 sha384，因此浏览器会真正校验 SRI，
     不依赖当前工作区是相对构建还是 CDN 构建。
   - 17 条路由覆盖 8 个动态 chunk（afterword/senses/craft/nature/perception/mechanism/imagery/direct）。
   - 额外做一条 CSP 负例：插入被 script-src 禁止的脚本，必须 onerror 且
     securitypolicyviolation 报出具体指令（script-src / script-src-elem）。

   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/lazy-csp.e2e.mjs
*/
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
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
const ROUTES = [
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

const { chromium } = await import("playwright");
// 本机 Playwright 包与预装浏览器 revision 不一致时允许显式指定；CI 不传走默认。
const LOCAL_CHROMIUM = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));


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

test("SRI + CSP：17 条玩法路由全部可懒加载", async () => {
  const site = await startSite();
  const browser = await chromium.launch({ ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const { context, page, errors } = await openApp(browser);
  const chunkResponses = new Map();
  page.on("response", (response) => {
    const url = response.url();
    if (url.includes("/js/games/") && url.includes(".js")) {
      chunkResponses.set(new URL(url).pathname, response.status());
    }
  });
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit, null, { timeout: 30000 });
    await page.waitForFunction(() => {
      const title = document.getElementById("title-screen");
      return !!title && !title.classList.contains("hidden");
    }, null, { timeout: 30000 });

    const gates = await page.evaluate(() => {
      const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || "";
      // 只校验 HTML 里静态声明的主包；story/post/title/route 及它们的 preload 都是运行时按需注入，
      // 统一用 data-sakura-* / data-account-ui 标记排除，避免新增预取属性后把运行时标签算成“静态外链”。
      // 动态 chunk 由后面的懒加载断言单独覆盖。
      const isRuntimeChunk = (el) => [...el.attributes].some((attr) =>
        attr.name === "data-account-ui" || attr.name.startsWith("data-sakura-")
      );
      const external = [...document.querySelectorAll('script[src], link[rel="preload"][as="script"]')]
        .filter((el) => !isRuntimeChunk(el))
        .filter((el) => /^https:\/\/cdn\.jsdelivr\.net\//.test(el.src || el.href || ""));
      const scripts = [...document.querySelectorAll("script[src]")]
        .filter((el) => !isRuntimeChunk(el))
        .filter((el) => /^https:\/\/cdn\.jsdelivr\.net\//.test(el.src || ""));
      return {
        csp,
        externalCount: external.length,
        externalUnique: [...new Set(external.map((el) => el.src || el.href))],
        allIntegrity: external.every((el) => /^sha384-/.test(el.integrity || "")),
        allCrossOrigin: external.every((el) => el.crossOrigin === "anonymous" || el.getAttribute("crossorigin") !== null),
        scriptIntegrity: scripts.map((el) => ({ src: el.src, integrity: el.integrity })),
        lazyVersion: window.__GAME_LAZY__.version || "",
      };
    });
    assert.match(gates.csp, /script-src\s+'self'\s+https:\/\/cdn\.jsdelivr\.net/, `CSP 缺少 script-src 白名单：${gates.csp}`);
    assert.equal(gates.externalUnique.length, 1, `外链唯一 JS 应为 1，实际 ${gates.externalUnique.length}: ${JSON.stringify(gates.externalUnique)}`);
    assert.equal(gates.externalCount, 2, `外链标签应为 2（1 preload + 1 script），实际 ${gates.externalCount}`);
    assert.equal(gates.allIntegrity, true, "存在没有 sha384 integrity 的外链标签");
    assert.equal(gates.allCrossOrigin, true, "存在没有 crossorigin 的外链标签");
    assert.equal(gates.scriptIntegrity.length, 1, "缺少外链 script 标签");

    const rows = await page.evaluate(async (routes) => {
      const out = [];
      for (const item of routes) {
        const actualModule = window.__GAME_LAZY__.moduleOf(item.type);
        let error = "";
        try {
          await window.__GAME_LAZY__.loadModule(actualModule);
        } catch (err) {
          error = String(err && err.message || err);
        }
        out.push({
          ...item,
          actualModule,
          loaded: window.__GAME_LAZY__.loaded.has(actualModule),
          registered: window.GameKit.has(item.type),
          error,
        });
      }
      return out;
    }, ROUTES);

    assert.equal(rows.length, 17);
    for (const row of rows) {
      assert.equal(row.actualModule, row.module, `${row.route} 映射到了 ${row.actualModule}`);
      assert.equal(row.loaded, true, `${row.route} 的动态 chunk 未加载：${row.error}`);
      assert.equal(row.registered, true, `${row.route} 的玩法未注册`);
      assert.equal(row.error, "", `${row.route} 加载报错：${row.error}`);
    }
    const modules = [...new Set(rows.map((row) => row.module))];
    assert.equal(modules.length, 8, `应覆盖 8 个 chunk，实际 ${modules.length}`);

    const resourceNames = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
    for (const moduleName of modules) {
      const marker = `/js/games/${moduleName}.js`;
      assert.ok(resourceNames.some((name) => name.includes(marker)), `没有记录到动态 chunk：${marker}`);
      const statuses = [...chunkResponses.entries()]
        .filter(([pathname]) => pathname.endsWith(marker))
        .map(([, status]) => status);
      if (statuses.length) assert.ok(statuses.every((status) => status === 200), `${marker} 响应异常：${statuses.join(",")}`);
    }

    const violations = await page.evaluate(() => window.__CSP_VIOLATIONS__ || []);
    assert.deepEqual(violations, [], `17 条路由出现 CSP 拦截：${JSON.stringify(violations)}`);
    assert.deepEqual(errors, [], `17 条路由出现页面错误：${errors.join(" | ")}`);
    console.log(`LAZY_ROUTE 17/17 ok；chunk ${modules.length}/8；SRI ${gates.externalUnique.length}/4；CSP=script-src 白名单命中`);
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("CSP 负例：被拦截资源必须失败并报具体指令", async () => {
  const site = await startSite();
  const browser = await chromium.launch({ ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const { context, page } = await openApp(browser);
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__GAME_LAZY__ && Array.isArray(window.__CSP_VIOLATIONS__), null, { timeout: 30000 });

    const probe = await page.evaluate(async () => {
      const before = window.__CSP_VIOLATIONS__.length;
      const result = await new Promise((resolve) => {
        const script = document.createElement("script");
        script.src = "https://example.invalid/csp-probe-3.4.93.js";
        script.onload = () => resolve({ failed: false, event: "load" });
        script.onerror = () => resolve({ failed: true, event: "error" });
        document.head.appendChild(script);
        setTimeout(() => resolve({ failed: null, event: "timeout" }), 3000);
      });
      await new Promise((resolve) => setTimeout(resolve, 100));
      return {
        ...result,
        violations: window.__CSP_VIOLATIONS__.slice(before),
      };
    });

    assert.equal(probe.failed, true, `被 CSP 拦截的脚本没有失败（${probe.event}）`);
    assert.ok(probe.violations.length > 0, "没有收到 securitypolicyviolation 事件");
    assert.ok(
      probe.violations.some((item) => /^script-src/.test(item.directive)),
      `违规事件没有具体 script-src 指令：${JSON.stringify(probe.violations)}`,
    );
    assert.ok(
      probe.violations.some((item) => item.blockedURI.includes("example.invalid")),
      `违规事件没有记录 blockedURI：${JSON.stringify(probe.violations)}`,
    );
    console.log(`CSP_NEGATIVE ok；directive=${probe.violations.map((item) => item.directive).join(",")}`);
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});

test("CSP 负例：懒加载 chunk 被 script-src 拦截并报具体指令", async () => {
  const site = await startSite();
  const browser = await chromium.launch({ ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const { context, page } = await openApp(browser);
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  try {
    await page.goto(site.base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit, null, { timeout: 30000 });
    assert.equal(await page.evaluate(() => window.__GAME_LAZY__.loaded.has("craft")), false,
      "craft 不应在首屏已加载");

    const result = await page.evaluate(async () => {
      // 模拟部署方把 script-src 收紧到 'none'：后续动态 import 必须被浏览器拒绝。
      const meta = document.createElement("meta");
      meta.httpEquiv = "Content-Security-Policy";
      meta.content = "script-src 'none'";
      document.head.appendChild(meta);
      const before = window.__CSP_VIOLATIONS__.length;
      // 走真实玩法入口（占位 handler），这样也会验证 lazy-loader 的 catch 提示；
      // loadModule 本身只负责 reject，由调用方决定如何提示玩家。
      window.GameKit.run("origami", { prompt: "csp-probe" }, "csp-probe");
      await new Promise((resolve) => setTimeout(resolve, 500));
      return {
        loaded: window.__GAME_LAZY__.loaded.has("craft"),
        violations: window.__CSP_VIOLATIONS__.slice(before),
      };
    });

    assert.equal(result.loaded, false, "被 CSP 拦截的 chunk 不应标记为已加载");
    assert.ok(result.violations.length > 0, "没有收到懒加载 chunk 的 CSP 违规事件");
    assert.ok(
      result.violations.some((item) => /^script-src/.test(item.directive)
        && item.blockedURI.includes("/js/games/craft.js")),
      `违规事件没有指向 craft chunk 或缺少指令：${JSON.stringify(result.violations)}`,
    );
    assert.ok(
      consoleErrors.some((text) => text.includes("CSP 拦截（")),
      `页面没有输出带具体指令的错误：${consoleErrors.slice(-3).join(" | ")}`,
    );
    console.log(`CSP_LAZY_BLOCK ok；directive=${result.violations.map((item) => item.directive).join(",")}`);
  } finally {
    await context.close();
    await browser.close();
    await site.close();
  }
});
