/* v3.4.85 静态源 A/B：同一份 v3.4.84 app.bundle.js，从 Instabox / GitHub Pages / jsDelivr
   各拉 5 次，记录 TTFB、下载速率、总耗时与压缩头。
   运行：node qa-results/static-source-ab.mjs
   输出：qa-results/static-source-ab-3.4.84.json */
import fs from "node:fs";
import https from "node:https";

const SOURCES = [
  {
    name: "instabox",
    url: "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/js/app.bundle.js?v=3.4.84-5cb25475",
  },
  {
    name: "pages",
    url: "https://pixian5.github.io/gayme/ab-3.4.84/js/app.bundle.js",
  },
  {
    name: "jsdelivr",
    url: "https://cdn.jsdelivr.net/gh/pixian5/gayme@06fd2ee/js/app.bundle.js",
  },
];
const RUNS = 5;

function pull(url) {
  return new Promise((resolve, reject) => {
    const started = process.hrtime.bigint();
    let firstByteAt = null;
    let bytes = 0;
    const req = https.get(url, {
      headers: { "Accept-Encoding": "br, gzip" },
      agent: false,
      timeout: 120_000,
      rejectUnauthorized: true,
    }, (res) => {
      const headerAt = process.hrtime.bigint();
      firstByteAt = headerAt;
      res.on("data", (chunk) => {
        if (!firstByteAt) firstByteAt = process.hrtime.bigint();
        bytes += chunk.length;
      });
      res.on("end", () => {
        const end = process.hrtime.bigint();
        const ms = (a, b) => Number(b - a) / 1e6;
        const ttfb = firstByteAt ? ms(started, firstByteAt) : null;
        const total = ms(started, end);
        const downloadMs = Math.max(1, total - (ttfb || 0));
        resolve({
          status: res.statusCode,
          ttfb: +ttfb.toFixed(1),
          total: +total.toFixed(1),
          bytes,
          rateKBps: +(bytes / 1024 / (downloadMs / 1000)).toFixed(1),
          contentEncoding: res.headers["content-encoding"] || null,
          contentLength: res.headers["content-length"] || null,
          cacheControl: res.headers["cache-control"] || null,
          server: res.headers.server || null,
          age: res.headers.age || null,
          cdn: res.headers["x-cache"] || res.headers["x-served-by"] || res.headers["cf-cache-status"] || null,
          cors: res.headers["access-control-allow-origin"] || null,
        });
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

const median = (xs) => {
  const a = xs.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return null;
  return +(a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2).toFixed(1);
};

const results = [];
for (const source of SOURCES) {
  const runs = [];
  for (let i = 1; i <= RUNS; i++) {
    try {
      const r = await pull(source.url);
      runs.push({ run: i, ...r });
      console.log(`[ab] ${source.name} ${i}/5 ttfb=${r.ttfb}ms total=${r.total}ms rate=${r.rateKBps}KB/s enc=${r.contentEncoding} bytes=${r.bytes}`);
    } catch (e) {
      runs.push({ run: i, error: e.message });
      console.log(`[ab] ${source.name} ${i}/5 ERROR ${e.message}`);
    }
  }
  const ok = runs.filter((r) => !r.error && r.status === 200);
  results.push({
    source: source.name,
    url: source.url,
    runs,
    median: {
      ttfb: median(ok.map((r) => r.ttfb)),
      total: median(ok.map((r) => r.total)),
      rateKBps: median(ok.map((r) => r.rateKBps)),
      bytes: median(ok.map((r) => r.bytes)),
      encoding: ok[0]?.contentEncoding || null,
    },
  });
}

const report = { version: "3.4.84", runsPerSource: RUNS, generatedAt: new Date().toISOString(), results };
fs.writeFileSync(new URL("./static-source-ab-3.4.84.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
console.log("\n=== 中位数 ===");
for (const r of results) console.log(r.source, r.median);
