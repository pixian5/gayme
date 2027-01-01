/* ========================================
   v3.5.472 契约：时光胶囊投递层回显玩家留言缺折行 + 只转义 <

   现象（320×480@130%）：玩家在时光胶囊最多写 60 字，第 5 天投递层把 c.message 塞进 innerHTML：
   .tc-deliver-msg scrollWidth 600 > clientWidth 231、.tc-deliver-scroll 613/254 出现横向滚动；
   消息里含 &copy; 等字符实体被浏览器解码（原文 60 字变 55 字、&copy; 变成 ©）。
   修法：.tc-deliver-msg 加 overflow-wrap:anywhere + word-break:break-word；
   渲染改用全量 escapeHtml（转义 & < > " '）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");

test("① .tc-deliver-msg 必须允许长串折断（源样式 + 压缩样式都在）", () => {
  const m = /\.tc-deliver-msg\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .tc-deliver-msg 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "玩家留言需要 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /\.tc-deliver-msg\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
});

test("② 投递层消息必须用全量 escapeHtml，不得再手工只替换 <", () => {
  assert.match(engine, /<div class="tc-deliver-msg">\$\{escapeHtml\(c\.message \|\| ""\)\}<\/div>/,
    "c.message 应经 escapeHtml 全量转义后渲染");
  assert.ok(!/tc-deliver-msg">\$\{\(c\.message \|\| ""\)\.replace\(\/<\/g/.test(engine),
    "不应保留只替换 < 的旧写法");
  assert.match(engine, /function escapeHtml\(s\) \{\s*return String\(s\)\.replace\(\/\[&<>"'\]\/g/,
    "escapeHtml 应覆盖 & < > 双引号 单引号");
});

test("③ 时光胶囊输入上限 60 字，投递层确实回显玩家原文", () => {
  const script = fs.readFileSync(path.join(ROOT, "js/script.js"), "utf8");
  assert.match(script, /timecapsule:\s*\{[\s\S]*?maxLength:\s*60/, "时光胶囊 maxLength 应为 60");
  assert.match(engine, /const capsHtml = caps\.map\(\(c, i\) =>/, "投递层应从胶囊记录构造消息");
});
