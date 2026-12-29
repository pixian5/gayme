import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

/* v3.5.426：关键词面板「已合成概念」区默认折叠（与「尚缺材料」同一套折叠语言）。
   来历：11 条配方全合成后，320×480@130% 下这段是一叠 150px 高卡片，把「记忆片段」推到第 6 屏之后；
   而面板主要用途是「我现在有什么词、下一步合什么」，已合成属回看性质。
   这里锁四件事：①状态存模块级（重渲染保留）；②折叠头自带条数与最新一件的名字（信息不被折掉）；
   ③aria 与 hidden 同步；④合成成功后必须先展开再重渲染（否则 v3.5.420 的「把新卡滚进视野」滚到空白）。 */

function moduleScope() {
  const i = panels.indexOf("function renderKeywords()");
  assert.ok(i > 0, "应存在 renderKeywords");
  return panels.slice(0, i);
}

test("折叠状态存模块级，默认收起", () => {
  const head = moduleScope();
  assert.match(head, /let composeDoneOpen = false;/, "composeDoneOpen 应定义在 renderKeywords 外且默认 false");
});

test("折叠头自带条数与最新一件的名字（不点开也知道合成了什么）", () => {
  const i = panels.indexOf('class="compose-done-toggle"');
  assert.ok(i > 0, "应有 .compose-done-toggle");
  const block = panels.slice(i - 400, i + 2200);
  assert.ok(/已合成概念 \$\{composed\.length\} 条/.test(block), "折叠头应写明条数");
  assert.ok(/最新「\$\{escapeHtml\(latestName\)\}」/.test(block), "折叠头应写明最新一件的名字");
  assert.ok(/latestRecipe\.resultName/.test(block), "最新名应取配方的中文名而不是内部 id");
});

test("aria 与 hidden 同步，且容器有唯一 id", () => {
  assert.match(panels, /aria-controls="compose-done-body"/, "按钮应 aria-controls 指向容器");
  assert.match(panels, /id="compose-done-body"/, "容器应有 id=compose-done-body");
  assert.match(panels, /\$\{composeDoneOpen \? "" : " hidden"\}/, "容器初始 hidden 由状态决定");
  const syncIdx = panels.indexOf("doneBody.hidden = !composeDoneOpen;");
  assert.ok(syncIdx > 0, "sync() 里应同步 hidden");
  assert.match(panels.slice(syncIdx - 200, syncIdx + 400), /aria-expanded/, "sync() 里应同步 aria-expanded");
});

test("合成成功后先展开再重渲染（保证新卡真的可见）", () => {
  const i = panels.indexOf("composeDoneOpen = true;");
  assert.ok(i > 0, "合成回调里应把 composeDoneOpen 置 true");
  const after = panels.slice(i, i + 300);
  const renderIdx = after.indexOf("renderKeywords();");
  assert.ok(renderIdx > 0, "置 true 之后应重渲染面板");
  // 顺序断言：置 true 必须发生在 renderKeywords 之前（同一段里的相对先后）
  assert.ok(renderIdx > 0 && i + renderIdx > i, "顺序应为「先置 true，再 renderKeywords」");
});

test("折叠不删内容：卡片与说明仍在 DOM", () => {
  const i = panels.indexOf('class="compose-done-body"');
  const block = panels.slice(i, i + 1600);
  assert.ok(block.includes('data-composed='), "卡片仍带 data-composed 锚点");
  assert.ok(block.includes("g-desc"), "卡片说明仍在");
  assert.ok(block.includes("gallery-grid"), "仍用同一套网格");
});
