// v3.5.40：409 自动 302 → fallback 验证；顺带回归主站硬断 302。
// 本地 Node 静态服务器模拟主站 409 / 连接销毁；fallback 使用真实 GitHub Pages。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const OUT = "/home/user/gayme-v3470/qa-results/sw-409-auto-3.5.40-20261207";
const CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
const FALLBACK = "https://pixian5.github.io/gayme/fallback/";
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

const INDEX = (await readFile(join(ROOT, "index.html"), "utf8"))
  .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/pixian5\/gayme@[^/]+\//g, "")
  .replace(/\s+integrity="[^"]*"/g, "")
  .replace(/\s+crossorigin(?:="[^"]*")?/g, "");

const PLATFORM_BODY = JSON.stringify({
  error: {
    code: "machine_cooldown",
    message: "machine is cooling down until 2026-12-07T05:30:00Z",
    retryAfterSeconds: 7200,
  },
});

let phase = "ok";
await mkdir(OUT, { recursive: true });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const navigation = (req.headers.accept || "").includes("text/html") && !url.pathname.startsWith("/api/");

  if (navigation && phase === "cooldown") {
    res.writeHead(409, {
      "content-type": "application/json; charset=utf-8",
      "retry-after": "7200",
      "cache-control": "no-store",
    });
    res.end(PLATFORM_BODY);
    return;
  }

  if (navigation && phase === "down") {
    req.socket.destroy();
    return;
  }

  try {
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const body = pathname === "/index.html"
      ? INDEX
      : await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, {
      "content-type": MIME[extname(pathname)] || "application/octet-stream",
      "cache-control": "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const result = {
  base,
  fallback: FALLBACK,
  version: "3.5.40",
  online: {},
  cooldown409: {},
  fallbackAfter409: {},
  hardDown: {},
  fallbackAfterHardDown: {},
  pageErrors: [],
  consoleErrors: [],
  failedRequests: [],
};

let navResponses = [];
const cdpSessions = [];
async function bindDiagnostics(page) {
  const cdp = await page.context().newCDPSession(page);
  cdpSessions.push(cdp);
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived", (event) => {
    const status = event.response.status;
    const isNav = event.type === "Document";
    const isRedirect = status >= 300 && status < 400;
    if (!isNav && !isRedirect) return;
    if (!isNav && !event.response.url.startsWith(base) && !event.response.url.startsWith(FALLBACK)) return;
    navResponses.push({
      url: event.response.url,
      status,
      fromServiceWorker: !!event.response.fromServiceWorker,
      location: event.response.headers.location || event.response.headers.Location || null,
      resourceType: event.type,
    });
  });
  // SW 生成的 302 在 CDP 里可能只出现在 redirectResponse，不在 Document response 里。
  cdp.on("Network.requestWillBeSent", (event) => {
    if (event.type !== "Document" || !event.redirectResponse) return;
    const redir = event.redirectResponse;
    navResponses.push({
      url: redir.url,
      status: redir.status,
      fromServiceWorker: !!redir.fromServiceWorker,
      location: redir.headers.location || redir.headers.Location || null,
      resourceType: "redirectResponse",
      nextUrl: event.request.url,
    });
  });
  page.on("pageerror", (err) => result.pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") result.consoleErrors.push(msg.text());
  });
  page.on("requestfailed", (req) => {
    result.failedRequests.push({ url: req.url(), error: req.failure()?.errorText || "unknown" });
  });
}

const bodyText = (page) => page.locator("body").innerText().then((text) => text.replace(/\n+/g, " | ").trim());

async function assertFallbackPlayable(page, label, screenshot) {
  await page.waitForFunction(
    () => document.body && /Sakura Letters|开始新游戏/.test(document.body.innerText),
    { timeout: 30000 },
  );
  const title = await page.title();
  const versionText = (await bodyText(page)).match(/v\d+\.\d+\.\d+\s*·\s*Demo/)?.[0] || "";

  const start = page.getByText("开始新游戏", { exact: false }).first();
  const box = await start.boundingBox();
  if (box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    await start.click({ force: true });
  }
  await page.waitForTimeout(600);

  if (!(await bodyText(page)).includes("四月")) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
  }
  if (!(await bodyText(page)).includes("四月") && box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }

  const tutorial = page.locator("button.tutorial-ok").first();
  await tutorial.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  if (await tutorial.count()) {
    await tutorial.click({ force: true });
    await tutorial.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  await page.waitForFunction(
    () => document.body && document.body.innerText.includes("四月"),
    { timeout: 20000 },
  );
  const firstLine = (await bodyText(page)).slice(0, 360);

  let advanced = false;
  for (let i = 0; i < 10; i += 1) {
    if ((await bodyText(page)).includes("我，沈屿")) {
      advanced = true;
      break;
    }
    await page.mouse.click(195, 620);
    await page.waitForTimeout(250);
    if ((await bodyText(page)).includes("我，沈屿")) {
      advanced = true;
      break;
    }
    await page.keyboard.press("Space");
    await page.waitForTimeout(250);
  }
  if (!advanced) {
    await page.screenshot({ path: `${OUT}/${label}-advance-timeout.png`, fullPage: true }).catch(() => {});
    throw new Error(`${label} 对白未推进: url=${page.url()} body=${(await bodyText(page)).slice(0, 300)}`);
  }

  const secondLine = (await bodyText(page)).slice(0, 420);
  await page.screenshot({ path: screenshot, fullPage: true });
  return {
    label,
    url: page.url(),
    title,
    versionText,
    started: firstLine.includes("四月"),
    advanced: secondLine.includes("我，沈屿"),
    firstLine,
    secondLine,
    screenshot,
  };
}

function navSummary(prefix) {
  return [...navResponses].filter((item) => item.url.startsWith(prefix) || item.nextUrl?.startsWith(prefix));
}

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "allow",
  });
  const page = await context.newPage();
  await bindDiagnostics(page);

  // 1) 在线安装 SW。
  phase = "ok";
  navResponses = [];
  const onlineResp = await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  let controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  if (!controlled) {
    await page.reload({ waitUntil: "networkidle", timeout: 30000 });
    controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  }
  result.online = {
    status: onlineResp?.status() ?? null,
    title: await page.title(),
    version: await page.locator('meta[name="gayme-version"]').getAttribute("content"),
    controlled,
  };
  await page.screenshot({ path: `${OUT}/online.png`, fullPage: true });
  if (!controlled) throw new Error("SW 未接管，无法继续 409 测试");

  // 2) v3.5.40 409：应自动 302 到 fallback，不再停在 503 冷却页。
  phase = "cooldown";
  navResponses = [];
  const cooldownResp = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 });
  try {
    await page.waitForFunction(
      () => document.body && document.body.innerText.includes("开始新游戏"),
      { timeout: 30000 },
    );
  } catch (err) {
    const debug = {
      url: page.url(),
      title: await page.title().catch(() => ""),
      status: cooldownResp?.status() ?? null,
      body: await bodyText(page).catch((e) => `body-error: ${e}`),
      navResponses: [...navResponses],
    };
    console.error("409 自动跳 fallback 失败调试:", JSON.stringify(debug, null, 2));
    await page.screenshot({ path: `${OUT}/409-debug.png`, fullPage: true }).catch(() => {});
    throw err;
  }
  const cooldownTitle = await page.title();
  const cooldown302 = navResponses.find((item) => item.status === 302);
  result.cooldown409 = {
    finalUrl: page.url(),
    finalStatus: cooldownResp?.status() ?? null,
    title: cooldownTitle,
    autoRedirectedToFallback: page.url().startsWith(FALLBACK),
    redirect302: !!cooldown302,
    redirectFromServiceWorker: cooldown302?.fromServiceWorker ?? false,
    redirectLocation: cooldown302?.location ?? null,
    navResponses: [...navResponses],
  };
  await page.screenshot({ path: `${OUT}/409-auto-fallback.png`, fullPage: true });
  result.fallbackAfter409 = await assertFallbackPlayable(page, "fallback-after-409", `${OUT}/409-auto-fallback-play.png`);

  // 3) 回归主站硬断：仍应 302 到 fallback，链长 2、无循环。
  phase = "down";
  navResponses = [];
  const hardResp = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 }).catch((err) => {
    result.hardDown.gotoError = String(err);
    return null;
  });
  await page.waitForTimeout(700);
  const hard302 = navResponses.find((item) => item.status === 302);
  result.hardDown = {
    finalUrl: page.url(),
    finalStatus: hardResp?.status() ?? null,
    title: await page.title(),
    redirect302: !!hard302,
    redirectFromServiceWorker: hard302?.fromServiceWorker ?? false,
    redirectLocation: hard302?.location ?? null,
    redirectCount: navResponses.filter((item) => item.status >= 300 && item.status < 400).length,
    finalIsFallback: page.url().startsWith(FALLBACK),
    navResponses: [...navResponses],
  };
  await page.screenshot({ path: `${OUT}/harddown-302.png`, fullPage: true });
  result.fallbackAfterHardDown = await assertFallbackPlayable(page, "fallback-after-harddown", `${OUT}/harddown-fallback-play.png`);

  await context.close();
  await writeFile(`${OUT}/result.json`, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(result, null, 2));
} finally {
  phase = "ok";
  for (const cdp of cdpSessions) {
    try { await cdp.detach(); } catch { /* ignore */ }
  }
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
