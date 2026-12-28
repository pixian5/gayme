// v3.5.338 契约：overlay 面板的焦点陷阱必须真的生效
// 陷阱（bindOverlayKeys）绑在 #overlay 的 keydown 上，只有焦点在面板里才收得到；
// openOverlay 里的 focus() 发生在渲染之前，七类面板渲染后焦点落在 body，
// 第一次 Tab 就被浏览器送去背后工具栏，陷阱整段失效。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

test("渲染完要把焦点送进面板（不能停在 body）", () => {
  const fnAt = engine.indexOf("function ensureOverlayFocus() {");
  assert.ok(fnAt > 0, "必须有 ensureOverlayFocus");
  const fn = engine.slice(fnAt, fnAt + 900);
  assert.match(fn, /el\.overlay\.classList\.contains\("hidden"\)/, "面板没开就不动焦点");
  assert.match(fn, /el\.overlay\.contains\(active\)/, "已经在面板内则不打扰");
  assert.match(fn, /\.overlay-close/, "没有可聚焦内容时退到关闭按钮");
  // v3.5.420：focus 必须真的调，但带 { preventScroll: true }（否则打开面板会被浏览器滚到中部）
  assert.match(fn, /\.focus\?\.\(\{ preventScroll: true \}\)/, "必须真的 focus 且不替玩家滚动");

  // 调用点必须在 openOverlay 函数体内、渲染与滚动测量之后
  const openAt = engine.indexOf("function openOverlay(type) {");
  const body = engine.slice(openAt, engine.indexOf("function ensureOverlayFocus() {"));
  const scrollAt = body.indexOf("watchOverlayScroll();");
  const callAt = body.indexOf("ensureOverlayFocus();");
  assert.ok(scrollAt > 0, "openOverlay 里必须有 watchOverlayScroll");
  assert.ok(callAt > scrollAt, "ensureOverlayFocus 必须在 openOverlay 内、渲染与滚动测量之后调用");
});

test("全局 Tab 兜底：焦点落在面板外时先送回面板", () => {
  const at = engine.indexOf('// 快捷键\n  document.addEventListener("keydown", (e) => {');
  const handler = engine.slice(at, at + 1600);
  const i = handler.indexOf('e.key === "Tab"');
  assert.ok(i > 0, "必须有 Tab 兜底");
  const block = handler.slice(i - 200, i + 260);
  assert.match(block, /!el\.overlay\.contains\(document\.activeElement\)/, "只在焦点确实在外时介入");
  assert.match(block, /e\.preventDefault\(\)/, "要吃掉这次 Tab，否则浏览器仍会移去背景");
  assert.match(block, /ensureOverlayFocus\(\)/, "复用同一套聚焦逻辑");
});

test("既有的焦点陷阱与关闭后焦点归还不能被破坏", () => {
  assert.match(engine, /function bindOverlayKeys\(\)/, "陷阱本身要还在");
  assert.match(engine, /dataset\.keysBound = "1"/, "陷阱只能绑一次");
  assert.match(engine, /overlayReturnFocus/, "关闭后仍要归还原焦点");
});
