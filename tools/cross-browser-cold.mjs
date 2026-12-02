#!/usr/bin/env node
// v3.4.90：跨浏览器 story 冷启汇总。
// 三家各跑 5 次 story 流程；缺任何一家直接失败，绝不用 Chromium 代替。
// 用法：
//   node tools/cross-browser-cold.mjs --url https://... --runs 5 --label VM
//   node tools/cross-browser-cold.mjs --aggregate-only --dir qa-results
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
const BROWSERS = ["chromium", "firefox", "webkit"];
const arg = (name, fallback = "") => {
  const hit = process.argv.find((x) => x.startsWith(`--${name}=`));
  return hit ? hit.split("=").slice(1).join("=") : fallback;
};
const has = (name) => process.argv.includes(`--${name}`);
const DIR = path.resolve(ROOT, arg("dir", "qa-results"));
const LABEL = arg("label", "VM");
const RUNS = Number(arg("runs", "5"));
const BASE = arg("url", "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/");
const AGGREGATE_ONLY = has("aggregate-only");
const TIMEOUT_MS = Number(arg("timeout-ms", "900000"));

const fileFor = (browser) => path.join(DIR, `cold-connection-${VERSION}-xb-${browser}.json`);
const defaults = {
  chromium: process.env.CHROME_PATH || "",
  firefox: process.env.FIREFOX_PATH || "/home/user/.cache/ms-playwright/firefox-1555/firefox/firefox",
  webkit: process.env.WEBKIT_PATH || "/home/user/.cache/ms-playwright/webkit-2388/pw_run.sh",
};

function reasonForMissing(browser) {
  const exe = defaults[browser];
  if (exe && !fs.existsSync(exe)) return `找不到 ${browser} 可执行文件：${exe}`;
  return `${browser} 没有产出 story 结果`;
}

function runBrowser(browser) {
  const exe = defaults[browser];
  if (exe && !fs.existsSync(exe)) {
    return { browser, ok: false, reason: `找不到 ${browser} 可执行文件：${exe}` };
  }
  const args = [
    "tools/cold-connection.mjs",
    `--url=${BASE}`,
    "--flow=story",
    "--throttle=none",
    `--browser=${browser}`,
    `--runs=${RUNS}`,
    `--label=xb-${browser}`,
  ];
  if (BASE.includes("127.0.0.1") || BASE.includes("localhost")) args.push("--allow-private");
  const env = {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH || "/home/user/.cache/ms-playwright",
    FIREFOX_PATH: defaults.firefox,
    WEBKIT_PATH: defaults.webkit,
  };
  const started = Date.now();
  const run = spawnSync("node", args, {
    cwd: ROOT,
    env,
    encoding: "utf8",
    timeout: TIMEOUT_MS,
    maxBuffer: 20 * 1024 * 1024,
  });
  const elapsedMs = Date.now() - started;
  if (run.error) {
    return { browser, ok: false, reason: String(run.error).slice(0, 300), elapsedMs };
  }
  if (run.status !== 0) {
    const tail = `${run.stdout || ""}\n${run.stderr || ""}`.trim().split("\n").slice(-8).join(" | ");
    return { browser, ok: false, reason: `退出码 ${run.status}：${tail}`.slice(0, 500), elapsedMs };
  }
  return { browser, ok: true, elapsedMs };
}

function load(browser) {
  const file = fileFor(browser);
  if (!fs.existsSync(file)) return { browser, missing: true, reason: reasonForMissing(browser) };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { browser, missing: true, reason: `结果 JSON 解析失败：${String(e).slice(0, 200)}` };
  }
  const storyP95 = data.storyP95Ms;
  const storyP50 = data.storyP50Ms;
  if (!Number.isFinite(storyP95) || !Number.isFinite(storyP50)) {
    return {
      browser,
      missing: true,
      reason: `story 无有效首图：${data.storyError || "storyP95Ms 为空"}`,
      file: path.relative(ROOT, file),
    };
  }
  return {
    browser,
    missing: false,
    file: path.relative(ROOT, file),
    storyP50Ms: storyP50,
    storyP95Ms: storyP95,
    storyCount: data.storyCount,
    interactiveP50Ms: data.p50Ms,
    interactiveP95Ms: data.p95Ms,
    pageErrors: data.pageErrors || [],
    failedResources: data.failedResources || [],
    cancelledResources: data.cancelledResources || [],
    conditions: data.conditions || {},
    generatedAt: data.generatedAt,
  };
}

function summarize(rows, runLog) {
  const missing = rows.filter((r) => r.missing).map((r) => ({
    browser: r.browser,
    reason: r.reason,
    file: r.file || null,
  }));
  const browsers = Object.fromEntries(rows.map((r) => [r.browser, r]));
  const passed = missing.length === 0;
  return {
    generatedAt: new Date().toISOString(),
    version: VERSION,
    base: BASE,
    label: LABEL,
    runsPerBrowser: RUNS,
    flow: "story",
    throttle: "none",
    browsers,
    missing,
    passed,
    note: "三家统一 --throttle=none；Firefox/WebKit 无 CDP 4G，不能用 Chromium 4G 代替。缺一家即失败。",
    runLog,
  };
}

function writeReport(result) {
  fs.mkdirSync(DIR, { recursive: true });
  const jsonFile = path.join(DIR, `cross-browser-${VERSION}.json`);
  fs.writeFileSync(jsonFile, JSON.stringify(result, null, 2));
  const lines = [
    `# 跨浏览器 story 冷启 ${VERSION}`,
    "",
    `- 目标：${result.base}`,
    `- 环境：${result.label}；每家 ${result.runsPerBrowser} 次；flow=story；throttle=none`,
    `- 结果：${result.passed ? "3/3 齐全" : `${3 - result.missing.length}/3，缺 ${result.missing.length} 家`}`,
    "",
    "| 浏览器 | P50 | P95 | 失败资源 | pageerror | 结果文件 |",
    "|---|---:|---:|---:|---:|---|",
  ];
  for (const browser of BROWSERS) {
    const r = result.browsers[browser];
    if (!r || r.missing) {
      lines.push(`| ${browser} | - | - | - | - | ${r?.reason || "缺失"} |`);
      continue;
    }
    lines.push(`| ${browser} | ${r.storyP50Ms}ms | ${r.storyP95Ms}ms | ${r.failedResources.length} | ${r.pageErrors.length} | ${r.file} |`);
  }
  if (result.missing.length) {
    lines.push("", "## 缺失原因", "");
    for (const m of result.missing) lines.push(`- ${m.browser}：${m.reason}`);
  }
  lines.push("", "> 缺一家即失败；不允许用 Chromium 代替 Firefox/WebKit。");
  fs.writeFileSync(path.join(DIR, `cross-browser-${VERSION}.md`), lines.join("\n") + "\n");
  return jsonFile;
}

let runLog = [];
if (!AGGREGATE_ONLY) {
  fs.mkdirSync(DIR, { recursive: true });
  for (const browser of BROWSERS) {
    console.log(`XB_RUN ${browser} start`);
    const r = runBrowser(browser);
    runLog.push(r);
    console.log(`XB_RUN ${browser} ${r.ok ? "ok" : "fail"} ${r.elapsedMs || 0}ms ${r.reason || ""}`);
  }
}

const rows = BROWSERS.map(load);
const result = summarize(rows, runLog);
const jsonFile = writeReport(result);
console.log("XB_SUMMARY " + JSON.stringify({
  version: result.version,
  label: result.label,
  browsers: Object.fromEntries(BROWSERS.map((b) => [b, result.browsers[b].missing ? null : result.browsers[b].storyP95Ms])),
  missing: result.missing,
  passed: result.passed,
}));
console.log(`XB_REPORT ${path.relative(ROOT, jsonFile)}`);
process.exit(result.passed ? 0 : 1);
