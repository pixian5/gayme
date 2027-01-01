/* ========================================
   v3.5.473 契约：账号归属冲突区与 #flash-hint 的长串横向溢出

   现象（320×480@130%）：
   ① 账号冲突块正文含 20 位用户名（<b> 内无空格），.acct-conflict scrollWidth 397 > clientWidth 223，
      #overlay-body 435/299，整个设置面板出现横向滚动；
   ② 存档重命名（上限 20 位）后点标题查看全名，flashHint 显示「20 个 W · 快存」，
      #flash-hint scrollWidth 360 > clientWidth 286。
   修法：.acct-conflict 与 #flash-hint 均加 overflow-wrap:anywhere + word-break:break-word。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");

test("① .acct-conflict 必须允许长串折断（源样式 + 压缩样式）", () => {
  const m = /\.acct-conflict\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .acct-conflict 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "冲突区正文需要 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /\.acct-conflict\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
});

test("② #flash-hint 必须允许长串折断且宽度仍受 maxWidth 约束", () => {
  const m = /#flash-hint\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 #flash-hint 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "提示条需要 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /#flash-hint\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
  assert.match(engine, /hint\.style\.maxWidth\s*=/, "layoutFlashHint 应继续按视口夹 maxWidth");
});

test("③ 冲突区确实渲染 20 位用户名，提示条确实展示存档完整名字", () => {
  assert.match(account, /class="acct-conflict"[\s\S]*?esc\(state\.ownerMismatch\)/, "冲突区应展示 ownerMismatch 用户名");
  assert.match(account, /class="acct-conflict"[\s\S]*?esc\(u\.username\)/, "冲突区应展示当前账号用户名");
  assert.match(panels, /flashHint\(name,\s*1200,\s*true\)/, "点按存档标题应 flashHint 完整存档名");
  assert.match(panels, /const fullName = `\$\{data\.name \|\| data\.sceneLabel \|\| "未知场景"\}/, "完整存档名应包含玩家命名");
});
