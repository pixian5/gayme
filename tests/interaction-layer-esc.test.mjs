// v3.5.361 契约：剧情互动浮层（梦境 / 时光胶囊投递 / 回响 / 气味闪回）按 Esc 不能掉回标题
// 背景：这四层挂在 #game，不在 #overlay，全局「Esc = 回标题」那条把它们当空气。
//   实测梦境层（有「✕ 醒来」）按 Esc 直接 backToTitle()，整局进度丢失（回标题不自动存档）。
// 坑：兜底必须写在 isEditableTarget 守卫之前 —— 场景卡是 role=button，写在守卫之后实测毫无反应。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const at = engine.indexOf('// 快捷键\n  document.addEventListener("keydown", (e) => {');
const handler = engine.slice(at, engine.indexOf("backToTitle();", at) + 600);

const blockStart = handler.indexOf('const dreamLayer = document.getElementById("game")');
// 块尾：真正「回标题」那一句之前（块里一律 return，不会走到底下的 backToTitle）
const blockEnd = handler.indexOf('if (e.key === "Escape") {\n      backToTitle();');
const block = handler.slice(blockStart, blockEnd > blockStart ? blockEnd : blockStart + 1600);

test("互动层 Esc 兜底必须排在 isEditableTarget 守卫之前", () => {
  const guardAt = handler.indexOf("const inTextEntry");
  assert.ok(guardAt > 0, "必须能定位 inTextEntry 守卫");
  assert.ok(blockStart > 0, "必须有互动层 Esc 兜底");
  assert.ok(blockStart < guardAt,
    "兜底要写在守卫之前：场景卡是 role=button，会被守卫直接 return（实测写在后面按 Esc 毫无反应）");
});

test("梦境层：有打开的场景卡先关卡，否则等同「✕ 醒来」，都不回标题", () => {
  assert.match(block, /document\.querySelector\("\.dream-layer"\)|querySelector\("\.dream-layer"\)/,
    "要识别梦境层");
  const cardAt = block.indexOf(".dream-scene-card");
  const wakeAt = block.indexOf("else dreamLayer.querySelector");
  assert.ok(cardAt > 0 && wakeAt > cardAt, "先判断场景卡，再回退到醒来按钮");
  assert.match(block.slice(0, wakeAt + 120), /return;/, "两条分支都要 return，不能落到回标题");
});

test("时光胶囊投递层：Esc 等同「读完」（走 .tc-deliver-close，会标记已投递）", () => {
  assert.match(block, /getElementById\("timecapsule-deliver-layer"\)/, "要识别投递层");
  assert.match(block, /\.tc-deliver-close"\)\?\.click\(\)/, "必须点「读完」，直接 remove 会让下次还弹");
});

test("回响 / 气味闪回：必选互动，只提示不关闭（关掉会让玩家卡在节点上）", () => {
  assert.match(block, /getElementById\("echo-layer"\)/, "要识别回响层");
  assert.match(block, /scent-recall-layer/, "要识别气味闪回层");
  const seg = block.slice(block.indexOf('if (document.getElementById("echo-layer")'));
  assert.match(seg, /flashAction\("请选择一项继续"\)/, "要给明确反馈");
  assert.doesNotMatch(seg.slice(0, 400), /\.remove\(\)/, "不能把层关掉");
});

test("梦境场景卡带 .dream-scene-card 类名（Esc 靠它精确识别）", () => {
  assert.match(engine, /txt\.className = "dream-scene-card"/, "场景卡必须带类名，否则 Esc 分不清关卡还是醒来");
});
