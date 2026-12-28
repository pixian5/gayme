/* ========================================
   v3.5.420 契约：送焦点进面板时不许替玩家滚动内容
   —— 背景：v3.5.419 给关键词面板加了「✦ 尚缺材料」折叠按钮（面板里第一个可聚焦元素）。
      打开 🔑 面板时 ensureOverlayFocus 把焦点送进去，浏览器 focus() 默认把目标滚进视野 ——
      320×480@130% 下按钮在内容 330px 处，面板被自动滚到 330，顶部的「✦ 收集进度」与
      首次进入引导行被顶出视口（实测提示行 top=-87），新玩家看到的是「不划屏啥也没有」。
   —— 做法：ensureOverlayFocus 统一 focus({ preventScroll: true })：焦点进面板，滚动位置不动。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const engine = read("js/engine.js");

test("v3.5.420：ensureOverlayFocus 的 focus 必须带 preventScroll", () => {
  const start = engine.indexOf("function ensureOverlayFocus() {");
  assert.notEqual(start, -1, "找不到 ensureOverlayFocus");
  const body = engine.slice(start, start + 1400);
  assert.match(body, /focus\?\.\(\{ preventScroll: true \}\)/, "焦点注入不再阻止滚动 —— 打开面板会被自动滚到中部");
  assert.doesNotMatch(body, /target\?\.focus\?\.\(\)/, "仍在用会滚动的裸 focus() 调用");
});
