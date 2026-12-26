// v3.5.368 契约：学姐线不能因为「玩家照提示玩了真结局」而永久锁死
// 背景：true_5 明确提示「去合成台把祭信和未寄信放在一起，合成那封只有你合得成的信」，
// 照做的玩家直接走 true_break_loop 拿 true_end，true_unbroken 从未解锁；而学姐线门槛原本是
// minLoop 1 + requires_ending true_unbroken，真结局又把 loopCount 清零 —— 两个条件同时不满足，
// SIDE ENDING「看 见」整条丢失。实测 qa-results/tmp-senior-fix-verify2.mjs 八组建模。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");

function nodeBlock(id) {
  const at = script.indexOf(`\n  ${id}: {`);
  assert.ok(at > 0, `剧本里要有节点 ${id}`);
  return script.slice(at, script.indexOf("\n  },", at));
}

// 只看活代码：注释里会出现历史写法（本文件自己的说明就写着旧的 requires_ending true_unbroken），
// 拿注释做否定断言会把「解释为什么改」错判成「没改」。
function nodeCode(id) {
  return nodeBlock(id).split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
}

test("学姐线门槛认 true_unbroken 与 true_end 任一，且不再依赖 loopCount", () => {
  const blk = nodeCode("d5_route_check");
  assert.match(blk, /requires_ending_any:\s*\[\s*"true_unbroken"\s*,\s*"true_end"\s*\]/,
    "要用 requires_ending_any 同时认两种「进过真结局路径」的状态");
  assert.doesNotMatch(blk, /requires_ending:\s*"true_unbroken"/,
    "不能再只认 true_unbroken（走隐藏项通关的玩家永远拿不到它）");
  const si = blk.indexOf("去旧校舍找学姐");
  assert.ok(si > 0, "要有学姐选项文本");
  const senior = blk.slice(Math.max(0, si - 400), si);
  assert.match(senior, /minLoop:\s*0/, "学姐项不能再要求 minLoop >= 1（真结局会把 loopCount 清零）");
});

test("d2 两条循环记忆选项加 orEnding true_end（同因 loopCount 清零而消失）", () => {
  const blk = nodeCode("day2_choice");
  const mi = blk.indexOf("循环记忆）");
  assert.ok(mi > 0, "要有樱花树下选项文本");
  const mem = blk.slice(Math.max(0, mi - 300), mi);
  const qi = blk.indexOf("问个明白");
  assert.ok(qi > 0, "要有找学姐问个明白选项文本");
  const senior = blk.slice(Math.max(0, qi - 300), qi);
  assert.match(mem, /orEnding:\s*"true_end"/, "樱花树下记忆要支持 orEnding");
  assert.match(senior, /orEnding:\s*"true_end"/, "找学姐问个明白要支持 orEnding");
});

test("引擎两条渲染通道都实现 requires_ending_any 与 orEnding", () => {
  const hits = [...engine.matchAll(/byEnding = extra\.orEnding \? Saves\.isEndingUnlocked\(extra\.orEnding\) : false/g)];
  assert.equal(hits.length, 2, "节点 choice 与 letter 两处都要实现 orEnding（当前 " + hits.length + " 处）");
  const anys = [...engine.matchAll(/opt\.requires_ending_any\s*\n?\s*&& !opt\.requires_ending_any\.some\(/g)];
  assert.equal(anys.length, 2, "两处都要实现 requires_ending_any（当前 " + anys.length + " 处）");
});

test("orEnding 是「或」不是「与」：不能写成必须同时满足 loopCount 与结局", () => {
  const at = engine.indexOf("const byLoop = state.loopCount >= (extra.minLoop ?? 1);");
  assert.ok(at > 0, "要有 byLoop 计算");
  const seg = engine.slice(at, at + 500);
  assert.match(seg, /if \(byLoop \|\| byEnding\) options\.push\(extra\);/,
    "必须是 byLoop || byEnding（与关系会让修复失效）");
});

test("首周目不能解锁学姐线（修复不能放太开）", () => {
  const blk = nodeCode("d5_route_check");
  assert.match(blk, /requires_ending_any/, "学姐项必须仍有结局门槛");
  // true_unbroken / true_end 都只能由真结局路径产出，首周目不可能解锁
  assert.ok(!/requires_ending_any:\s*\[\s*\]/.test(blk), "requires_ending_any 不能是空数组");
});
