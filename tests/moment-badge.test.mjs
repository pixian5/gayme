// v3.5.366 契约：朋友圈「新动态」红点改两段式（与图鉴同口径）
// 背景：v3.5.351 是「进朋友圈即视为看过、红点清零」，和 v3.5.363/364 在图鉴上修掉的是同一个错口径 ——
// 朋友圈是长列表（844×390@130% 首屏只看到一条的「卡头 + 正文前 2 行」），玩家滚两屏退出，
// 剩下没看的也被算成看过，顶栏 🌸 红点再也亮不起来。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("打开朋友圈只记 pending，不许在 openOverlay 里直接 markMomentsSeen", () => {
  const at = engine.indexOf('if (type === "moments") {');
  assert.ok(at > 0, "openOverlay 要有 moments 分支");
  const block = engine.slice(at, at + 400);
  assert.match(block, /momentPending = true;/, "打开只置 pending，红点继续亮");
  assert.doesNotMatch(block, /markMomentsSeen/, "打开面板时不许把动态标记成已看");
});

test("关闭面板才 markMomentsSeen + 刷新红点", () => {
  const at = engine.indexOf("if (momentPending) {");
  assert.ok(at > 0, "closeOverlay 要有 momentPending 分支");
  const block = engine.slice(at, at + 320);
  assert.match(block, /Saves\.markMomentsSeen\(/, "关闭时才标记已看");
  assert.match(block, /momentPending = false;/, "标记后复位");
  assert.match(block, /updateMomentsBadge\(\)/, "红点要跟着刷新");
});

test("没看过的动态挂「新」徽标，跟作者名并排（不压右上角时间）", () => {
  const at = panels.indexOf("function renderMoments(");
  assert.ok(at > 0);
  const block = panels.slice(at, at + 3000);
  assert.match(block, /new Set\(Saves\.getSeenMoments\(\)\)/, "按已看集合判未看");
  assert.match(block, /seenMomentIds\.has\(m\.id\) \? "" : '<span class="moment-new">新<\/span>'/, "未看的挂徽标");
  assert.match(css, /\.moment-new \{[\s\S]{0,300}display: inline-block/, "徽标是行内块");
  assert.match(css, /\.moment-new \{[\s\S]{0,300}margin-left/, "靠 margin 与名字并排，不用绝对定位");
});

test("图鉴那套「关闭才清零」语义不许被这轮改动破坏", () => {
  assert.match(engine, /if \(galleryPendingKind\) \{[\s\S]{0,200}markGallerySeen/, "图鉴仍关闭才标记");
  assert.match(engine, /if \(type === "gallery" \|\| type === "cg" \|\| type === "keywords"\) \{[\s\S]{0,120}galleryPendingKind = type;/, "图鉴打开仍只记 pending");
});
