/* ========================================
   v3.5.439 契约：统计面板八张卡在 320 档必须排 2 列、一屏看完
   —— 背景：`.stat-grid` 从 v3.5.305 起注释里就写着「窄屏 1 列、宽屏 2 列」，
      但卡片样式是写在 panels.js 的内联 style 里。内联样式的优先级高于普通选择器，
      媒体查询改不动它，于是 320×480 实测：内容区 251px < minmax 的 280px 下限 → 一直 1 列，
      八张卡各占一行、正文高 604px、视口只有 308px，首屏 3 张、「累计时长」要滚 2 屏。
      修法：样式搬进 CSS class（.stat-card/.stat-row/.stat-label/.stat-value/.stat-bar/
      .stat-bar-fill），窄档（≤360px）走 2 列紧凑；实测 320×480@100% 卡高 66→46、
      正文 604→254、首屏 3→8 张全可见。真实行为断言见 tools/qa-stat-grid.mjs（26 项）。
      这组断言锁「做法」，防止以后有人为了调一处颜色又把样式写回内联。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const css = read("css/style.css");
const panels = read("js/ui/panels.js");

/* renderStats 的函数体（按下一个顶层 function 划边界，不要按固定长度切） */
function statsBody() {
  const at = panels.indexOf("function renderStats()");
  assert.ok(at > 0, "找不到 renderStats 定义");
  const rest = panels.slice(at + 10);
  const end = rest.indexOf("\n  function ");
  const body = end > 0 ? rest.slice(0, end) : rest;
  assert.ok(body.length > 400, `renderStats 函数体过短（${body.length}），边界可能切错`);
  return body;
}

test("统计卡样式在 CSS 里以 class 定义，六个结构类一个都不能缺", () => {
  for (const cls of [".stat-card {", ".stat-row {", ".stat-label {", ".stat-value {", ".stat-bar {", ".stat-bar-fill {"]) {
    assert.ok(css.includes(cls), `css/style.css 必须有 ${cls} 的定义`);
  }
});

test("窄档（≤360px）统计网格必须 2 列紧凑，且不再依赖 minmax(280px) 那个下限", () => {
  const at = css.indexOf("@media (max-width: 360px)");
  assert.ok(at > 0, "缺少窄档媒体查询");
  /* 媒体查询块：从 @media 到其后第一个顶层右括号（简单配对即可，CSS 里没有嵌套 @media） */
  const chunk = css.slice(at, css.indexOf("\n}", at) + 2);
  assert.match(chunk, /\.stat-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/, "窄档必须显式 2 列");
  assert.match(chunk, /\.stat-card\s*\{[^}]*padding:\s*8px 10px/, "窄档卡片内边距要收紧，否则两列放不下一行「标签 + 数值」");
});

test("renderStats 用 class 输出，不得再把卡片样式写回内联 style", () => {
  const body = statsBody();
  assert.match(body, /class="stat-card"/, "卡片根节点必须是 .stat-card");
  assert.match(body, /class="stat-label"/, "标签必须是 .stat-label");
  assert.match(body, /class="stat-value"/, "数值必须是 .stat-value");
  assert.match(body, /class="stat-bar-fill"/, "进度条必须是 .stat-bar-fill");
  /* 反向断言：旧内联样式的特征片段不得回来 */
  assert.doesNotMatch(body, /padding:14px 18px;background:linear-gradient/, "旧内联卡片样式不得回归（媒体查询改不动它）");
  assert.doesNotMatch(body, /letter-spacing:3px;/, "旧内联字距不得回归");
});

test("配色不回归：标签/数值/进度条的颜色与原内联样式一致（对比度契约另有断言）", () => {
  assert.match(css, /\.stat-label\s*\{[^}]*color:\s*#ffd8e4/, "标签色保持 #ffd8e4");
  assert.match(css, /\.stat-value\s*\{[^}]*color:\s*#ffb8c8/, "数值色保持 #ffb8c8");
  assert.match(css, /\.stat-bar-fill\s*\{[^}]*linear-gradient\(90deg,\s*#ffb8c8,\s*#c8a8e0\)/, "进度条渐变保持原配色");
});

test("横屏矮屏（≥700 宽且 ≤480 高）统计网格必须 3 列紧凑，与 320 档媒体查询互斥", () => {
  const at = css.indexOf("@media (min-width: 700px) and (max-height: 480px)");
  assert.ok(at > 0, "缺少横屏矮屏媒体查询");
  const chunk = css.slice(at, css.indexOf("\n}", at) + 2);
  assert.match(chunk, /\.stat-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, "横屏矮屏必须显式 3 列");
  assert.match(chunk, /\.stat-card\s*\{[^}]*padding:\s*8px 10px/, "横屏矮屏也要收紧内边距");
  /* 与窄档媒体查询的开区间必须不重叠，否则两个块会互相打架 */
  assert.match(css, /@media \(max-width: 360px\)/, "320 档 2 列媒体查询必须仍在");
});

test("探针接入 npm script，且探针文件存在", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.scripts["qa:stat-grid"], "node tools/qa-stat-grid.mjs", "package.json 必须有 qa:stat-grid");
  assert.ok(fs.existsSync(path.join(ROOT, "tools/qa-stat-grid.mjs")), "tools/qa-stat-grid.mjs 必须存在");
  const probe = read("tools/qa-stat-grid.mjs");
  /* 探针必须自检 320 档「一屏看完」，否则这个缺陷会安静地回来 */
  assert.match(probe, /w:\s*320,\s*h:\s*480,\s*scale:\s*1,\s*expectFull:\s*8,\s*expectNoScroll:\s*true/, "探针必须锁 320×480@100% 首屏 8 张且无滚动");
  /* v3.5.440：横屏矮屏同判据 */
  assert.match(probe, /w:\s*844,\s*h:\s*390,\s*scale:\s*1,\s*expectFull:\s*8,\s*expectNoScroll:\s*true/, "探针必须锁 844×390@100% 首屏 8 张且无滚动");
});
