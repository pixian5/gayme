// v3.5.327 契约：玩家亲手写的换行不能在「历史 / 回响」里被折叠掉
//   1) .history-entry .h-text 必须保留换行（white-space: pre-wrap）——信件 content 原样存了 \n，
//      原来是 normal，三行信回看时挤成一大行，段落全丢
//   2) 「对话 / 回响」两颗切换按钮必须有 tab 语义与选中态（role=tab + aria-selected + aria-controls），
//      并在 tablist 容器里——否则读屏只念「对话 按钮」，听不出现在停在哪一页
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync("css/style.css", "utf8");
const panels = fs.readFileSync("js/ui/panels.js", "utf8");

function hTextRule() {
  const m = css.match(/\.history-entry \.h-text \{([^}]*)\}/);
  assert.ok(m, "找不到 .history-entry .h-text 规则");
  return m[1];
}

function historyBlock() {
  const i = panels.indexOf("function renderHistory(");
  assert.ok(i >= 0, "找不到 renderHistory");
  // v3.5.331：同上，按函数边界切（回响页变长后 6000 字窗口会把对话页那段切掉）
  const end = panels.indexOf("function renderGallery(", i);
  return panels.slice(i, end > i ? end : i + 16000);
}

test("历史与回响的正文保留玩家写的换行", () => {
  const rule = hTextRule();
  assert.match(rule, /white-space:\s*pre-wrap/, "h-text 没保留换行——多行信会被折叠成一行");
  assert.match(rule, /overflow-wrap:\s*anywhere/, "缺 overflow-wrap，超长无空格串会撑破面板");
});

test("「对话 / 回响」切换按钮有 tab 语义与选中态", () => {
  const body = historyBlock();
  assert.match(body, /role="tablist"/, "切换按钮容器缺 role=tablist");
  const tabButtons = [...body.matchAll(/<button role="tab"[^>]*>/g)].map((m) => m[0]);
  assert.equal(tabButtons.length, 2, `应有 2 颗 role=tab 按钮，实际 ${tabButtons.length}`);
  for (const tag of tabButtons) {
    assert.match(tag, /aria-selected="\$\{tabSel\(/, `按钮缺动态 aria-selected：${tag.slice(0, 60)}`);
    assert.match(tag, /aria-controls="overlay-body"/, `按钮缺 aria-controls：${tag.slice(0, 60)}`);
  }
  assert.match(body, /tabSel\("dialog"\)/, "对话页的选中态没接 tabSel");
  assert.match(body, /tabSel\("echo"\)/, "回响页的选中态没接 tabSel");
  // 切换后必须重渲染，否则 aria-selected 停在旧值
  assert.match(body, /b\.onclick = \(\) => \{ historyTab = b\.dataset\.tab; renderHistory\(\); \}/,
    "点 tab 后没有重渲染，aria-selected 会停在旧值");
});
