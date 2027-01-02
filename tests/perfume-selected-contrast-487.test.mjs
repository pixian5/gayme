/* v3.5.487 契约：调香（perfume / d5_perfume）材料卡未选中/悬停/选中态文字不能低于 WCAG AA 4.5:1。
   缺陷：材料卡原本近乎透明（rgba(255,255,255,0.04)），选中态又只有 30%/25% 浅金叠加，压在美术室
   背景上；说明 .pf-ing-desc（alpha 0.55）实测：
     320×480@130% 选中 4.07~4.16（底约 84,69,46）
     390×844@100% 选中 3.96（底约 88,72,47）
     844×390@100%  选中 3.94~4.17（底约 89,72,48）；未选中压在亮处的一卡低至 3.45（底 108,83,48）
     1280×800@100% 选中 3.75~3.97（底约 93,77,52）
   修法：卡片改深暖底 rgba(26,18,14,0.72)、悬停 rgba(64,46,26,0.82)、选中高不透明暖棕渐变
   rgba(104,76,36,0.96)→rgba(68,48,26,0.96)，说明字 alpha 提到 0.78；复测六档全达标（最低 4.81）。
   证据：qa-results/perfume-487-before.log、qa-results/perfume-487-after.log。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const perception = fs.readFileSync(path.join(ROOT, "js/games/perception.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
const onBg = (color, bg, opacity = 1) => contrast(blend(color, (color[3] ?? 1) * opacity, bg), bg);

test("① 材料卡改深暖底、悬停深底、选中高不透明暖棕渐变，不再透出背景图", () => {
  const base = /\.pf-ingredient\s*\{([^}]*)\}/.exec(css);
  assert.ok(base, "css/games.css 缺少 .pf-ingredient 规则");
  assert.match(base[1], /background:\s*rgba\(26,\s*18,\s*14,\s*0\.72\)/, "未选中卡片应为深暖底 rgba(26,18,14,0.72)");
  const hover = /\.pf-ingredient:hover\s*\{([^}]*)\}/.exec(css);
  assert.ok(hover, "缺少 .pf-ingredient:hover 规则");
  assert.match(hover[1], /background:\s*rgba\(64,\s*46,\s*26,\s*0\.82\)/, "悬停底应改为深底 rgba(64,46,26,0.82)");
  const sel = /\.pf-ingredient\.selected\s*\{([^}]*)\}/.exec(css);
  assert.ok(sel, "缺少 .pf-ingredient.selected 规则");
  assert.doesNotMatch(sel[1], /opacity\s*:\s*0?\.\d+/, "选中态不能压整颗 opacity");
  assert.match(sel[1], /background:\s*linear-gradient\(135deg,\s*rgba\(104,\s*76,\s*36,\s*0\.96\),\s*rgba\(68,\s*48,\s*26,\s*0\.96\)\)/,
    "选中态应为高不透明暖棕渐变，避免背景亮度影响文字");
});

test("② .pf-ing-desc 字色 alpha 从 0.55 提到 0.78，标签与调性字色保持", () => {
  const desc = /\.pf-ing-desc\s*\{([^}]*)\}/.exec(css);
  assert.ok(desc, "缺少 .pf-ing-desc 规则");
  assert.match(desc[1], /color:\s*rgba\(255,\s*255,\s*255,\s*0\.78\)/, "说明字 alpha 应为 0.78");
  assert.match(css, /\.pf-ing-label\s*\{[^}]*color:\s*#fff8ee;/, "材料名仍为 #fff8ee");
  assert.match(css, /\.pf-ing-note\s*\{[^}]*color:\s*#ffd88a;/, "调性标注仍为 #ffd88a");
});

test("③ 对比度复算：旧选中/未选中实测不达标，新深底上三行文字全部达标", () => {
  const oldChecks = [
    [[255, 255, 255, 0.55], [88, 72, 47], 1, 3.96, "390×844 选中说明旧值"],
    [[255, 255, 255, 0.55], [84, 69, 46], 1, 4.07, "320×480@130% 选中说明旧值"],
    [[255, 255, 255, 0.55], [93, 77, 52], 1, 3.75, "1280×800 选中说明旧值"],
    [[255, 255, 255, 0.55], [108, 83, 48], 1, 3.45, "844×390 未选中亮处说明旧值"],
  ];
  for (const [fg, bg, op, expect, name] of oldChecks) {
    const r = onBg(fg, bg, op);
    assert.ok(r < 4.5 && Math.abs(r - expect) < 0.03, `${name}应复现 ${expect} 且 <4.5（实际 ${r.toFixed(2)}）`);
  }
  // 选中态最亮一端 (104,76,36)
  assert.ok(onBg([255, 255, 255, 0.78], [104, 76, 36]) >= 5.5, "选中态说明字应 ≥5.5（实测约 5.60）");
  assert.ok(onBg([255, 216, 138, 1], [104, 76, 36]) >= 5.5, "选中态调性字应 ≥5.5（实测约 5.83）");
  assert.ok(onBg([255, 248, 238, 1], [104, 76, 36]) >= 7, "选中态材料名应 ≥7（实测约 7.52）");
  // 未选中/悬停：深底以 alpha 叠在最亮实测背景 (108,83,48) 上仍达标
  const baseOverBright = blend([26, 18, 14], 0.72, [108, 83, 48]);
  const hoverOverBright = blend([64, 46, 26], 0.82, [108, 83, 48]);
  assert.ok(onBg([255, 255, 255, 0.78], baseOverBright) >= 9, "未选中说明字在亮背景上仍应 ≥9（实测约 9.70）");
  assert.ok(onBg([255, 216, 138, 1], baseOverBright) >= 9, "未选中调性字应 ≥9（实测约 11.06）");
  assert.ok(onBg([255, 255, 255, 0.78], hoverOverBright) >= 7, "悬停说明字应 ≥7（实测约 7.82）");
  assert.ok(onBg([255, 216, 138, 1], hoverOverBright) >= 8, "悬停调性字应 ≥8（实测约 8.56）");
});

test("④ 触发路径未变：点击标 selected、同调替换旧选中、重置清除 selected", () => {
  assert.match(perception, /chip\.className = `pf-ingredient pf-ing-\$\{ing\.note\}`/);
  assert.match(perception, /<div class="pf-ing-desc">\$\{ing\.desc \|\| ""\}<\/div>/);
  assert.match(perception, /oldChip\.classList\.remove\("selected"\)/);
  assert.match(perception, /chip\.classList\.add\("selected"\)/);
  assert.match(perception, /chip\.classList\.remove\("selected"\)/);
  assert.match(perception, /querySelectorAll\("\.pf-ingredient\.selected"\)\.forEach\(c => c\.classList\.remove\("selected"\)\)/);
});
