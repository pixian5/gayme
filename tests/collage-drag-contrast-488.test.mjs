/* v3.5.488 契约：拼贴（collage / d4_shiyu_collage）拖拽中源词卡与拖入画布提示文字必须保持 ≥4.5:1。
   缺陷：① .collage-chip.dragging { opacity: 0.4 } 把拖拽时仍留在候选池的源词卡文字压暗：
     320×480@130% 3.41、390×844 3.36、844×390 3.35、1280×800 3.60；
   ② .collage-canvas.drag-over .collage-hint { opacity: 0.3 } 把「— 把词语拖到这里 —」压到：
     320×480@130% 2.14、390×844 2.12、844×390 2.14、1280×800 2.11（门限 4.5）。
   修法：取消整颗 opacity；源词卡改深色内凹底 rgba(18,12,24,0.62) + 虚线边 + scale(.96)，
   画布提示改高亮金色 #ffd88a + letter-spacing 5px；四档（含 130%）拖拽中/拖入画布/拖拽结束
   全部 0 不达标（最低为提示 9.87、源词卡 15.69）。
   证据：qa-results/collage-drag-488-before.log、qa-results/collage-drag-488-after.log。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const direct = fs.readFileSync(path.join(ROOT, "js/games/direct.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
const onBg = (color, bg, opacity = 1) => contrast(blend(color, (color[3] ?? 1) * opacity, bg), bg);

test("① 拖拽源词卡：取消 opacity，改深色内凹底 + 虚线边 + scale(.96)", () => {
  const block = /\.collage-chip\.dragging\s*\{([^}]*)\}/.exec(css);
  assert.ok(block, "css/games.css 缺少 .collage-chip.dragging 规则");
  assert.doesNotMatch(block[1], /\bopacity\s*:/, "拖拽源词卡不得再整颗压 opacity");
  assert.match(block[1], /background:\s*rgba\(18,\s*12,\s*24,\s*0\.62\)/, "源词卡应改深色内凹底");
  assert.match(block[1], /border-style:\s*dashed/, "源词卡应改虚线边区分拖拽态");
  assert.match(block[1], /color:\s*#f5e8d8/, "源词卡字色保持 #f5e8d8");
  assert.match(block[1], /transform:\s*scale\(0\.96\)/, "源词卡保留 scale(.96) 反馈");
  assert.match(block[1], /box-shadow:\s*inset/, "源词卡应有内阴影内凹感");
  const hover = /\.collage-chip:hover\s*\{([^}]*)\}/.exec(css);
  assert.ok(hover && /background:\s*rgba\(255,\s*200,\s*220,\s*0\.18\)/.test(hover[1]), "普通词卡悬停规则不受影响");
});

test("② 拖入画布提示：opacity 归 1，改高亮金色 + 字距 5px", () => {
  const block = /\.collage-canvas\.drag-over\s+\.collage-hint\s*\{([^}]*)\}/.exec(css);
  assert.ok(block, "css/games.css 缺少 .collage-canvas.drag-over .collage-hint 规则");
  assert.match(block[1], /opacity:\s*1\b/, "拖入画布提示不得再压 opacity，应显式 1");
  assert.match(block[1], /color:\s*#ffd88a/, "提示应改高亮金色 #ffd88a");
  assert.match(block[1], /letter-spacing:\s*5px/, "提示应略加字距");
  assert.doesNotMatch(css, /\.collage-canvas\.drag-over\s+\.collage-hint\s*\{[^}]*opacity:\s*0?\.\d+/, "不得残留旧 opacity 0.3");
  assert.doesNotMatch(css, /\.collage-chip\.dragging\s*\{[^}]*opacity:\s*0?\.\d+/, "不得残留旧 opacity 0.4");
});

test("③ 对比度复算：旧值 <4.5，新底/高亮色全部达标", () => {
  const oldChip = onBg([245, 232, 216, 0.4], [25, 19, 37]);
  const oldHint = onBg([255, 255, 255, 0.78], [49, 39, 60], 0.3);
  const oldHint1280 = onBg([255, 255, 255, 0.78], [54, 42, 65], 0.3);
  assert.ok(oldChip < 4.5 && Math.abs(oldChip - 3.36) < 0.03, `旧源词卡应复现约 3.36（实际 ${oldChip.toFixed(2)}）`);
  assert.ok(oldHint < 4.5 && Math.abs(oldHint - 2.14) < 0.03, `旧提示应复现约 2.14（实际 ${oldHint.toFixed(2)}）`);
  assert.ok(oldHint1280 < 4.5 && Math.abs(oldHint1280 - 2.11) < 0.03, `1280 旧提示应复现约 2.11（实际 ${oldHint1280.toFixed(2)}）`);
  const newChip = onBg([245, 232, 216, 1], [18, 11, 26]);
  assert.ok(newChip >= 15, `新源词卡应 ≥15（实测约 16.00，复算 ${newChip.toFixed(2)}）`);
  const newHint = onBg([255, 216, 138, 1], [49, 39, 62]);
  const newHint1280 = onBg([255, 216, 138, 1], [54, 42, 65]);
  assert.ok(newHint >= 10, `新提示应 ≥10（实测约 10.36，复算 ${newHint.toFixed(2)}）`);
  assert.ok(newHint1280 >= 9.5, `1280 新提示应 ≥9.5（实测约 9.87，复算 ${newHint1280.toFixed(2)}）`);
  // 普通词卡与普通提示原本已达标，不应被回退
  assert.ok(onBg([245, 232, 216, 1], [33, 28, 45]) >= 12, "普通词卡底 (33,28,45) 应 ≥12");
  assert.ok(onBg([255, 255, 255, 0.78], [40, 33, 56]) >= 9, "普通画布提示底 (40,33,56) 应 ≥9");
});

test("④ 拖拽触发路径未变：dragstart/dragend、dragover/dragleave/drop 与点击放置仍在", () => {
  assert.match(direct, /chip\.addEventListener\("dragstart", \(e\) => \{[\s\S]*?setData\("text\/plain", word\);[\s\S]*?classList\.add\("dragging"\)/);
  assert.match(direct, /chip\.addEventListener\("dragend", \(\) => chip\.classList\.remove\("dragging"\)\)/);
  assert.match(direct, /canvas\.addEventListener\("dragover", \(e\) => \{ e\.preventDefault\(\); canvas\.classList\.add\("drag-over"\); \}\)/);
  assert.match(direct, /canvas\.addEventListener\("dragleave", \(\) => canvas\.classList\.remove\("drag-over"\)\)/);
  assert.match(direct, /canvas\.addEventListener\("drop", \(e\) => \{[\s\S]*?classList\.remove\("drag-over"\)/);
  assert.match(direct, /chip\.addEventListener\("click", \(\) => placeWord\(chip\)\)/);
});
