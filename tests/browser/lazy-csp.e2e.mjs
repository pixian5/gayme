/* SRI + CSP 下的 17 条玩法路由懒加载验证（v3.4.93）
   - 站点由本地静态服务器提供，CDN 请求由 Playwright 路由到仓库内真实文件；
     测试自己把 main bundle 改成外链并按仓库文件计算 sha384，因此浏览器会真正校验 SRI，
     不依赖当前工作区是相对构建还是 CDN 构建。
   - 17 条路由覆盖 8 个动态 chunk（afterword/senses/craft/nature/perception/mechanism/imagery/direct）。
   - 额外做一条 CSP 负例：插入被 script-src 禁止的脚本，必须 onerror 且
     securitypolicyviolation 报出具体指令（script-src / script-src-elem）。

   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/lazy-csp.e2e.mjs
         BROWSER=firefox node tests/browser/lazy-csp.e2e.mjs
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

const { chromium, firefox } = await import("playwright");
// 与 engine/graph 测试保持一致：默认 chromium，BROWSER=firefox 切到 Firefox。
// 本轮只改测试门禁，不改产品代码；两个内核共用同一套断言。
const engineName = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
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
async function withApp(fn) {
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

test(`SRI + CSP（${engineName}）：17 条玩法路由全部可懒加载`, () => withApp(async ({ site, page, errors }) => {
  const chunkResponses = new Map();
  page.on("response", (response) => {
    const url = response.url();
    if (url.includes("/js/games/") && url.includes(".js")) {
      chunkResponses.set(new URL(url).pathname, response.status());
    }
  });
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
  console.log(`[${engineName}] LAZY_ROUTE 17/17 ok；chunk ${modules.length}/8；SRI ${gates.externalUnique.length}/4；CSP=script-src 白名单命中`);
}));

test(`CSP 负例（${engineName}）：被拦截资源必须失败并报具体指令`, () => withApp(async ({ site, page }) => {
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
  console.log(`[${engineName}] CSP_NEGATIVE ok；directive=${probe.violations.map((item) => item.directive).join(",")}`);
}));

test(`CSP 负例（${engineName}）：懒加载 chunk 被 script-src 拦截并报具体指令`, () => withApp(async ({ site, page }) => {
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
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
  // Chromium 会先走 lazy-loader 的 [games] 提示；Firefox 的动态 import 失败时，
  // 页面侧最先稳定出现的是 [csp] 记录。两者都必须带具体 script-src 指令，不能只报“网络错误”。
  const hasSpecificCspError = consoleErrors.some((text) =>
    /script-src/.test(text) && (text.includes("CSP 拦截（") || text.includes("[csp] 已拦截"))
  );
  assert.ok(
    hasSpecificCspError,
    `页面没有输出带具体指令的错误：${consoleErrors.join(" | ")}`,
  );
  console.log(`[${engineName}] CSP_LAZY_BLOCK ok；directive=${result.violations.map((item) => item.directive).join(",")}`);
}));

// v3.5.150：线上静态托管偶发 503，会让玩法 chunk 加载失败；原来一次失败就只剩一句提示，
// 浮层没打开、节点也推不动，玩家永远停在那个玩法上（线上试玩实测卡在 d3_spectrum）。
test(`懒加载 chunk 偶发 503（${engineName}）：退避重试后照常进玩法`, () => withApp(async ({ site, page }) => {
  const attempts = [];
  await page.route("**/js/games/direct.js*", async (route) => {
    const url = new URL(route.request().url());
    attempts.push({
      retry: url.searchParams.get("retry") || "0",
      version: url.searchParams.get("v") || "",
    });
    if (attempts.length <= 2) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
      return;
    }
    await route.continue();
  });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit, null, { timeout: 30000 });
  assert.equal(await page.evaluate(() => window.__GAME_LAZY__.loaded.has("direct")), false,
    "direct 不应在首屏已加载");

  const lazyVersion = await page.evaluate(() => window.__GAME_LAZY__.version);
  const loaded = await page.evaluate(() => window.__GAME_LAZY__.loadModule("direct"));
  assert.equal(loaded, true, `两次 503 之后应当重试成功；请求=${JSON.stringify(attempts)}`);
  assert.deepEqual(attempts.map((item) => item.retry), ["0", "1", "2"],
    `重试应带递增 retry 参数，实际 ${JSON.stringify(attempts)}`);
  // 版本串是构建指纹（3.5.150-xxxx），不是 VERSION 文件里的裸版本号，跟 __GAME_LAZY__.version 比。
  assert.ok(attempts.every((item) => item.version === lazyVersion),
    `重试必须保留同一版本串（期望 ${lazyVersion}）：${JSON.stringify(attempts)}`);
  console.log(`[${engineName}] LAZY_RETRY ok；${attempts.length} 次请求（2 次 503 后成功）`);
}));

test(`懒加载 chunk 持续失败（${engineName}）：跳过这一小段，玩家不卡死`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/direct.js*", async (route) => {
    hits += 1;
    await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
  });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    await window.__game.ensureStory();
    const jumped = [];
    const original = window.GameKit.host.gotoNode;
    window.GameKit.host.gotoNode = (id) => { jumped.push(id); return original(id); };
    await window.__game.gotoNode("d3_spectrum");
    await new Promise((resolve) => setTimeout(resolve, 3000));
    return {
      jumped,
      current: window.__game.state.currentNode,
      loaded: window.__GAME_LAZY__.loaded.has("direct"),
      hint: document.body.textContent.includes("已跳过这一小段"),
      failures: window.__GAME_LAZY__.failures || [],
      retries: window.__GAME_LAZY__.retried?.total || 0,
    };
  });

  assert.equal(result.loaded, false, "持续 503 的 chunk 不应被标记为已加载");
  assert.ok(result.jumped.includes("common_day3_morning"),
    `失败后必须按节点 next 推进，实际 ${JSON.stringify(result.jumped)}`);
  assert.equal(result.current, "common_day3_morning", `玩家应落在下一节点，实际 ${result.current}`);
  assert.equal(result.hint, true, "缺少「已跳过这一小段」提示");
  assert.ok(hits >= 3, `应至少重试到第 3 次才放弃，实际 ${hits} 次`);
  // v3.5.151：失败与重试必须能被读出来，线上排查不再靠“卡住”倒推。
  assert.equal(result.failures.length, 1, `应记录 1 条 chunk 失败，实际 ${JSON.stringify(result.failures)}`);
  assert.equal(result.failures[0].module, "direct");
  assert.equal(result.failures[0].skipped, true, "记录里要标明这次是跳过收尾");
  assert.equal(result.failures[0].retries, 2, "记录里要写明重试次数");
  assert.equal(result.retries, 2);
  console.log(`[${engineName}] LAZY_DEGRADE ok；${hits} 次 503 → 落到 common_day3_morning`);
}));

// v3.5.152：请求「挂着不返回」比重试更阴——Promise 不 resolve 也不 reject，
// 占位 handler 什么也不做，玩家面对空屏（和 v3.5.150 修的卡死表现一致）。
test(`懒加载 chunk 挂住不返回（${engineName}）：先提示加载中，超时后跳过`, () => withApp(async ({ site, page }) => {
  // 永不 fulfill：模拟连接半死 / 代理吞包。
  await page.route("**/js/games/direct.js*", () => {});
  // 默认 8s/45s 太慢，压到毫秒级；必须在 lazy-loader 执行前注入。
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 250, giveUp: 1500 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit, null, { timeout: 30000 });
  assert.deepEqual(
    await page.evaluate(() => window.__GAME_LAZY__.watchdog),
    { slow: 250, giveUp: 1500 },
    "注入的看护时长应生效",
  );

  const result = await page.evaluate(async () => {
    await window.__game.ensureStory();
    const hints = [];
    const jumped = [];
    const showHint = window.GameKit.host.flashHint;
    const go = window.GameKit.host.gotoNode;
    window.GameKit.host.flashHint = (text) => { hints.push(text); return showHint(text); };
    window.GameKit.host.gotoNode = (id) => { jumped.push(id); return go(id); };
    await window.__game.gotoNode("d3_spectrum");
    await new Promise((resolve) => setTimeout(resolve, 1900));
    return {
      hints,
      jumped,
      current: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures || [],
    };
  });

  assert.ok(result.hints.some((text) => text.includes("正在加载")),
    `卡住期间应先提示正在加载，实际 ${JSON.stringify(result.hints)}`);
  assert.ok(result.hints.some((text) => text.includes("加载超时，已跳过这一小段")),
    `超时后要明确说跳过，实际 ${JSON.stringify(result.hints)}`);
  assert.equal(result.current, "common_day3_morning", `超时后应落到下一节点，实际 ${result.current}`);
  assert.equal(result.failures.length, 1, `应记录 1 条超时，实际 ${JSON.stringify(result.failures)}`);
  assert.equal(result.failures[0].timeout, true, "记录里要标明是超时而非报错");
  assert.equal(result.failures[0].skipped, true);
  console.log(`[${engineName}] LAZY_TIMEOUT ok；250ms 提示 → 1500ms 跳过 → ${result.current}`);
}));

// v3.5.153：剧本包是整局最关键的 95KB，原来一次 503 就只弹一句「剧本加载失败」，
// 玩家只能自己再点一次按钮，点下去成不成全看运气。现在与玩法 chunk 同口径：
// 300/900ms 退避两次，重试带 retry=N 绕开失败缓存条目。
test(`剧本包偶发 503（${engineName}）：退避重试后照常开局`, () => withApp(async ({ site, page, errors }) => {
  const attempts = [];
  await page.route("**/js/story.bundle.js*", async (route) => {
    const url = new URL(route.request().url());
    attempts.push({ retry: url.searchParams.get("retry") || "0", version: url.searchParams.get("v") || "" });
    if (attempts.length <= 2) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
      return;
    }
    // 剧本包走 CDN 外链（本用例的构建把 js/ 指向假 CDN），放行要 fallback 回
    // routeCdnToRepo 那条路由，continue() 会真的去打 jsdelivr（404/timeout）。
    await route.fallback();
  });

  // ?storyprefetch=off 关掉标题页 idle 预取，请求次数只由本用例触发，计数不打架。
  await page.goto(`${site.base}/?storyprefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game && typeof window.__game.ensureStory === "function", null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    await window.__game.ensureStory();
    return {
      ready: window.__game.isStoryReady(),
      stats: window.__STORY_LOAD__,
      nodes: Object.keys(window.__SAKURA_STORY__ || {}).length,
    };
  });

  assert.equal(result.ready, true, `两次 503 之后剧本应当加载成功；请求=${JSON.stringify(attempts)}`);
  assert.deepEqual(attempts.map((item) => item.retry), ["0", "1", "2"],
    `重试应带递增 retry 参数，实际 ${JSON.stringify(attempts)}`);
  assert.equal(result.stats.attempts, 3, `应记录 3 次尝试，实际 ${JSON.stringify(result.stats)}`);
  assert.equal(result.stats.failures, 2, `应记录 2 次失败，实际 ${JSON.stringify(result.stats)}`);
  assert.ok(result.nodes > 600, `剧本节点数异常：${result.nodes}`);
  assert.ok(attempts.every((item) => item.version === attempts[0].version && item.version),
    `重试必须保留同一版本串：${JSON.stringify(attempts)}`);
  // 浏览器自己会给两次 503 打「Failed to load resource」，那是本用例刻意制造的；
  // 除它之外不应再有任何报错（尤其不能有 pageerror）。
  const realErrors = errors.filter((item) => !/Failed to load resource: the server responded with a status of 503/.test(item));
  assert.deepEqual(realErrors, [], `重试期间不应有其它报错：${realErrors.join(" | ")}`);
  console.log(`[${engineName}] STORY_RETRY ok；3 次请求（2 次 503 后成功），节点 ${result.nodes}`);
}));

// 持续失败也必须停下来：3 次就收手，不能无限重试；提示要写明「点一次继续」，
// 且下一次点击（newGame）必须能重新开始尝试，而不是永久记住失败。
test(`剧本包持续 503（${engineName}）：三次收手、提示点一次继续、再点能重来`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/story.bundle.js*", async (route) => {
    hits += 1;
    await route.fulfill({ status: 503, contentType: "text/plain", body: "temporarily unavailable" });
  });

  await page.goto(`${site.base}/?storyprefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game && typeof window.__game.ensureStory === "function", null, { timeout: 30000 });

  const firstRound = await page.evaluate(async () => {
    let message = "";
    try { await window.__game.ensureStory(); } catch (err) { message = String((err && err.message) || err); }
    return { message, stats: Object.assign({}, window.__STORY_LOAD__), ready: window.__game.isStoryReady() };
  });

  assert.match(firstRound.message, /story bundle 加载失败/);
  assert.equal(firstRound.ready, false, "全部失败后不应标记为已就绪");
  assert.equal(firstRound.stats.attempts, 3, `一轮最多 3 次尝试，实际 ${JSON.stringify(firstRound.stats)}`);
  assert.equal(firstRound.stats.failures, 3);
  assert.equal(hits, 3, `一轮应只发 3 次请求，实际 ${hits} 次`);

  await page.evaluate(() => { window.__game.newGame(); });
  await page.waitForFunction(
    () => (document.getElementById("flash-hint")?.textContent || "").includes("点一次继续"),
    null,
    { timeout: 20000 },
  );
  const secondRound = await page.evaluate(() => Object.assign({}, window.__STORY_LOAD__));
  assert.equal(secondRound.attempts, 6, `再点一次必须重新发起 3 次尝试，实际 ${JSON.stringify(secondRound)}`);
  assert.equal(hits, 6);
  console.log(`[${engineName}] STORY_DEGRADE ok；一轮 3 次收手，再点重来，共 ${hits} 次请求`);
}));

// v3.5.154：重试只能接住 reject。请求发出去就挂着时 script 既不 onload 也不 onerror，
// loadStory 停在第一次 await 上——玩家点了「开始新游戏」什么都不发生，没有提示、
// 也没有第二次尝试。看护口径与玩法 chunk 一致：8s 先给反馈、单次 20s、整体 45s 收手。
test(`剧本包挂住不返回（${engineName}）：先提示在等，到点收手且再点能重来`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/story.bundle.js*", async () => {
    hits += 1;   // 什么都不 fulfill：模拟「请求挂住」
  });
  // 把三段看护压到毫秒级，一条用例几秒跑完，不用真等 45 秒。
  await page.addInitScript(() => {
    window.__STORY_TIMEOUTS__ = { slow: 200, attempt: 700, giveUp: 1600 };
  });

  await page.goto(`${site.base}/?storyprefetch=off`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game && typeof window.__game.ensureStory === "function", null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    let message = "";
    const startedAt = Date.now();
    try { await window.__game.ensureStory(); } catch (err) { message = String((err && err.message) || err); }
    return {
      message,
      elapsed: Date.now() - startedAt,
      stats: Object.assign({}, window.__STORY_LOAD__),
      hint: document.getElementById("flash-hint")?.textContent || "",
      ready: window.__game.isStoryReady(),
    };
  });

  assert.match(result.message, /加载超时/, `挂住必须按超时收手，实际「${result.message}」`);
  assert.equal(result.ready, false, "超时后不能标记剧本已就绪");
  assert.ok(result.stats.timeouts >= 1, `必须记下超时次数，实际 ${JSON.stringify(result.stats)}`);
  assert.ok(result.stats.failures >= 1, `超时要算一次失败，实际 ${JSON.stringify(result.stats)}`);
  assert.ok(result.elapsed < 6000, `整体预算必须收手，实际等了 ${result.elapsed}ms`);
  assert.match(result.hint, /剧本资源正在加载|剧本加载失败/, `挂住期间必须有反馈，实际「${result.hint}」`);
  assert.ok(hits >= 2, `超时后应继续重试其它尝试，实际只发了 ${hits} 次请求`);

  // 清过 promise 才允许「再点一次」；否则玩家拿到的是同一个 rejected promise。
  const before = await page.evaluate(() => window.__STORY_LOAD__.attempts);
  await page.evaluate(() => { window.__game.ensureStory().catch(() => {}); });
  await page.waitForFunction((n) => window.__STORY_LOAD__.attempts > n, before, { timeout: 20000 });
  console.log(`[${engineName}] STORY_WATCHDOG ok；${hits} 次请求 / ${result.stats.timeouts} 次超时 / ${result.elapsed}ms 收手`);
}));

// v3.5.162：玩法包没回来时，玩法节点「看起来像」普通对白节点——对话框还停在上一节点的文字上。
// 玩家习惯性再点一下就走 advance() → gotoNode(node.next)，整个玩法被静默跳过；
// 包回来后又照着旧 nodeId 开浮层，dreamweave-layer 叠在 tarot-layer 上（实测）。
test(`玩法包没回来时点对白不会把玩法节点点过去（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); // 等这一句打完
    await wait(100);
    const dialog = document.getElementById("dialog-box");
    const snap = () => ({
      node: window.__game.state.currentNode,
      dialogHidden: dialog.classList.contains("hidden"),
      pendingInteraction: window.__game.state.pendingInteraction,
      pending: window.__GAME_LAZY__.pending(),
      layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
    });
    dialog.click();                         // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = snap();
    dialog.click();                         // 玩家在空白期又点了一下
    await wait(150);
    const afterClick = snap();
    await wait(1500);                       // 等 perception 回来
    const afterLoad = snap();
    return { inGap, afterClick, afterLoad, stale: (window.__GAME_LAZY__.staleOpens || []).length };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.equal(result.inGap.dialogHidden, true, "加载间隙必须先把对话框藏起来，不能停在上一节点的文字上");
  assert.equal(result.inGap.pendingInteraction, true, "加载间隙必须挂起推进");
  assert.equal(result.afterClick.node, "d2_dreamweave", "间隙里点对白不能把玩法节点点过去");
  assert.equal(result.afterLoad.node, "d2_dreamweave", "包回来后应仍在这个玩法节点上");
  assert.deepEqual(result.afterLoad.layers, ["dreamweave-layer"], `只该开当前节点的浮层，实际 ${JSON.stringify(result.afterLoad.layers)}`);
  assert.equal(result.stale, 0, "不该出现「节点已换走」的迟到开层");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_GAP_CLICK ok；间隙点击后仍在 d2_dreamweave，包回来只开 dreamweave-layer`);
}));

// v3.5.163：3.5.162 的「节点已换走」判定漏了返回标题——backToTitle 把 currentNode 置 null，
// 旧写法 `!!current && current !== nodeId` 把 null 当成「没变」，包回来后照着旧 nodeId
// 在标题页上开出了 dreamweave-layer（实测）。
test(`玩法包没回来时返回标题，包回来不能在标题页开浮层（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    document.getElementById("dialog-box").click();    // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = { node: window.__game.state.currentNode, pending: window.__GAME_LAZY__.pending() };
    window.__game.backToTitle();                      // 等得不耐烦，返回标题
    await wait(100);
    const atTitle = { node: window.__game.state.currentNode, inGame: window.__game.state.inGame };
    await wait(1500);                                 // 包回来了
    return {
      inGap, atTitle,
      after: {
        layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
        stale: (window.__GAME_LAZY__.staleOpens || []).length,
        inGame: window.__game.state.inGame,
        titleHidden: document.getElementById("title-screen")?.classList.contains("hidden"),
      },
    };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.equal(result.atTitle.node, null, "返回标题后 currentNode 应为 null");
  assert.deepEqual(result.after.layers, [], `标题页上不能出现玩法浮层，实际 ${JSON.stringify(result.after.layers)}`);
  assert.equal(result.after.stale, 1, `迟到的包要记进 staleOpens，实际 ${result.after.stale}`);
  assert.equal(result.after.inGame, false, "应当仍在标题页（不在游戏内）");
  assert.equal(result.after.titleHidden, false, "标题页应当可见");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_TITLE_STALE ok；返回标题后包回来：0 浮层 / staleOpens=1`);
}));

// v3.5.165：3.5.162/163 的「节点已换走」只比 state.currentNode——
// 读档 restoring 回同一节点时 currentNode 当然还是它，上一次占位以为「没换走」照常开层，
// 新一次进入也开一次：实测 d2_dreamweave 上叠出两个 dreamweave-layer。
// 引擎现在每真进一次节点把 state.nodeEnterSeq +1，占位记下进入时的序号，对不上就算已换走。
test(`玩法包没回来时读档到同一节点不能叠出两个浮层（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    const dialog = document.getElementById("dialog-box");
    const snap = () => ({
      node: window.__game.state.currentNode,
      dialogHidden: dialog.classList.contains("hidden"),
      pendingInteraction: window.__game.state.pendingInteraction,
      pending: window.__GAME_LAZY__.pending(),
      layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
      stale: (window.__GAME_LAZY__.staleOpens || []).length,
      seq: window.__game.state.nodeEnterSeq,
    });
    dialog.click();                                // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = snap();
    window.__game.saveToSlot(0);                   // 在玩法节点上存一个档
    window.__game.loadFromSlot(0);                 // 马上读回来——读档到「同一节点」
    await wait(200);
    const afterLoad = snap();
    await wait(1500);                              // 包回来
    const afterPkg = snap();
    return { inGap, afterLoad, afterPkg };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.deepEqual(result.inGap.layers, [], "间隙里不该有浮层");
  assert.equal(result.afterLoad.node, "d2_dreamweave", "读档后应仍在同一节点");
  assert.deepEqual(result.afterPkg.layers, ["dreamweave-layer"],
    `同一节点只该有一个浮层，实际 ${JSON.stringify(result.afterPkg.layers)}`);
  assert.ok(result.afterLoad.seq > result.inGap.seq, "读档回同一节点也要换新序号，占位才知道自己过期了");
  assert.equal(result.afterPkg.stale, 1, `被读档顶替的那次占位要记进 staleOpens，实际 ${result.afterPkg.stale}`);
  assert.equal(result.afterPkg.node, "d2_dreamweave", "包回来后应仍在这个玩法节点上");
  assert.equal(result.afterPkg.pendingInteraction, false, "界面应已交还真实玩法（推进锁要放开）");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_RELOAD_SAME_NODE ok；读档回同一节点只开 1 个 dreamweave-layer，staleOpens=1`);
}));

// v3.5.166：8 秒看护提示只该给「还在等这个节点」的人看。
// 返回标题后 currentNode=null、读档换节点后 currentNode 是别的节点——旧代码 slowTimer 只看 settled，
// 提示照样弹（探针实测：标题页上 inGame=false、node=null 时仍收到「玩法资源正在加载…」）。
test(`玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上（${engineName}）`, () => withApp(async ({ site, page }) => {
  // 永不 fulfill：模拟连接半死；看护压到毫秒级（slow=300ms）便于测试。
  await page.route("**/js/games/perception.js*", () => {});
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 300, giveUp: 5000 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const notes = [];
    const showHint = window.GameKit.host.flashHint;
    window.GameKit.host.flashHint = (text) => {
      notes.push({ text, inGame: !!window.__game.state.inGame, node: window.__game.state.currentNode });
      return showHint(text);
    };
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    const dialog = document.getElementById("dialog-box");

    // ① 进玩法节点（perception 永不回来）→ 立刻返回标题 → 等 slow=300ms 到点
    notes.length = 0;
    dialog.click();
    await wait(100);
    window.__game.backToTitle();
    await wait(600);
    const titleHints = notes.filter((n) => n.text.includes("正在加载"));

    // ② 再来一次：在 d2_evening 存档 → 进玩法节点 → 立刻读档回 d2_evening（换节点）→ 等 300ms 到点
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    window.__game.saveToSlot(0);
    notes.length = 0;
    dialog.click();
    await wait(100);
    window.__game.loadFromSlot(0);
    await wait(600);
    const plainNodeHints = notes.filter((n) => n.text.includes("正在加载"));

    return { titleHints, plainNodeHints, after: { node: window.__game.state.currentNode, inGame: window.__game.state.inGame } };
  });

  assert.deepEqual(result.titleHints, [], `标题页上不该弹玩法加载提示，实际 ${JSON.stringify(result.titleHints)}`);
  assert.deepEqual(result.plainNodeHints, [], `读档换到普通节点后不该再弹旧节点的加载提示，实际 ${JSON.stringify(result.plainNodeHints)}`);
  assert.equal(result.after.node, "d2_evening", `读档后应停在普通节点，实际 ${result.after.node}`);
  assert.equal(result.after.inGame, true, "读档后应在游戏内");
  console.log(`[${engineName}] PENDING_SLOW_HINT_STALE ok；返回标题 / 读档换节点后都不再弹迟到提示`);
}));

// v3.5.167：v3.5.162 把占位期的对话框藏了之后，玩法包慢时屏幕是一片空白（没有对白也没有浮层），
// 直到 8 秒慢提示才有一句话。现在占位超过 300ms 就挂一条「玩法准备中…」，包回来即收。
test(`玩法包慢回来时，加载间隙要有「玩法准备中…」提示条，包回来就收起（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.route("**/js/games/perception.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    const tip = () => document.getElementById("lazy-wait-tip");
    const snap = () => ({
      node: window.__game.state.currentNode,
      tipText: tip()?.textContent || null,
      tipPointerEvents: tip() ? getComputedStyle(tip()).pointerEvents : null,
      role: tip()?.getAttribute("role") || null,
      // 试玩与引擎认互动层的口径：class 或 id 以 -layer 结尾 / .mg-overlay
      layerHits: [...document.querySelectorAll("#game [id$='-layer'], #game [class$='-layer'], #game .mg-overlay")]
        .map((e) => e.id || e.className)
        .filter((n) => !["bg-layer", "char-layer", "clue-layer"].includes(n)).length,   // 常驻背景/立绘/线索层不算互动层
      dialogHidden: document.getElementById("dialog-box").classList.contains("hidden"),
    });
    const before = snap();
    document.getElementById("dialog-box").click();   // → d2_dreamweave（perception 还要 1.2 秒才回来）
    await wait(150);
    const early = snap();                            // 还没到 300ms：不该闪出提示条
    await wait(400);
    const waiting = snap();                          // 过 300ms：提示条应当挂着
    let layer = null;
    for (let i = 0; i < 40; i += 1) {
      await wait(100);
      layer = document.querySelector(".game-layer")?.id || null;
      if (layer) break;
    }
    await wait(100);
    const loaded = snap();
    return { before, early, waiting, loaded, layer, waitTip: window.__GAME_LAZY__.waitTip };
  });

  assert.equal(result.waitTip.delay, 300, `默认提示延迟应为 300ms，实际 ${JSON.stringify(result.waitTip)}`);
  assert.equal(result.waitTip.text, "玩法准备中…", "提示文案应为「玩法准备中…」");
  assert.equal(result.before.tipText, null, "普通对白节点上不该有玩法加载提示条");
  assert.equal(result.early.tipText, null, "加载才 150ms 不该闪出提示条（避免快网用户看到一闪而过）");
  assert.equal(result.waiting.node, "d2_dreamweave", `过 300ms 时应仍在玩法节点上等包，实际 ${result.waiting.node}`);
  assert.equal(result.waiting.tipText, "玩法准备中…", `空白期应显示「玩法准备中…」，实际 ${JSON.stringify(result.waiting.tipText)}`);
  assert.equal(result.waiting.tipPointerEvents, "none", "提示条不能挡住点击");
  assert.equal(result.waiting.role, "status", "提示条应带 role=status，读屏能播报");
  assert.equal(result.waiting.dialogHidden, true, "提示条出现时对话框仍应藏着");
  assert.equal(result.waiting.layerHits, 0, "提示条不能被当成互动层（id/class 不能以 -layer 结尾）");
  assert.equal(result.layer, "dreamweave-layer", `包回来后应正常开出玩法浮层，实际 ${result.layer}`);
  assert.equal(result.loaded.tipText, null, "包回来、浮层开出后提示条必须收起");
  console.log(`[${engineName}] PENDING_WAIT_TIP ok；150ms 无提示 → 300ms 起显示「玩法准备中…」→ 包回来收起并开 dreamweave-layer`);
}));

// v3.5.167：占位一直不 settle（模块挂住）时，玩家返回标题 / 读档换节点后提示条也不能留在屏幕上。
test(`玩法包挂住时返回标题或读档换节点，提示条要跟着收走（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.route("**/js/games/perception.js*", () => {});
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 4000, giveUp: 8000, waitTip: 200 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    const tipText = () => document.getElementById("lazy-wait-tip")?.textContent || null;
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    const dialog = document.getElementById("dialog-box");

    // ① 进玩法节点 → 等提示条挂出来 → 返回标题 → 提示条必须消失，再等也不再冒出来
    dialog.click();
    await wait(450);
    const onGap = tipText();
    window.__game.backToTitle();
    await wait(450);
    const onTitle = tipText();
    await wait(400);
    const onTitleLater = tipText();

    // ② 在 d2_evening 存档 → 进玩法节点 → 提示条挂出 → 读档回 d2_evening：提示条同样要收起
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    window.__game.saveToSlot(0);
    dialog.click();
    await wait(450);
    const onGap2 = tipText();
    window.__game.loadFromSlot(0);
    await wait(450);
    const afterLoad = tipText();
    return { onGap, onTitle, onTitleLater, onGap2, afterLoad, node: window.__game.state.currentNode, inGame: window.__game.state.inGame };
  });

  assert.equal(result.onGap, "玩法准备中…", `加载间隙应能看到提示条，实际 ${JSON.stringify(result.onGap)}`);
  assert.equal(result.onTitle, null, `返回标题后提示条必须收走，实际 ${JSON.stringify(result.onTitle)}`);
  assert.equal(result.onTitleLater, null, "返回标题后再等一会儿也不能再冒出提示条");
  assert.equal(result.onGap2, "玩法准备中…", `第二次进间隙仍应显示提示条，实际 ${JSON.stringify(result.onGap2)}`);
  assert.equal(result.afterLoad, null, `读档换到普通节点后提示条必须收走，实际 ${JSON.stringify(result.afterLoad)}`);
  assert.equal(result.node, "d2_evening");
  assert.equal(result.inGame, true);
  console.log(`[${engineName}] PENDING_WAIT_TIP_STALE ok；挂住的提示条在返回标题 / 读档换节点后都会收走`);
}));

// v3.5.168：结果面板还开着时的退出出口（Esc / 点「跳过这个玩法」/ 停留过久自动收尾）原来一律
// jumpNext(nodeId, undefined) → 节点默认 next，把 finish 匹配到的 matched.next 分支丢掉了。
// 剧本里有 18 处分支覆盖 next（d4_puzzle / d5_perfume / d7_echoloc / d15_flag / proofread 等）。
// 这里借 constellation（d1_night_stars）把「信·起笔→北辰→信·落笔」这条星图的 next 改成与
// 节点默认 next 不同的合法节点，验证三条出口都按本次匹配的分支跳。
test(`结果面板上的退出出口要按本次匹配的分支 next 跳，不能落回默认 next（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    const cs = story.d1_night_stars.constellation;
    const patched = cs.constellations.find((c) => c.tag === "letter_only");
    patched.next = "d2_evening";            // 该节点默认 next 是 d1_night_home
    const defaultNext = story.d1_night_stars.next;

    // 走一遍：newGame → d2_evening（过场对白，保证从游戏内正常进入）→ 进入玩法节点
    // 进入后连「信·起笔 → 北辰 → 信·落笔」三颗星 → 解读星图 → 结果面板出现，返回当前状态
    const runToReading = async () => {
      window.__game.newGame();
      await wait(300);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(100);
      const layer = document.getElementById("constellation-layer");
      for (let i = 0; i < 30 && !layer; i += 1) await wait(100);
      const stars = [...layer.querySelectorAll(".cs-star")];
      const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
      byName("信·起笔").click();
      byName("北辰").click();
      byName("信·落笔").click();
      const confirm = layer.querySelector(".cs-confirm");
      const confirmEnabled = !confirm.disabled;
      confirm.click();
      await wait(150);
      return {
        layer,
        confirmEnabled,
        readingShown: !!layer.querySelector(".cs-reading"),
        readingText: layer.querySelector(".cs-reading-text")?.textContent || "",
        node: window.__game.state.currentNode,
      };
    };

    // ① 结果面板上按 Esc（浮层常驻 tabindex=-1，开局 rAF 会把焦点放上去，Esc 由浮层的 keydown 接住）
    const r1 = await runToReading();
    r1.layer.focus();
    r1.layer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(200);
    const esc = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ② 结果面板上点「继续」
    const r2 = await runToReading();
    r2.layer.querySelector(".cs-reading-close").click();
    await wait(200);
    const cont = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ③ v3.5.172：结算后说明栏（含「跳过这个玩法」）要收走，结果面板上不再出现跳过按钮
    const r3 = await runToReading();
    const skipVisible = !!document.querySelector(".gh-skip") && document.querySelector(".gh-skip").isConnected;
    const helpBarAfterFinish = !!document.querySelector(".game-help-bar");
    r3.layer.querySelector(".cs-reading-close").click();
    await wait(200);
    const afterFinishCont = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ④ 对照：没结算就按 Esc（中途放弃）仍走节点默认 next
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    await window.__game.gotoNode("d1_night_stars");
    for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(100);
    const plainLayer = document.getElementById("constellation-layer");
    plainLayer.focus();
    plainLayer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(200);
    const skipEarly = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    return { defaultNext, patchedNext: patched.next, r1: { confirmEnabled: r1.confirmEnabled, readingShown: r1.readingShown }, esc, r2: { readingShown: r2.readingShown }, cont, skipVisible, helpBarAfterFinish, afterFinishCont, skipEarly };
  });

  assert.equal(result.defaultNext, "d1_night_home", "对照：d1_night_stars 默认 next 应为 d1_night_home");
  assert.equal(result.patchedNext, "d2_evening", "测试里应已把 letter_only 分支的 next 改到 d2_evening");
  assert.equal(result.r1.confirmEnabled, true, "连满 3 颗星后「解读星图」应可点");
  assert.equal(result.r1.readingShown, true, "结算后应出现结果面板");
  assert.equal(result.esc.layers, 0, "Esc 后玩法浮层应已关闭");
  assert.equal(result.esc.node, "d2_evening", `Esc 关结果面板应按本次匹配的分支 next 跳（d2_evening），实际 ${result.esc.node}（默认 next 是 ${result.defaultNext}）`);
  assert.equal(result.cont.node, "d2_evening", `点「继续」应按本次匹配的分支 next 跳（d2_evening），实际 ${result.cont.node}`);
  assert.equal(result.cont.layers, 0, "点「继续」后浮层应已关闭");
  assert.equal(result.skipVisible, false, "v3.5.172：结算后「跳过这个玩法」应从 DOM 上收走，结果面板上不再挂着跳过按钮");
  assert.equal(result.helpBarAfterFinish, false, "v3.5.172：结算后整条玩法说明栏应已收走");
  assert.equal(result.afterFinishCont.node, "d2_evening", `结果面板点「继续」应按本次匹配的分支 next 跳（d2_evening），实际 ${result.afterFinishCont.node}`);
  assert.equal(result.afterFinishCont.layers, 0, "点「继续」后浮层应已关闭");
  assert.equal(result.skipEarly.node, "d1_night_home", `没结算就按 Esc（放弃玩法）仍应走节点默认 next，实际 ${result.skipEarly.node}`);
  assert.equal(result.skipEarly.layers, 0, "中途 Esc 后浮层应已关闭");
  console.log(`[${engineName}] READING_EXIT_NEXT ok；Esc / 继续 都按匹配分支 → d2_evening；结算后说明栏与跳过按钮已收走；未结算 Esc → 默认 ${result.skipEarly.node}`);
}));

// v3.5.169：一个玩法包挂死一次，整个模块不能跟着报废一整局。
// 来历：v3.5.168 线上全量首次跑时 sunan_web 的 nature.js 挂住 >45s，看护链按设计跳过 constellation
// 让玩家继续；但那条 import 既不 resolve 也不 reject，loadPromises 里永远留着它——之后每次再进
// 同模块玩法节点拿到的还是这条永挂 Promise，只能再等一个 45 秒再被跳过。
// 本用例：direct.js 第一条请求永不返回 → 超时跳过；随后进同模块的另一个玩法节点 d4_shiyu_collage，
// 应换 retry=1 号 URL 重新发请求并正常开浮层（不再等第二个 giveUp）。
test(`玩法包挂死超时后，同模块的后续玩法节点要能换 URL 重新加载并照常开层（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const hedgeUrls = [];
  const retryUrls = [];
  // v3.5.170 起：挂住期间看护会在慢提示时刻发一条带 retry 的对冲请求——这里把对冲请求也挂住
  // （模拟两条连接都半死），只放行超时作废后重新载入的那条 retry=1，才能走到 v3.5.169 的作废路径。
  await page.route("**/js/games/direct.js*", (route) => {
    const url = route.request().url();
    if (/[?&]retry=1(&|$)/.test(url)) {
      retryUrls.push(url);
      return route.continue();
    }
    if (/[?&]retry=/.test(url)) {
      hedgeUrls.push(url);
      return; // 对冲请求也永不 fulfill
    }
    hungUrls.push(url);
    return; // 首条请求永不 fulfill：模拟连接半死 / 代理吞包
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 250, giveUp: 1500 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);

    // 第一次：d3_spectrum（direct 模块）挂住 → 250ms 提示 + 对冲（也被挂住）→ 1500ms 跳过到 common_day3_morning
    await window.__game.gotoNode("d3_spectrum");
    await wait(1900);
    const first = {
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      pending: window.__GAME_LAZY__.pending(),
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
    };

    // 第二次：同模块另一个玩法节点 d4_shiyu_collage —— 应立刻换 retry=1 号 URL 重新载入并开层
    await window.__game.gotoNode("d4_shiyu_collage");
    let layerSeen = false;
    for (let i = 0; i < 40; i += 1) {
      if (document.getElementById("collage-layer")) { layerSeen = true; break; }
      await wait(100);
    }
    await wait(200);
    const second = {
      node: window.__game.state.currentNode,
      layerSeen,
      loaded: [...window.__GAME_LAZY__.loaded],
      failures: window.__GAME_LAZY__.failures.length,
      pending: window.__GAME_LAZY__.pending(),
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
    };
    return { first, second };
  });

  assert.equal(hungUrls.length, 1, `首次载入应只发 1 条不带 retry 的请求，实际 ${JSON.stringify(hungUrls)}`);
  assert.equal(hedgeUrls.length, 1, `慢提示时刻应发出 1 条对冲请求（本用例里它也被挂住），实际 ${JSON.stringify(hedgeUrls)}`);
  assert.equal(retryUrls.length >= 1, true, `超时作废后的第二次载入应换 retry=1 的 URL 重新发请求，实际 ${JSON.stringify(retryUrls)}`);
  assert.ok(/[?&]retry=1(&|$)/.test(retryUrls[0]), `作废后重新载入的 retry 序号应从 1 起，实际 ${retryUrls[0]}`);
  assert.equal(result.first.node, "common_day3_morning", `超时后应先落到下一节点，实际 ${result.first.node}`);
  assert.equal(result.first.failures, 1, `第一次超时应只记 1 条失败，实际 ${result.first.failures}`);
  assert.deepEqual(result.first.hungRetries, { direct: 1 }, `超时后应记 direct 作废 1 次，实际 ${JSON.stringify(result.first.hungRetries)}`);
  assert.deepEqual(result.first.hedged, { total: 1, succeeded: 0, byModule: { direct: 1 } }, `对冲发出 1 次但未回来，应记 total=1/succeeded=0，实际 ${JSON.stringify(result.first.hedged)}`);
  assert.equal(result.second.layerSeen, true, "同模块的后续玩法节点应重新加载成功并开出浮层（不应再被永挂 Promise 拖住）");
  assert.equal(result.second.node, "d4_shiyu_collage", `开层后应停在本节点，不应再被超时跳过，实际 ${result.second.node}`);
  assert.equal(result.second.loaded.includes("direct"), true, `direct 模块应已标记为已加载，实际 ${JSON.stringify(result.second.loaded)}`);
  assert.equal(result.second.failures, 1, `第二次载入成功不应再新增失败记录，实际 ${result.second.failures}`);
  assert.deepEqual(result.second.pending, [], `重新加载成功后不应仍有挂起项，实际 ${JSON.stringify(result.second.pending)}`);
  console.log(`[${engineName}] LAZY_HUNG_RECOVER ok；d3_spectrum 挂住（含对冲共 2 条都挂）1500ms 跳过 → d4_shiyu_collage 换 ${retryUrls[0]} 重新加载并开层`);
}));

// v3.5.170：慢到「慢提示」那一拍（默认 8 秒）还没回来，别干等 45 秒再跳过整段玩法——
// 并行再发一条换 URL（retry=N）的对冲请求，哪条先回来算哪条。
// 本用例：direct.js 首条请求永不返回（挂住）；到 slow=300ms 慢提示时应发出带 retry 的对冲请求，
// 路由放行带 retry 的请求（延迟 300ms 回包）→ 浮层应在 1 秒多点内正常开出，节点不被跳过。
test(`玩法包挂住到慢提示时，要并行发换 URL 的对冲请求，先回来就照常开层（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const retryUrls = [];
  await page.route("**/js/games/direct.js*", async (route) => {
    const url = route.request().url();
    if (/[?&]retry=/.test(url)) {
      retryUrls.push(url);
      await new Promise((r) => setTimeout(r, 300));
      return route.continue();
    }
    hungUrls.push(url);
    return; // 首条请求永不 fulfill：模拟连接半死
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 300, giveUp: 5000 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);
    const t0 = Date.now();
    await window.__game.gotoNode("d3_spectrum");
    let layerAt = 0;
    for (let i = 0; i < 60; i += 1) {
      if (document.getElementById("spectrum-layer")) { layerAt = Date.now() - t0; break; }
      await wait(50);
    }
    await wait(800); // 超过 giveUp=5000 的一圈外观察：对冲成功后看护链应已收手，不再记超时
    return {
      layerAt,
      layer: !!document.getElementById("spectrum-layer"),
      node: window.__game.state.currentNode,
      inGame: window.__game.state.inGame,
      failures: window.__GAME_LAZY__.failures.length,
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
      pending: window.__GAME_LAZY__.pending(),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
  });

  assert.equal(hungUrls.length, 1, `首条请求应只发 1 条不带 retry 的，实际 ${JSON.stringify(hungUrls)}`);
  assert.equal(retryUrls.length >= 1, true, `慢提示后应发出带 retry 的对冲请求，实际 ${JSON.stringify(retryUrls)}`);
  assert.ok(/[?&]retry=[0-9]+(&|$)/.test(retryUrls[0]), `对冲请求要带数字 retry 序号换 URL，实际 ${retryUrls[0]}`);
  assert.ok(!/[?&]retry=[12](&|$)/.test(retryUrls[0]), `对冲序号不能与正常重试的 retry=1/2 撞键（同 URL 会并回挂住的旧请求），实际 ${retryUrls[0]}`);
  assert.equal(result.layer, true, "对冲请求先回来后应照常开出玩法浮层（spectrum-layer）");
  assert.ok(result.layerAt > 0 && result.layerAt < 3000, `开层应发生在 3 秒内（对冲 300ms 发 + 300ms 回），实际 ${result.layerAt}ms`);
  assert.equal(result.node, "d3_spectrum", `开层后应停在玩法节点，实际 ${result.node}`);
  assert.equal(result.inGame, true, "应仍在游戏内");
  assert.equal(result.failures, 0, `对冲成功不应记任何超时/失败，实际 ${result.failures}`);
  assert.deepEqual(result.hedged, { total: 1, succeeded: 1, byModule: { direct: 1 } }, `对冲计数应为发出 1 / 成功 1，实际 ${JSON.stringify(result.hedged)}`);
  assert.equal(result.loaded.includes("direct"), true, `direct 模块应标为已加载，实际 ${JSON.stringify(result.loaded)}`);
  assert.deepEqual(result.pending, [], `对冲成功后不应仍有挂起项，实际 ${JSON.stringify(result.pending)}`);
  assert.equal(result.pendingInteraction, false, "开层后占位挂的 pendingInteraction 应已放开");
  assert.equal(result.dialogHidden, true, "真实玩法 createShell 应已接管（隐藏对话框）");
  console.log(`[${engineName}] LAZY_HEDGE ok；${result.layerAt}ms 开层（原请求挂住，对冲 ${retryUrls[0].replace(/^https?:\/\/[^/]+/, "")} 成功），failures 0`);
}));

// v3.5.170 修正（线上首跑暴露）：对冲成功必须兑现「当前这轮 loadModule 的闸门」，不能只喊自己那个占位。
// 线上复现路径：上一节点（如 d2_dreamweave）超时作废时发出的对冲请求在后台迟到地成功，此时玩家已到
// 下一节点（d3_tarot）的占位、正在等新一轮 loadModule（P2）——旧写法只把 loaded 标上并把 loadPromises
// 换成已兑现，却没人通知 P2，占位一直不 settle：界面被收住（对话框 hidden）、浮层不开、节点卡住。
// 本用例：让「旧占位发出的第一条对冲」挂住并保留路由，等新占位 d4_shiyu_collage 就位后再放行它 →
// 新占位应立刻被放行并开出 #collage-layer（不得再等自己的 giveUp）。
test(`过期的对冲请求迟到成功，也要放行当前占位立刻开层（不能卡在上一个占位的旧 Promise 上）（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const freshUrls = [];
  const hedgeUrls = [];
  let firstHedgeResolve = null;
  let firstHedgeHeld = false;
  await page.route("**/js/games/direct.js*", async (route) => {
    const url = route.request().url();
    const m = /[?&]retry=(\d+)/.exec(url);
    if (!m) { hungUrls.push(url); return; }                    // 首次正常请求：永挂
    if (m[1] === "1") { freshUrls.push(url); return; }         // 作废后新一轮的首次请求：也永挂（让新占位一直等 P2）
    if (!firstHedgeHeld) {
      firstHedgeHeld = true;
      hedgeUrls.push(url);
      // 第一条对冲（来自上一节点占位）：先扣住，等新占位就位后由测试放行
      await new Promise((resolve) => { firstHedgeResolve = resolve; });
      return route.continue();
    }
    hedgeUrls.push(url);
    return;                                                    // 之后的其它对冲请求：永挂
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 250, giveUp: 1200 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  // 第一段：进 d3_spectrum → 250ms 慢提示发第一条对冲（被扣住）→ 1200ms 超时作废并跳过到 common_day3_morning
  const first = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);
    await window.__game.gotoNode("d3_spectrum");
    await wait(1800);
    return {
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
    };
  });
  assert.equal(first.node, "common_day3_morning", `第一次超时应先跳到下一节点，实际 ${first.node}`);
  assert.equal(first.failures, 1, `第一次超时应记 1 条失败，实际 ${first.failures}`);
  assert.deepEqual(first.hungRetries, { direct: 1 }, `direct 应记作废 1 次，实际 ${JSON.stringify(first.hungRetries)}`);
  assert.deepEqual(first.hedged, { total: 1, succeeded: 0, byModule: { direct: 1 } }, `第一条对冲已发出未回来，实际 ${JSON.stringify(first.hedged)}`);
  assert.equal(first.loaded.includes("direct"), false, "此时 direct 还没加载成功");

  // 第二段：进同模块的 d4_shiyu_collage → 新占位等新一轮 loadModule（retry=1 也挂住）→ 300ms 后再发一条对冲（也挂住）
  const second = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.gotoNode("d4_shiyu_collage");
    await wait(700); // 覆盖 slow=250 的第二次对冲发出
    return {
      node: window.__game.state.currentNode,
      layerBefore: !!document.getElementById("collage-layer"),
      pending: window.__GAME_LAZY__.pending(),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
    };
  });
  assert.equal(second.node, "d4_shiyu_collage", "新占位进入后应停在 d4_shiyu_collage 等待");
  assert.equal(second.layerBefore, false, "两条请求都挂住时此刻还不该有浮层");
  assert.deepEqual(second.pending, ["direct"], `新占位应在等 direct（新一轮 P2），实际 ${JSON.stringify(second.pending)}`);
  assert.equal(second.dialogHidden, true, "占位期对话框应被收住");
  assert.equal(second.hedged.total, 2, `应已发出 2 条对冲（旧占位 1 + 新占位 1），实际 ${JSON.stringify(second.hedged)}`);
  assert.equal(firstHedgeHeld, true, "第一条对冲请求应被路由扣住，等待放行");

  // 放行那条「过期对冲」：它是上一节点占位发出的，但模块此刻真正加载成功，必须放行当前占位
  firstHedgeResolve();
  const third = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let layerAt = 0;
    const t0 = Date.now();
    for (let i = 0; i < 40; i += 1) {
      if (document.getElementById("collage-layer")) { layerAt = Date.now() - t0; break; }
      await wait(50);
    }
    await wait(900); // 超过 giveUp=1200 的观察窗：放行后看护应已收手，不再记超时/跳过
    return {
      layerAt,
      layer: !!document.getElementById("collage-layer"),
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
      pending: window.__GAME_LAZY__.pending(),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
  });
  assert.equal(third.layer, true, "过期对冲迟到成功后，当前占位应被放行并开出 #collage-layer（不能一直等 P2 挂到自己的 giveUp）");
  assert.ok(third.layerAt > 0 && third.layerAt < 1500, `放行后开层应在 1.5 秒内发生，实际 ${third.layerAt}ms`);
  assert.equal(third.node, "d4_shiyu_collage", `开层后应停在 d4_shiyu_collage，实际 ${third.node}`);
  assert.equal(third.failures, 1, `应仍只有第一次超时那 1 条失败，实际 ${third.failures}`);
  assert.deepEqual(third.hedged, { total: 2, succeeded: 1, byModule: { direct: 2 } }, `对冲计数应为发出 2 / 成功 1，实际 ${JSON.stringify(third.hedged)}`);
  assert.equal(third.loaded.includes("direct"), true, `direct 应已标为已加载，实际 ${JSON.stringify(third.loaded)}`);
  assert.deepEqual(third.pending, [], `放行后不应仍有挂起项，实际 ${JSON.stringify(third.pending)}`);
  assert.equal(third.pendingInteraction, false, "开层后占位挂的 pendingInteraction 应已放开");
  console.log(`[${engineName}] LAZY_STALE_HEDGE_GATE ok；旧对冲迟到成功 → 当前占位 ${third.layerAt}ms 内开层，failures 仍 1`);
}));

// v3.5.172：玩法 finish() 之后结果面板出现，但说明栏（含「跳过这个玩法」）原样挂在 DOM 上，
// 60 秒停留提醒与 180 秒自动跳过计时器也没停——读结果时会被提示去跳过，3 分钟后更会被
// 「已自动跳过这个玩法」直接关掉结果面板跳走。现 finish() 立即停掉 nudge / autoSkip / 快通计时器、
// 收走说明栏，并把焦点移到「继续」。这里用 __GAME_KIT_TIMEOUTS__ 把 60s/180s 缩到 250ms/700ms：
// ① 未结算时计时器仍照常生效（先 nudge，再 autoSkip 到默认 next）；
// ② 结算后等过两个计时器，结果面板仍在、节点没动、说明栏与跳过按钮不在；
// ③ 点「继续」仍按本次匹配的分支 next 跳。
test(`玩法结算后要收走说明栏与跳过按钮，并停掉停留提醒和自动跳过计时器（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.addInitScript(() => { window.__GAME_KIT_TIMEOUTS__ = { nudge: 250, autoSkip: 700 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only").next = "d2_evening";
    const defaultNext = story.d1_night_stars.next;

    const enterStars = async () => {
      window.__game.newGame();
      await wait(250);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
      await wait(80);   // 等壳的入场 rAF 焦点落定，贴近真人操作节奏
      return document.getElementById("constellation-layer");
    };

    // ① 没结算：nudge 先亮，autoSkip 按时兜底退出，走默认 next
    const layer1 = await enterStars();
    const skipDuring = !!document.querySelector(".gh-skip");
    await wait(380);
    const nudged = !!document.querySelector(".game-help-bar.gh-nudge");
    let autoSkippedAt = 0;
    const t0 = Date.now();
    for (let i = 0; i < 60; i += 1) {
      if (window.__game.state.currentNode !== "d1_night_stars") { autoSkippedAt = Date.now() - t0 + 380; break; }
      await wait(50);
    }
    await wait(120);
    const auto = { nudged, autoSkippedAt, node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length, layerGone: !layer1.isConnected };

    // ② 结算：连「信·起笔 → 北辰 → 信·落笔」→ 解读星图；结果面板出现等过 250ms / 700ms 仍应留着
    const layer2 = await enterStars();
    const stars = [...layer2.querySelectorAll(".cs-star")];
    const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
    byName("信·起笔").click();
    byName("北辰").click();
    byName("信·落笔").click();
    layer2.querySelector(".cs-confirm").click();
    await wait(150);
    const readingEl = layer2.querySelector(".cs-reading");
    const readingTitle = readingEl?.querySelector(".cs-reading-title");
    const readingText = readingEl?.querySelector(".cs-reading-text");
    const readingClose = readingEl?.querySelector(".cs-reading-close");
    const justFinished = {
      reading: !!layer2.querySelector(".cs-reading"),
      helpBar: !!document.querySelector(".game-help-bar"),
      skip: !!document.querySelector(".gh-skip"),
      focusClose: !!document.activeElement && document.activeElement.classList.contains("cs-reading-close"),
      node: window.__game.state.currentNode,
      // v3.5.175：结果面板的无障碍语义（role=group + 标题/正文 id 关联 + 「继续」aria-describedby）
      a11y: {
        layerRole: layer2.getAttribute("role"),
        role: readingEl?.getAttribute("role") || "",
        labelledby: readingEl?.getAttribute("aria-labelledby") || "",
        describedby: readingEl?.getAttribute("aria-describedby") || "",
        titleId: readingTitle?.id || "",
        textId: readingText?.id || "",
        titleText: readingTitle?.textContent || "",
        textText: readingText?.textContent || "",
        closeDescribedby: readingClose?.getAttribute("aria-describedby") || "",
        idCount: readingEl ? readingEl.querySelectorAll("[id]").length : 0,
      },
    };
    await wait(1300);   // 远超 nudge=250 与 autoSkip=700
    const afterWait = {
      layerConnected: layer2.isConnected,
      reading: !!layer2.querySelector(".cs-reading"),
      helpBar: !!document.querySelector(".game-help-bar"),
      skip: !!document.querySelector(".gh-skip"),
      nudged: !!document.querySelector(".gh-nudge"),
      layers: document.querySelectorAll(".game-layer").length,
      node: window.__game.state.currentNode,
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
    layer2.querySelector(".cs-reading-close").click();
    await wait(250);
    const afterContinue = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };
    return { defaultNext, skipDuring, auto, justFinished, afterWait, afterContinue };
  });

  assert.equal(result.defaultNext, "d1_night_home", "对照：d1_night_stars 默认 next 应为 d1_night_home");
  assert.equal(result.skipDuring, true, "未结算时「跳过这个玩法」应仍在（计时器与说明栏只在结算后才收）");
  assert.equal(result.auto.nudged, true, "未结算时 60s 停留提醒（缩为 250ms）应照常亮起 gh-nudge");
  // 计时从 createShell 起算（300ms 轮询发现层 + 等 80ms rAF + 380ms 观察），从记时点算约 700ms − 这两段提前量
  assert.ok(result.auto.autoSkippedAt >= 450 && result.auto.autoSkippedAt < 1200, `未结算时自动跳过应在 700ms 档触发（记时点起算 450–1200ms），实际 ${result.auto.autoSkippedAt}ms`);
  assert.equal(result.auto.node, "d1_night_home", `未结算自动跳过应走默认 next（d1_night_home），实际 ${result.auto.node}`);
  assert.equal(result.auto.layers, 0, "未结算自动跳过应关掉玩法浮层");
  assert.equal(result.auto.layerGone, true, "未结算自动跳过后层应脱离 DOM");
  assert.equal(result.justFinished.reading, true, "结算后结果面板应出现");
  assert.equal(result.justFinished.helpBar, false, "结算后说明栏应立即收走");
  assert.equal(result.justFinished.skip, false, "结算后「跳过这个玩法」应立即收走");
  assert.equal(result.justFinished.focusClose, true, "结算后焦点应落在结果面板的「继续」按钮上");
  // v3.5.175：结果面板的读屏语义——外层玩法层仍是 dialog，结果面板本身用 role=group 不嵌套 dialog；
  // 标题/正文各带唯一 id，面板与「继续」按钮同时引用，焦点落上按钮时能把本次结算文案念出来。
  const a11y = result.justFinished.a11y;
  assert.equal(a11y.layerRole, "dialog", "外层玩法层应仍是 role=dialog");
  assert.equal(a11y.role, "group", "结果面板应为 role=group（不在 dialog 里再嵌套 dialog）");
  assert.ok(a11y.titleId && a11y.textId && a11y.titleId !== a11y.textId, `结果面板标题/正文要各有唯一 id，实际 ${JSON.stringify(a11y)}`);
  assert.equal(a11y.labelledby, a11y.titleId, "面板 aria-labelledby 要指向标题 id");
  assert.equal(a11y.describedby, a11y.textId, "面板 aria-describedby 要指向正文 id");
  assert.equal(a11y.closeDescribedby, `${a11y.titleId} ${a11y.textId}`, "「继续」按钮的 aria-describedby 要同时指向标题与正文 id");
  assert.ok(a11y.titleText.includes("只有信"), `标题应是本次结算出的「——只有信的形状」，实际「${a11y.titleText}」`);
  assert.ok(a11y.textText.includes("三颗星连成信") && a11y.textText.length > 10, `正文应是本次结算出的说明，实际「${a11y.textText}」`);
  assert.equal(a11y.idCount, 2, "结果面板内只应给标题与正文各挂一个 id");
  assert.equal(result.afterWait.layerConnected, true, "结果面板等过 60s/180s 计时器档后仍应留在页面上");
  assert.equal(result.afterWait.reading, true, "结果面板内容应仍可见");
  assert.equal(result.afterWait.helpBar, false, "等待期间说明栏不应回来");
  assert.equal(result.afterWait.skip, false, "等待期间跳过按钮不应回来");
  assert.equal(result.afterWait.nudged, false, "结算后不应再挂 60s 停留提醒 gh-nudge");
  assert.equal(result.afterWait.layers, 1, "结算后等过计时器档仍应只有结果那一个浮层（没被自动跳过关掉）");
  assert.equal(result.afterWait.node, "d1_night_stars", `结算后不应被自动跳过带离节点，实际 ${result.afterWait.node}`);
  assert.equal(result.afterContinue.node, "d2_evening", `点「继续」仍应按匹配分支跳（d2_evening），实际 ${result.afterContinue.node}`);
  assert.equal(result.afterContinue.layers, 0, "点「继续」后浮层应关闭");
  console.log(`[${engineName}] SETTLED_CLEANUP ok；未结算 ${result.auto.autoSkippedAt}ms 自动跳过 → ${result.auto.node}；结算后等 1.3s 结果面板仍在、无说明栏/跳过、焦点在继续（读屏 group+labelledby/describedby 已关联） → ${result.afterContinue.node}`);
}));

// v3.5.177：玩法浮层退出后焦点不能落回 body。结果面板点「继续」/未结算点「跳过这个玩法」时，
// 原焦点按钮随 cleanup 被移除，activeElement 变 body：读屏听不到下一节点正文，键盘焦点也丢了。
// 现 exitNode 跳完新节点后经宿主 focusNodeContent 补位：对白节点立即落到 #dialog-text（aria-live
// 随打字机朗读，空格照旧推进），选项节点等 showChoices 自己的 rAF 落到首个选项、不被抢走。
test(`玩法退出后焦点要交还给新节点（对白落 #dialog-text、选项落首个选项）（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const toDialog = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only").next = "d1_night_home";
    window.__game.newGame();
    await wait(250);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    await window.__game.gotoNode("d1_night_stars");
    for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
    await wait(80);
    const layer = document.getElementById("constellation-layer");
    const stars = [...layer.querySelectorAll(".cs-star")];
    const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
    byName("信·起笔").click();
    byName("北辰").click();
    byName("信·落笔").click();
    layer.querySelector(".cs-confirm").click();
    await wait(120);
    layer.querySelector(".cs-reading-close").click();
    await wait(220);
    const active = document.activeElement;
    return {
      node: window.__game.state.currentNode,
      focusId: active?.id || "",
      focusTag: active?.tagName || "",
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
      layers: document.querySelectorAll(".game-layer").length,
    };
  });

  // 焦点落在 #dialog-text 上时，等打字机播完按空格应照旧推进（不能被当输入控件拦截）
  await page.evaluate(async () => {
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 100));
  });
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__game.state.currentNode === "common_day2_morning", null, { timeout: 4000 }).catch(() => {});
  const afterSpace = await page.evaluate(() => ({
    node: window.__game.state.currentNode,
    focusId: document.activeElement?.id || "",
  }));

  const rest = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    const story = window.__SAKURA_STORY__;
    const letterBranch = story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only");
    const enterStars = async () => {
      window.__game.newGame();
      await wait(250);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
      await wait(80);
      return document.getElementById("constellation-layer");
    };
    const settle = async (nextOverride) => {
      letterBranch.next = nextOverride;
      const layer = await enterStars();
      const stars = [...layer.querySelectorAll(".cs-star")];
      const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
      byName("信·起笔").click();
      byName("北辰").click();
      byName("信·落笔").click();
      layer.querySelector(".cs-confirm").click();
      await wait(120);
      layer.querySelector(".cs-reading-close").click();
      await wait(260);
    };

    await settle("day2_choice");
    const activeChoice = document.activeElement;
    const toChoice = {
      node: window.__game.state.currentNode,
      focusClass: typeof activeChoice?.className === "string" ? activeChoice.className : "",
      focusTag: activeChoice?.tagName || "",
      inChoices: !!(activeChoice && document.getElementById("choices").contains(activeChoice)),
      choicesHidden: document.getElementById("choices").classList.contains("hidden"),
      dialogHidden: document.getElementById("dialog-box").classList.contains("hidden"),
    };

    letterBranch.next = "d1_night_home";
    await enterStars();
    document.querySelector(".gh-skip").click();
    await wait(240);
    const activeSkip = document.activeElement;
    const afterSkip = {
      node: window.__game.state.currentNode,
      focusId: activeSkip?.id || "",
      layers: document.querySelectorAll(".game-layer").length,
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
    };
    return { toChoice, afterSkip };
  });

  assert.equal(toDialog.node, "d1_night_home", `点「继续」应跳到匹配分支 next，实际 ${toDialog.node}`);
  assert.equal(toDialog.focusId, "dialog-text", `结果面板「继续」跳回对白节点后焦点应落在 #dialog-text（不能落回 body），实际 <${toDialog.focusTag} id="${toDialog.focusId}">`);
  assert.equal(toDialog.dialogVisible, true, "对白节点应显示对话框");
  assert.equal(toDialog.layers, 0, "点「继续」后玩法浮层应关闭");
  assert.equal(afterSpace.node, "common_day2_morning", `焦点在 #dialog-text 时按空格应照旧推进到下一节点，实际 ${afterSpace.node}`);
  assert.equal(afterSpace.focusId, "dialog-text", `继续推进后焦点应仍停在 #dialog-text（焦点在玩家手里），实际 "${afterSpace.focusId}"`);
  assert.equal(rest.toChoice.node, "day2_choice", `应跳到选项节点 day2_choice，实际 ${rest.toChoice.node}`);
  assert.equal(rest.toChoice.dialogHidden, true, "选项节点应隐藏对话框");
  assert.equal(rest.toChoice.choicesHidden, false, "选项节点应显示选项区");
  assert.equal(rest.toChoice.inChoices, true, `选项节点的焦点应落在选项区内，实际 <${rest.toChoice.focusTag} class="${rest.toChoice.focusClass}">`);
  assert.ok(rest.toChoice.focusClass.includes("choice-btn"), `选项节点的焦点应落在首个选项按钮上（不被对白兜底抢走），实际 class="${rest.toChoice.focusClass}"`);
  assert.equal(rest.afterSkip.node, "d1_night_home", `未结算跳过应走默认 next（d1_night_home），实际 ${rest.afterSkip.node}`);
  assert.equal(rest.afterSkip.focusId, "dialog-text", `「跳过这个玩法」跳回对白节点后焦点也应落在 #dialog-text，实际 "${rest.afterSkip.focusId}"`);
  assert.equal(rest.afterSkip.layers, 0, "跳过后玩法浮层应关闭");
  assert.equal(rest.afterSkip.dialogVisible, true, "跳过后对白节点应显示对话框");
  console.log(`[${engineName}] FOCUS_RESTORE ok；继续→#dialog-text 空格推进 ${afterSpace.node}；继续→选项落 ${rest.toChoice.focusClass}；跳过→#dialog-text ${rest.afterSkip.node}`);
}));

test(`同一 kind 的玩法浮层还挂着时，重复 createShell 要先收掉旧层再建新层（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameKit && !!window.__game && !!window.GameLifecycle, null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__game.newGame();
    await wait(250);
    const nodeId = window.__game.state.currentNode || "d1_night_home";
    const opts = (helpText) => ({
      kind: "dupeprobe", nodeId,
      help: { how: helpText, goal: "验证重复 createShell 去重" },
    });

    const first = window.GameKit.createShell(opts("旧层说明"));
    first.layer.innerHTML = '<button id="dupe-old-btn">旧</button>';
    const before = {
      layers: document.querySelectorAll(".game-layer").length,
      ids: [...document.querySelectorAll(".game-layer")].map((l) => l.id),
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
    };

    const second = window.GameKit.createShell(opts("新层说明"));
    second.layer.innerHTML = '<button id="dupe-new-btn">新</button>';
    await wait(80);
    const after = {
      layers: document.querySelectorAll(".game-layer").length,
      ids: [...document.querySelectorAll(".game-layer")].map((l) => l.id),
      oldConnected: first.layer.isConnected,
      newConnected: second.layer.isConnected,
      oldBtn: !!document.getElementById("dupe-old-btn"),
      newBtn: !!document.getElementById("dupe-new-btn"),
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
      helpText: document.querySelector(".game-help-bar")?.textContent || "",
    };

    // 旧层被收掉后，它迟到的 finish() / cleanup() 必须全部无效（不能顶掉新层或跳节点）
    const nodeBefore = window.__game.state.currentNode;
    first.finish({ text: "旧层迟到的结算", next: "d2_evening" });
    first.cleanup();
    await wait(60);
    const staleCalls = {
      nodeSame: window.__game.state.currentNode === nodeBefore,
      layerId: document.getElementById("dupeprobe-layer")?.id || "",
      newStillConnected: second.layer.isConnected,
      active: window.GameLifecycle.activeCount(),
    };

    second.cleanup();
    await wait(40);
    const cleaned = {
      layers: document.querySelectorAll(".game-layer").length,
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
    };
    return { before, after, staleCalls, cleaned };
  });

  assert.equal(r.before.layers, 1, `首个 createShell 后应有 1 层，实际 ${r.before.layers}`);
  assert.deepEqual(r.before.ids, ["dupeprobe-layer"], `首层 id 应为 dupeprobe-layer，实际 [${r.before.ids.join(",")}]`);
  assert.equal(r.before.help, 1, `首层应带 1 个说明栏，实际 ${r.before.help}`);
  assert.equal(r.after.layers, 1, `重复 createShell 后只能留一层，实际 ${r.after.layers} 层 [${r.after.ids.join(",")}]`);
  assert.deepEqual(r.after.ids, ["dupeprobe-layer"], `重复 createShell 后只应剩 dupeprobe-layer，实际 [${r.after.ids.join(",")}]`);
  assert.equal(r.after.oldConnected, false, "旧层要被收掉（不能还挂在 DOM 上）");
  assert.equal(r.after.newConnected, true, "新层要保留");
  assert.equal(r.after.oldBtn, false, "旧层内容应随旧层移除");
  assert.equal(r.after.newBtn, true, "新层内容应存在");
  assert.equal(r.after.active, 1, `生命周期只应剩新层 1 个，实际 ${r.after.active}`);
  assert.equal(r.after.help, 1, `旧层说明栏要随旧层收走，只留新层 1 个，实际 ${r.after.help}`);
  assert.ok(r.after.helpText.includes("新层说明"), `留下的说明栏应属于新层，实际 "${r.after.helpText.slice(0, 40)}"`);
  assert.equal(r.staleCalls.nodeSame, true, "旧层迟到的 finish() 不应再跳节点");
  assert.equal(r.staleCalls.newStillConnected, true, "旧层迟到的 cleanup() 不应误删新层");
  assert.equal(r.staleCalls.active, 1, `旧层迟到的 cleanup() 不应注销新层生命周期，实际 ${r.staleCalls.active}`);
  assert.equal(r.cleaned.layers, 0, `新层 cleanup 后不应留浮层，实际 ${r.cleaned.layers}`);
  assert.equal(r.cleaned.active, 0, `新层 cleanup 后生命周期应清空，实际 ${r.cleaned.active}`);
  assert.equal(r.cleaned.help, 0, `新层 cleanup 后说明栏应收走，实际 ${r.cleaned.help}`);
  console.log(`[${engineName}] DUPLICATE_SHELL ok；重复 createShell → 只剩 1 层 ${r.after.ids[0]}，旧层已清理，active=${r.after.active}，help=${r.after.help}`);
}));
