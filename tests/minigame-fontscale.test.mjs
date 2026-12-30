// 迷你玩法浮层字号必须跟随 --ui-scale（v3.5.445）
// 背景：玩家把界面字号调到 130%（正文 20.8px）时，玩法标题/说明仍是 19px/11px，视觉断层。
// 判据：说明性文字的选择器（含各媒体查询里的覆盖）一律用 calc(Npx * var(--ui-scale, 1))；
// 只允许「装饰性大字 / 固定尺寸触控块内文字」写字面量字号（它们放大就会撑破布局）。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/minigames.js"), "utf8");

// 只取 CSS 模板字符串部分（injectStyles 里 const css = ` ... `）
const cssMatch = src.match(/const css = `([\s\S]*?)`;/);
assert.ok(cssMatch, "未找到 minigames 的 CSS 模板字符串");

const blocks = [...cssMatch[1].replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  sel: m[1].trim().replace(/\s+/g, " "),
  body: m[2],
}));

// 必须跟随缩放的选择器
const MUST_FOLLOW = [".mg-skip", ".mg-title", ".mg-hint", ".mg-timer", ".mg-score", ".mg-paint-tip"];

// 允许写字面量字号的选择器（放大就会撑破布局或本身已是装饰大字）
const MAY_LITERAL = new Set([
  ".mg-arrow",           // 120px 大字箭头
  ".mg-run-btn",         // 40/46/38px 箭头按钮
  ".mg-poem",            // 34px 待打字大句
  ".mg-input",           // 输入框 20px
  ".mg-combo",           // nowrap 单行，放大即横向溢出
  ".mg-combo b",
  ".mg-target",          // 固定方块内的目标名
  ".mg-target .mg-tag",
  ".mg-target.matched::after",
]);

test("说明性文字的字号全部跟随 --ui-scale", () => {
  for (const sel of MUST_FOLLOW) {
    const hits = blocks.filter((b) => b.sel === sel);
    assert.ok(hits.length > 0, `${sel} 未找到 CSS 块`);
    for (const b of hits) {
      const fsLine = b.body.split("\n").find((l) => /font-size\s*:/.test(l));
      assert.ok(fsLine, `${sel} 块里没有 font-size`);
      assert.match(fsLine, /calc\([^)]*\*\s*var\(--ui-scale,\s*1\)\s*\)/,
        `${sel} 的 font-size 必须写成 calc(Npx * var(--ui-scale, 1))，实际：${fsLine.trim()}`);
    }
  }
});

test("除白名单外不得出现写死的 px 字号", () => {
  const offenders = [];
  for (const b of blocks) {
    const fsLine = b.body.split("\n").find((l) => /font-size\s*:\s*\d+px/.test(l));
    if (!fsLine) continue;
    if (MAY_LITERAL.has(b.sel)) continue;
    offenders.push(`${b.sel} → ${fsLine.trim()}`);
  }
  assert.deepEqual(offenders, [], `这些选择器还写着固定字号：\n${offenders.join("\n")}`);
});

test("矮屏涂色色块按缩放反向补偿（否则 130% 会撑出视口）", () => {
  const hit = blocks.find((b) => b.sel === ".mg-target, .mg-block" && /height/.test(b.body) && /calc/.test(b.body));
  assert.ok(hit, "矮屏涂色色块必须用 calc 按 --ui-scale 反向补偿尺寸");
  assert.match(hit.body, /calc\(62px - \(var\(--ui-scale, 1\) - 1\) \* 40px\)/,
    "补偿公式应为 calc(62px - (var(--ui-scale,1) - 1) * 40px)");
});
