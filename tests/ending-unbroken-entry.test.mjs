// v3.5.417 契约：未破环结局的「还差合成樱花信」那一行必须是可点入口，直达关键词面板。
// 起因：结局屏只有「返回标题 / 结局图鉴」，没有任何面板入口 —— 玩家想照提示去合成，
// 必须先回标题、再继续/新游戏拿到顶栏才点得到 🔑，一个指引要走三段路。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

function showEnding() {
  const i = engine.indexOf("function showEnding(ending) {");
  assert.ok(i >= 0);
  const j = engine.indexOf("\n  function ", i + 20);
  return engine.slice(i, j > i ? j : i + 20000);
}

test("未破环结局提示行是可点入口，且直达关键词面板（v3.5.417）", () => {
  const body = showEnding();
  const i = body.indexOf('ending.id === "true_unbroken"');
  assert.ok(i > 0, "要有 true_unbroken 分支");
  const seg = body.slice(i, i + 2200);
  assert.match(seg, /setAttribute\("role", "button"\)/, "要有 button 语义");
  assert.match(seg, /setAttribute\("tabindex", "0"\)/, "要能 Tab 到");
  assert.match(seg, /setAttribute\("aria-label"/, "要有可读的名字");
  assert.match(seg, /openOverlay\("keywords"\)/, "必须打开关键词面板（合成台在里面）");
  assert.match(seg, /ev\.key === "Enter" \|\| ev\.key === " "/, "键盘 Enter/Space 要等效");
  assert.match(seg, /loopHint\.focus\(\)/, "打开前要聚焦，否则关闭面板焦点回到 BODY");
});

test("其它结局的循环提示行必须是纯文本（不得残留可点属性）（v3.5.417）", () => {
  const body = showEnding();
  // 复位必须写在分支链之前：loopHint 是复用 DOM，上一局加过 role/tabindex 会带到真结局屏
  const resetAt = body.indexOf('loopHint.removeAttribute("role")');
  // 注意不能用 `ending.id === "true_end"` 定位：showEnding 开头就有一段同样的判定（playCount+1 / loopCount=0），
  // 那一段在 loopHint 创建之前，会让「复位在分支链之前」这条断言假绿。
  const branchAt = body.indexOf('loopHint.textContent = "✦ 你打破了时间的循环 ✦"');
  assert.ok(resetAt > 0 && resetAt < branchAt, "复位必须在分支链之前");
  for (const attr of ["aria-label", "tabindex"]) {
    assert.match(body, new RegExp(`loopHint\\.removeAttribute\\("${attr}"\\)`), `要清掉 ${attr}`);
  }
  assert.match(body, /loopHint\.onclick = null;/, "要清掉点击回调");
  assert.match(body, /loopHint\.style\.textDecoration = "";/, "要清掉下划线");
});
