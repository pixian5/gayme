// RECOVER AUTO 本地验证：兜底页 60s 探测主站 /VERSION，恢复后自动跳；失败静默。
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "/home/user/gayme-v3470/node_modules/playwright/index.mjs";

const ROOT = "/home/user/gayme-v3470";
const OUT = "/home/user/gayme-v3470/qa-results/recover-auto-20261206";
const CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
const MAIN_HOST = "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
let mainUp = false;
let mainAbort = false;
let mainBody = "3.5.37\n";

await mkdir(OUT, { recursive: true });

// 主站极简模拟：/VERSION 带 ACAO + CORP same-origin，验证 CORS 可通过；
// 主站首页用于验证自动跳转落点。
const main = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/VERSION") {
    if (mainAbort) {
      req.socket.destroy();
      return;
    }
    if (!mainUp) {
      res.writeHead(503, {
        "content-type": "text/plain",
        "access-control-allow-origin": "*",
        "cross-origin-resource-policy": "same-origin",
        "cache-control": "no-store",
      });
      res.end("3.5.37\n");
      return;
    }
    res.writeHead(200, {
      "content-type": "text/plain",
      "access-control-allow-origin": "*",
      "cross-origin-resource-policy": "same-origin",
      "cache-control": "no-store",
    });
    res.end(mainBody);
    return;
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><title>主站已恢复</title><h1>主站已恢复</h1>");
    return;
  }
  res.writeHead(404); res.end("not found");
});
await new Promise((resolve) => main.listen(0, "127.0.0.1", resolve));
const mainBase = `http://127.0.0.1:${main.address().port}`;

// 兜底页独立 origin；把生产主站 URL 替换成本地主站，其余代码原样。
let fallbackHtml = await readFile(join(ROOT, "fallback/index.html"), "utf8");
fallbackHtml = fallbackHtml.split(MAIN_HOST).join(mainBase + "/");
const fallback = createServer((req, res) => {
  if (req.url.startsWith("/fallback/")) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(fallbackHtml);
    return;
  }
  res.writeHead(404); res.end("not found");
});
await new Promise((resolve) => fallback.listen(0, "127.0.0.1", resolve));
const fallbackBase = `http://127.0.0.1:${fallback.address().port}`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const results = [];

function watch(page) {
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", async (d) => { dialogs.push(d.type() + ":" + d.message()); await d.dismiss(); });
  return { errors, dialogs };
}

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // 生产是 60000；测试把 60s 压成 250ms，其他 timeout 不动。
  await ctx.addInitScript(() => {
    const orig = window.setTimeout;
    window.setTimeout = function (fn, ms, ...args) {
      return orig(fn, ms === 60000 ? 250 : ms, ...args);
    };
  });
  return { ctx, page: await ctx.newPage() };
}

try {
  // 场景 A：一直不通 -> 不跳、不弹错、文案不变，重试按钮仍在。
  mainUp = false;
  {
    const { ctx, page } = await newPage();
    const seen = watch(page);
    await page.goto(fallbackBase + "/fallback/", { waitUntil: "domcontentloaded" });
    const before = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 120);
    await page.waitForTimeout(1400);
    const after = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 120);
    const retry = await page.getByRole("link", { name: "重新打开" }).count();
    results.push(`outage: url=${page.url()}; retry=${retry}; text_same=${before === after}; pageerrors=${seen.errors.length}; dialogs=${seen.dialogs.length}`);
    await page.screenshot({ path: `${OUT}/outage-quiet.png`, fullPage: true });
    await ctx.close();
  }

  // 场景 A2：连接直接中断 -> 同样静默，不跳、不弹错。
  mainUp = false;
  mainAbort = true;
  {
    const { ctx, page } = await newPage();
    const seen = watch(page);
    await page.goto(fallbackBase + "/fallback/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1400);
    results.push(`abort: url=${page.url()}; pageerrors=${seen.errors.length}; dialogs=${seen.dialogs.length}`);
    await ctx.close();
  }
  mainAbort = false;

  // 场景 B：先不通，后恢复 -> 等待自动跳回主站。
  mainUp = false;
  {
    const { ctx, page } = await newPage();
    const seen = watch(page);
    await page.goto(fallbackBase + "/fallback/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    mainUp = true;
    await page.waitForURL((u) => u.href.startsWith(mainBase), { timeout: 6000 }).catch(() => {});
    await page.waitForLoadState("domcontentloaded").catch(() => {});
    const title = await page.title();
    results.push(`recovery: url=${page.url()}; title=${title}; pageerrors=${seen.errors.length}; dialogs=${seen.dialogs.length}`);
    await page.screenshot({ path: `${OUT}/recovered-main.png`, fullPage: true });
    await ctx.close();
  }

  // 场景 C：200 但正文不是版本号 -> 不跳（验证“内容正常”门槛）。
  mainUp = true;
  mainBody = "not-a-version\n";
  {
    const { ctx, page } = await newPage();
    const seen = watch(page);
    await page.goto(fallbackBase + "/fallback/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1100);
    results.push(`bad-body: url=${page.url()}; pageerrors=${seen.errors.length}; dialogs=${seen.dialogs.length}`);
    await ctx.close();
  }

  await writeFile(`${OUT}/result.txt`, results.join("\n") + "\n", "utf8");
  console.log(results.join("\n"));
} finally {
  mainUp = false;
  await browser.close();
  await new Promise((resolve) => main.close(resolve));
  await new Promise((resolve) => fallback.close(resolve));
}
