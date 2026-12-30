// v3.5.442 契约：CG 图鉴面板打开后焦点必须留在面板内，且聚焦候选不能是 disabled 元素。
// 缺陷（tools/qa-panel-open-scroll.mjs 对 3.5.441 本地复现）：390×844 打开 CG 图鉴后
// document.activeElement 是 <body>（focus=OUT(no-blur overlay-open)），第一次 Tab 也换不动焦点。
// 根因两处叠加：
//   ① ensureOverlayFocus() 的候选选择器不排除 disabled —— CG 面板补批到底后「▼ 加载更多」被
//      moreHint.disabled = true，浏览器把焦点踢回 body，而选择器仍挑中这颗按钮，focus() 静默失败；
//   ② appendBatch 置 disabled 时不转移焦点，焦点直接被浏览器丢弃。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

function engineBody() {
  const at = engine.indexOf("function ensureOverlayFocus() {");
  assert.ok(at > 0, "要有 ensureOverlayFocus");
  const rest = engine.slice(at);
  const end = rest.indexOf("\n  function closeOverlay()");
  assert.ok(end > 0, "ensureOverlayFocus 到 closeOverlay 之间是它的函数体");
  return rest.slice(0, end);
}

function appendBatchBody() {
  const at = panels.indexOf("function appendBatch() {");
  assert.ok(at > 0, "要有 appendBatch");
  const rest = panels.slice(at);
  const end = rest.indexOf("\n    function sentinelInView()");
  assert.ok(end > 0, "appendBatch 到 sentinelInView 之间是它的函数体");
  return rest.slice(0, end);
}

test("ensureOverlayFocus 的候选要排除 disabled 且要求真有布局盒", () => {
  const body = engineBody();
  assert.match(body, /button:not\(\[disabled\]\)/, "button 候选必须排除 disabled");
  assert.match(body, /input:not\(\[disabled\]\)/, "input 候选必须排除 disabled");
  assert.match(body, /getClientRects\(\)\.length/, "候选要过滤不可见节点（display:none 祖先）");
  assert.match(body, /\.find\(\(n\) => n\.getClientRects\(\)\.length\)/, "要找第一个真正可聚焦的候选，而不是 querySelector 首个匹配");
  assert.doesNotMatch(body, /querySelector\('button, \[href\]/, "旧的不排 disabled 的 querySelector 写法要退场");
});

test("appendBatch 把加载更多置 disabled 前要接管焦点", () => {
  const body = appendBatchBody();
  assert.match(body, /const hadFocus = document\.activeElement === moreHint;/, "禁用前要先记下焦点是否在按钮上");
  const at = body.indexOf("moreHint.disabled = true;");
  assert.ok(at > 0, "要有禁用动作");
  const after = body.slice(at, at + 400);
  assert.match(after, /if \(hadFocus\) \{/, "禁用后若焦点原本在按钮上，必须转移");
  assert.match(after, /grid\.querySelector\('\[data-cg\]\[tabindex="0"\]'\)/, "优先交给第一张已解锁 CG 卡");
  assert.match(after, /querySelector\("\.overlay-close"\)/, "没有可聚焦卡片时退回关闭按钮，焦点不能出面板");
  assert.match(after, /preventScroll: true/, "转移焦点不能替玩家滚动面板");
});

test("面板打开焦点普查探针挂在命令表里", () => {
  assert.match(pkg, /"qa:panel-open": "node tools\/qa-panel-open-scroll\.mjs 41799"/, "package.json 要有 qa:panel-open");
  assert.ok(fs.existsSync(new URL("../tools/qa-panel-open-scroll.mjs", import.meta.url)), "探针文件要存在");
});

test("探针支持 1.5 秒二次采样（异步落定后再量焦点）", () => {
  const tool = fs.readFileSync(new URL("../tools/qa-panel-open-scroll.mjs", import.meta.url), "utf8");
  assert.match(tool, /process\.argv\.includes\("--late"\)/, "要有 --late 开关");
  assert.match(tool, /await p\.waitForTimeout\(1500\)/, "二次采样要等 1.5 秒让异步渲染落定");
  assert.match(tool, /FAIL-late/, "落定后焦点跑出面板必须单独报红，不能混进打开瞬间的判定");
  assert.match(pkg, /"qa:panel-open-late": "node tools\/qa-panel-open-scroll\.mjs 41799 --late"/, "package.json 要有 qa:panel-open-late");
});
