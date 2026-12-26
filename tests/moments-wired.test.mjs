/* ========================================
   v3.5.371 契约：朋友圈 6 条动态必须每条都有节点触发
   —— 背景：MOMENTS 里写了 6 条动态（都配好了点赞、2~3 条评论、好感/性格加成），
      但真正被节点 `moment` 字段推出去的只有 3 条（d2_noon / d4_noon_5 / xz_6），
      另外 3 条（m_d1_shiyu / m_d2_sunian / m_d5_sunian）在剧本里一次都没出现 ——
      玩家打开朋友圈永远只有 3 条，第 1、2、5 日的内容写了却进不了游戏。
      这组断言扫「做法」：从 SCRIPT 里反向收集所有 moment 产出点，与 MOMENTS 双向对齐。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/script.js"), "utf8");

/** 从 src 里截出某个 `const X = {` / `[` 的完整字面量 */
function cut(marker, openCh) {
  const i = src.indexOf(marker);
  assert.ok(i > 0, `找不到 ${marker}`);
  const from = src.indexOf(openCh, i);
  let depth = 0;
  for (let j = from; j < src.length; j += 1) {
    if (src[j] === openCh) depth += 1;
    else if (src[j] === (openCh === "{" ? "}" : "]")) {
      depth -= 1;
      if (depth === 0) return src.slice(from, j + 1);
    }
  }
  throw new Error(`括号不闭合：${marker}`);
}

const MOMENTS = new Function("return " + cut("const MOMENTS", "["))();
const SCRIPT = new Function("return " + cut("const SCRIPT", "{"))();

/** 递归收集剧本里所有 moment 产出点（不设深度上限：moment 可能嵌在 choice / letter / matchings 里） */
function collectMoments() {
  const map = new Map();
  const walk = (obj, nodeId) => {
    if (!obj || typeof obj !== "object") return;
    for (const [key, value] of Object.entries(obj)) {
      if (key === "moment") {
        (Array.isArray(value) ? value : [value]).forEach((id) => {
          if (typeof id !== "string" || !id) return;
          if (!map.has(id)) map.set(id, []);
          map.get(id).push(nodeId);
        });
      }
      if (value && typeof value === "object") walk(value, nodeId);
    }
  };
  for (const [nodeId, node] of Object.entries(SCRIPT)) walk(node, nodeId);
  return map;
}

const produced = collectMoments();
const momentIds = MOMENTS.map((m) => m.id);

test("每条朋友圈动态都至少有一个节点在推（没有写了却进不了游戏的动态）", () => {
  const orphans = momentIds.filter((id) => !(produced.get(id) || []).length);
  assert.deepEqual(orphans, [], `这些动态没有任何节点触发：${orphans.join("、")}`);
});

test("剧本里推的动态 id 都在 MOMENTS 里（没有推了却显示不出来的 id）", () => {
  const ghosts = [...produced.keys()].filter((id) => !momentIds.includes(id));
  assert.deepEqual(ghosts, [], `剧本推了但 MOMENTS 里没有：${ghosts.join("、")}`);
});

test("同一动态不许在同一节点重复推（addMoment 幂等，重复只会丢提示）", () => {
  const dup = [...produced.entries()].filter(([, nodes]) => new Set(nodes).size !== nodes.length);
  assert.deepEqual(dup.map(([id]) => id), [], "同一节点重复推同一动态");
});

test("本轮补接的三条挂在玩家必经的主线节点上", () => {
  /* 选点口径：都在共通线主干，不挂在角色分支里，否则非该角色的玩家永远看不到 */
  assert.deepEqual(produced.get("m_d1_shiyu"), ["prologue_32"], "第 1 日 · 樱花瓣匿名信到达后");
  assert.deepEqual(produced.get("m_d2_sunian"), ["d2_noon_2"], "第 2 日 · 食堂三人同桌");
  assert.deepEqual(produced.get("m_d5_sunian"), ["common_day5_afternoon"], "第 5 日 · 离开美术室时");
});

test("原本已接线的不许被改动（时序保持原样）", () => {
  assert.deepEqual(produced.get("m_d2_xiazhi"), ["d2_noon", "xz_6"], "夏织那条原在 d2_noon 与 xz_6 两处推");
  assert.deepEqual(produced.get("m_d4_shiyu"), ["d4_noon_5"], "诗雨排剧本那条原在第 4 日中午推");
  assert.deepEqual(produced.get("m_d3_group"), ["d4_noon_5"], "三人那条原在第 4 日中午推");
});
