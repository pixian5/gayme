// v3.5.329 契约：剧情/信件正文可选中，且选中不误推进剧情
// 背景：body 全站 user-select:none 保点击手感 → 玩家连对白都复制不了；
//       放开选择后又必须防「拖选松手 → click → 剧情自己翻页」。这里把两侧都钉住。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

const block = (() => {
  // 取「v3.5.329 正文可选中」那段规则块
  const i = css.indexOf("v3.5.329：剧情 / 信件正文可选中");
  assert.ok(i > -1, "css 里缺少 v3.5.329 正文可选中的说明注释块");
  const start = css.lastIndexOf("/*", i);
  const end = css.indexOf("}", css.indexOf("{", i)) + 1;
  return css.slice(start, end);
})();

test("正文三处放开选择，按钮/选项/卡片一律不放开", () => {
  for (const sel of ["#dialog-text", ".history-entry .h-text", "#choices .letter-prompt"]) {
    assert.ok(block.includes(sel), `选择器缺少 ${sel}`);
  }
  assert.match(block, /user-select:\s*text/, "缺少 user-select:text");
  assert.match(block, /-webkit-user-select:\s*text/, "缺少 -webkit- 前缀（iOS Safari 仍需要）");
  // 反例：绝不能把选择器扩到交互元素上
  for (const bad of ["button", ".choice", ".gallery-card", "input", "textarea"]) {
    assert.ok(!block.includes(bad), `正文可选中的规则里不该出现交互元素 ${bad}`);
  }
  // body 仍须保持不可选：拖选会打断全站点击手感
  assert.match(css, /body\s*\{[^}]*user-select:\s*none/s, "body 应继续保持 user-select:none");
});

test("对话区点击守卫存在且三个条件齐全", () => {
  assert.ok(engine.includes("function dialogSelectionJustMade()"), "缺少 dialogSelectionJustMade()");
  const fn = engine.slice(
    engine.indexOf("function dialogSelectionJustMade()"),
    engine.indexOf("el.dialogBox.addEventListener(\"click\"")
  );
  assert.match(fn, /isCollapsed/, "守卫必须排除折叠选区");
  assert.match(fn, /toString\(\)\)\.trim\(\)/, "守卫必须排除空白选区");
  assert.match(fn, /el\.dialogText\.contains\(anchor\)/, "守卫必须限定选区在正文内");
  assert.match(fn, /lastSelectionAt\s*<\s*500/, "守卫必须限定「刚选完」的时间窗");
  assert.match(engine, /selectionchange[\s\S]{0,80}lastSelectionAt\s*=\s*Date\.now\(\)/, "须监听 selectionchange 记录时间");
});

test("守卫是点击处理的第一道判断（否则选了字剧情照样翻）", () => {
  const i = engine.indexOf("el.dialogBox.addEventListener(\"click\"");
  assert.ok(i > -1, "找不到对话区 click 绑定");
  const body = engine.slice(i, engine.indexOf("});", engine.indexOf("advance()", i)));
  const guardAt = body.indexOf("dialogSelectionJustMade()");
  const typingAt = body.indexOf("state.isTyping");
  assert.ok(guardAt > -1, "click 里没有调用 dialogSelectionJustMade()");
  assert.ok(guardAt < typingAt, "守卫必须在 isTyping / advance 之前 return，否则会先跳字或先推进");
  assert.match(body, /if \(dialogSelectionJustMade\(\)\) return;/, "守卫必须是提前 return");
});
