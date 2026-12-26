// v3.5.367 契约：浮层（#overlay）打开时，背景必须从无障碍树里摘掉
// 背景：trapFocusIn 只用 keydown 拦 Tab —— 键盘用户被关在面板里，读屏用户的虚拟光标却不受 keydown
// 约束。实测设置浮层打开期间可访问按钮名共 20 个，顶栏「朋友圈 / 存档 / 收件箱」一个不少，双击还能真触发。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

function ids() {
  const at = engine.indexOf("const OVERLAY_BG_IDS = [");
  assert.ok(at > 0, "要有 OVERLAY_BG_IDS 隐藏名单");
  const block = engine.slice(at, engine.indexOf("];", at));
  return [...block.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
}

test("隐藏名单覆盖顶栏、标题页、对话框、结局页", () => {
  const list = ids();
  for (const id of ["top-bar", "title-screen", "dialog-box", "ending-screen"]) {
    assert.ok(list.includes(id), `名单要含 #${id}`);
  }
});

test("禁止把 #game 塞进名单（#overlay 是它的子节点，会连面板自身一起摘掉）", () => {
  assert.ok(!ids().includes("game"), "不能隐藏 #game");
  assert.ok(!ids().includes("overlay"), "不能隐藏 #overlay");
});

test("开关成对：openOverlay 隐藏、closeOverlay 还原，且先记原值", () => {
  const open = engine.slice(engine.indexOf("function openOverlay"), engine.indexOf("function openOverlay") + 4000);
  assert.match(open, /hideOverlayBackground\(\);/, "openOverlay 要调用 hideOverlayBackground");
  const close = engine.slice(engine.indexOf("function closeOverlay"), engine.indexOf("function closeOverlay") + 4000);
  assert.match(close, /restoreOverlayBackground\(\);/, "closeOverlay 要调用 restoreOverlayBackground");
  const hide = engine.slice(engine.indexOf("function hideOverlayBackground"), engine.indexOf("function hideOverlayBackground") + 900);
  assert.match(hide, /overlayBgRestore\.push\(\[node, node\.getAttribute\("aria-hidden"\)\]\)/, "要记原值，不能一律 removeAttribute");
});

test("浮字提示与启动屏不在名单里（播报不能被静音）", () => {
  const list = ids();
  assert.ok(!list.includes("flash-hint"), "#flash-hint 要保留播报");
  assert.ok(!list.includes("boot-screen"), "#boot-screen 是 role=status");
  assert.match(html, /id="boot-screen" role="status"/, "前提：#boot-screen 仍是 role=status");
});
