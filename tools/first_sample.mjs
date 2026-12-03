// v3.4.99：全新 profile、无预热的首次 JS 样本（main-start → first-screen-js）
// 每次样本都新建 Chromium 进程 + 全新 user-data-dir；不共享 HTTP cache / code cache。
import { chromium } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8098/";
const RUNS = Number(process.env.RUNS || 3);
const CPU = Number(process.env.CPU || 4);
const NET = process.env.NET || "none"; // none | 4g
const JSFLAGS = process.env.JSFLAGS || ""; // V8 实验：如 --cache=code
const out = [];

for (let i = 0; i < RUNS; i += 1) {
  const dir = await mkdtemp(join(tmpdir(), "gayme-fresh-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(dir, {
      headless: true,
      serviceWorkers: "block",
      args: ["--no-sandbox", "--disable-dev-shm-usage", ...(JSFLAGS ? [`--js-flags=${JSFLAGS}`] : [])],
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    if (NET === "4g") {
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150,
        downloadThroughput: 1.6 * 1024 * 1024 / 8,
        uploadThroughput: 750 * 1024 / 8,
      });
    }
    await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(500);
    const v = await page.evaluate(() => {
      const get = (n) => {
        const e = performance.getEntriesByName(n);
        return e.length ? e[e.length - 1].startTime : null;
      };
      const a = get("gayme:main-start");
      const b = get("gayme:first-screen-js");
      return { main: a, first: b, diff: a != null && b != null ? b - a : null };
    });
    out.push(v);
    console.log(`FS ${i + 1}/${RUNS} main=${v.main?.toFixed(1)} first=${v.first?.toFixed(1)} diff=${v.diff?.toFixed(1)}ms`);
  } finally {
    if (context) await context.close().catch(() => {});
    await rm(dir, { recursive: true, force: true });
  }
}
const vals = out.map((x) => x.diff).filter((x) => Number.isFinite(x)).sort((a,b)=>a-b);
const p95 = vals.length ? vals[Math.min(vals.length - 1, Math.ceil(vals.length * 0.95) - 1)] : null;
console.log("FS_MAX", Math.max(...vals).toFixed(1));
console.log("FS_P95", Number(p95).toFixed(1));
console.log("FS_VALUES", vals.map((x) => x.toFixed(1)).join("/"));
