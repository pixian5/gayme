/* 本地高熵恢复验收包装：启动真实 Node + 临时 SQLite，再运行 run.mjs。
   线上 Instabox 盒子冷却时使用；产品代码与浏览器 localStorage 行为一致。 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 19760 + Math.floor(Math.random() * 30);
const BASE = `http://127.0.0.1:${PORT}`;
const tmpDir = await mkdtemp(join(tmpdir(), "gayme-entropy-"));
const server = spawn(process.execPath, ["server/index.mjs"], {
  cwd: ROOT,
  env: {
    ...process.env,
    GAYME_ACCOUNT_PORT: String(PORT),
    GAYME_DB_PATH: join(tmpDir, "e2e.db"),
    GAYME_LOG_REQUESTS: "0",
    GAYME_RATE_SAVE_USER: "50",
    GAYME_RATE_SAVE_IP: "100",
    GAYME_MAX_SAVE_BYTES: String(6 * 1024 * 1024),
    GAYME_MAX_JSON_BYTES: String(8 * 1024 * 1024),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
server.stdout.on("data", () => {});
server.stderr.on("data", () => {});
const deadline = Date.now() + 15000;
let healthy = false;
while (Date.now() < deadline) {
  try {
    const r = await fetch(`${BASE}/api/health`);
    if (r.ok) { healthy = true; break; }
  } catch (_) {}
  await new Promise((r) => setTimeout(r, 200));
}
if (!healthy) { server.kill("SIGTERM"); throw new Error("本地账号服务启动超时"); }
const code = await new Promise((resolve) => {
  const child = spawn(process.execPath, ["qa-results/account-online-high-entropy-20261207/run.mjs"], {
    cwd: ROOT,
    env: { ...process.env, PROD_BASE: BASE, CHROME_PATH: process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome" },
    stdio: "inherit",
  });
  child.on("exit", (c) => resolve(c ?? 1));
});
server.kill("SIGTERM");
await new Promise((r) => { server.once("exit", r); setTimeout(r, 3000); });
await rm(tmpDir, { recursive: true, force: true });
process.exitCode = code;
