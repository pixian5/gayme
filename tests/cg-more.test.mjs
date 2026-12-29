// v3.5.434 契约：CG 图鉴的分批加载必须在「视口内还有哨兵」时自己继续补，
// 且底部提示必须是可点按钮 —— 不能只靠 IntersectionObserver 的相交状态翻转。
// 缺陷（tools/qa-cg-more.mjs 对线上 3.5.433 复现）：390×844 下内容不足两屏，
// 哨兵长期落在 rootMargin 240px 内、插入第二批后不再翻转，11 张全解锁也只渲染 8 张，
// 滚到底仍是 8 张，底部那行「向下滚动加载更多」是纯文本，点不动也 Tab 不到。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

/* 取 renderCGGallery 的函数体（到下一个顶层 function 前），避免断言误命中别处的同名变量 */
function renderCgBody() {
  const at = panels.indexOf("function renderCGGallery() {");
  assert.ok(at > 0, "要有 renderCGGallery");
  const rest = panels.slice(at);
  const end = rest.indexOf("\n  function renderFlowchart(");
  return end > 0 ? rest.slice(0, end) : rest;
}

test("每批插入后自查哨兵是否仍在可视范围并续批", () => {
  const body = renderCgBody();
  assert.match(body, /function sentinelInView\(\)/, "要有 sentinelInView 自查函数");
  assert.match(body, /rootRect\.bottom \+ 240/, "自查要按 rootMargin 240px 判断，与 observer 同口径");
  assert.match(body, /function fillViewport\(\)/, "要有 fillViewport 续批入口");
  assert.match(body, /fillRounds\+\+ > 40/, "续批要有轮数 guard，防止死循环");
  // 关键：余量时会触发续批（否则还是老行为）
  assert.match(body, /moreHint\.textContent = `▼ 加载更多（还剩 \$\{CGS\.length - rendered\} 张）`;\s*\n\s*window\.setTimeout\(fillViewport, 0\);/, "还有余量时必须同时更新文案并触发续批");
});

test("底部加载提示是可聚焦的按钮，且全部显示后禁用", () => {
  const body = renderCgBody();
  assert.match(body, /<button type="button" data-cg-more/, "data-cg-more 必须是 button，键盘才能停上去");
  assert.doesNotMatch(body, /向下滚动加载更多/, "旧文案要退场，纯文本提示玩家没法操作");
  assert.match(body, /moreHint\.disabled = true/, "全部显示后要禁用按钮，避免点了没反应");
  assert.match(body, /已显示全部 \$\{CGS\.length\} 张/, "全部显示后文案要说明已到全量");
});

test("按钮点击能补一批（observer 失效时的兜底）", () => {
  const body = renderCgBody();
  assert.match(body, /moreHint\?\.addEventListener\("click", \(\) => \{/, "按钮要绑定 click");
  const at = body.indexOf('moreHint?.addEventListener("click"');
  const snippet = body.slice(at, at + 240);
  assert.match(snippet, /if \(rendered >= CGS\.length\) return;/, "已到全量时点击直接返回");
  assert.match(snippet, /appendBatch\(\);/, "点击要真的补批");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:cg-more": "node tools\/qa-cg-more\.mjs"/, "package.json 要有 qa:cg-more");
  assert.ok(fs.existsSync(new URL("../tools/qa-cg-more.mjs", import.meta.url)), "探针文件要存在");
});
