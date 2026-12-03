#!/usr/bin/env node
// v3.4.90：jsDelivr / GitHub Pages 缓存头审计。
// 只报告差异，不改默认源；缺头只告警，不阻断发布（--strict 才返回 1）。
// 用法：node tools/audit_cache_headers.mjs [--version=3.4.90] [--strict]
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = (() => {
  const hit = process.argv.find((x) => x.startsWith("--version="));
  return hit ? hit.split("=")[1] : fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
})();
const STRICT = process.argv.includes("--strict");
const OUT_DIR = path.join(ROOT, "qa-results");
const release = JSON.parse(fs.readFileSync(path.join(ROOT, "js/cdn-release.json"), "utf8"));
const COMMIT = release.commit;
const JSDELIVR = `https://cdn.jsdelivr.net/gh/pixian5/gayme@${COMMIT}/`;
const PAGES = "https://pixian5.github.io/gayme/";

const CHECK_NAMES = {
  "html-no-cache": "HTML no-cache",
  immutable: "JS/CSS immutable",
  "br/gzip": "br/gzip",
  vary: "Vary",
  csp: "CSP",
  hsts: "HSTS",
  xcto: "X-Content-Type-Options",
};

const TARGETS = [
  { side: "jsDelivr", kind: "html", label: "index.html", url: `${JSDELIVR}index.html`, checks: ["html-no-cache", "br/gzip", "vary", "csp", "hsts", "xcto"] },
  { side: "jsDelivr", kind: "js", label: "main.bundle.js", url: `${JSDELIVR}js/main.bundle.js`, checks: ["immutable", "br/gzip", "vary", "hsts", "xcto"] },
  { side: "jsDelivr", kind: "css", label: "style.css", url: `${JSDELIVR}css/style.css`, checks: ["immutable", "br/gzip", "vary", "hsts", "xcto"] },
  { side: "Pages", kind: "html", label: "index.html", url: PAGES, checks: ["html-no-cache", "br/gzip", "vary", "csp", "hsts", "xcto"] },
  { side: "Pages", kind: "js", label: "main.bundle.js", url: `${PAGES}js/main.bundle.js`, checks: ["immutable", "br/gzip", "vary", "hsts", "xcto"] },
  { side: "Pages", kind: "css", label: "style.css", url: `${PAGES}css/style.css`, checks: ["immutable", "br/gzip", "vary", "hsts", "xcto"] },
];

function header(headers, name) {
  const value = headers?.[name.toLowerCase()];
  return Array.isArray(value) ? value.join(", ") : (value || "");
}

// 纯函数：给一组响应头，返回可复核的逐项结果；测试直接调用，不碰网络。
export function evaluateResource({ side, kind, label, url, status = 0, headers = {}, error = "" }) {
  const h = Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(", ") : String(v)]));
  const missing = [];
  const details = {};
  const checks = kind === "html"
    ? ["html-no-cache", "br/gzip", "vary", "csp", "hsts", "xcto"]
    : ["immutable", "br/gzip", "vary", "hsts", "xcto"];
  const unavailable = !!error || status === 0 || status >= 400;
  if (!unavailable) {
    const cacheControl = header(h, "cache-control");
    const contentEncoding = header(h, "content-encoding");
    const vary = header(h, "vary");
    const csp = header(h, "content-security-policy");
    const hsts = header(h, "strict-transport-security");
    const xcto = header(h, "x-content-type-options");
    details.cacheControl = cacheControl;
    details.contentEncoding = contentEncoding;
    details.vary = vary;
    details.csp = !!csp;
    details.hsts = hsts;
    details.xcto = xcto;
    if (checks.includes("html-no-cache") && !/\b(?:no-cache|no-store)\b/i.test(cacheControl)) missing.push("html-no-cache");
    if (checks.includes("immutable") && !/\bimmutable\b/i.test(cacheControl)) missing.push("immutable");
    if (!/\b(?:br|gzip)\b/i.test(contentEncoding)) missing.push("br/gzip");
    if (!/\baccept-encoding\b/i.test(vary)) missing.push("vary");
    if (checks.includes("csp") && !csp) missing.push("csp");
    if (!/max-age=\d+/i.test(hsts)) missing.push("hsts");
    if (!/nosniff/i.test(xcto)) missing.push("xcto");
  }
  return {
    side,
    kind,
    label,
    url,
    status,
    error: error || null,
    unavailable,
    checks,
    missing,
    missingLabels: missing.map((x) => CHECK_NAMES[x]),
    headers: {
      "cache-control": header(h, "cache-control"),
      "content-encoding": header(h, "content-encoding"),
      vary: header(h, "vary"),
      "content-security-policy": header(h, "content-security-policy") ? "(present)" : "",
      "strict-transport-security": header(h, "strict-transport-security"),
      "x-content-type-options": header(h, "x-content-type-options"),
      age: header(h, "age"),
      "cf-cache-status": header(h, "cf-cache-status"),
    },
    details,
  };
}

function requestOnce(url, redirects = 0) {
  return new Promise((resolve) => {
    const req = https.request(url, {
      method: "GET",
      headers: {
        "accept-encoding": "br, gzip",
        "user-agent": `gayme-cache-audit/${VERSION}`,
        "cache-control": "no-cache",
      },
      timeout: 25000,
    }, (res) => {
      const headers = res.headers;
      res.resume();
      res.on("end", () => {
        if (res.statusCode >= 300 && res.statusCode < 400 && headers.location && redirects < 3) {
          resolve(requestOnce(new URL(headers.location, url).toString(), redirects + 1));
          return;
        }
        resolve({ status: res.statusCode, headers });
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout 25s")));
    req.on("error", (e) => resolve({ status: 0, headers: {}, error: String(e).slice(0, 300) }));
    req.end();
  });
}

function writeReport(result) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const jsonFile = path.join(OUT_DIR, `cache-headers-${VERSION}.json`);
  fs.writeFileSync(jsonFile, JSON.stringify(result, null, 2));
  const lines = [
    `# 缓存头审计 ${VERSION}`,
    "",
    `- jsDelivr commit：\`${COMMIT}\``,
    `- 目标：jsDelivr 与 GitHub Pages；缺头只告警，不阻断发布`,
    `- 缺失头：**${result.summary.missingCount}** 项；不可达/404 资源：**${result.summary.unavailableCount}** 个（不计入缺失头）`,
    "",
    "| 源 | 资源 | 状态 | 缺失项 |",
    "|---|---|---:|---|",
  ];
  for (const t of result.targets) {
    lines.push(`| ${t.side} | ${t.label} | ${t.unavailable ? (t.error ? "ERR" : t.status) : t.status} | ${t.unavailable ? "不可达/404，单列" : (t.missingLabels.join("、") || "无")} |`);
  }
  lines.push("", "> 口径：只统计可达资源的适用检查；Pages 的 JS/CSS 若 404，单列 unavailable，不伪造响应头。");
  fs.writeFileSync(path.join(OUT_DIR, `cache-headers-${VERSION}.md`), lines.join("\n") + "\n");
  return jsonFile;
}

// 门禁负例：构造一份只有 max-age、没有任何缓存/安全头的 HTML，
// 验证“缺头只告警、退出码仍为 0”，避免审计工具自己变成发布阻断器。
if (process.argv.includes("--selftest-warning")) {
  const bad = evaluateResource({
    side: "fixture", kind: "html", label: "bad.html", url: "https://example.invalid/bad.html",
    status: 200, headers: { "cache-control": "max-age=600", "content-type": "text/html" },
  });
  console.log(`CACHE_HEADERS selftest missing=${bad.missing.length} labels=${bad.missingLabels.join(",")} exit=0`);
  process.exit(0);
}

const targets = [];
for (const target of TARGETS) {
  console.log(`CACHE_FETCH ${target.side} ${target.label}`);
  const res = await requestOnce(target.url);
  targets.push(evaluateResource({ ...target, ...res }));
}
const missingCount = targets.reduce((n, t) => n + (t.unavailable ? 0 : t.missing.length), 0);
const unavailableCount = targets.filter((t) => t.unavailable).length;
const warnings = targets.filter((t) => !t.unavailable && t.missing.length).map((t) => ({
  side: t.side, label: t.label, missing: t.missingLabels,
}));
const result = {
  generatedAt: new Date().toISOString(),
  version: VERSION,
  commit: COMMIT,
  policy: "missing headers warn only; do not block release",
  summary: { missingCount, unavailableCount, warningCount: warnings.length, strict: STRICT },
  warnings,
  targets,
};
const jsonFile = writeReport(result);
console.log(`CACHE_HEADERS missing=${missingCount} unavailable=${unavailableCount} warnings=${warnings.length} strict=${STRICT}`);
console.log(`CACHE_REPORT ${path.relative(ROOT, jsonFile)}`);
if (STRICT && missingCount > 0) process.exit(1);
