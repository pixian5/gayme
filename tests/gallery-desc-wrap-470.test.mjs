/* ========================================
   v3.5.470 契约：关键词面板「记忆片段」卡片描述的长无空格串把面板撑出横向溢出

   现象（320×480@130%）：玩家回复命中关键词后整段回复会 saveMemory，卡片描述取前 50 字；
   含长 URL / 连续英文时 .g-desc scrollWidth 419 > clientWidth 225、.gallery-card 431/249、
   #overlay-body 456/299，整块关键词面板可横滑。
   修法：.gallery-card .g-desc 加 overflow-wrap:anywhere + word-break:break-word（不动 .g-type）。
   qa-clip 有内容态造数补一条长串记忆，整体横溢判据可直接拦住回归。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
const qaClip = fs.readFileSync(path.join(ROOT, "tools/qa-clip.mjs"), "utf8");

test("① .gallery-card .g-desc 必须允许长串折断（源样式 + 压缩样式都在）", () => {
  const m = /\.gallery-card \.g-desc\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .gallery-card .g-desc 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "描述必须 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /\.gallery-card \.g-desc\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
  // 不把 anywhere 扩散到 .g-type（v3.5.328 契约：加断行点会让类型行贪心折成多行）
  const typeRule = /\.gallery-card \.g-type\s*\{([^}]*)\}/.exec(style);
  assert.ok(typeRule, "应有 .gallery-card .g-type 规则");
  assert.ok(!/overflow-wrap:\s*anywhere/.test(typeRule[1]), ".g-type 不应加 anywhere");
});

test("② 记忆片段确实来自玩家整段输入并渲染进 .gallery-card .g-desc", () => {
  assert.match(panels, /Saves\.saveMemory\(memId, v, matched\[0\]\.memoryTitle\)/, "收件箱回复命中后应把整段 v 存为记忆");
  assert.match(panels, /const desc = sliceByCodePoint\(m\.text, 50\);/, "记忆卡片描述应取玩家文本前 50 个码点");
  assert.match(panels, /class="g-desc">\$\{escapeHtml\(desc\.text\)\}\$\{desc\.truncated \? '…' : ''\}/, "记忆卡片描述按码点渲染并补省略号");
});

test("③ qa-clip 有内容态造数包含长串记忆，防止再漏扫", () => {
  assert.match(qaClip, /__qa_long_memory__/, "应造一条带长 URL 的记忆片段");
  assert.match(qaClip, /saveMemory\("__qa_long_memory__", "[^"]*https:\/\/example\.com\//, "长串记忆应含无空格 URL");
});
