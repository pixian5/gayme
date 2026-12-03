// v3.4.99：全新 profile 首样本硬门。
// 指标：main.bundle.js 内的 main-start → engine 打出的 first-screen-js；
// 每个样本都新建 Chromium 进程 + 全新 user-data-dir，不共享 HTTP cache / code cache。
// 目标 ≤150ms；发布硬门 ≤180ms。分段同时输出，超过目标时直接给归因。
import { chromium } from "playwright";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname;
const VERSION = readFileSync(join(ROOT, "VERSION"), "utf8").trim();
const BASE = process.env.GAYME_BASE || "http://127.0.0.1:8098/";
const RUNS = Number(process.env.RUNS || 3);
const CPU = Number(process.env.CPU || 4);
const OUT = process.env.OUT || join(ROOT, "qa-results", `first-sample-${VERSION}-cpu4.json`);
const FAKE_P95 = process.env.GAYME_FAKE_P95 ? Number(process.env.GAYME_FAKE_P95) : null;
// CI runner 噪声大：允许 220ms；本地/发版 verify 仍用 180ms 硬门。
const GATE_MS = Number(process.env.GAYME_FIRST_SAMPLE_GATE_MS || 180);
// 本机只装了旧版 Playwright 浏览器时直接复用，CI 仍用 npx playwright install 的版本。
const CHROMIUM = process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((p) => existsSync(p));

function p95(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

function summarize(rows) {
  const values = rows.map((r) => r.firstSampleMs).filter(Number.isFinite);
  const max = values.length ? Math.max(...values) : null;
  const p = p95(values);
  const seg = (key) => {
    const a = rows.map((r) => r[key]).filter(Number.isFinite).sort((x, y) => x - y);
    if (!a.length) return { median: null, max: null };
    return { median: +a[Math.floor(a.length / 2)].toFixed(1), max: +a[a.length - 1].toFixed(1) };
  };
  return {
    base: BASE,
    version: VERSION,
    cpuThrottle: CPU,
    runs: values.length,
    valuesMs: values.map((v) => +v.toFixed(1)),
    firstSampleP95Ms: p == null ? null : +p.toFixed(1),
    firstSampleMaxMs: max == null ? null : +max.toFixed(1),
    target150: p != null && p <= 150,
    gateMs: GATE_MS,
    passFirstSampleGate: p != null && p <= GATE_MS,
    passFirstSampleGate180: p != null && p <= 180,
    passFirstSampleGate220: p != null && p <= 220,
    segments: {
      // 下载：main 资源从发起到 responseEnd（不从 main-start 算，避免把 HTML 等待混进来）
      downloadMs: seg("downloadMs"),
      // 解析/编译：main-start（bundle 顶）→ engine-start（IIFE 顶层）
      parseCompileMs: seg("parseCompileMs"),
      // engine 顶层：engine-start → init-start
      engineTopMs: seg("engineTopMs"),
      // init：init-start → init-end（v3.4.99 已把粒子/预取/音画移出）
      initMs: seg("initMs"),
    },
  };
}

function fakeRows(p) {
  return [0, 1, 2].map(() => ({
    firstSampleMs: p, downloadMs: null, parseCompileMs: null, engineTopMs: null, initMs: null,
  }));
}

let rows = [];
if (FAKE_P95 != null) {
  rows = fakeRows(FAKE_P95);
  console.log(`负例/对照：伪造 P95 ${FAKE_P95}ms（不启动浏览器）`);
} else {
  for (let i = 0; i < RUNS; i += 1) {
    const dir = await mkdtemp(join(tmpdir(), "gayme-first-budget-"));
    let context;
    try {
      context = await chromium.launchPersistentContext(dir, {
        headless: true,
        // 测试机已有 chromium 时可直接指定，避免重复下载浏览器。
        ...(CHROMIUM ? { executablePath: CHROMIUM } : {}),
        serviceWorkers: "block",
        args: ["--no-sandbox", "--disable-dev-shm-usage"],
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
      await page.goto(BASE, { waitUntil: "load", timeout: 60000 });
      await page.waitForTimeout(400);
      const data = await page.evaluate(() => {
        const at = (name) => {
          const e = performance.getEntriesByName(`gayme:${name}`)[0];
          return e ? e.startTime : null;
        };
        const mainRes = performance.getEntriesByType("resource")
          .find((r) => r.name.includes("main.bundle.js"));
        const main = at("main-start");
        const engine = at("engine-start");
        const init0 = at("init-start");
        const init1 = at("init-end");
        const first = at("first-screen-js");
        return {
          main, engine, init0, init1, first,
          downloadMs: mainRes ? mainRes.responseEnd - mainRes.startTime : null,
        };
      });
      const firstSampleMs = data.first != null && data.main != null ? data.first - data.main : null;
      const row = {
        firstSampleMs,
        downloadMs: data.downloadMs,
        parseCompileMs: data.engine != null && data.main != null ? data.engine - data.main : null,
        engineTopMs: data.init0 != null && data.engine != null ? data.init0 - data.engine : null,
        initMs: data.init1 != null && data.init0 != null ? data.init1 - data.init0 : null,
      };
      rows.push(row);
      console.log(`FS ${i + 1}/${RUNS} p95=${p95(rows.map((r) => r.firstSampleMs).filter(Number.isFinite))?.toFixed(1)}`
        + ` sample=${firstSampleMs?.toFixed(1)} parse=${row.parseCompileMs?.toFixed(1)}`
        + ` top=${row.engineTopMs?.toFixed(1)} init=${row.initMs?.toFixed(1)}`);
    } finally {
      if (context) await context.close().catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  }
}

const summary = summarize(rows);
const payload = { summary, samples: rows.map((r) => Object.fromEntries(
  Object.entries(r).map(([k, v]) => [k, typeof v === "number" ? +v.toFixed(1) : v])
)) };
await mkdir(join(ROOT, "qa-results"), { recursive: true });
await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`FIRST_SAMPLE_P95 ${summary.firstSampleP95Ms}ms`);
console.log(`FIRST_SAMPLE_SEGMENTS download=${summary.segments.downloadMs.median}/${summary.segments.downloadMs.max}`
  + ` parse=${summary.segments.parseCompileMs.median}/${summary.segments.parseCompileMs.max}`
  + ` top=${summary.segments.engineTopMs.median}/${summary.segments.engineTopMs.max}`
  + ` init=${summary.segments.initMs.median}/${summary.segments.initMs.max}`);
console.log(`FIRST_SAMPLE_GATE ${summary.passFirstSampleGate ? "PASS" : "FAIL"} (≤${GATE_MS}ms)`);
console.log(`OUT ${OUT}`);
process.exitCode = summary.passFirstSampleGate ? 0 : 1;
