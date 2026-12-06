// SW 409 / 主站硬断 302 验证（本地主站 + 线上 fallback）
// 目标：
// 1) 409 时 SW 是否自动跳 fallback；当前实现预期为 503 冷却页 + 手动“打开备用页”。
// 2) 主站硬断时 SW 是否 302 跳 fallback，且只跳一次、不循环。
// 3) fallback 页面能否真正开局并推进对白。
//
// 只启动本地静态服务器，不修改项目文件；线上 fallback 使用真实 GitHub Pages。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const OUT = "/home/user/gayme-v3470/qa-results/sw-302-409-20261207";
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

// 本地测试站去掉 jsDelivr 前缀、SRI 与 crossorigin，避免本地服务器无法提供 CDN 版本。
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

  // 409：平台冷却 JSON，带 Retry-After。
  if (navigation && phase === "cooldown") {
    res.writeHead(409, {
      "content-type": "application/json; charset=utf-8",
      "retry-after": "7200",
      "cache-control": "no-store",
    });
    res.end(PLATFORM_BODY);
    return;
  }

  // 主站硬断：销毁导航连接，让 SW 的 fetch 进入 catch。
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
  online: {},
  cooldown409: {},
  fallbackAfter409: {},
  hardDown: {},
  fallbackAfterHardDown: {},
  pageErrors: [],
  consoleErrors: [],
  badResponses: [],
  failedRequests: [],
};

// 记录导航响应链（含 SW 响应与重定向）。CDP 的 Document 类型能看到 302 中间响应。
let navResponses = [];
const cdpSessions = [];
async function bindDiagnostics(page) {
  const cdp = await page.context().newCDPSession(page);
  cdpSessions.push(cdp);
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived", (event) => {
    const status = event.response.status;
    // 导航 Document 必记；SW 生成的 302 有时被 CDP 归到 Fetch/Other，
    // 这里把同源/兜底页的 3xx 一并记下，避免漏掉真正的重定向证据。
    const isNav = event.type === "Document";
    const isRedirect = status >= 300 && status < 400;
    if (!isNav && !isRedirect) return;
    const url = event.response.url;
    if (!isNav && !url.startsWith(base) && !url.startsWith(FALLBACK)) return;
    navResponses.push({
      url,
      status,
      fromServiceWorker: !!event.response.fromServiceWorker,
      location: event.response.headers.location || event.response.headers.Location || null,
      mimeType: event.response.mimeType || "",
      resourceType: event.type,
    });
  });
  cdp.on("Network.requestWillBeSent", (event) => {
    // 重定向链：requestWillBeSent.redirectResponse 是上一跳的真实响应。
    if (event.type !== "Document" || !event.redirectResponse) return;
    const redir = event.redirectResponse;
    navResponses.push({
      url: redir.url,
      status: redir.status,
      fromServiceWorker: !!redir.fromServiceWorker,
      location: redir.headers.location || redir.headers.Location || null,
      mimeType: redir.mimeType || "",
      resourceType: "redirectResponse",
      nextUrl: event.request.url,
    });
  });
  page.on("pageerror", (err) => result.pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") result.consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      result.badResponses.push({
        url: res.url(),
        status: res.status(),
        fromServiceWorker: res.fromServiceWorker(),
      });
    }
  });
  page.on("requestfailed", (req) => {
    result.failedRequests.push({
      url: req.url(),
      error: req.failure()?.errorText || "unknown",
    });
  });
}

function bodyText(page) {
  return page.locator("body").innerText().then((text) => text.replace(/\n+/g, " | ").trim());
}

// 从标题页开局，推进到第二句；用坐标点击避免只触发 focus。
async function assertPlayable(page, label, screenshot) {
  try {
    await page.waitForFunction(
      () => document.body && /Sakura Letters|开始新游戏/.test(document.body.innerText),
      { timeout: 30000 },
    );
  } catch (err) {
    const debugTitle = await page.title().catch(() => "");
    const debugBody = await bodyText(page).catch(() => "");
    await page.screenshot({ path: `${OUT}/${label}-timeout.png`, fullPage: true }).catch(() => {});
    throw new Error(
      `${label} 等待标题/开始按钮超时: url=${page.url()} title=${debugTitle} body=${debugBody.slice(0, 300)}`,
    );
  }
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

  // 标题页按钮偶尔只获得焦点；坐标点击后仍没有进入剧情时再按 Enter / 再点一次。
  if (!(await bodyText(page)).includes("四月")) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
  }
  if (!(await bodyText(page)).includes("四月")) {
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }

  // 首次开局会弹“欢迎来到樱时信笺”教程层；等它真正挂载后再点“开始故事”。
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

  // 点击对话框底部推进；打字机可能先补全文本、再推进，循环到出现第二句。
  let advanced = false;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    if ((await bodyText(page)).includes("我，沈屿")) {
      advanced = true;
      break;
    }
    await page.mouse.click(195, 620);
    await page.waitForTimeout(300);
    if ((await bodyText(page)).includes("我，沈屿")) {
      advanced = true;
      break;
    }
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
  }
  if (!advanced) {
    await page.screenshot({ path: `${OUT}/${label}-advance-timeout.png`, fullPage: true }).catch(() => {});
    throw new Error(`${label} 对白未能推进到第二句: url=${page.url()} body=${(await bodyText(page)).slice(0, 300)}`);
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

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "allow",
  });
  const page = await context.newPage();
  await bindDiagnostics(page);

  // 1) 在线安装 SW，确保后续导航由 SW 接管。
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
    controlled,
    navResponses: [...navResponses],
  };
  await page.screenshot({ path: `${OUT}/online.png`, fullPage: true });

  // 2) 409：预期 503 冷却页，不自动 302；页面有手动 fallback 入口。
  phase = "cooldown";
  navResponses = [];
  const cooldownResp = await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(
    () => document.body && document.body.innerText.includes("服务暂时休息"),
    { timeout: 15000 },
  );
  const cooldownBody = await bodyText(page);
  const cooldownTitle = await page.title();
  const fallbackLink = page.getByRole("link", { name: "打开备用页" });
  const fallbackHref = await fallbackLink.getAttribute("href");
  result.cooldown409 = {
    status: cooldownResp?.status() ?? null,
    statusText: cooldownResp?.statusText() ?? "",
    fromServiceWorker: cooldownResp?.fromServiceWorker() ?? false,
    finalUrl: page.url(),
    title: cooldownTitle,
    autoRedirectedToFallback: page.url().startsWith(FALLBACK),
    hasRetryLink: (await page.getByRole("link", { name: "重新打开" }).count()) > 0,
    hasFallbackLink: (await fallbackLink.count()) > 0,
    fallbackHref,
    bodyText: cooldownBody.slice(0, 500),
    navResponses: [...navResponses],
  };
  await page.screenshot({ path: `${OUT}/409-cooldown.png`, fullPage: true });

  // 3) 409 页面手动打开 fallback，确认能开局。
  await fallbackLink.click();
  await page.waitForLoadState("domcontentloaded", { timeout: 60000 }).catch(() => {});
  await page.waitForURL(/pixian5\.github\.io\/gayme\/fallback\//, { timeout: 30000 }).catch((err) => {
    result.fallbackAfter409.navigationError = String(err);
  });
  result.fallbackAfter409 = await assertPlayable(page, "fallback-after-409", `${OUT}/409-fallback-play.png`);

  // 4) 主站硬断：预期 SW 302 到 fallback，再由 fallback 返回 200。
  phase = "down";
  navResponses = [];
  const hardResp = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 }).catch((err) => {
    result.hardDown.gotoError = String(err);
    return null;
  });
  await page.waitForTimeout(800);
  const hardTitle = await page.title();
  result.hardDown = {
    finalUrl: page.url(),
    status: hardResp?.status() ?? null,
    statusText: hardResp?.statusText() ?? "",
    title: hardTitle,
    navResponses: [...navResponses],
    redirectCount: navResponses.filter((item) => item.status >= 300 && item.status < 400).length,
    fallback302: navResponses.some(
      (item) =>
        item.status === 302 &&
        (item.location === FALLBACK ||
          item.location === FALLBACK.replace(/\/$/, "") ||
          item.nextUrl === FALLBACK),
    ),
    finalIsFallback: page.url().startsWith(FALLBACK),
  };
  await page.screenshot({ path: `${OUT}/harddown-302.png`, fullPage: true });

  // 5) 302 后的 fallback 同样要能开局。
  result.fallbackAfterHardDown = await assertPlayable(
    page,
    "fallback-after-harddown",
    `${OUT}/harddown-fallback-play.png`,
  );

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
