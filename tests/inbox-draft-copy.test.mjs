// v3.5.335 契约：过期草稿要能一键复制走（手机上长按选 160 字太难操作）
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const start = panels.indexOf("function showInboxReply(msg) {");
const end = panels.indexOf("function renderMoments() {");
const body = panels.slice(start, end);

test("复制帮助函数：优先 clipboard，失败退回 execCommand，两条路都要能收尾", () => {
  const fn = panels.slice(panels.indexOf("function copyPlainText(text, done) {"),
    panels.indexOf("function copyPlainText(text, done) {") + 1200);
  assert.ok(fn.length > 200, "必须能定位 copyPlainText");
  assert.match(fn, /navigator\.clipboard && navigator\.clipboard\.writeText/, "优先走 navigator.clipboard");
  assert.match(fn, /document\.execCommand\("copy"\)/, "失败要退回 execCommand（与 account.js 找回码同一套兜底）");
  assert.match(fn, /area\.remove\(\)/, "兜底的临时 textarea 必须回收，不能留在 DOM 里");
  assert.match(fn, /done\(true\)[\s\S]*done\(fallback\(\)\)/, "成功/失败都要回调，否则玩家点了没反应");
});

test("过期草稿块必须带「复制这段」按钮，且复制的是草稿原文", () => {
  const block = body.slice(body.indexOf("你写了一半（没能寄出）："), body.indexOf("} else {"));
  assert.match(block, /const copyMine = document\.createElement\("button"\)/, "必须真的渲染按钮");
  assert.match(block, /copyMine\.textContent = "复制这段"/, "按钮文案要一眼看懂");
  assert.match(block, /copyPlainText\(lostDraft\.text,[\s\S]{0,120}flashHint\(ok \? "已复制" : "复制失败，可长按选中这段文字"\)/,
    "必须复制草稿原文，并对成功/失败都给玩家一句反馈");
});
