/* v3.5.485 契约：折纸与折痕玩法「已选步骤」按钮（.used）对比度。
   ① 折纸 .og-action.used 旧 opacity:0.4 把整颗按钮压暗：
      320×480@130% 实测已选步骤说明「上下对折」1.37、标题「对折」1.71（需 4.5），且悬停不变。
      修法：取消整体 opacity，改灰米色内凹底 + 深边 + 内阴影区分已选，文字保持实色；
      复测说明 6.18、标题 6.32（未点击/used/悬停均 0 不达标）。
   ② 折痕 .fd-action.used 旧 opacity:0.35 + filter:grayscale(0.6) 压暗：
      实测已选说明「最简单——把信一分为二」1.99、标题「对折」2.68（需 4.5）。
      修法：取消透明度与灰度滤镜，改深色内凹底 + 略降金/白字色；复测说明 9.72、标题 12.84。
   证据：qa-results/origami-used-485-320.log / fold-used-485-320.log（修前）
        与 qa-results/origami-used-485-320-after.log / fold-used-485-320-after.log（修后）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const craft = fs.readFileSync(path.join(ROOT, "js/games/craft.js"), "utf8");
const senses = fs.readFileSync(path.join(ROOT, "js/games/senses.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
// 传入 rgba 颜色、背景色与祖先/自身 opacity 乘积，返回实际渲染前景与背景的对比度
const onBg = (color, bg, opacity = 1) => contrast(blend(color, (color[3] ?? 1) * opacity, bg), bg);

test("① .og-action.used 不再用 opacity 压文字，改灰米内凹底且悬停不抬升", () => {
  const m = /\.og-action\.used\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/games.css 缺少 .og-action.used 规则");
  assert.doesNotMatch(m[1], /opacity\s*:\s*0?\.\d+/, "已选折纸步骤不能再压整颗 opacity");
  assert.match(m[1], /opacity:\s*1\b/, "应显式保持 opacity 1");
  assert.doesNotMatch(m[1], /grayscale/, "不应保留灰度滤镜压字");
  assert.match(m[1], /background:\s*linear-gradient\(135deg,\s*rgba\(232,\s*222,\s*214,\s*0\.96\),\s*rgba\(208,\s*195,\s*188,\s*0\.96\)\)/, "应换成灰米色区分已选");
  assert.match(m[1], /border-color:\s*rgba\(155,\s*135,\s*125,\s*0\.55\)/, "已选应有较深边线");
  assert.match(m[1], /box-shadow:\s*inset 0 2px 6px rgba\(50,\s*32,\s*22,\s*0\.28\)/, "已选应有内凹阴影");
  assert.match(m[1], /cursor:\s*not-allowed/, "已选仍不可重复点击");
  const h = /\.og-action\.used:hover\s*\{([^}]*)\}/.exec(css);
  assert.ok(h, "缺少 .og-action.used:hover 规则");
  assert.match(h[1], /transform:\s*none/, "已选悬停不应上浮");
  assert.match(h[1], /inset 0 2px 6px/, "已选悬停保持内凹阴影，不恢复外发光");
});

test("② .fd-action.used 取消 0.35 透明度与灰度滤镜，改深色内凹底并提高文字实度", () => {
  const m = /\.fd-action\.used\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/games.css 缺少 .fd-action.used 规则");
  assert.doesNotMatch(m[1], /opacity\s*:\s*0?\.\d+/, "已选折痕步骤不能再压整颗 opacity");
  assert.match(m[1], /opacity:\s*1\b/, "应显式保持 opacity 1");
  assert.match(m[1], /filter:\s*none/, "必须去掉 grayscale 滤镜");
  assert.match(m[1], /background:\s*rgba\(10,\s*8,\s*6,\s*0\.55\)/, "应改深色内凹底区分已选");
  assert.match(m[1], /border-color:\s*rgba\(255,\s*220,\s*150,\s*0\.16\)/, "已选边线应弱化但不消失");
  assert.match(m[1], /box-shadow:\s*inset 0 2px 6px rgba\(0,\s*0,\s*0,\s*0\.45\)/, "已选应有内凹阴影");
  assert.match(m[1], /cursor:\s*not-allowed/, "已选仍不可重复点击");
  assert.match(css, /\.fd-action\.used \.fd-action-label\s*\{\s*color:\s*#e6cfa4;\s*\}/, "已选标题色应降为 #e6cfa4（仍高对比）");
  assert.match(css, /\.fd-action\.used \.fd-action-desc\s*\{\s*color:\s*rgba\(255,\s*255,\s*255,\s*0\.7\);\s*\}/, "已选说明色应提到 0.7");
  assert.doesNotMatch(css, /\.fd-action\.used\s*\{[^}]*grayscale/, "旧 grayscale(0.6) 必须移除");
});

test("③ 对比度复算：旧值重现 1.37/1.71 与 1.99/2.68 不达标，新值 6.18~12.84 全达标", () => {
  // 修前实测反例（320×480@130%，页面隐藏文字后取图中位底色）
  const oldChecks = [
    [[90, 58, 40, 1], [128, 115, 110], 0.4, 1.37, "折纸说明旧值"],
    [[90, 64, 48, 1], [192, 177, 167], 0.4, 1.71, "折纸标题旧值"],
    [[255, 255, 255, 0.62], [23, 20, 26], 0.35, 1.99, "折痕说明旧值"],
    [[255, 216, 138, 1], [28, 24, 24], 0.35, 2.68, "折痕标题旧值"],
  ];
  for (const [fg, bg, op, expect, name] of oldChecks) {
    const r = onBg(fg, bg, op);
    assert.ok(r < 4.5 && Math.abs(r - expect) < 0.02, `${name}应复现 ${expect} 且 <4.5（实际 ${r.toFixed(2)}）`);
  }
  // 修后实测（320×480@130%）
  const newChecks = [
    [[90, 58, 40, 1], [211, 200, 193], 1, 6.18, "折纸说明新值"],
    [[90, 64, 48, 1], [219, 209, 200], 1, 6.32, "折纸标题新值"],
    [[255, 255, 255, 0.7], [13, 10, 11], 1, 9.72, "折痕说明新值"],
    [[230, 207, 164, 1], [14, 12, 12], 1, 12.84, "折痕标题新值"],
  ];
  for (const [fg, bg, op, expect, name] of newChecks) {
    const r = onBg(fg, bg, op);
    assert.ok(r >= 4.5 && Math.abs(r - expect) < 0.04, `${name}应约 ${expect} 且 ≥4.5（实际 ${r.toFixed(2)}）`);
  }
});

test("④ 触发路径仍在：折纸/折痕按钮点击后挂 used 并阻止重复点击，重置可清除", () => {
  assert.match(craft, /btn\.className = "og-action"/, "折纸动作按钮类名仍为 og-action");
  assert.match(craft, /if \(btn\.classList\.contains\("used"\)\) return;/, "折纸已选按钮应阻止重复点击");
  assert.match(craft, /btn\.classList\.add\("used"\)/, "折纸点击后仍挂 used");
  assert.match(senses, /btn\.className = "fd-action"/, "折痕动作按钮类名仍为 fd-action");
  assert.match(senses, /if \(btn\.classList\.contains\("used"\)\) return;/, "折痕已选按钮应阻止重复点击");
  assert.match(senses, /btn\.classList\.add\("used"\)/, "折痕点击后仍挂 used");
  assert.match(senses, /querySelectorAll\("\.fd-action\.used"\).*classList\.remove\("used"\)/, "折痕重置仍应清除 used 状态");
});
