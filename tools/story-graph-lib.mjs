/* 剧情图可达性工具（v3.5.120）
   —— 为什么要有它：此前三轮的「孤儿审计」漏了边，两次把可达节点误报成孤儿
      （第一版只认 next/if/choice，漏 `letter.options[].next`，common 第 3–5 日整段失踪；
        第二版只认 key 名为 next/then/else，漏了 `moodJump`/`scoreJump`/`thresholds`/`interpretations`/`recipes`
        这些「结果 → 节点」映射，13 个玩法结果态节点又被误报成「引擎不按结果分流」）。
      正确口径只有一条：**任意层级里，只要字符串值正好等于某个节点 id，就是一条边**。
      这样 `next`、`then/else`、选项、信件分支、分数跳转、心情跳转、配方表、合成表全都能覆盖。 */

// 剧情入口：新游戏、真结局、后日谈；学姐线入口 route_senior_1 由 d5_route_check 的选项进入，不必单列
export const ENTRY_NODES = ["prologue_1", "true_end_entry", "afterword_entry"];

// 已知孤儿（写好了但暂未接线）：夏织第 5 日两拍。接线或删除后请同步改这里与 tests 第 22 条
export const KNOWN_ORPHANS = ["xz_4b", "xz_4c", "xz_4d", "xz_4e", "xz_6b", "xz_6c", "xz_6d", "xz_6e"];

export function edgesOf(node, SCRIPT) {
  const out = [];
  const walk = (v) => {
    if (typeof v === "string") { if (SCRIPT[v]) out.push(v); return; }
    if (!v || typeof v !== "object") return;
    for (const val of Object.values(v)) walk(val);
  };
  walk(node);
  return out;
}

export function reachable(SCRIPT, entries = ENTRY_NODES) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id) || !SCRIPT[id]) continue;
    seen.add(id);
    for (const t of edgesOf(SCRIPT[id], SCRIPT)) stack.push(t);
  }
  return seen;
}

export function unreachableNodes(SCRIPT) {
  const seen = reachable(SCRIPT);
  return Object.keys(SCRIPT).filter((id) => !seen.has(id));
}

export function textChars(SCRIPT, ids) {
  return ids.reduce((n, id) => n + ((SCRIPT[id].text || "").length +
    (SCRIPT[id].choice?.prompt || "").length + (SCRIPT[id].letter?.prompt || "").length), 0);
}

// 不在已知清单里的孤儿——有就是新断链，测试应当失败
export function unexpectedOrphans(SCRIPT, allow = KNOWN_ORPHANS) {
  return unreachableNodes(SCRIPT).filter((id) => !allow.includes(id));
}
