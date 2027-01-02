/* 云存档多进程并发回归（v3.5.42）
   目的：证明两个 Node 进程共享同一个 SQLite 时，同一 baseRevision 的并发 PUT
   只能有一个 200，另一个必须 409；不能两个进程都读 revN、都写 revN+1。
   做法：第三个 SQLite 连接先 BEGIN IMMEDIATE 锁住写事务，让两个服务请求都卡在
   replaceSaveAtomic 的 BEGIN IMMEDIATE；释放锁后，后拿到锁的请求必须在事务内
   重读到新 revision 并返回 409。
   运行：node tests/server/cloud-multiprocess.test.mjs */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PASSWORD = "Passw0rd!";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let childA = null;
let childB = null;
let tmpDir = null;
let locker = null;

async function waitHealth(base, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch { /* 服务尚未监听 */ }
    await sleep(100);
  }
  throw new Error(`服务未启动：${base}`);
}

async function request(base, pathname, { method = "GET", body = null, cookie = "" } = {}) {
  const headers = {};
  if (body !== null) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-Requested-With"] = "gayme-account";
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(base + pathname, {
    method,
    headers,
    body: body === null ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  let data = null;
  try { data = await res.json(); } catch { /* 非 JSON */ }
  return {
    status: res.status,
    data,
    setCookies: res.headers.getSetCookie?.() || [res.headers.get("set-cookie")].filter(Boolean),
  };
}

function savePayload(name) {
  return {
    schemaVersion: 3,
    exportedAt: Date.now(),
    records: {
      "sakura_letters_saves_v2": {
        slots: [{ slot: 0, nodeId: "prologue_1", name, savedAt: Date.now() }],
        lastSlot: 0,
      },
      "sakura_letters_settings_v2": { textSpeed: 30, bgm: false },
      "sakura_letters_keywords_v2": { seen: {} },
    },
  };
}

async function put(base, cookie, name, baseRevision, force = false) {
  return request(base, "/api/saves", {
    method: "PUT",
    cookie,
    body: { data: savePayload(name), baseRevision, force },
  });
}

async function getCloud(base, cookie) {
  return request(base, "/api/saves/data", { cookie });
}

async function main() {
  const portA = 19200 + Math.floor(Math.random() * 100);
  const portB = portA + 100;
  const baseA = `http://127.0.0.1:${portA}`;
  const baseB = `http://127.0.0.1:${portB}`;
  tmpDir = await mkdtemp(join(tmpdir(), "gayme-multiprocess-"));
  const dbPath = join(tmpDir, "shared.db");
  const env = {
    ...process.env,
    GAYME_DB_PATH: dbPath,
    GAYME_LOG_REQUESTS: "0",
    GAYME_RATE_SAVE_USER: "5000",
    GAYME_RATE_SAVE_IP: "5000",
  };
  const start = (port) => spawn(process.execPath, ["server/index.mjs"], {
    cwd: ROOT,
    env: { ...env, GAYME_ACCOUNT_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  childA = start(portA);
  childA.stdout.on("data", () => {});
  childA.stderr.on("data", () => {});
  // 先后启动，避免两个进程同时初始化同一个 SQLite 的 WAL/表结构而产生启动期锁竞争。
  await waitHealth(baseA);
  childB = start(portB);
  childB.stdout.on("data", () => {});
  childB.stderr.on("data", () => {});
  await waitHealth(baseB);

  const username = `mp${Date.now().toString().slice(-8)}`;
  const reg = await request(baseA, "/api/auth/register", {
    method: "POST",
    body: { username, password: PASSWORD },
  });
  assert.equal(reg.status, 201, `注册失败：${JSON.stringify(reg.data)}`);
  const setCookie = reg.setCookies.find((c) => String(c).startsWith("gayme_session="));
  assert.ok(setCookie, "注册未返回 gayme_session");
  const cookie = String(setCookie).split(";")[0];

  const rev1 = await put(baseA, cookie, "multiprocess-base", 0);
  assert.equal(rev1.status, 200, JSON.stringify(rev1.data));
  assert.equal(rev1.data.save.revision, 1);

  // 第三个连接锁住写事务：两个服务请求都会卡在 replaceSaveAtomic 的 BEGIN IMMEDIATE。
  locker = new DatabaseSync(dbPath);
  locker.exec("PRAGMA busy_timeout = 5000");
  locker.exec("BEGIN IMMEDIATE");

  const aPromise = put(baseA, cookie, "multiprocess-A", 1);
  const bPromise = put(baseB, cookie, "multiprocess-B", 1);
  await sleep(700);
  locker.exec("ROLLBACK");
  const [a, b] = await Promise.all([aPromise, bPromise]);

  const statuses = [a.status, b.status].sort((x, y) => x - y);
  assert.deepEqual(statuses, [200, 409], `期望 1×200 + 1×409，实际 ${a.status}/${b.status}`);
  const winner = a.status === 200 ? a : b;
  const loser = a.status === 409 ? a : b;
  assert.equal(winner.data.save.revision, 2);
  assert.equal(loser.data.error.code, "save_conflict");
  assert.equal(loser.data.error.data.serverRevision, 2);
  // v3.5.501：冲突响应同时带回云端当前进度，客户端据此刷新冲突提示里的「云端 N 项」。
  assert.equal(typeof loser.data.error.data.serverProgress, "object", "save_conflict 应带 serverProgress");
  assert.equal(typeof loser.data.error.data.serverProgress.hasProgress, "boolean", "serverProgress 需有 hasProgress 字段");

  const final = await getCloud(baseA, cookie);
  assert.equal(final.status, 200);
  assert.equal(final.data.save.revision, 2);
  const finalName = final.data.data.records["sakura_letters_saves_v2"].slots[0].name;
  const winnerName = a.status === 200 ? "multiprocess-A" : "multiprocess-B";
  assert.equal(finalName, winnerName, "最终内容不是唯一成功者的内容");

  const versions = await request(baseA, "/api/saves/versions", { cookie });
  assert.equal(versions.status, 200);
  assert.deepEqual(versions.data.versions.map((v) => v.revision), [1], "历史版本应只有被替换的 rev1");

  // 409 方用新 revision 重试应成功，证明冲突后可恢复。
  const retry = await put(baseA, cookie, "multiprocess-retry", 2);
  assert.equal(retry.status, 200, JSON.stringify(retry.data));
  assert.equal(retry.data.save.revision, 3);
  console.log("PASS multiprocess: 1×200 + 1×409；最终 rev2；历史 [1]；409 方 rev2 重试 rev3");
}

try {
  await main();
} catch (err) {
  console.error("FAIL multiprocess:", err?.stack || err);
  process.exitCode = 1;
} finally {
  try { locker?.exec("ROLLBACK"); } catch { /* 已释放 */ }
  try { locker?.close(); } catch { /* 已关闭 */ }
  for (const child of [childA, childB]) {
    try { child?.kill("SIGTERM"); } catch { /* 已退出 */ }
  }
  await sleep(300);
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
}
