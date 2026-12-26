/* v3.5.375：结局节点不得被写进任何存档位（自动存档 / 快存 / 存槽）。
   真实缺陷（实测）：gotoNode 遇到带 `ending` 的节点时先 `return` 出去，1 秒后才由
   setTimeout 调 showEnding —— 这 1 秒里 `state.inGame` 仍是 true、`currentNode` 已是结局节点。
   三个入口都会读到这个中间态：
     ① pagehide / visibilitychange 的 autoSave(true) → 自动存档变成结局节点，下次「继续游戏」直接落回结局屏；
     ② 快存（写槽 0）→ 槽 0 存成结局节点；
     ③ 存档面板存任意槽 → 该槽存成结局节点，之后读档就是重播结局，看起来像存档损坏。
   探针证据（qa-results）：修复前 afterSlots0 = sy_ending_good；修复后三处均拒绝，
   提示「结局画面无法存档」，而普通节点存档照旧（prologue_1 → prologue_1，提示「已保存到槽位 2」）。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "js/engine.js"), "utf8");

/** 截出某个函数的函数体（到下一个同缩进函数声明前） */
function bodyOf(signature, nextSignature) {
  const start = SRC.indexOf(signature);
  assert.ok(start > 0, `找不到 ${signature}`);
  const rest = SRC.slice(start);
  const end = rest.indexOf(nextSignature);
  assert.ok(end > 0, `找不到 ${signature} 的结束边界（${nextSignature}）`);
  return rest.slice(0, end);
}

test("atEndingNode：只看当前节点是否带 ending", () => {
  const body = bodyOf("function atEndingNode() {", "\n  function quickSave()");
  assert.match(body, /SCRIPT\[state\.currentNode\]/, "必须读当前节点");
  assert.match(body, /node\.ending/, "必须判断 ending 字段");
});

test("三处存档入口都必须在真正落盘之前拦住结局节点", () => {
  // ① 自动存档
  const auto = bodyOf("function autoSave(force = false) {", "\n  function saveToSlot(");
  const autoGuard = auto.indexOf("atEndingNode()");
  const autoWrite = auto.indexOf("Saves.autoSave(");
  assert.ok(autoGuard > 0, "autoSave 缺少 atEndingNode 拦截");
  assert.ok(autoWrite > autoGuard, "autoSave 的拦截必须早于落盘");
  assert.ok(auto.includes("if (!state.inGame) return;"), "autoSave 的 inGame 判定被删了");

  // ② 快存（写槽 0）
  const quick = bodyOf("function quickSave() {", "\n  /* 自动存档（v2.9.8）");
  const quickGuard = quick.indexOf("atEndingNode()");
  const quickWrite = quick.indexOf("Saves.quickSave(");
  assert.ok(quickGuard > 0, "quickSave 缺少 atEndingNode 拦截");
  assert.ok(quickWrite > quickGuard, "quickSave 的拦截必须早于落盘");

  // ③ 存槽
  const slot = bodyOf("function saveToSlot(slot) {", "\n  function ");
  const slotGuard = slot.indexOf("atEndingNode()");
  const slotWrite = slot.indexOf("Saves.save(");
  assert.ok(slotGuard > 0, "saveToSlot 缺少 atEndingNode 拦截");
  assert.ok(slotWrite > slotGuard, "saveToSlot 的拦截必须早于落盘");
});

test("拦截不能误伤：落盘语句都还在，玩家仍能正常存普通进度", () => {
  assert.ok(SRC.includes("Saves.quickSave(snapshot())"), "快存的落盘语句不见了");
  assert.ok(SRC.includes("Saves.save(slot, snapshot())"), "存槽的落盘语句不见了");
  assert.ok(SRC.includes("Saves.autoSave(snapshot())"), "自动存档的落盘语句不见了");
  // 拒绝时要给玩家提示，不能静默吞掉按键
  assert.ok(SRC.includes('flashAction("结局画面无法存档")'), "拒绝存档时应有明确提示");
});
