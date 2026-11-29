/* P0 弱网检查（手动/脚本复核，不属于 npm test 常规套件）
   目的：在受限带宽 + 高延迟下验证标题页可交互、能开局、首屏不空白、错误可见。
   运行：node qa-results/weak-network-check.mjs
   输出：JSON 摘要；使用本机静态服务，不碰线上。 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".webp": "image/webp", ".ogg": "audio/ogg", ".png": "image/png" };
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(path)));
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end("nf"); }
});
let port = 41830;
for (let i = 0; i < 8; i += 1) {
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port + i, resolve);
    });
    port += i;
    break;
  } catch (err) {
    if (err.code !== "EADDRINUSE" || i === 7) throw err;
  }
}
const URL = `http://127.0.0.1:${port}`;

const { chromium } = await import("playwright");
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push("console: " + m.text());
});

const result = { profile: { latencyMs: 400, downKbps: 800, viewport: "390x844" }, checks: [] };
const check = (name, ok, detail) => result.checks.push({ name, ok, detail });

try {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  // CDP 的吞吐单位是字节/秒：800 kbps ≈ 100 KB/s
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 400,
    downloadThroughput: 100 * 1024,
    uploadThroughput: 50 * 1024,
    connectionType: "cellular3g",
  });

  const t0 = Date.now();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 90000 });
  const loadMs = Date.now() - t0;
  await page.waitForFunction(() => typeof SCRIPT !== "undefined" && !!window.__game && !!document.getElementById("title-screen"), null, { timeout: 60000 });
  const titleMs = Date.now() - t0;
  check("弱网首屏可加载", loadMs < 90000, { domContentLoadedMs: loadMs, titleReadyMs: titleMs });
  check("标题页可交互", await page.isVisible('#title-screen button[data-action="new"]'), {});

  await page.click('#title-screen button[data-action="new"]');
  await page.waitForTimeout(2000);
  if (await page.isVisible("#tutorial-layer button")) await page.click("#tutorial-layer button");
  await page.waitForTimeout(4000);
  const scene = await page.evaluate(() => ({
    dialogVisible: !!document.querySelector("#dialog-box") && !document.querySelector("#dialog-box").classList.contains("hidden"),
    textLength: (document.querySelector("#dialog-text")?.textContent || "").trim().length,
    portraitCount: document.querySelectorAll("#char-layer img, #char-layer svg").length,
  }));
  check("弱网可开局并出现对白", scene.dialogVisible && scene.textLength > 0, scene);
  check("开局后无脚本错误", errors.length === 0, { errors });

  console.log(JSON.stringify({ ...result, pageErrors: errors }, null, 2));
  if (result.checks.some((item) => !item.ok)) process.exitCode = 1;
} catch (err) {
  console.error(JSON.stringify({ ...result, fatal: String(err && err.stack || err), pageErrors: errors }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  server.closeAllConnections?.();
}
