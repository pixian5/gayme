/* 契约：浮层面板的委托监听只允许绑一次（v3.5.436）
   `#overlay-body` 是全游戏复用的同一个元素，各面板渲染只覆盖 innerHTML；
   如果哪个面板又写成「每次渲染都 addEventListener」，就会叠层 —— 实测表现是
   流程图第 2 次打开点节点「点了没反应」（两层 handler 一开一合、奇偶交替）。
   这里从源码层面锁死三件事：
     ① overlayBody 上的 addEventListener 只允许出现在 onOverlayDelegated 内部一处；
     ② onOverlayDelegated 必须按 type+key 去重（Map 存最新 handler + Set 记已绑）；
     ③ 受影响的三处面板（存档面槽位名 / CG 图鉴 scroll 兜底 / 流程图节点）都走它。 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "js/ui/panels.js"), "utf8");

/* 只统计「overlayBody 上的直接绑定」，排除辅助函数内部的这唯一一处 */
const directBind = src.match(/el\.overlayBody\.addEventListener\(/g) || [];
const overlayBindAll = src.match(/overlayBody\.addEventListener\(/g) || [];

test("overlayBody 的 addEventListener 只出现在辅助函数里（全文仅 1 处）", () => {
  assert.equal(overlayBindAll.length, 1, `实际 ${overlayBindAll.length} 处，多出来的会让监听叠层`);
  assert.equal(directBind.length, 1);
});

test("辅助函数按 type+key 去重，且每次渲染刷新最新 handler", () => {
  const at = src.indexOf("function onOverlayDelegated");
  assert.ok(at > 0, "onOverlayDelegated 不存在");
  const body = src.slice(at, at + 700);
  assert.match(body, /overlayDelegates\.set\(/, "必须每次更新最新 handler（否则闭包状态过期）");
  assert.match(body, /overlayDelegateBound\.has\(id\)/, "必须用 Set 判断是否已绑过");
  assert.match(body, /if \(overlayDelegateBound\.has\(id\)\) return;/, "已绑过要直接返回，不能再绑");
  assert.match(body, /overlayDelegates\.get\(id\)/, "wrapper 里要取最新 handler");
  assert.match(body, /passive/, "scroll 必须带 passive（否则移动端滚动被拖慢）");
});

test("三处受影响面板都改用 onOverlayDelegated", () => {
  const keys = [
    ["click", "save-fullname"],
    ["keydown", "save-fullname"],
    ["scroll", "cg-fallback"],
    ["click", "flow-node"],
    ["keydown", "flow-node"],
  ];
  for (const [type, key] of keys) {
    assert.ok(
      src.includes(`onOverlayDelegated("${type}", "${key}"`),
      `缺少 onOverlayDelegated("${type}", "${key}")`
    );
  }
});

test("renderFlowchart 里不再有直接的 overlayBody 监听", () => {
  const start = src.indexOf("function renderFlowchart");
  assert.ok(start > 0);
  const slice = src.slice(start, src.indexOf("function renderStats", start));
  assert.ok(!/overlayBody\.addEventListener/.test(slice), "renderFlowchart 里还在直接绑定");
  assert.match(slice, /onOverlayDelegated\("click", "flow-node"/);
});

test("renderSaveSlots 里不再有直接的 overlayBody 监听", () => {
  const start = src.indexOf("function renderSaveSlots");
  assert.ok(start > 0);
  const end = src.indexOf("function startRenameSlot", start);
  const slice = src.slice(start, end > start ? end : start + 4000);
  assert.ok(!/overlayBody\.addEventListener/.test(slice), "renderSaveSlots 里还在直接绑定");
});
