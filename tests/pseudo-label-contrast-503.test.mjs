// v3.5.503 契约：CSS 伪元素里的可见说明文字也必须满足 WCAG AA 对比度。
// 现有 qa-contrast 只扫真实文本节点，漏掉了 ::before/::after 的文案。真实像素探针修前实测
// （390×844，关闭首次玩法说明遮罩后取最亮文字像素与其正下方背景）：
//   织梦 .dw-canvas:empty::before「——按下方碎片，把它们放进梦境——」14px rgba(220,200,255,.3) → 2.19:1
//   拼图 .pz-board:empty::before「把碎片放进来——」14px rgba(255,255,255,.3) → 2.61:1
//   风铃 .wc-target-line::after「目标」10px rgba(180,100,80,.6) → 2.03:1（浅米色底）
// 均低于 4.5:1 普通文字门限。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const css = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

const toLin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(lum(a), lum(b)), lo = Math.min(lum(a), lum(b)); return (hi + 0.05) / (lo + 0.05); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(escaped + "\\s*\\{([^}]*)\\}").exec(cssNoComments);
  assert.ok(m, `缺少规则 ${selector}`);
  const color = /(?:^|;)\s*color\s*:\s*([^;]+);/.exec(m[1]);
  assert.ok(color, `${selector} 缺少 color`);
  return color[1].trim();
}

test("① 织梦空画布提示改为实色淡紫，对比度 ≥4.5（深底实测背景 rgb(32,24,38)）", () => {
  const c = rule(".dw-canvas:empty::before");
  assert.match(c, /^#[0-9a-f]{6}$/i, "不得再用 30% 透明色");
  assert.ok(contrast(hex(c), [32, 24, 38]) >= 4.5, `对比度 ${contrast(hex(c), [32, 24, 38]).toFixed(2)} 应 ≥4.5`);
});

test("② 拼图空板提示改为实色暖灰粉，对比度 ≥4.5（深底实测背景 rgb(16,10,15)）", () => {
  const c = rule(".pz-board:empty::before");
  assert.match(c, /^#[0-9a-f]{6}$/i, "不得再用 30% 透明白");
  assert.ok(contrast(hex(c), [16, 10, 15]) >= 4.5, `对比度 ${contrast(hex(c), [16, 10, 15]).toFixed(2)} 应 ≥4.5`);
});

test("③ 风铃目标标签改深锈红实色，浅米底多个高度均 ≥4.5", () => {
  const c = rule(".wc-target-line::after");
  assert.match(c, /^#[0-9a-f]{6}$/i, "不得再用半透明棕");
  for (const bg of [[241, 229, 215], [230, 215, 198], [218, 200, 180]]) {
    const ratio = contrast(hex(c), bg);
    assert.ok(ratio >= 4.5, `目标标签在 rgb(${bg}) 上对比度 ${ratio.toFixed(2)} 应 ≥4.5`);
  }
});

test("④ 三处伪元素文案本身保留（修复只改颜色不改内容）", () => {
  assert.match(css, /content:\s*"——按下方碎片，把它们放进梦境——"/, "织梦空态提示文案不得丢失");
  assert.match(css, /content:\s*"把碎片放进来——"/, "拼图空态提示文案不得丢失");
  assert.match(css, /content:\s*"目标"/, "风铃目标标签文案不得丢失");
});
