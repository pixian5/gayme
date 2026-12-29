// v3.5.435 契约：流程图进度必须「有分母、有百分比」，且与统计面板同一口径。
// 缺陷：页脚原来只写 `已访问节点：${N}` 这个绝对数 —— 玩家看不出走了多少、还差多少，
// 而统计面板写的是「剧情进度 N / 637」，同一批数据两处口径不一致；8 个分组标题也只有组名。
// 修法：页脚补分母（脚本节点总数）与百分比，每组标题右端补「本组已探 / 本组总数」。
// 本契约只锁「结构不回退」，数字是否真的对得上由 tools/qa-flowchart-progress.mjs 端到端量。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const flowStart = panels.indexOf("function renderFlowchart()");
const flowBody = panels.slice(flowStart, flowStart + 6000);

test("页脚同时给出已访问数、分母与百分比", () => {
  assert.ok(flowStart > 0, "找不到 renderFlowchart");
  assert.match(flowBody, /class="flow-footer"/, "页脚要有 .flow-footer 类（可样式化、可探针定位）");
  assert.match(flowBody, /已访问节点：\$\{visitedCount\} \/ \$\{totalNodes\}（\$\{visitedPct\}%）/, "页脚文本必须是「已访问节点：N / 总数（P%）」");
  /* 防回退：旧版直接内联 style 的 div，且只输出 Object.keys(...).length 一个数 */
  assert.doesNotMatch(flowBody, /已访问节点：\$\{Object\.keys/, "页脚不能再退回到只有绝对数的写法");
});

test("分母与统计面板同源（脚本节点总数）", () => {
  assert.match(flowBody, /const totalNodes = Object\.keys\(script\)\.length/, "流程图的分母要取脚本节点总数");
  const statsStart = panels.indexOf("function renderStats()");
  const statsBody = panels.slice(statsStart, statsStart + 1200);
  assert.match(statsBody, /const totalNodes = Object\.keys\(getScript\(\)\)\.length/, "统计面板仍取同一分母");
});

test("每个分组标题带「本组已探 / 本组总数」", () => {
  assert.match(flowBody, /class="flow-group-count">\$\{groupVisited\} \/ \$\{groupTotal\}/, "分组标题右端要有计数");
  assert.match(flowBody, /const groupVisited = g\.nodes\.filter\(\(nid\) => isVisited\(nid\)\)\.length/, "分组计数要与节点渲染用同一个 isVisited 判据");
  /* 防分叉：节点渲染也必须走 isVisited，不能又各自读一遍 state */
  assert.match(flowBody, /const visited = isVisited\(nid\)/, "节点渲染要复用 isVisited");
});

test("节点渲染不再每个节点调一次 getScript()", () => {
  /* 只看渲染循环那一段（从 innerHTML 赋值到页脚拼接）；点击展开详情的 openDetail 是单次调用，不算 */
  const renderAt = flowBody.indexOf("el.overlayBody.innerHTML = groups.map");
  const footerAt = flowBody.indexOf("flow-footer", renderAt);
  assert.ok(renderAt > 0 && footerAt > renderAt, "找不到渲染循环与页脚的边界");
  const loop = flowBody.slice(renderAt, footerAt);
  assert.doesNotMatch(loop, /getScript\(\)\[nid\]/, "应把脚本对象提到循环外（每次渲染 66 次调用降为 1 次）");
  assert.match(loop, /const node = script\[nid\]/, "节点要取自循环外那次 script");
});

test("样式：计数右端对齐且用等宽数字，页脚沿用原来的浅色居中", () => {
  assert.match(css, /\.flow-group-title \{[^}]*display: flex;[^}]*justify-content: space-between;/, "标题行要两端对齐才能把计数推到右端");
  const countRule = css.match(/\.flow-group-count \{[^}]*\}/);
  assert.ok(countRule, "缺 .flow-group-count 规则");
  assert.match(countRule[0], /font-variant-numeric: tabular-nums/, "计数要用等宽数字，避免 1/5 → 2/5 时抖动");
  assert.match(countRule[0], /flex: 0 0 auto/, "计数不能被组名挤压缩窄");
  assert.match(css, /\.flow-footer \{[^}]*text-align: center;/, "页脚保持居中");
});

test("端到端探针已接入 npm script", () => {
  assert.ok(pkg.scripts["qa:flow-progress"], "package.json 要有 qa:flow-progress");
  assert.match(pkg.scripts["qa:flow-progress"], /qa-flowchart-progress\.mjs/);
  assert.ok(fs.existsSync(new URL("../tools/qa-flowchart-progress.mjs", import.meta.url)), "探针文件要存在");
});
