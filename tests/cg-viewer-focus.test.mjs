/* ========================================
   v3.5.358 契约：CG 大图查看器的键盘闭环
   —— 背景：查看器是 z-index 60 的模态，但它**不在 #overlay 里**，
      引擎那段「有浮层就抢 Tab / Esc 关浮层」会把它整个跳过：
        · Tab 被 ensureOverlayFocus() 拽回背后的面板（焦点环跑出对话框）；
        · Esc 关掉的是背后的图鉴面板，大图还开着；
        · 关闭后焦点丢到 <body>，键盘玩家每关一张就要从页面开头重新 Tab。
      这组断言只锁「做法」，几何与真实焦点落点由 qa-results/tmp-358focus.mjs /
      tmp-358ctx.mjs 实测把关（见 qa-results/cg-viewer-focus-358.json）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const engine = read("js/engine.js");
const panels = read("js/ui/panels.js");
const css = read("css/style.css");

test("大图层盖在面板之上（z-index 60 > #overlay 50）", () => {
  const block = css.slice(css.indexOf(".cg-viewer-layer {"), css.indexOf(".cg-viewer-layer {") + 240);
  assert.match(block, /z-index:\s*60/, "大图层应 z-index:60，否则只能先关面板才看得见大图");
});

test("openCgViewer 接受 returnFocus 并在关闭时归还焦点", () => {
  assert.match(engine, /function openCgViewer\(startId, opts\)/);
  assert.match(engine, /opts\.returnFocus/);
  assert.match(engine, /const canFocus = \(node\) =>/, "要有「可聚焦」判据：display:none 祖先里的卡 focus() 会静默失败");
  assert.match(engine, /if \(canFocus\(returnFocus\)\) \{ returnFocus\.focus\(\); return; \}/);
  assert.match(engine, /#top-bar button\[data-menu="cg"\]/, "面板已关时应退回顶栏图鉴按钮，而不是把焦点丢给 <body>");
});

test("查看器困住 Tab：层内 Tab / Shift+Tab 循环", () => {
  const fn = engine.indexOf("function openCgViewer(");
  assert.notEqual(fn, -1);
  const i = engine.indexOf("layer.onkeydown = (e) => {", fn);
  assert.notEqual(i, -1, "查看器应有 layer.onkeydown");
  const block = engine.slice(i, i + 1400);
  assert.match(block, /e\.key === "Tab"/);
  assert.match(block, /if \(e\.shiftKey\)/);
  assert.match(block, /last\.focus\(\)/);
  assert.match(block, /first\.focus\(\)/);
});

test("引擎的浮层按键处理要给大图让路", () => {
  const i = engine.indexOf('document.addEventListener("keydown", (e) => {');
  assert.notEqual(i, -1);
  const head = engine.slice(i, i + 700);
  assert.match(head, /if \(document\.getElementById\("cg-viewer-layer"\)\) return;/,
    "大图打开时不能让 #overlay 那段抢 Tab / 把 Esc 当关面板");
});

test("图鉴开大图不再先关面板（否则丢了列表位置）", () => {
  const i = panels.indexOf("openCgViewer(card.dataset.cg");
  assert.notEqual(i, -1);
  const line = panels.slice(panels.lastIndexOf("\n", i) + 1, panels.indexOf("\n", i));
  assert.doesNotMatch(line, /closeOverlay\(\)/, "大图层已提到 z-index 60，开大图时不该关掉图鉴面板");
  assert.match(line, /returnFocus: card/);
});

test("教程层被浮层盖住时不再吃 Enter / 空格", () => {
  const i = engine.indexOf("const onKey = (e) => {");
  assert.notEqual(i, -1);
  const block = engine.slice(i, i + 900);
  assert.match(block, /#overlay:not\(\.hidden\)/, "教程层是 document capture + 无条件 stopPropagation，被盖住时必须让路");
});
