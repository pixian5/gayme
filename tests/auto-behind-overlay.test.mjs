import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

test("自动播放与快进在浮层面板打开期间暂停（v3.5.343）", () => {
  // 有 isOverlayOpen 这个统一判据
  assert.ok(/function isOverlayOpen\(\)/.test(src), "应有 isOverlayOpen()");
  assert.ok(/el\.overlay\.classList\.contains\("hidden"\)/.test(src), "判据看 hidden");

  // 自动推进回调：先看面板
  const i = src.indexOf("function scheduleAutoAdvance(node)");
  const body = src.slice(i, i + 900);
  assert.ok(/isOverlayOpen\(\)/.test(body), "自动推进要检查面板");
  assert.ok(body.indexOf("isOverlayOpen()") < body.indexOf("gotoNode(node.next)"), "先拦再推进");

  // 快进连跳回调：同样要看面板
  const j = src.indexOf("if (!state.skipMode) return;");
  assert.ok(j > 0);
  assert.ok(/isOverlayOpen\(\)/.test(src.slice(j, j + 400)), "快进连跳也要检查面板");
});

test("关面板后把排期接回来，别让按钮亮着剧情不动（v3.5.343）", () => {
  const i = src.indexOf("function closeOverlay()");
  assert.ok(i > 0);
  /* v3.5.366：closeOverlay 里多了「图鉴关闭清零 + 朋友圈关闭清零」两段，窗口从 1800 放宽到 4000
     —— 固定窗口是按字符数截的，加几行就会把 onTextComplete 挤出窗外（本轮就撞了一次）。 */
  const body = src.slice(i, i + 4000);
  assert.ok(/state\.autoMode \|\| state\.skipMode/.test(body), "两种模式都要接");
  assert.ok(/onTextComplete\(node\)/.test(body), "接回排期走 onTextComplete");
  assert.ok(/!state\.isTyping/.test(body), "打字机没走完时不抢");
});
