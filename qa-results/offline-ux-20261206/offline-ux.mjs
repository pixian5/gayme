// OFFLINE UX 三态验证：在线 / 409 / 主站硬断。仅本地测试，不修改站点文件。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const OUT = "/home/user/gayme-v3470/qa-results/offline-ux-20261206";
const CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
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
    message: "machine is cooling down until 2026-12-06T09:30:00Z",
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
    // 直接销毁导航连接，模拟主站完全不可达；SW 的 catch 决定回落内容。
    req.socket.destroy();
    return;
  }
  try {
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const body = pathname === "/index.html" ? INDEX : await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, { "content-type": MIME[extname(pathname)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const out = [];

async function snapshot(label, page, response, extra = "") {
  const title = await page.title();
  const text = (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 360);
  const status = response ? response.status() : "n/a";
  out.push(`${label}: status=${status}; title=${title}; text=${text}${extra}`);
}

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "allow",
  });
  const page = await context.newPage();

  // 1) 正常在线：必须仍是真实游戏首页。
  phase = "ok";
  const onlineResp = await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  let controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  if (!controlled) {
    await page.reload({ waitUntil: "networkidle" });
    controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  }
  await snapshot("online", page, onlineResp, `; controller=${controlled}`);
  await page.screenshot({ path: `${OUT}/online.png`, fullPage: true });

  // 2) 409：站点兜底页，重试链接必须存在。
  phase = "cooldown";
  const cooldownResp = await page.reload({ waitUntil: "domcontentloaded" });
  const cooldownRetry = await page.getByRole("link", { name: "重新打开" }).count();
  await snapshot("cooldown_409", page, cooldownResp, `; retry=${cooldownRetry}`);
  await page.screenshot({ path: `${OUT}/cooldown-409.png`, fullPage: true });

  // 3) 主站硬断：应优先显示独立兜底页，而不是缓存游戏标题页。
  phase = "down";
  const downResp = await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => null);
  await page.waitForTimeout(800);
  const downRetry = await page.getByRole("link", { name: "重新打开" }).count();
  await snapshot("harddown", page, downResp, `; retry=${downRetry}`);
  await page.screenshot({ path: `${OUT}/harddown-fallback.png`, fullPage: true });

  // 4) 硬断恢复后回到在线：不能再被兜底页粘住。
  phase = "ok";
  const recoveredResp = await page.reload({ waitUntil: "domcontentloaded" });
  await snapshot("recovered_online", page, recoveredResp);
  await page.screenshot({ path: `${OUT}/recovered-online.png`, fullPage: true });

  // 5) 真正离线：兜底页也取不到，应回到缓存 index，保留离线可玩。
  await context.setOffline(true);
  const offlineResp = await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => null);
  await page.waitForTimeout(500);
  await snapshot("true_offline", page, offlineResp);
  await page.screenshot({ path: `${OUT}/true-offline-cached-game.png`, fullPage: true });
  await context.setOffline(false);

  await context.close();
  await writeFile(`${OUT}/result.txt`, out.join("\n") + "\n", "utf8");
  console.log(out.join("\n"));
} finally {
  phase = "ok";
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
