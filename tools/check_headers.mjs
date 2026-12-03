#!/usr/bin/env node
// v3.4.92：缓存/安全响应头 + 页面内 CSP/SRI 门禁。
//
// 口径：
//   1) 可控头：自家 nginx 能改的响应头（主站 HTML）+ 自家部署的 Pages _headers 声明文件。
//      缺失 → 默认退出码 1，门禁失败。
//   2) 页面内安全：meta CSP 六条核心指令必须齐全；外链 JS/CSS 必须有 sha384 SRI、
//      crossorigin，且 integrity.json 与本地 bundle 哈希一致。缺失/不符 → 默认 exit 1。
//   3) 平台限制：jsDelivr / GitHub Pages 固定行为，查询参数与端点都改不了。
//      缺失只 warn，绝不冒充“已修复”，也不阻断正常发布。
//
// 用法：
//   node tools/check_headers.mjs                # 真实网络检查；可控头/SRI/CSP 缺失 exit 1
//   node tools/check_headers.mjs --warn-only    # verify_release 用；只记录，不阻断
//   node tools/check_headers.mjs --json=路径     # 指定 JSON 输出路径
//   node tools/check_headers.mjs --selftest-controllable-missing
//   node tools/check_headers.mjs --selftest-platform-warning
//   node tools/check_headers.mjs --selftest-sri-missing
//   node tools/check_headers.mjs --selftest-sri-tampered
//   node tools/check_headers.mjs --selftest-csp-missing
//
// 背景：v3.4.90 审计出 7 项响应头缺失；v3.4.91 实测 Pages 不读取 _headers、jsDelivr
// 不接受查询参数控制响应头，7 项全部归平台限制。v3.4.92 转向页面内可控面：CSP + SRI。
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditCsp, auditSri, CSP_REQUIRED, sha384 } from "./gen_sri.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
const release = JSON.parse(fs.readFileSync(path.join(ROOT, "js/cdn-release.json"), "utf8"));
const COMMIT = release.commit;
const SITE = (process.env.GAYME_SITE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech").replace(/\/+$/, "");
const JSDELIVR = `https://cdn.jsdelivr.net/gh/pixian5/gayme@${COMMIT}/`;
const PAGES = "https://pixian5.github.io/gayme/";
const OUT_JSON = (() => {
  const hit = process.argv.find((x) => x.startsWith("--json="));
  return hit ? path.resolve(ROOT, hit.split("=").slice(1).join("=")) : path.join(ROOT, `qa-results/header-check-${VERSION}.json`);
})();
const WARN_ONLY = process.argv.includes("--warn-only");

// 7 项平台限制：与 v3.4.90 审计的 missing=7 一一对应。
// side/check 是“要验什么”，owner=platform 表示平台侧固定行为，缺失只 warn。
const PLATFORM_POLICY = [
  { id: "jsd-html-no-cache", side: "jsDelivr", kind: "html", label: "index.html", url: `${JSDELIVR}index.html`, header: "cache-control", check: "no-cache", owner: "platform" },
  { id: "jsd-html-csp", side: "jsDelivr", kind: "html", label: "index.html", url: `${JSDELIVR}index.html`, header: "content-security-policy", check: "present", owner: "platform" },
  { id: "jsd-js-immutable", side: "jsDelivr", kind: "js", label: "main.bundle.js", url: `${JSDELIVR}js/main.bundle.js`, header: "cache-control", check: "immutable", owner: "platform" },
  { id: "jsd-css-immutable", side: "jsDelivr", kind: "css", label: "style.css", url: `${JSDELIVR}css/style.css`, header: "cache-control", check: "immutable", owner: "platform" },
  { id: "pages-html-no-cache", side: "Pages", kind: "html", label: "index.html", url: PAGES, header: "cache-control", check: "no-cache", owner: "platform" },
  { id: "pages-html-csp", side: "Pages", kind: "html", label: "index.html", url: PAGES, header: "content-security-policy", check: "present", owner: "platform" },
  { id: "pages-html-xcto", side: "Pages", kind: "html", label: "index.html", url: PAGES, header: "x-content-type-options", check: "nosniff", owner: "platform" },
];

// 可控头：主站由自家 nginx 提供，缺一项就应该在门禁里红。
const SELF_POLICY = [
  { id: "self-html-no-cache", side: "self", kind: "html", label: "/", url: `${SITE}/`, header: "cache-control", check: "no-cache", owner: "self" },
  { id: "self-html-csp", side: "self", kind: "html", label: "/", url: `${SITE}/`, header: "content-security-policy", check: "present", owner: "self" },
  { id: "self-html-hsts", side: "self", kind: "html", label: "/", url: `${SITE}/`, header: "strict-transport-security", check: "hsts", owner: "self" },
  { id: "self-html-xcto", side: "self", kind: "html", label: "/", url: `${SITE}/`, header: "x-content-type-options", check: "nosniff", owner: "self" },
  { id: "self-html-referrer", side: "self", kind: "html", label: "/", url: `${SITE}/`, header: "referrer-policy", check: "referrer", owner: "self" },
];

// Pages _headers 文件本身可控：文件必须能取到，且包含声明的关键头。
// 注意：文件 200 只证明“声明部署成功”，不证明 GitHub Pages 会应用它。
const PAGES_HEADERS_FILE = {
  id: "pages-headers-file",
  url: `${PAGES}_headers`,
  required: ["Cache-Control: no-cache", "Content-Security-Policy:", "Strict-Transport-Security:", "X-Content-Type-Options: nosniff", "Referrer-Policy:", "/js/*", "/css/*"],
};

const CHECKERS = {
  "no-cache": (value) => /\b(?:no-cache|no-store)\b/i.test(value),
  immutable: (value) => /\bimmutable\b/i.test(value),
  present: (value) => !!value,
  hsts: (value) => /max-age=\d+/i.test(value),
  nosniff: (value) => /nosniff/i.test(value),
  referrer: (value) => /strict-origin-when-cross-origin|no-referrer|same-origin|origin-when-cross-origin/i.test(value),
};

function header(headers, name) {
  const value = headers?.[name.toLowerCase()];
  return Array.isArray(value) ? value.join(", ") : (value || "");
}

function readBody(res) {
  return new Promise((resolve) => {
    let body = "";
    res.setEncoding("utf8");
    res.on("data", (chunk) => { body += chunk; });
    res.on("end", () => resolve(body));
  });
}

function request(url, { follow = true, readText = false, redirects = 0 } = {}) {
  return new Promise((resolve) => {
    const lib = url.startsWith("https:") ? https : http;
    const req = lib.request(url, {
      method: "GET",
      headers: {
        // readText 时强制不压缩，否则 _headers 文本会被 br 压成二进制，检查必然误报缺失。
        "accept-encoding": readText ? "identity" : "br, gzip",
        "user-agent": `gayme-check-headers/${VERSION}`,
        "cache-control": "no-cache",
      },
      timeout: 20000,
    }, (res) => {
      const headers = res.headers;
      if (res.statusCode >= 300 && res.statusCode < 400 && headers.location && follow && redirects < 3) {
        res.resume();
        res.on("end", () => {
          resolve(request(new URL(headers.location, url).toString(), { follow, readText, redirects: redirects + 1 }));
        });
        return;
      }
      if (readText) {
        readBody(res).then((body) => resolve({ status: res.statusCode, headers, body, finalUrl: url, error: "" }));
        return;
      }
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode, headers, body: "", finalUrl: url, error: "" }));
    });
    req.on("timeout", () => req.destroy(new Error("timeout 20s")));
    req.on("error", (error) => resolve({ status: 0, headers: {}, body: "", finalUrl: url, error: String(error).slice(0, 300) }));
    req.end();
  });
}

function evaluate(item, response) {
  const actual = header(response.headers, item.header);
  const ok = CHECKERS[item.check](actual);
  let state = "missing";
  if (response.error || response.status === 0 || response.status >= 400) state = "unavailable";
  else if (ok) state = "present";
  return {
    ...item,
    status: response.status,
    actual,
    state,
    finalUrl: response.finalUrl || item.url,
    error: response.error || null,
  };
}

function summarize(items) {
  const present = items.filter((x) => x.state === "present").length;
  return {
    total: items.length,
    passed: present,
    present,
    missing: items.filter((x) => x.state === "missing").length,
    unavailable: items.filter((x) => x.state === "unavailable").length,
  };
}

function writeReport(report) {
  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
  const mdFile = OUT_JSON.replace(/\.json$/, ".md");
  const line = (x) => `| ${x.side} | ${x.label} | ${x.status || x.state} | ${x.header} | ${x.actual || "（缺失）"} | ${x.state} |`;
  const md = [
    `# 缓存头与安全头检查 ${VERSION}`,
    "",
    `- 主站：${SITE}`,
    `- jsDelivr commit：\`${COMMIT}\``,
    `- 可控头：${report.controllable.passed}/${report.controllable.total} 通过；平台限制：${report.platform.total} 项（缺失 ${report.platform.missing}）`,
    `- 结论：${report.result}`,
    "",
    "## 可控头（缺失 fail）",
    "",
    "| 源 | 资源 | 状态 | 头 | 实际值 | 结果 |",
    "|---|---|---:|---|---|---|",
    ...report.controllable.items.map(line),
    "",
    "## 平台限制（缺失只 warn）",
    "",
    "| 源 | 资源 | 状态 | 头 | 实际值 | 结果 |",
    "|---|---|---:|---|---|---|",
    ...report.platform.items.map(line),
    "",
    "## SRI（外链 JS/CSS，缺失/哈希不符 fail）",
    "",
    `- 覆盖：${report.sri.covered}/${report.sri.total}；缺 integrity：${report.sri.missing}；哈希不符：${report.sri.mismatch}；问题：${report.sri.issues.length}`,
    `- integrity.json：${report.integrityPath}${report.integrityError ? `（${report.integrityError}）` : ""}`,
    "",
    "| 文件 | 标签数 | sha384 | 结果 |",
    "|---|---:|---|---|",
    ...report.sri.assets.map((asset) => `| ${asset.file} | ${asset.tags} | \`${asset.integrity}\` | ${asset.integrityOk && asset.crossoriginOk && asset.jsonOk ? "ok" : "bad"} |`),
    "",
    "## CSP（meta 缺指令 fail）",
    "",
    `- 指令数：${report.csp.count}；要求六条：${CSP_REQUIRED.join(" / ")}`,
    `- 缺失：${report.csp.missing.join("、") || "无"}；过宽来源：${report.csp.broadSources.join("、") || "无"}`,
    `- frame-ancestors 写进 meta 不生效；只能由 nginx 响应头承担（meta 中${report.csp.frameAncestorsInMeta ? "检测到，浏览器会忽略" : "未写"}）。`,
    "",
    `> Pages \`_headers\` 声明文件：${report.pagesHeadersFile.ok ? "可取到且包含关键声明" : "缺失或不完整"}（${report.pagesHeadersFile.status}）。`,
    "> GitHub Pages 不读取 `_headers`；文件可取到不等于响应头生效，不能把平台限制写成已修复。",
    "",
  ].join("\n");
  fs.writeFileSync(mdFile, md);
  return { json: OUT_JSON, md: mdFile };
}

// ---------- 负例自检（不联网，保证门禁本身可测） ----------
if (process.argv.includes("--selftest-controllable-missing")) {
  const fixture = evaluate(SELF_POLICY[0], { status: 200, headers: { "cache-control": "max-age=600" }, finalUrl: "https://example.invalid/" });
  const bad = fixture.state !== "present";
  console.log(`CHECK_HEADERS selftest controllable_missing=${bad ? 1 : 0} exit=1`);
  process.exit(bad ? 1 : 0);
}
if (process.argv.includes("--selftest-platform-warning")) {
  const fixture = evaluate(PLATFORM_POLICY[0], { status: 200, headers: { "cache-control": "public, max-age=604800" }, finalUrl: "https://example.invalid/" });
  const bad = fixture.state !== "present";
  console.log(`CHECK_HEADERS selftest platform_missing=${bad ? 1 : 0} exit=0`);
  process.exit(0);
}

// v3.4.92：SRI / CSP 的三条负例。都只用本地真实 bundle 与字符串夹具，
// 不依赖 CDN；失败分支必须 exit 1，防止门禁“看起来接了、其实没拦住”。
const SRI_SAMPLE = "js/main.bundle.js";
const SRI_SAMPLE_URL = `https://cdn.jsdelivr.net/gh/pixian5/gayme@selftest/${SRI_SAMPLE}`;
const SRI_SAMPLE_HASH = sha384(fs.readFileSync(path.join(ROOT, SRI_SAMPLE)));

if (process.argv.includes("--selftest-sri-missing")) {
  const audit = auditSri(
    `<script src="${SRI_SAMPLE_URL}" crossorigin="anonymous"></script>`,
    { assets: [{ file: SRI_SAMPLE, integrity: SRI_SAMPLE_HASH }] },
  );
  const bad = !audit.ok && audit.missing > 0;
  console.log(`CHECK_HEADERS selftest sri_missing=${bad ? 1 : 0} missing=${audit.missing} exit=1`);
  process.exit(bad ? 1 : 0);
}
if (process.argv.includes("--selftest-sri-tampered")) {
  const audit = auditSri(
    `<script src="${SRI_SAMPLE_URL}" integrity="sha384-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" crossorigin="anonymous"></script>`,
    { assets: [{ file: SRI_SAMPLE, integrity: SRI_SAMPLE_HASH }] },
  );
  const bad = !audit.ok && audit.mismatch > 0;
  console.log(`CHECK_HEADERS selftest sri_tampered=${bad ? 1 : 0} mismatch=${audit.mismatch} exit=1`);
  process.exit(bad ? 1 : 0);
}
if (process.argv.includes("--selftest-csp-missing")) {
  const audit = auditCsp(
    '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\'; img-src \'self\'; connect-src \'self\'">',
  );
  const bad = !audit.ok && audit.missing.includes("font-src");
  console.log(`CHECK_HEADERS selftest csp_missing=${bad ? 1 : 0} missing=${audit.missing.join(",")} exit=1`);
  process.exit(bad ? 1 : 0);
}

// ---------- 真实网络检查 ----------
const cache = new Map();
async function fetchOnce(url, options) {
  const key = `${url}|${options.follow}|${options.readText}`;
  if (!cache.has(key)) cache.set(key, await request(url, options));
  return cache.get(key);
}

// jsDelivr HTML 不跟随跳转：CDN 边缘既可能 200 直出，也可能 301 到 raw；
// 这里固定看边缘第一跳，避免两种缓存态把“平台限制”误判成已修复。
const jsdHtml = await fetchOnce(`${JSDELIVR}index.html`, { follow: false });
const jsdJs = await fetchOnce(`${JSDELIVR}js/main.bundle.js`, { follow: true });
const jsdCss = await fetchOnce(`${JSDELIVR}css/style.css`, { follow: true });
const pagesHtml = await fetchOnce(PAGES, { follow: true });
const pagesJs = await fetchOnce(`${PAGES}js/main.bundle.js`, { follow: true });
const pagesCss = await fetchOnce(`${PAGES}css/style.css`, { follow: true });
const selfHtml = await fetchOnce(`${SITE}/`, { follow: true });
const pagesHeaders = await fetchOnce(PAGES_HEADERS_FILE.url, { follow: true, readText: true });

const responses = {
  "jsd-html-no-cache": jsdHtml,
  "jsd-html-csp": jsdHtml,
  "jsd-js-immutable": jsdJs,
  "jsd-css-immutable": jsdCss,
  "pages-html-no-cache": pagesHtml,
  "pages-html-csp": pagesHtml,
  "pages-html-xcto": pagesHtml,
  "self-html-no-cache": selfHtml,
  "self-html-csp": selfHtml,
  "self-html-hsts": selfHtml,
  "self-html-xcto": selfHtml,
  "self-html-referrer": selfHtml,
};

const platformItems = PLATFORM_POLICY.map((item) => evaluate(item, responses[item.id]));
const controllableItems = SELF_POLICY.map((item) => evaluate(item, responses[item.id]));

// Pages _headers 文件是可控制品，不是“响应头已生效”。
const pagesHeadersMissing = PAGES_HEADERS_FILE.required.filter((token) => !pagesHeaders.body.includes(token));
const pagesHeadersFile = {
  ...PAGES_HEADERS_FILE,
  status: pagesHeaders.status,
  ok: pagesHeaders.status === 200 && pagesHeadersMissing.length === 0,
  missing: pagesHeadersMissing,
  error: pagesHeaders.error || null,
};
controllableItems.push({
  id: PAGES_HEADERS_FILE.id,
  side: "Pages",
  kind: "declaration",
  label: "_headers",
  url: PAGES_HEADERS_FILE.url,
  header: "文件内容",
  check: "present",
  owner: "self",
  status: pagesHeaders.status,
  actual: pagesHeadersFile.ok ? "关键声明齐全" : `缺少 ${pagesHeadersMissing.join("、")}`,
  state: pagesHeadersFile.ok ? "present" : (pagesHeaders.status >= 400 ? "unavailable" : "missing"),
  finalUrl: PAGES_HEADERS_FILE.url,
  error: pagesHeaders.error || null,
});

const localHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const integrityPath = path.join(ROOT, "integrity.json");
let integrityDoc = { assets: [] };
let integrityError = null;
try {
  integrityDoc = JSON.parse(fs.readFileSync(integrityPath, "utf8"));
} catch (error) {
  integrityError = error.code === "ENOENT" ? "integrity.json 不存在" : String(error.message || error);
}
const sri = auditSri(localHtml, integrityDoc);
const csp = auditCsp(localHtml);

const platform = summarize(platformItems);
const controllable = summarize(controllableItems);
const unavailable = [pagesJs, pagesCss].filter((x) => x.error || x.status === 0 || x.status >= 400).length;
const localFailed = (sri.ok ? 0 : 1) + (csp.ok ? 0 : 1);
const failed = controllable.missing + controllable.unavailable + localFailed;
const result = failed === 0 ? "pass" : "fail";
const report = {
  version: VERSION,
  generatedAt: new Date().toISOString(),
  site: SITE,
  commit: COMMIT,
  policy: "controllable headers + SRI + CSP missing => fail; platform missing => warn only; --warn-only never blocks release",
  result,
  controllable: { ...controllable, items: controllableItems },
  platform: { ...platform, items: platformItems },
  sri,
  csp,
  integrityPath: path.relative(ROOT, integrityPath),
  integrityError,
  pagesHeadersFile,
  unavailable,
};
const files = writeReport(report);

console.log(`CHECK_HEADERS version=${VERSION} site=${SITE}`);
console.log(`CHECK_HEADERS controllable=${controllable.passed}/${controllable.total} missing=${controllable.missing} unavailable=${controllable.unavailable}`);
console.log(`CHECK_HEADERS platform=${platform.total} missing=${platform.missing} present=${platform.present} unavailable=${platform.unavailable} (warn only)`);
console.log(`CHECK_HEADERS sri=${sri.covered}/${sri.total} missing=${sri.missing} mismatch=${sri.mismatch} issues=${sri.issues.length}${integrityError ? ` integrity_error=${integrityError}` : ""}`);
console.log(`CHECK_HEADERS csp=${csp.count} directives required=${CSP_REQUIRED.length - csp.missing.length}/${CSP_REQUIRED.length} missing=${csp.missing.join(",") || "none"} broad=${csp.broadSources.join(",") || "none"}`);
console.log(`CHECK_HEADERS pages_headers_file=${pagesHeadersFile.ok ? "ok" : "bad"} status=${pagesHeadersFile.status} unavailable_pages_assets=${unavailable}`);
console.log(`CHECK_HEADERS result=${result} warn_only=${WARN_ONLY}`);
console.log(`CHECK_HEADERS report=${files.json} ${files.md}`);

if (result === "fail" && WARN_ONLY) {
  console.log("CHECK_HEADERS WARN 可控头缺失，但 --warn-only 不阻断发布");
  process.exit(0);
}
process.exit(result === "fail" ? 1 : 0);
