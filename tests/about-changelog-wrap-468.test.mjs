/* ========================================
   v3.5.468 契约：关于页「版本更新」展开后，长英文串把面板撑出横向滚动

   现象（320×480@130%）：展开 #about-changelog 后 #overlay-body scrollWidth 419 > clientWidth 299，
   更新日志里 `GAYME_RETRY_SLEEP/GAYME_VERIFY_SLEEP`、多档视口串、`zlibSync/unzlibSync/...`
   等无空格长串没有断点，整行文字越过面板右沿被切，面板还能左右横滑。
   修法：给 #about-changelog-body 开 overflow-wrap:anywhere + word-break:break-word。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");
const about = fs.readFileSync(path.join(ROOT, "js/ui/about-route.js"), "utf8");

test("① #about-changelog-body 必须允许长串折断（源样式 + 压缩样式都在）", () => {
  const m = /#about-changelog-body\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 #about-changelog-body 规则");
  const body = m[1];
  assert.match(body, /overflow-wrap:\s*anywhere/, "必须 overflow-wrap:anywhere（break-word 之外再加保险）");
  assert.match(body, /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /#about-changelog-body\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
  // 规则不能只藏在媒体查询内（所有视口都会展开版本更新）
  const at = style.indexOf("#about-changelog-body {");
  const lineStart = style.lastIndexOf("\n", at);
  assert.ok(!/^\s{2}/.test(style.slice(lineStart + 1, at)), "规则应在顶层，不能在 @media 缩进里");
});

test("② 缺陷素材确实存在：更新日志里有多条含无空格长英文串，且容器没有 nowrap", () => {
  // 根因样本：这些无空格 token 在 231px 宽、14.95px 字号下超过一行宽（实测 385px）
  assert.match(engine, /GAYME_RETRY_SLEEP\/GAYME_VERIFY_SLEEP/, "样本 GAYME_RETRY_SLEEP/GAYME_VERIFY_SLEEP 应保留");
  assert.match(engine, /zlibSync\/unzlibSync\/strToU8\/strFromU8/, "样本 zlibSync/... 应保留");
  const bodyStyle = /id="about-changelog-body"[^>]*style="([^"]*)"/.exec(about);
  assert.ok(bodyStyle, "about-route.js 应保留 #about-changelog-body");
  assert.ok(!/white-space:\s*nowrap/.test(bodyStyle[1]), "#about-changelog-body 不能 nowrap");
});
