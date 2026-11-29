/* P0 账号数据破坏性检查（手动/脚本复核，不属于 npm test 常规套件）
   目的：验证注销后账号与云存档不可再访问、同名重注册看不到旧存档、
   账号服务重启后云端存档仍在，并观察限流窗口是否跨重启保留。
   运行：node qa-results/account-destructive-check.mjs
   输出：JSON 摘要；临时 SQLite 用完即删。 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 19720 + Math.floor(Math.random() * 40);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Passw0rd!";
let child = null;
let tmpDir = null;
const cookies = new Map();

const saveData = (nodeId) => ({
  schemaVersion: 3,
  exportedAt: 1000,
  records: {
    "sakura_letters_saves_v2": { slots: [{ nodeId, name: "破坏性测试槽" }], lastSlot: 0 },
    "sakura_letters_keywords_v2": ["kw_destructive"],
  },
});

function cookieHeader(name) {
  const value = cookies.get(name);
  return value ? `gayme_session=${value}` : "";
}

async function request(pathname, { method = "GET", body = null, cookieName = null } = {}) {
  const headers = {};
  if (body !== null) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-Requested-With"] = "gayme-account";
  const cookie = cookieName ? cookieHeader(cookieName) : "";
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + pathname, {
    method,
    headers,
    body: body === null ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  let data = null;
  try { data = await res.json(); } catch { /* 空响应 */ }
  const setCookies = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [res.headers.get("set-cookie")].filter(Boolean);
  if (cookieName && setCookies.length) {
    for (const raw of setCookies) {
      const first = String(raw).split(";")[0];
      const index = first.indexOf("=");
      if (index > 0) cookies.set(cookieName, first.slice(index + 1));
    }
  }
  return { status: res.status, data };
}

async function waitHealth() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch { /* 尚未监听 */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("账号服务未能启动");
}

async function startServer() {
  child = spawn(process.execPath, [join(ROOT, "server/index.mjs")], {
    cwd: ROOT,
    env: {
      ...process.env,
      GAYME_ACCOUNT_PORT: String(PORT),
      GAYME_DB_PATH: join(tmpDir, "destructive.db"),
      GAYME_LOG_REQUESTS: "0",
      // 故意调成 2：两次上传后第三次必撞限流，便于观察重启前后
      GAYME_RATE_SAVE_USER: "2",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await waitHealth();
}

async function stopServer() {
  if (!child) return;
  const proc = child;
  child = null;
  proc.kill("SIGTERM");
  await new Promise((resolve) => {
    if (proc.exitCode !== null) return resolve();
    proc.once("exit", resolve);
    setTimeout(resolve, 3000);
  });
}

async function run() {
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-destructive-"));
  await startServer();

  const result = { checks: [], knownLimits: [] };
  const check = (name, ok, detail) => result.checks.push({ name, ok, detail });

  // 1. 注册 + 上传一份云存档
  let r = await request("/api/auth/register", {
    method: "POST", cookieName: "u1",
    body: { username: "destructive_u1", password: PASSWORD },
  });
  check("注册测试账号", r.status === 201, { status: r.status });
  r = await request("/api/saves", {
    method: "PUT", cookieName: "u1",
    body: { data: saveData("d1_start"), baseRevision: 0, force: false },
  });
  check("上传首份云存档", r.status === 200 && r.data?.save?.revision === 1, { status: r.status, revision: r.data?.save?.revision });

  // 2. 注销的密码与确认门槛
  r = await request("/api/account", {
    method: "DELETE", cookieName: "u1", body: { password: "WrongPass!", ack: true },
  });
  check("错误密码不能注销", r.status === 401, { status: r.status, code: r.data?.error?.code });
  r = await request("/api/account", {
    method: "DELETE", cookieName: "u1", body: { password: PASSWORD, ack: false },
  });
  check("未确认不能注销", r.status === 400 && r.data?.error?.code === "ack_required", { status: r.status, code: r.data?.error?.code });

  // 3. 正常注销后，旧会话不能读到账号/存档
  r = await request("/api/account", {
    method: "DELETE", cookieName: "u1", body: { password: PASSWORD, ack: true },
  });
  check("正确密码可注销", r.status === 200, { status: r.status });
  const stale = "u1";
  r = await request("/api/auth/me", { cookieName: stale });
  check("注销后 /me 为空", r.status === 200 && r.data?.user === null, { status: r.status, user: r.data?.user });
  r = await request("/api/saves", { cookieName: stale });
  check("注销后旧会话读存档被拒", r.status === 401, { status: r.status });
  r = await request("/api/saves/data", { cookieName: stale });
  check("注销后旧会话读存档数据被拒", r.status === 401, { status: r.status });

  // 4. 同名重注册：必须是全新账号，看不到旧云存档
  r = await request("/api/auth/register", {
    method: "POST", cookieName: "u1b",
    body: { username: "destructive_u1", password: PASSWORD },
  });
  check("同名可重新注册", r.status === 201, { status: r.status });
  r = await request("/api/saves", { cookieName: "u1b" });
  check("新账号没有旧云存档", r.status === 200 && r.data?.save === null, { status: r.status, save: r.data?.save });
  r = await request("/api/saves/data", { cookieName: "u1b" });
  check("新账号读旧存档数据 404", r.status === 404, { status: r.status });

  // 5. 第二个账号：上传两次撞限流；重启后核对数据与限流窗口
  r = await request("/api/auth/register", {
    method: "POST", cookieName: "u2",
    body: { username: "destructive_u2", password: PASSWORD },
  });
  check("注册第二账号", r.status === 201, { status: r.status });
  r = await request("/api/saves", {
    method: "PUT", cookieName: "u2",
    body: { data: saveData("d1_start"), baseRevision: 0, force: false },
  });
  const rev1 = r.data?.save?.revision;
  check("第二账号首次上传", r.status === 200 && rev1 === 1, { status: r.status, revision: rev1 });
  r = await request("/api/saves", {
    method: "PUT", cookieName: "u2",
    body: { data: saveData("d1_after_second"), baseRevision: 1, force: false },
  });
  const rev2 = r.data?.save?.revision;
  check("第二账号第二次上传", r.status === 200 && rev2 === 2, { status: r.status, revision: rev2 });
  r = await request("/api/saves", {
    method: "PUT", cookieName: "u2",
    body: { data: saveData("d1_rate_limited"), baseRevision: 2, force: false },
  });
  check("第三次上传撞限流", r.status === 429 && r.data?.error?.code === "rate_limited", { status: r.status, code: r.data?.error?.code });

  await stopServer();
  await startServer();

  // 6. 重启后登录，云端存档应仍在；限流窗口是否保留是已知实现差异
  r = await request("/api/auth/login", {
    method: "POST", cookieName: "u2r",
    body: { username: "destructive_u2", password: PASSWORD },
  });
  check("重启后可登录", r.status === 200, { status: r.status });
  r = await request("/api/saves/data", { cookieName: "u2r" });
  const restoredNode = r.data?.data?.records?.["sakura_letters_saves_v2"]?.slots?.[0]?.nodeId;
  check("重启后云端存档仍在", r.status === 200 && r.data?.save?.revision === 2 && restoredNode === "d1_after_second",
    { status: r.status, revision: r.data?.save?.revision, nodeId: restoredNode });
  r = await request("/api/saves", {
    method: "PUT", cookieName: "u2r",
    body: { data: saveData("d1_after_restart"), baseRevision: 2, force: false },
  });
  if (r.status === 200) {
    result.knownLimits.push({
      item: "限流计数跨重启",
      status: "未保留",
      detail: "重启前第三次上传已 429；重启后同一账号再次上传返回 200。RateLimiter 为单进程内存实现（server/auth.mjs），重启即清空窗口。",
    });
  } else {
    result.knownLimits.push({
      item: "限流计数跨重启",
      status: "意外拦截",
      detail: `重启后上传返回 ${r.status} / ${r.data?.error?.code || "无错误码"}，需复核。`,
    });
  }

  console.log(JSON.stringify(result, null, 2));
  await stopServer();
  await rm(tmpDir, { recursive: true, force: true });
  if (result.checks.some((item) => !item.ok)) process.exitCode = 1;
}

run().catch(async (err) => {
  console.error(err && err.stack || err);
  try { await stopServer(); } catch { /* 忽略 */ }
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  process.exitCode = 1;
});
