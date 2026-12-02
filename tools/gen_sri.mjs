#!/usr/bin/env node
// v3.4.92：外链 JS/CSS 的 Subresource Integrity（SRI，子资源完整性）生成与校验。
//
// 为什么要单独落盘 integrity.json：
// - index.html 里的 SRI 只保护“这一次请求”，一旦构建脚本重写 script 标签就会丢；
// - integrity.json 记录每个本地资源文件的 sha384，check_headers 可以同时核对
//   “HTML 标签里的哈希”与“构建清单里的哈希”，资源改了却没有重算就会直接失败。
//
// 用法：
//   node tools/gen_sri.mjs                 # 扫描 index.html、写 integrity.json、注入 integrity+crossorigin
//   node tools/gen_sri.mjs --check         # 只校验，不写文件；失败 exit 1
//
// 注意：
// - 只处理外链（http/https）的 script、stylesheet、preload script/style；同源相对资源不需要 SRI。
// - 跨域 SRI 必须同时有 crossorigin="anonymous"，这里统一补齐。
// - frame-ancestors 不能写在 meta CSP 里，本轮只在注释和文档里说明，不塞进 meta。
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HTML_PATH = path.join(ROOT, "index.html");
const OUT_PATH = process.env.GAYME_INTEGRITY_PATH
  ? path.resolve(process.env.GAYME_INTEGRITY_PATH)
  : path.join(ROOT, "integrity.json");
const VERSION = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
const TAG_RE = /<(?:script|link)\b[^>]*>/gi;
const CHECK_ONLY = process.argv.includes("--check");

// 读取一个标签里的属性，不依赖属性顺序；值支持双引号、单引号与裸值。
export function attrsOf(tag) {
  const attrs = Object.create(null);
  const body = tag.replace(/^<\w+/, "").replace(/\/?>$/, "");
  const re = /\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const match of body.matchAll(re)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}

export function isExternal(url) {
  return /^(?:https?:)?\/\//i.test(String(url || ""));
}

// 把 jsDelivr（或任意 CDN）URL 映射回仓库里的 js/ 或 css/ 文件。
// 例如 .../gayme@e061199/js/app.chunk0.js?v=3.4.92 → js/app.chunk0.js
export function localRelFromUrl(url) {
  if (!isExternal(url)) return null;
  let parsed;
  try {
    parsed = new URL(url, "https://invalid.local/");
  } catch {
    return null;
  }
  const match = parsed.pathname.match(/\/(js|css)\/(.+)$/);
  if (!match) return null;
  let rel;
  try {
    rel = decodeURIComponent(`${match[1]}/${match[2]}`);
  } catch {
    return null;
  }
  if (rel.includes("\0") || rel.includes("\\") || rel.split("/").includes("..")) return null;
  return rel;
}

function classifyTag(tag) {
  const attrs = attrsOf(tag);
  if (/^<script\b/i.test(tag) && attrs.src && isExternal(attrs.src)) {
    return { kind: "js", url: attrs.src };
  }
  if (/^<link\b/i.test(tag)) {
    const rel = (attrs.rel || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (rel.includes("stylesheet") && attrs.href && isExternal(attrs.href)) {
      return { kind: "css", url: attrs.href };
    }
    // preload 不执行脚本，但它是同一份外链的“预取承诺”；
    // 也补 SRI，避免预取成功、真正执行时才发现哈希不对。
    if (rel.includes("preload") && ["script", "style"].includes(attrs.as) && attrs.href && isExternal(attrs.href)) {
      return { kind: attrs.as === "script" ? "js" : "css", url: attrs.href };
    }
  }
  return null;
}

export function sha384(buffer) {
  return `sha384-${crypto.createHash("sha384").update(buffer).digest("base64")}`;
}

function integrityMatches(value, expected) {
  return String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .some((item) => item === expected);
}

function readAsset(rel, { root = ROOT, readFile = fs.readFileSync } = {}) {
  const abs = path.resolve(root, rel);
  const rootAbs = path.resolve(root);
  if (!abs.startsWith(rootAbs + path.sep)) throw new Error(`资源越界：${rel}`);
  if (!fs.existsSync(abs)) throw new Error(`本地资源不存在：${rel}`);
  const buffer = readFile(abs);
  return { file: rel, integrity: sha384(buffer), bytes: buffer.length };
}

function setAttr(tag, name, value) {
  const re = new RegExp(`\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?`, "i");
  let out = tag.replace(re, "");
  const close = out.endsWith("/>") ? "/>" : ">";
  const body = out.slice(0, -close.length).replace(/\s+$/, "");
  return `${body} ${name}="${value}"${close}`;
}

// 校验 HTML 中每个外链 JS/CSS：
// 1) 标签必须有 integrity；
// 2) 标签哈希必须等于本地文件真实哈希；
// 3) 跨域标签必须有 crossorigin；
// 4) integrity.json 必须有同一文件的记录，且记录值与真实哈希一致。
// 返回的 covered 按“唯一文件”计数，而不是按标签次数；同一资源在 preload 与 script 出现两次只算 1。
export function auditSri(html, integrityDoc, { root = ROOT, readFile = fs.readFileSync } = {}) {
  const tags = [...String(html || "").matchAll(TAG_RE)].map((match) => match[0]);
  const byFile = new Map((integrityDoc?.assets || []).map((asset) => [asset.file, asset]));
  const resources = new Map();
  const issues = [];
  let missing = 0;
  let mismatch = 0;

  for (const tag of tags) {
    const info = classifyTag(tag);
    if (!info) continue;
    const rel = localRelFromUrl(info.url);
    if (!rel) {
      issues.push({ code: "unmapped", url: info.url });
      continue;
    }

    let actual;
    try {
      actual = readAsset(rel, { root, readFile });
    } catch (error) {
      issues.push({ code: "missing-file", file: rel, url: info.url, detail: String(error.message || error) });
      continue;
    }

    let item = resources.get(rel);
    if (!item) {
      item = {
        file: rel,
        url: info.url,
        integrity: actual.integrity,
        bytes: actual.bytes,
        tags: 0,
        integrityOk: true,
        crossoriginOk: true,
        jsonOk: true,
      };
      resources.set(rel, item);
    }
    item.tags += 1;

    const attrs = attrsOf(tag);
    const tagIntegrity = attrs.integrity || "";
    if (!tagIntegrity) {
      item.integrityOk = false;
      missing += 1;
      issues.push({ code: "missing-integrity", file: rel, url: info.url });
    } else if (!integrityMatches(tagIntegrity, actual.integrity)) {
      item.integrityOk = false;
      mismatch += 1;
      issues.push({ code: "hash-mismatch", file: rel, url: info.url, got: tagIntegrity, expected: actual.integrity });
    }

    if (!attrs.crossorigin) {
      item.crossoriginOk = false;
      issues.push({ code: "missing-crossorigin", file: rel, url: info.url });
    }

    const entry = byFile.get(rel);
    if (!entry) {
      item.jsonOk = false;
      issues.push({ code: "not-in-integrity-json", file: rel, url: info.url });
    } else if (entry.integrity !== actual.integrity) {
      item.jsonOk = false;
      issues.push({ code: "integrity-json-stale", file: rel, url: info.url, got: entry.integrity, expected: actual.integrity });
    }
  }

  const assets = [...resources.values()].sort((a, b) => a.file.localeCompare(b.file));
  const covered = assets.filter((asset) => asset.integrityOk && asset.crossoriginOk && asset.jsonOk).length;
  return {
    ok: issues.length === 0,
    total: assets.length,
    covered,
    missing,
    mismatch,
    issues,
    assets,
  };
}

// v3.4.92：meta CSP 的最低指令集。
// frame-ancestors 故意不在列表里：它写进 meta 会被浏览器忽略，只能走响应头；
// 这里只报告“是否误写进 meta”，不把它算作已覆盖。
export const CSP_REQUIRED = [
  "default-src",
  "script-src",
  "style-src",
  "img-src",
  "connect-src",
  "font-src",
];

function extractCspContent(html) {
  for (const match of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attrsOf(match[0]);
    if (String(attrs["http-equiv"] || "").toLowerCase() === "content-security-policy") {
      return attrs.content ?? "";
    }
  }
  return null;
}

// 校验 CSP 指令完整性，并顺手找出 * / http: 这类过宽来源。
// 注意：frame-ancestors 在 meta 中无效，不能据此认为防嵌入已完成；防嵌入仍看响应头。
export function auditCsp(html) {
  const content = extractCspContent(html);
  const directives = new Map();
  if (content !== null) {
    for (const part of content.split(";")) {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      directives.set(tokens[0].toLowerCase(), tokens.slice(1).join(" "));
    }
  }
  const missing = CSP_REQUIRED.filter((name) => !directives.has(name));
  const broadSources = [];
  for (const [name, value] of directives) {
    if (name === "frame-ancestors") continue;
    if (/(^|\s)\*(\s|$)/.test(value) || /(^|\s)http:(\s|$)/.test(value) || /(^|\s)https:(\s|$)/.test(value)) {
      broadSources.push(name);
    }
  }
  return {
    ok: content !== null && missing.length === 0 && broadSources.length === 0,
    present: content !== null,
    content: content ?? "",
    count: directives.size,
    required: CSP_REQUIRED,
    missing,
    broadSources,
    frameAncestorsInMeta: directives.has("frame-ancestors"),
    directives: [...directives.keys()],
  };
}

function build() {
  let html = fs.readFileSync(HTML_PATH, "utf8");

  // --check 只核对磁盘上现有 HTML 与 integrity.json，不能先生成一遍再自检，
  // 否则“页面没写 integrity”也会被内存里的注入结果骗过。
  if (CHECK_ONLY) {
    if (!fs.existsSync(OUT_PATH)) throw new Error(`缺少 ${path.relative(ROOT, OUT_PATH)}，请先运行 node tools/gen_sri.mjs`);
    const doc = JSON.parse(fs.readFileSync(OUT_PATH, "utf8"));
    const audit = auditSri(html, doc);
    if (!audit.ok) {
      const detail = audit.issues.slice(0, 8).map((issue) => `${issue.code}:${issue.file || issue.url}`).join("; ");
      throw new Error(`SRI 校验失败：${detail}`);
    }
    console.log(`SRI 校验通过 ${audit.covered}/${audit.total} 唯一外链；integrity.json=${path.relative(ROOT, OUT_PATH)}`);
    return;
  }

  const assets = new Map();
  let updatedTags = 0;

  html = html.replace(TAG_RE, (tag) => {
    const info = classifyTag(tag);
    if (!info) return tag;
    const rel = localRelFromUrl(info.url);
    if (!rel) throw new Error(`无法把外链映射到本地文件：${info.url}`);
    let asset = assets.get(rel);
    if (!asset) {
      asset = readAsset(rel);
      asset.url = info.url;
      assets.set(rel, asset);
    }
    let out = setAttr(tag, "integrity", asset.integrity);
    out = setAttr(out, "crossorigin", "anonymous");
    updatedTags += 1;
    return out;
  });

  const doc = {
    version: VERSION,
    algorithm: "sha384",
    generatedBy: "tools/gen_sri.mjs",
    assets: [...assets.values()]
      .map(({ file, url, integrity, bytes }) => ({ file, url, integrity, bytes }))
      .sort((a, b) => a.file.localeCompare(b.file)),
  };

  const audit = auditSri(html, doc);
  if (!audit.ok) {
    const detail = audit.issues.slice(0, 8).map((issue) => `${issue.code}:${issue.file || issue.url}`).join("; ");
    throw new Error(`SRI 自检失败：${detail}`);
  }

  if (!CHECK_ONLY) {
    fs.writeFileSync(OUT_PATH, JSON.stringify(doc, null, 2) + "\n");
    fs.writeFileSync(HTML_PATH, html);
  }
  console.log(`SRI ${audit.covered}/${audit.total} 唯一外链，${updatedTags} 个标签；integrity.json=${path.relative(ROOT, OUT_PATH)}`);
  if (audit.total === 0) console.log("SRI 没有外链 JS/CSS（同源资源不需要 SRI）");
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  try {
    build();
  } catch (error) {
    console.error(`SRI 失败：${error.message}`);
    process.exit(1);
  }
}
