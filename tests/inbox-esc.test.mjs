// v3.5.336 契约：收件箱回信卡上按 ESC 只能关卡片，不能把人踢回标题页
// 背景：卡片挂在 #game（不是 #overlay），打开时还主动 closeOverlay()，
//   于是「有 overlay 关 overlay、否则回标题」那条规则把它当空气——
//   玩家焦点离开输入框后一按 ESC 就回标题，且回标题不自动存档。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

const handlerAt = engine.indexOf('// 快捷键\n  document.addEventListener("keydown", (e) => {');
/* v3.5.358：窗口 2400 → 3000。这条断言只关心「卡片判断排在回标题之前」的相对顺序，
   而 handler 开头新增了「CG 大图打开时让路」的一行守卫（+266 字符），把 backToTitle() 挤出了原窗口。 */
/* v3.5.361：改成结构性切片（到「回标题」分支之后 600 字符）。这条断言只关心相对顺序，
   而固定 3000 字符窗口已经因为「剧情互动层 Esc 兜底」这一块的插入被挤出 —— 每加一块就要改数字，
   不如直接定位到后标题分支。 */
const backAt = engine.indexOf("backToTitle();", handlerAt);
const handler = engine.slice(handlerAt, backAt + 600);

test("全局 keydown 里，收件箱回信卡先于「回标题」被处理", () => {
  assert.ok(handlerAt > 0, "必须能定位全局快捷键处理");
  const cardGuardAt = handler.indexOf('document.getElementById("inbox-reply-layer")');
  const backToTitleAt = handler.indexOf("backToTitle();");
  assert.ok(cardGuardAt > 0, "必须有「卡片存在时按 ESC」的处理");
  assert.ok(backToTitleAt > cardGuardAt, "卡片判断必须排在「回标题」之前，否则先被踢回标题");
  assert.match(handler.slice(cardGuardAt, cardGuardAt + 400), /e\.key === "Escape"/, "只在 ESC 上生效");
  assert.match(handler.slice(cardGuardAt, cardGuardAt + 400), /\.remove\(\)/, "ESC 要真的把卡片关掉");
});

test("打字中误按 ESC 不丢卡片（输入框里的按键仍被守卫拦住）", () => {
  const guardAt = handler.indexOf("isEditableTarget(e.target)");
  const cardGuardAt = handler.indexOf('document.getElementById("inbox-reply-layer")');
  assert.ok(guardAt > 0 && cardGuardAt > guardAt,
    "输入框守卫必须在卡片判断之前：焦点在 textarea 里按 ESC 不应关掉卡片");
});

test("关卡片走的是 showInboxReply 包装过的 remove（倒计时 timer 要一起清）", () => {
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  const start = panels.indexOf("function showInboxReply(msg) {");
  const body = panels.slice(start, panels.indexOf("function renderMoments("));
  assert.match(body, /layer\.remove\s*=\s*function/, "showInboxReply 必须包装 remove");
  assert.match(body, /if \(timer\) clearInterval\(timer\)/, "包装里必须清倒计时，否则关卡片后 timer 还在跑");
  assert.match(body, /layer\.id = "inbox-reply-layer"/, "卡片 id 要与全局快捷键里的判断一致");
});
