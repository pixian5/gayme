/* v3.5.490 契约：琴键演奏（piano / d5_piano）按下琴键时的激活态键名必须保持 ≥4.5:1。
   缺陷：.pi-key.active 原粉色渐变 #ffd8e4→#d8a0b8→#b87090 在键面底部偏暗，深紫键名 #4a3a4a
   位于键面 77%~86% 高度，真实点击 + 截图像素采样实测（qa-results/piano-active-490-before.log）：
     320×480@130% 约 4.55~4.60、390×844@100%/130% 4.31~4.32、844×390@100%/130% 4.83~4.92、
     1280×800@100% 4.14~4.19（门限 4.5），三档不达标且 320 档仅擦线。
   修法：激活态渐变压亮为 #ffd8e4→#f4c2d6→#ecb0c8，保留粉色按下色相、translateY(2px) 与内阴影；
   六档真实像素复测 6.51~6.83（qa-results/piano-active-490-pixel-after.log）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const craft = fs.readFileSync(path.join(ROOT, "js/games/craft.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
// 按 CSS linear-gradient 在给定相对高度 t（0..1）处线性插值取色
const gradAt = (stops, t) => {
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const k = (t - t0) / (t1 - t0 || 1);
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
    }
  }
  return stops[stops.length - 1][1];
};

test("① 激活态渐变提亮为淡粉三停靠点，不再用偏暗的 #d8a0b8 / #b87090", () => {
  const active = /\.pi-key\.active\s*\{([^}]*)\}/.exec(css);
  assert.ok(active, "css/games.css 缺少 .pi-key.active 规则");
  assert.match(active[1], /linear-gradient\(180deg,\s*#ffd8e4\s+0%,\s*#f4c2d6\s+80%,\s*#ecb0c8\s+100%\)/, "激活态应为提亮后的淡粉渐变");
  assert.doesNotMatch(active[1], /#d8a0b8|#b87090/i, "不得残留旧偏暗色 #d8a0b8/#b87090");
  assert.match(active[1], /transform:\s*translateY\(2px\)/, "按下位移需保留");
  assert.match(active[1], /box-shadow:\s*inset 0 -2px 4px rgba\(0,\s*0,\s*0,\s*0\.2\)/, "按下内阴影需保留");
  assert.doesNotMatch(active[1], /\bopacity\s*:|\bfilter\s*:/, "激活态不得用 opacity/filter 压暗");
});

test("② 键名字色保持实色深紫 #4a3a4a，且不存在覆盖它的激活态规则", () => {
  const label = /\.pi-key-label\s*\{([^}]*)\}/.exec(css);
  assert.ok(label, "缺少 .pi-key-label 规则");
  assert.match(label[1], /color:\s*#4a3a4a\b/, "键名应保持实色深紫 #4a3a4a");
  assert.doesNotMatch(label[1], /\bopacity\s*:|\bfilter\s*:/, "键名不得用 opacity/filter");
  assert.doesNotMatch(css, /\.pi-key\.active\s+\.pi-key-label\s*\{/, "不应另写覆盖激活态键名字色的规则");
});

test("③ 对比度复算：旧渐变在实测高度 <4.5，新渐变在六档实测高度全部 ≥6", () => {
  const fg = [74, 58, 74]; // #4a3a4a
  const oldStops = [[0, hex("#ffd8e4")], [0.8, hex("#d8a0b8")], [1, hex("#b87090")]];
  const newStops = [[0, hex("#ffd8e4")], [0.8, hex("#f4c2d6")], [1, hex("#ecb0c8")]];
  // 六档实测的键名垂直中心位置（labelY，来自 qa-results/piano-active-490-before.log）
  const measuredY = [0.823, 0.848, 0.848, 0.797, 0.771, 0.861];
  for (const y of measuredY) {
    const oldRatio = contrast(fg, gradAt(oldStops, y));
    const newRatio = contrast(fg, gradAt(newStops, y));
    assert.ok(newRatio >= 6, `新激活态在 ${(y * 100).toFixed(1)}% 高度应 ≥6（复算 ${newRatio.toFixed(2)}）`);
    if (y >= 0.84) assert.ok(oldRatio < 4.5, `旧激活态在 ${(y * 100).toFixed(1)}% 高度应 <4.5 复现缺陷（实际 ${oldRatio.toFixed(2)}）`);
  }
  // 最底部（100%）也要留足余量，避免字号/字体基线变化再次跌破
  assert.ok(contrast(fg, hex("#ecb0c8")) >= 5.5, "激活态渐变最底部应 ≥5.5");
});

test("④ 真实触发路径未变：点击/播放都会给 .pi-key 加 active，键名节点仍由 .pi-key-label 渲染", () => {
  assert.match(craft, /key\.className = "pi-key"/);
  assert.match(craft, /<div class="pi-key-label">\$\{noteNames\[i\] \|\| i\}<\/div>/);
  assert.match(craft, /function flashKey\(idx, duration = 300\)[\s\S]*?k\.classList\.add\("active"\)[\s\S]*?setTimeout\(\(\) => k\.classList\.remove\("active"\), duration\)/);
  assert.match(craft, /keyEls\.forEach\(\(k, i\) => \{\s*k\.addEventListener\("click", \(\) => onKeyClick\(i\)\);/);
  assert.match(craft, /function onKeyClick\(idx\)[\s\S]*?flashKey\(idx\);/);
});
