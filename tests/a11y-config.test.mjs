import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

/* v3.5.323 新增：设置面板控件的可访问名契约。
 *
 * 起因：renderConfig 里的 5 条滑杆与 4 个下拉都是「左边一个 <label>、右边一个控件」的兄弟结构，
 * 但 label 没有 for、控件也没有 aria-label —— 读屏软件念这 5 条滑杆时只有「滑杆，当前值 30」，
 * 玩家听不出这是文字速度还是背景音乐音量（实测 214 个可见控件里就这 5 个没有可访问名）。
 *
 * 本契约把「设置面板每个 input / select 都必须自带 aria-label（或 aria-labelledby）」锁死；
 * 滑杆还要带 aria-valuetext，并在 oninput 里同步，否则拖动后读屏仍念旧值。 */

const ROOT = new URL("..", import.meta.url);
const SRC = fs.readFileSync(new URL("js/ui/panels.js", ROOT), "utf8");

function sliceRenderConfig(src) {
  const start = src.indexOf("function renderConfig()");
  assert.ok(start >= 0, "js/ui/panels.js 里必须找得到 renderConfig");
  const rest = src.slice(start + 10);
  const end = rest.indexOf("\n  function ");
  return end > 0 ? rest.slice(0, end) : rest;
}

const BODY = sliceRenderConfig(SRC);
const CONTROLS = [...BODY.matchAll(/<(input\b[^>]*|select\b[^>]*)>/g)].map((m) => m[1].replace(/\s+/g, " ").trim());

test("renderConfig 里确实渲染了设置控件", () => {
  assert.ok(CONTROLS.length >= 8, `renderConfig 里找到的控件过少（${CONTROLS.length}），检查正则或模板是否被改写`);
});

test("设置面板每个 input / select 都有可访问名", () => {
  // 隐藏的文件选择器由「导入 JSON」按钮触发，不参与读屏遍历，跳过
  const visible = CONTROLS.filter((tag) => !/\shidden(?![-\w])/.test(tag));
  const unnamed = visible.filter((tag) => !/aria-label\s*=/.test(tag) && !/aria-labelledby\s*=/.test(tag));
  assert.deepEqual(unnamed, [], `这些控件没有可访问名（读屏只会念「滑杆/下拉，当前值」，玩家不知道在调什么）：\n${unnamed.join("\n")}`);
});

test("设置面板的滑杆都带 aria-valuetext，且拖动时会同步", () => {
  const ranges = CONTROLS.filter((tag) => /type\s*=\s*"range"/.test(tag));
  assert.ok(ranges.length >= 4, `滑杆数量异常：${ranges.length}`);
  const missing = ranges.filter((tag) => !/aria-valuetext\s*=/.test(tag));
  assert.deepEqual(missing, [], `这些滑杆缺少初值 aria-valuetext（读屏不会念单位）：\n${missing.join("\n")}`);
  const syncs = [...SRC.matchAll(/setAttribute\(\s*"aria-valuetext"/g)].length;
  assert.ok(syncs >= ranges.length, `oninput 里同步 aria-valuetext 的次数（${syncs}）少于滑杆数量（${ranges.length}），拖动后读屏会念旧值`);
});
