/* 旧档兼容常规门禁（v3.4.81）
 * 目的：不再只靠 qa-results 手工脚本，四份历史真实旧档进入 `npm test`；
 *       任一版本断档、丢变量、丢 flags、缺 settings 默认值都会让 npm test 失败。
 * 运行：npm test（Playwright Chromium 由 devDependencies 提供）
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";
import { loadFixtures, ROOT, runFixture } from "../qa-results/save-compat/matrix.mjs";

// 本机 Playwright 包与预装浏览器 revision 不一致时，允许用 CHROME_PATH/GAYME_CHROMIUM 指定；
// CI 仍走 npm ci 安装的默认 Chromium，不改变生产路径。
const CHROMIUM = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));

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
  ".mp3": "audio/mpeg",
};

const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(req.url.split("?")[0] || "/");
  const rel = pathname === "/" ? "/index.html" : pathname;
  try {
    const file = join(ROOT, rel);
    if (!file.startsWith(ROOT + "/")) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(rel)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

let browser;
let baseUrl;
let launchError = null;
const fixtures = loadFixtures();

test.before(async () => {
  assert.equal(fixtures.length, 4, "旧档夹具必须恰好四份：v3.4.70/73/76/78");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
  // v3.5.140：没有浏览器内核时显式跳过，不再让 4 条旧档用例报红——
  // 沙箱/新机器上「没装 Chromium」是环境缺失，不是旧档兼容回归；
  // CI 与盒子测试目录都装有 Chromium，这 4 条仍会真实执行。
  try {
    browser = await chromium.launch({
      headless: true,
      ...(CHROMIUM ? { executablePath: CHROMIUM } : {}),
      args: ["--no-sandbox"],
    });
  } catch (error) {
    launchError = error;
    console.warn(
      `[save-compat] 跳过 4 条旧档用例：未找到可用 Chromium（${String(error?.message || error).split("\n")[0]}）`,
    );
  }
});

test.after(async () => {
  try {
    await browser?.close();
  } catch {
    // 已关闭则忽略
  }
  // 先断 keep-alive 连接：只等 server.close() 会在浏览器未关干净时挂住 npm test。
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
});

for (const fixture of fixtures) {
  test(`旧档兼容 ${fixture.version} 不丢进度`, async (t) => {
    if (launchError) {
      t.skip(`未安装 Chromium：${String(launchError.message || launchError).split("\n")[0]}`);
      return;
    }
    const result = await runFixture({ browser, baseUrl, fixture });
    const failed = result.checks.filter((check) => !check.pass)
      .map((check) => `${check.id}:${check.detail}`).join(" | ");
    assert.equal(result.passed, result.total, `${fixture.file} -> ${failed}`);
  });
}
