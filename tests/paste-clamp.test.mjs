// v3.5.339 契约：粘贴超长文本被 maxlength 截断时，必须告诉玩家被截了多少
// 实测：粘贴 336 字进 200 字上限的写信框只进 200 字，原实现一句提示都没有。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

const grab = (src, anchor, len = 900) => {
  const i = src.indexOf(anchor);
  assert.ok(i > 0, `定位失败：${anchor}`);
  return src.slice(i, i + len);
};

test("自由写信（200 上限）：粘贴超限要算出被截字数并提示", () => {
  const block = grab(engine, 'ta.addEventListener("paste", (ev) => {');
  assert.match(block, /getData\("text"\)/, "要读剪贴板真实长度，不能只看戳进去的结果");
  assert.match(block, /ta\.selectionEnd[\s\S]{0,60}ta\.selectionStart/, "要扣掉被替换的选中区，否则提示数字偏大");
  assert.match(block, /willBe > ta\.maxLength/, "只有真的超限才提示，正常粘贴不该打扰");
  assert.match(block, /const dropped = willBe - ta\.maxLength/, "要算出被截掉多少字");
  assert.match(block, /没有写入/, "提示要明确说「没有写入」，否则玩家以为贴成功了");
});

test("自由写信：字数计数到顶要变色（长信写满一眼可见）", () => {
  const block = grab(engine, "ta.oninput = () => {", 500);
  assert.match(block, /hint\.style\.color/, "到顶要有视觉区分");
  assert.match(block, /ta\.value\.length >= ta\.maxLength/, "判据用 maxLength，不写死 200");
});

test("收件箱自由回复（160 上限）：同样要给超限提示（这块连字数计数都没有，更不能静默）", () => {
  const start = panels.indexOf("function showInboxReply(msg) {");
  const body = panels.slice(start, panels.indexOf("function renderMoments() {"));
  const block = body.slice(body.indexOf('ta.addEventListener("paste", (ev) => {'));
  assert.ok(block.length > 100, "收件箱也要有 paste 处理");
  assert.match(block.slice(0, 800), /willBe > ta\.maxLength/, "同样只在超限时提示");
  assert.match(block.slice(0, 800), /没有写入/, "同样要说清没有写入");
  assert.match(block.slice(0, 800), /ta\.maxLength/, "文案里的上限要跟着 maxLength，不写死数字");
});
