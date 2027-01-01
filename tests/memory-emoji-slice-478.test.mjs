// v3.5.478 契约：记忆卡片描述按码点截断，不能切开 emoji 代理对。
// 现象：收件箱回复/自由写信命中分支会把玩家整段输入 saveMemory；记忆片段卡片描述原用
// m.text.slice(0,50)，前 49 个字后接 emoji 时第 50 个 UTF-16 码元正好是高代理项，
// 末尾渲染成「a×49 + \ud83c + …」的残缺字符（String.isWellFormed() === false）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");

function loadSliceHelper() {
  const m = /function sliceByCodePoint\(text, max\) \{[\s\S]*?\n  \}/.exec(panels);
  assert.ok(m, "js/ui/panels.js 应定义 sliceByCodePoint(text, max)");
  return new Function(`${m[0]}; return sliceByCodePoint;`)();
}

test("① 记忆卡片描述不得再按 UTF-16 码元 m.text.slice(0,50)", () => {
  assert.ok(!/class="g-desc">\$\{escapeHtml\(m\.text\.slice/.test(panels), "卡片描述不能再直接对 m.text 做 UTF-16 slice");
  assert.match(panels, /const desc = sliceByCodePoint\(m\.text, 50\);/, "记忆卡片描述应使用 sliceByCodePoint(m.text, 50)");
  assert.match(panels, /class="g-desc">\$\{escapeHtml\(desc\.text\)\}\$\{desc\.truncated \? '…' : ''\}/, "卡片描述渲染 desc.text 并按标记补省略号");
});

test("② 第 50 个码元落在 emoji 高代理项时输出完整 emoji 且保持 well-formed", () => {
  const sliceByCodePoint = loadSliceHelper();
  const input = "a".repeat(49) + "🌸" + "尾巴";
  const out = sliceByCodePoint(input, 50);
  assert.equal(out.truncated, true, "超过 50 个码点应标记截断");
  assert.equal(out.text, "a".repeat(49) + "🌸", "前 50 个码点应保留完整樱花 emoji");
  assert.equal(out.text.isWellFormed(), true, "截断结果必须 well-formed，不能含孤立代理项");
  assert.equal((out.text + (out.truncated ? "…" : "")).isWellFormed(), true, "补省略号后仍应 well-formed");
});

test("③ 恰好 50 个码点不补省略号；普通长文本按 50 码点截断；空值安全", () => {
  const sliceByCodePoint = loadSliceHelper();
  const exact = "a".repeat(49) + "🌸";
  const r1 = sliceByCodePoint(exact, 50);
  assert.equal(r1.truncated, false, "恰好 50 个码点不应标记截断");
  assert.equal(r1.text, exact, "恰好 50 个码点应完整保留");

  const emojis = "🌸".repeat(51);
  const r2 = sliceByCodePoint(emojis, 50);
  assert.equal(Array.from(r2.text).length, 50, "应按码点保留 50 个 emoji");
  assert.equal(r2.text, "🌸".repeat(50));
  assert.equal(r2.truncated, true);
  assert.equal(r2.text.isWellFormed(), true);

  const r3 = sliceByCodePoint(null, 50);
  assert.deepEqual(r3, { text: "", truncated: false }, "null 输入安全返回空串");
});
