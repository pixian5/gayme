/* v3.5.489 契约：每日塔罗（tarot / d3_tarot）抽牌后的「正位」标签文字必须保持 ≥4.5:1。
   缺陷：.tarot-card-orient 原色 rgba(220,200,255,0.5) 叠在 .tarot-slot.filled 的 card 渐变 + 白 0.05 底上，
   真实抽牌实测（qa-results/tarot-orient-489-before.log）：
     320×480@130% 3.64~3.70、390×844@100% 3.68、390×844@130% 3.67~3.71、
     844×390@100%/130% 3.68~3.71、1280×800@100% 3.64~3.65（门限 4.5），三张正位牌全部不达标。
   逆位牌走 .tarot-card.reversed .tarot-card-orient 的实色粉字 #ffb8c8，实测 7.79~8.16 达标。
   修法：正位标签字色改实色淡紫 #d8ccf0（不再依赖底色透出），逆位规则保持不动；
   六档正位/逆位共 12 组复测 0 不达标（正位 9.73~10.51，逆位 7.79~8.16）。
   证据：qa-results/tarot-orient-489-before.log、qa-results/tarot-orient-489-after.log。 */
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

test("① 正位标签改实色淡紫 #d8ccf0，不再用 0.5 alpha 浅紫压字", () => {
  const block = /\.tarot-card-orient\s*\{([^}]*)\}/.exec(css);
  assert.ok(block, "css/games.css 缺少 .tarot-card-orient 基础规则");
  assert.match(block[1], /color:\s*#d8ccf0\b/, "正位标签应改为实色淡紫 #d8ccf0");
  assert.doesNotMatch(block[1], /rgba\(220,\s*200,\s*255,\s*0\.5\)/, "不得残留旧色 rgba(220,200,255,0.5)");
  assert.doesNotMatch(block[1], /\bopacity\s*:/, "标签不得用整颗 opacity 压暗文字");
  assert.match(block[1], /background:\s*rgba\(255,\s*255,\s*255,\s*0\.05\)/, "标签浅底保持原样");
});

test("② 逆位状态仍为实色粉字 #ffb8c8，不被正位改动覆盖", () => {
  const rev = /\.tarot-card\.reversed\s+\.tarot-card-orient\s*\{([^}]*)\}/.exec(css);
  assert.ok(rev, "缺少逆位标签规则 .tarot-card.reversed .tarot-card-orient");
  assert.match(rev[1], /color:\s*#ffb8c8\b/, "逆位标签应保持实色粉字 #ffb8c8");
  assert.match(rev[1], /background:\s*rgba\(180,\s*80,\s*120,\s*0\.3\)/, "逆位底色保持 rgba(180,80,120,0.3)");
  assert.doesNotMatch(css, /\.tarot-card\.reversed\s+\.tarot-card-orient\s*\{[^}]*#d8ccf0/, "逆位规则不得被正位字色污染");
});

test("③ 对比度复算：旧正位 <4.5，新实色在实测各档底色上全部 ≥10", () => {
  // 旧色 0.5 alpha 叠在实测正位牌标签底色上（38,29,49）≈3.72，实测 3.64~3.71
  const oldMid = onBg([220, 200, 255, 0.5], [38, 29, 49]);
  assert.ok(oldMid < 4.5 && Math.abs(oldMid - 3.72) < 0.03, `旧正位应复现约 3.72（实际 ${oldMid.toFixed(2)}）`);
  // 新实色 #d8ccf0 在实测各档底色（最亮 42,32,52）上的复算值
  for (const bg of [[37, 28, 48], [38, 29, 49], [40, 30, 50], [41, 31, 51], [42, 32, 52]]) {
    const r = contrast([216, 204, 240], bg);
    assert.ok(r >= 10, `新正位在底色 ${bg.join(",")} 上应 ≥10（复算 ${r.toFixed(2)}）`);
  }
  // 逆位实色粉字在实测约 8.05 的水平，复算核对不因改动回退
  assert.ok(onBg([255, 184, 200, 1], [74, 46, 63]) >= 4.5, "逆位实色粉字在深玫瑰底上应 ≥4.5（实测 7.79~8.16）");
});

test("④ 抽牌触发路径未变：正位/逆位文本与外层 reversed/filled 类仍在", () => {
  assert.match(perception, /slotCard\.innerHTML = `<div class="tarot-card \$\{reversed \? "reversed" : ""\}">/);
  assert.match(perception, /<div class="tarot-card-name">\$\{pick\.name\}<\/div>/);
  assert.match(perception, /<div class="tarot-card-orient">\$\{reversed \? "逆位" : "正位"\}<\/div>/);
  assert.match(perception, /slotsEl\.children\[slotIdx\]\.classList\.add\("filled"\)/);
});
