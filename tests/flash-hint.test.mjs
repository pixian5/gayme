// v3.5.433 契约：浮字提示条（#flash-hint）的位置必须随浮层面板「开 / 关」重算。
// 缺陷（截图实证 qa-results/shots-e2145/keywords-320x480@130.png）：玩家先看到
// 「🌸 林诗雨 发了新动态」，1.2 秒窗口内点开关键词面板，提示条仍钉在 top:88，
// 与「收集进度 · 关键词 0/11 · 合成 0/11 · 记忆 0 段」那张卡片重叠 13494px²，两行字叠成一团。
// v3.5.395~3.5.399 做的「浮层打开时把提示条挪到面板下沿之外」只在「面板已开、提示后弹」时生效。
// 修法：把定位逻辑从 showHintNow 里抽成可重入的 layoutFlashHint()，显示时算一次、浮层开 / 关各再算一次。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("定位逻辑抽成了独立的 layoutFlashHint", () => {
  assert.match(engine, /function layoutFlashHint\(\) \{/, "要有 layoutFlashHint");
  const at = engine.indexOf("function layoutFlashHint()");
  const body = engine.slice(at, at + 4000);
  assert.match(body, /const openPanel = document\.querySelector\("#overlay:not\(\.hidden\) \.overlay-panel"\)/, "定位基准仍读当前面板矩形");
  assert.match(body, /hint\.style\.top = `\$\{top\}px`/, "要真的写 top");
});

test("提示显示时调用一次定位（不再内联整套计算）", () => {
  const at = engine.indexOf("function showHintNow(");
  assert.ok(at > 0, "要有 showHintNow");
  const body = engine.slice(at, at + 3000);
  assert.match(body, /layoutFlashHint\(\);/, "showHintNow 必须调用 layoutFlashHint");
  /* 防回退：原来内联的 openPanel 取值只该存在于 layoutFlashHint 里，showHintNow 里再出现就是又分叉了 */
  assert.doesNotMatch(body, /const openPanel = document\.querySelector/, "showHintNow 不该再自己算 openPanel");
});

test("浮层打开 / 关闭时各重算一次", () => {
  const openAt = engine.indexOf("function openOverlay(type)");
  const openBody = engine.slice(openAt, openAt + 6000);
  assert.match(openBody, /watchOverlayScroll\(\);\s*\n[\s\S]{0,300}?layoutFlashHint\(\);/, "openOverlay 渲染后要重定位");

  const closeAt = engine.indexOf("function closeOverlay()");
  const closeBody = engine.slice(closeAt, closeAt + 1200);
  assert.match(closeBody, /el\.overlay\.classList\.add\("hidden"\);[\s\S]{0,400}?layoutFlashHint\(\);/, "closeOverlay 收起面板后要归位");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:flash-hint": "node tools\/qa-flash-hint\.mjs"/, "package.json 要有 qa:flash-hint");
});
