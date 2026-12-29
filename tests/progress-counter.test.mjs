/* ========================================
   v3.5.369 契约：数据面板「剧情进度」必须跨局累计
   —— 背景：renderStats 里取的是 state.visitedNodes（本来只活在内存的一份「已读次数」），
      而同屏的结局 / CG / 关键词 / 合成回忆 / 记忆片段全是跨局累计。玩家新开一局
      看到「剧情进度 1 / 637」而 CG 还是 5 / 11，会以为进度丢了。
      根因：初始化处写的是 Saves.getFlag("visitedNodes", {})，但全仓库从来没有对应的
      setFlag 回写点（git log -S 查无痕迹），等于永远读到空对象。
      这组断言锁「做法」，真实行为见 qa-results/progress-369.json。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const engine = read("js/engine.js");
const panels = read("js/ui/panels.js");

test("引擎有独立的跨局累计键 exploredNodes，且不再用只读不写的 visitedNodes flag", () => {
  assert.match(engine, /exploredNodes:\s*Saves\.getFlag\("exploredNodes", \{\}\)/, "累计探索度要有独立持久键");
  assert.doesNotMatch(engine, /visitedNodes:\s*Saves\.getFlag\("visitedNodes"/, "旧的只读死键必须去掉，否则永远读到空对象");
  assert.match(engine, /visitedNodes:\s*\{\}/, "本周目已读次数保留在内存里（快进跳过已读 / 二周目彩蛋要用）");
});

test("gotoNode 对同一节点只记一次，并按 25 个新节点节流落盘", () => {
  assert.match(engine, /if \(!state\.exploredNodes\[nodeId\]\)\s*\{\s*state\.exploredNodes\[nodeId\] = 1;/, "同一节点只能记一次");
  assert.match(engine, /exploredDirty \+= 1;[\s\S]{0,120}exploredDirty >= 25[\s\S]{0,60}flushExploredNodes\(\)/, "攒够 25 个新节点落一次盘（setFlag 是全量写 localStorage）");
  /* 记录点必须落在「首次进入节点」分支内；读档恢复时不能重复累加 */
  const gotoAt = engine.indexOf("function gotoNode(nodeId, options = {})");
  const block = engine.slice(gotoAt, gotoAt + 9000);
  const restoringGuard = block.indexOf("if (!restoring) {");
  const exploredWrite = block.indexOf("state.exploredNodes[nodeId] = 1");
  assert.ok(restoringGuard > 0 && exploredWrite > restoringGuard, "累计写入要在 !restoring 守卫之内");
});

test("落盘点齐备：存档快照、回标题、老档迁移", () => {
  assert.match(engine, /function snapshot\(\)\s*\{\s*\/\/[^\n]*\n\s*flushExploredNodes\(\);/, "存档快照时顺手落盘（自动存档天然节流）");
  assert.match(engine, /function backToTitle\(\)\s*\{[\s\S]{0,200}flushExploredNodes\(true\)/, "回标题强制落盘，直接关页面也不丢");
  assert.match(engine, /mergeExploredNodes\(state\.visitedNodes\)/, "老存档读入时用本周目已读节点补一次迁移，避免老玩家看到 0");
  assert.match(engine, /function mergeExploredNodes\(dict\)[\s\S]{0,400}flushExploredNodes\(true\)/, "迁移后要立即落盘");
});

test("数据面板用累计探索度，并保留旧版字段的回退", () => {
  assert.match(panels, /Object\.keys\(state\.exploredNodes \|\| state\.visitedNodes \|\| \{\}\)\.length/, "剧情进度要取累计探索度");
  const at = panels.indexOf("function renderStats()");
  const block = panels.slice(at, at + 1200);
  assert.doesNotMatch(block, /Object\.keys\(state\.visitedNodes\)\.length/, "不许再直接取本周目已读");
  assert.match(block, /\[\"剧情进度\", `\$\{visited\} \/ \$\{totalNodes\}`/, "分母仍是剧本总节点数（637）");
});

test("累计口径不许污染本周目语义：快进与二周目彩蛋仍读 visitedNodes", () => {
  /* 这两处是有意跨局/本周目语义，改成 exploredNodes 会改剧情行为 */
  assert.match(engine, /state\.visitedNodes\[nodeId\] \|\| 0\) > 1 && node\.next/, "快进跳过已读仍用已读次数");
  assert.match(engine, /state\.playCount >= 1 && opt\.easter && state\.visitedNodes\[opt\.next\] > 0/, "二周目彩蛋判据不动");
});

test("清空所有数据要把内存里的累计探索度一并重置（否则清空会被 flush 写回）", () => {
  const at = panels.indexOf("if (!Saves.clearAll())");
  const block = panels.slice(at, at + 900);
  assert.match(block, /state\.visitedNodes = \{\}/, "旧的已读次数要清");
  assert.match(block, /state\.exploredNodes = \{\}/, "v3.5.370：累计探索度不清就会被下一次 flush 原样写回存储");
});

test("流程图是认路用的：节点锁标与底部计数都读跨局累计", () => {
  const at = panels.indexOf("function renderFlowchart()");
  /* v3.5.437：renderFlowchart 加了双口径注释后变长，固定 4000 字符的窗口切片会截到页脚之前 ——
     改为按下一个函数边界切片（判据看整个函数体，不靠魔法长度）。 */
  const end = panels.indexOf("function renderPersonalityCard", at);
  assert.ok(at > 0 && end > at, "应能划出 renderFlowchart 的边界");
  const block = panels.slice(at, end);
  /* v3.5.435：判据抽成 isVisited(nid)，分组计数与节点锁标共用它（原来各写一遍，容易分叉） */
  assert.match(block, /const isVisited = \(nid\) => \(state\.exploredNodes\?\.\[nid\] \|\| state\.visitedNodes\?\.\[nid\] \|\| 0\) > 0/, "节点 visited 判据要用累计（刷新后仍记得走过）");
  assert.match(block, /const visitedMap = state\.exploredNodes \|\| state\.visitedNodes \|\| \{\}/, "底部计数同口径");
  assert.match(block, /const visitedCount = Object\.keys\(visitedMap\)\.length/, "底部计数的分子仍取累计探索度");
  /* v3.5.437：页脚改成两个口径并列「主线节点 m / M（p%）· 全剧本 N / T（q%）」，
     分子 visitedCount 仍是累计探索度（与统计面板同源），分母仍是脚本节点总数。 */
  assert.match(block, /全剧本 <b>\$\{visitedCount\}<\/b> \/ \$\{totalNodes\}（\$\{visitedPct\}%）/, "底部计数仍要带分母与百分比（v3.5.437 双口径里的全剧本那一档）");
});
