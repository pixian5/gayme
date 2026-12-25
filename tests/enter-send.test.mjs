// v3.5.340 契约：软键盘「发送」键必须有反应（Enter 寄出），且不能误伤换行与拼音选词
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

const freeBlock = (() => {
  // 键盘绑定在 sendBtn.onclick 之后（约 2.5k 字符外），窗口要够宽
  const i = engine.indexOf('wrap.appendChild(sendBtn);');
  assert.ok(i > 0, "定位自由写信的寄出按钮失败");
  return engine.slice(i, i + 900);
})();

test("自由写信：Enter 寄出，且要防住拼音选词与换行组合键", () => {
  const b = freeBlock;
  assert.match(b, /addEventListener\("keydown"/, "必须有键盘处理");
  assert.match(b, /e\.key !== "Enter"/, "只认 Enter");
  assert.match(b, /e\.isComposing \|\| e\.keyCode === 229/, "拼音选词中的 Enter 不能当寄出（两道判断）");
  assert.match(b, /e\.shiftKey \|\| e\.altKey \|\| e\.ctrlKey \|\| e\.metaKey/, "带修饰键要留给换行/系统快捷键");
  assert.match(b, /e\.preventDefault\(\)/, "要吃掉这次 Enter，否则还会插入换行");
  assert.match(b, /sendBtn\.click\(\)/, "复用寄出按钮同一套流程，不要另写一份");
});

test("收件箱自由回复：同一套（Enter 寄出 + 组合输入保护 + enterkeyhint）", () => {
  const start = panels.indexOf("function showInboxReply(msg) {");
  const body = panels.slice(start, panels.indexOf("function renderMoments() {"));
  const i = body.indexOf('ta.setAttribute("enterkeyhint", "send")');
  assert.ok(i > 0, "收件箱输入框要标明发送键");
  const block = body.slice(i, i + 700);
  assert.match(block, /addEventListener\("keydown"/, "必须有键盘处理");
  assert.match(block, /e\.isComposing \|\| e\.keyCode === 229/, "组合同样要防");
  assert.match(block, /send\.click\(\)/, "复用寄出按钮");
});
