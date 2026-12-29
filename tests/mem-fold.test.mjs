// v3.5.428 契约：关键词面板「记忆片段」默认折叠。
// 用量依据（tools/qa-panel-density.mjs 实测，满收集 11 词 / 10 合成 / 8 段记忆）：
//   320×480@130% 记忆段 1300px（≈4.3 屏），「✦ 已发现关键词」被推到 3094（第 10 屏）；
//   390×844 段高 714、关键词 2117。折叠后（tools/qa-mem-fold.mjs）：
//   320 档 sh 3185 → 1937、关键词 1905 → 657；390 档 1926 → 1258、1194 → 526。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("记忆片段用统一折叠头：条数 + 最新一段标题 + aria 三件套", () => {
  assert.match(panels, /let composeMemOpen = false;/, "状态必须存模块级（面板每次都 innerHTML 重建）");
  assert.match(panels, /class="compose-mem-toggle"[^>]*aria-expanded="\$\{composeMemOpen \? "true" : "false"\}"/, "aria-expanded 跟状态走");
  assert.match(panels, /aria-controls="compose-mem-body"/, "折叠头要 aria-controls 指向折叠体");
  assert.match(panels, /记忆片段（循环保留）\$\{memories\.length\} 段 · 最新「\$\{escapeHtml\(latestMem\)\}」/, "头部要写条数与最新一段标题");
  assert.match(panels, /\$\{composeMemOpen \? " · 收起" : " · 点开"\}<\/span>/, "要有展开/收起提示语");
  // 与「尚缺材料」「已合成概念」同一视觉语言：display:block 才能在 fit-content 父级里拿满宽
  assert.match(panels, /class="compose-mem-toggle"[\s\S]{0,400}display:block;width:100%;min-height:40px/, "折叠头要 display:block + 触控 40px 底线");
});

test("记忆卡必须真的落在折叠体里（三层收口），收起时一个都不可见", () => {
  const at = panels.indexOf("// 记忆片段");
  assert.ok(at > 0, "要有记忆片段渲染段");
  const seg = panels.slice(at, at + 2600);
  assert.match(seg, /<div class="compose-mem-body" id="compose-mem-body"\$\{composeMemOpen \? "" : " hidden"\}/, "折叠体默认 hidden");
  assert.match(seg, /html \+= `<\/div><\/div><\/div>`;/, "收口必须是三层（折叠体 / 网格 / 段），两层会把关键词段也关进折叠体");
});

test("刚写下的记忆必须看得见：合成回忆时先展开再重渲染", () => {
  const at = panels.indexOf("Saves.saveMemory(memory.id, memory.text, memory.title);");
  assert.ok(at > 0, "要有合成回忆写入");
  const after = panels.slice(at, at + 400);
  const iOpen = after.indexOf("composeMemOpen = true;");
  const iHint = after.indexOf("flashHint(");
  assert.ok(iOpen > 0, "合成回忆后要置 composeMemOpen = true");
  assert.ok(iOpen < iHint, "要先置展开再发提示（顺序反了浮字会先说「回忆已写下」而面板里看不到）");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:mem-fold"/, "package.json 要有 qa:mem-fold");
});
