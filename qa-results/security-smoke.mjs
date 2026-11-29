/* 樱时信笺 · P0 安全冒烟（内部技术测试）
 * 启动临时账号服务 + 临时 SQLite，覆盖：静态目录穿越、源码/文档泄露、
 * CSRF/Origin、畸形 JSON、超大请求、越权设备、账号导出泄露、昵称 XSS。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/security-smoke.mjs
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PORT = 19600 + Math.floor(Math.random() * 300);
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-security-"));
const DB_PATH = path.join(TMP_DIR, "security.db");
const BASE = `http://127.0.0.1:${PORT}`;
const MAX_JSON = 256 * 1024;

let child = null;
let passed = 0;
let failed = 0;
const tests = [];

function test(name, fn) { tests.push({ name, fn }); }

function rawGet(pathname) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: PORT, method: "GET", path: pathname }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    req.end();
  });
}

async function waitHealth() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("账号服务未能启动");
}

async function request(pathname, { method = "GET", body = null, rawBody = null, cookie = null, headers = {} } = {}) {
  const h = { ...headers };
  if ((body !== null || rawBody !== null) && !h["Content-Type"]) h["Content-Type"] = "application/json";
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") h["X-Requested-With"] = "gayme-account";
  if (cookie) h.Cookie = `gayme_session=${cookie}`;
  const res = await fetch(BASE + pathname, {
    method,
    headers: h,
    body: rawBody !== null ? rawBody : (body === null ? undefined : JSON.stringify(body)),
    redirect: "manual",
  });
  let data = null;
  try { data = await res.json(); } catch (_) {}
  const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  let token = null;
  for (const raw of setCookies) {
    const first = String(raw).split(";")[0];
    if (first.startsWith("gayme_session=")) token = first.slice("gayme_session=".length);
  }
  return { status: res.status, data, token, headers: res.headers, setCookies };
}

async function register(username, nickname) {
  const res = await request("/api/auth/register", {
    method: "POST",
    body: { username, password: "Passw0rd!", nickname },
  });
  assert.equal(res.status, 201, `注册 ${username} 应成功`);
  assert.ok(res.token, "注册后应拿到会话 Cookie");
  return res;
}

function savePayload(nodeId) {
  return {
    schemaVersion: 3,
    exportedAt: Date.now(),
    records: {
      "sakura_letters_saves_v2": { slots: [{ nodeId, name: "安全冒烟槽" }], lastSlot: 0 },
      "sakura_letters_settings_v2": { textSpeed: 30, bgm: true },
    },
  };
}

test("健康检查可用", async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.database, "ok");
});

test("静态目录穿越全部拒绝，服务存活", async () => {
  const paths = [
    "/../server/api.mjs",
    "/%2e%2e/server/api.mjs",
    "/js/%2e%2e/server/api.mjs",
    "/js/..%2f..%2fserver/api.mjs",
    "/js/%252e%252e%252fserver/api.mjs",
    "/assets/../../server/api.mjs",
    "/server/api.mjs",
    "/docs/security-smoke-test.md",
    "/README.md",
    "/package.json",
  ];
  for (const p of paths) {
    const res = await rawGet(p);
    assert.ok([400, 404].includes(res.status), `${p} 应被拒绝，实际 ${res.status}`);
    assert.ok(!res.body.includes("openDatabase"), `${p} 不应返回源码`);
  }
  assert.equal((await fetch(`${BASE}/api/health`)).status, 200);
});

test("目录请求与不允许的方法被拒绝", async () => {
  assert.equal((await rawGet("/assets/")).status, 404);
  assert.equal((await rawGet("/js/")).status, 404);
  const res = await request("/index.html", { method: "POST", body: {} });
  assert.equal(res.status, 405);
  assert.match(String(res.headers.get("allow") || ""), /GET/);
});

test("静态首页带安全响应头且账号开关为开", async () => {
  const res = await rawGet("/");
  assert.equal(res.status, 200);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.equal(res.headers["x-frame-options"], "SAMEORIGIN");
  assert.match(res.body, /name="gayme-account-api" content=""/);
});

test("缺少 CSRF 标记的写请求被拒绝", async () => {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "csrf_user", password: "Passw0rd!" }),
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.error.code, "csrf_blocked");
});

test("跨站 Origin 的写请求被拒绝", async () => {
  const res = await request("/api/auth/register", {
    method: "POST",
    body: { username: "origin_user", password: "Passw0rd!" },
    headers: { Origin: "https://evil.example" },
  });
  assert.equal(res.status, 403);
  assert.equal(res.data.error.code, "csrf_blocked");
});

test("非 JSON / 畸形 JSON / 数组 JSON 被拒绝", async () => {
  const wrongType = await request("/api/auth/register", { method: "POST", rawBody: "username=x", headers: { "Content-Type": "text/plain" } });
  assert.equal(wrongType.status, 415);
  const malformed = await request("/api/auth/register", { method: "POST", rawBody: "{\"username\":", headers: { "Content-Type": "application/json" } });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.data.error.code, "invalid_json");
  const array = await request("/api/auth/register", { method: "POST", rawBody: "[]", headers: { "Content-Type": "application/json" } });
  assert.equal(array.status, 400);
  const empty = await request("/api/auth/register", { method: "POST", rawBody: "", headers: { "Content-Type": "application/json" } });
  assert.equal(empty.status, 400);
});

test("超过上限的请求体返回 413，服务存活", async () => {
  const big = JSON.stringify({ username: "big_user", password: "Passw0rd!", pad: "x".repeat(MAX_JSON + 1024) });
  const res = await request("/api/auth/register", { method: "POST", rawBody: big });
  assert.equal(res.status, 413);
  assert.equal(res.data.error.code, "request_too_large");
  assert.equal((await fetch(`${BASE}/api/health`)).status, 200);
});

test("昵称 XSS 载荷被服务端按原文存储，前端不生成元素", async () => {
  const user = await register("xss_user", "<img src=x>");
  const me = await request("/api/auth/me", { cookie: user.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.nickname, "<img src=x>");
  const bodyText = JSON.stringify(me.data);
  assert.ok(!bodyText.includes("pwd_hash"), "me 不应返回密码哈希字段");
  assert.ok(!bodyText.includes("recovery_hash"), "me 不应返回找回码哈希字段");

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: "gayme_session", value: user.token, url: BASE }]);
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 30000 });
    await page.waitForSelector('button[data-menu="config"]', { timeout: 15000 });
    await page.evaluate(() => document.querySelector('button[data-menu="config"]').click());
    await page.waitForSelector("#cfg-account .acct-name", { timeout: 15000 });
    await page.waitForFunction(() => {
      const name = document.querySelector("#cfg-account .acct-name");
      return name && name.textContent.includes("<img");
    }, null, { timeout: 15000 });
    const result = await page.evaluate(() => {
      const name = document.querySelector("#cfg-account .acct-name");
      return {
        text: name ? name.textContent : "",
        imgs: name ? name.querySelectorAll("img").length : -1,
        nestedTags: name ? name.querySelectorAll("*").length : -1,
        xss: Boolean(window.__xss),
      };
    });
    assert.equal(result.text, "<img src=x>");
    assert.equal(result.imgs, 0);
    assert.equal(result.nestedTags, 0);
    assert.equal(result.xss, false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser.close();
  }
});

test("导出接口不泄露密码哈希与找回码哈希", async () => {
  const user = await register("export_user", "导出测试");
  const res = await request("/api/account/export", { cookie: user.token });
  assert.equal(res.status, 200);
  const text = JSON.stringify(res.data);
  for (const key of ["pwd_hash", "pwd_salt", "recovery_hash", "recovery_salt", "scrypt"]) {
    assert.ok(!text.includes(key), `导出不应包含 ${key}`);
  }
});

test("越权设备注销被拒绝，目标会话仍可用", async () => {
  const a = await register("owner_a", "甲");
  const b = await register("owner_b", "乙");
  const sessions = await request("/api/account/sessions", { cookie: b.token });
  assert.equal(sessions.status, 200);
  const bSessionId = sessions.data.sessions.find((s) => s.current).id;

  const revoke = await request(`/api/account/sessions/${encodeURIComponent(bSessionId)}`, {
    method: "DELETE",
    cookie: a.token,
  });
  assert.equal(revoke.status, 404);
  assert.equal(revoke.data.error.code, "invalid_session");

  const still = await request("/api/account/sessions", { cookie: b.token });
  assert.equal(still.status, 200);
  assert.ok(still.data.sessions.some((s) => s.id === bSessionId));
});

test("越权读取历史版本只返回自己的数据", async () => {
  const a = await register("saves_a", "甲");
  const b = await register("saves_b", "乙");
  const upload = await request("/api/saves", {
    method: "PUT",
    cookie: b.token,
    body: { baseRevision: 0, data: savePayload("secret_b_node") },
  });
  assert.equal(upload.status, 200);
  assert.equal(upload.data.save.revision, 1);

  const read = await request("/api/saves/data?revision=1", { cookie: a.token });
  assert.equal(read.status, 404);
  assert.ok(["no_save", "no_version"].includes(read.data.error.code));
  assert.ok(!JSON.stringify(read.data).includes("secret_b_node"));
});

test("未知存档键被拒绝且不落库", async () => {
  const user = await register("bad_save", "坏存档");
  const res = await request("/api/saves", {
    method: "PUT",
    cookie: user.token,
    body: { baseRevision: 0, data: { schemaVersion: 3, records: { evil_key: { x: 1 } } } },
  });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.code, "invalid_saves");
  const meta = await request("/api/saves", { cookie: user.token });
  assert.equal(meta.status, 200);
  assert.equal(meta.data.save, null);
});

test("无会话访问账号接口：me 返回空用户，其余返回 401", async () => {
  const me = await request("/api/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.data.user, null);
  for (const p of ["/api/account/sessions", "/api/saves", "/api/saves/data"]) {
    const res = await request(p);
    assert.equal(res.status, 401, `${p} 应要求登录`);
    assert.equal(res.data.error.code, "unauthenticated");
  }
});

async function run() {
  child = spawn(process.execPath, [path.join(ROOT, "server/index.mjs")], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: DB_PATH,
      GAYME_LOG_REQUESTS: "0",
      GAYME_MAX_JSON_BYTES: String(MAX_JSON),
      GAYME_ALLOWED_ORIGIN: "https://allowed.example",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
  await waitHealth();

  for (const item of tests) {
    try {
      await item.fn();
      passed += 1;
      console.log(`ok ${passed + failed} - ${item.name}`);
    } catch (err) {
      failed += 1;
      console.error(`not ok ${passed + failed} - ${item.name}`);
      console.error(err && err.stack || err);
    }
  }
  if (failed) {
    console.error("---- 服务端日志 ----");
    console.error(logs.slice(-4000));
    process.exitCode = 1;
  } else {
    console.log(`\n安全冒烟通过 ${passed} 项，失败 0 项`);
  }
}

run().catch((err) => {
  console.error(err && err.stack || err);
  process.exitCode = 1;
}).finally(() => {
  if (child) child.kill("SIGTERM");
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});
