/* 契约：流程图点开节点的详情必须真的露出来（v3.5.438）
   缺陷现场（三档实测，节点底沿距面板视口底 2px 时点开）：
     320×480 详情上沿 315 / 视图 308；390×844 上沿 628 / 621；844×390 上沿 215 / 207
   三档详情整块都在视口下方（100~125px），玩家只看到节点态几乎不变 → 「点了没反应」。
   修法：openDetail 插入后按矩形比较，底部不够滚到底并留 8px 余量，顶部不够回滚到上沿 - 8px。
   本契约锁「结构不回退」，真实可视比例由 tools/qa-flow-detail-visibility.mjs 端到端量。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const flowStart = panels.indexOf("function renderFlowchart()");
const flowEnd = panels.indexOf("function renderPersonalityCard", flowStart);
const flowBody = panels.slice(flowStart, flowEnd);

test("openDetail 插入详情后必须按矩形补齐滚动位置", () => {
  assert.ok(flowStart > 0 && flowEnd > flowStart, "应能划出 renderFlowchart 的边界");
  assert.match(flowBody, /const detailRect = box\.getBoundingClientRect\(\)/, "要量详情矩形");
  assert.match(flowBody, /const bodyRect = bodyEl\.getBoundingClientRect\(\)/, "要量面板可视区矩形");
  assert.match(flowBody, /const margin = 8/, "要留 8px 余量（贴边看着像被裁）");
  assert.match(flowBody, /if \(detailRect\.bottom > bodyRect\.bottom - margin\)/, "底部越界要处理");
  assert.match(flowBody, /bodyEl\.scrollTop \+= detailRect\.bottom - bodyRect\.bottom \+ margin/, "底部不够：滚到详情下沿 + 余量可见");
  assert.match(flowBody, /else if \(detailRect\.top < bodyRect\.top \+ margin\)/, "顶部越界要回滚");
  assert.match(flowBody, /bodyEl\.scrollTop -= bodyRect\.top \+ margin - detailRect\.top/, "顶部不够：回滚到详情上沿 - 余量");
  /* 位置必须在插入详情与设置 aria-expanded 之后才算得出真实矩形 */
  const insertAt = flowBody.indexOf('nodeEl.insertAdjacentElement("afterend", box)');
  const scrollAt = flowBody.indexOf("bodyEl.scrollTop +=");
  const ariaAt = flowBody.indexOf('nodeEl.setAttribute("aria-expanded", "true")');
  assert.ok(insertAt > 0 && ariaAt > insertAt, "先插入详情再置 aria-expanded");
  assert.ok(scrollAt > insertAt, "滚动补齐必须在详情插入之后（否则量不到矩形）");
});

test("键盘 Enter 与点击共用同一条 openDetail（不许各写一份）", () => {
  const clickAt = flowBody.indexOf('onOverlayDelegated("click", "flow-node"');
  const keyAt = flowBody.indexOf('onOverlayDelegated("keydown", "flow-node"');
  assert.ok(clickAt > 0 && keyAt > clickAt, "两个委托都要在");
  const clickBlock = flowBody.slice(clickAt, keyAt);
  const keyBlock = flowBody.slice(keyAt, keyAt + 400);
  assert.match(clickBlock, /openDetail\(nodeEl\)/, "点击调 openDetail");
  assert.match(keyBlock, /openDetail\(nodeEl\)/, "键盘也调 openDetail（共用滚动补齐）");
  /* openDetail 只应定义一次 */
  const defs = flowBody.match(/const openDetail = /g) || [];
  assert.equal(defs.length, 1, "openDetail 只能定义一次");
});

test("端到端探针已接入 npm script", () => {
  assert.ok(pkg.scripts["qa:flow-detail"], "package.json 要有 qa:flow-detail");
  assert.match(pkg.scripts["qa:flow-detail"], /qa-flow-detail-visibility\.mjs/);
  assert.ok(fs.existsSync(new URL("../tools/qa-flow-detail-visibility.mjs", import.meta.url)), "探针文件要存在");
});
