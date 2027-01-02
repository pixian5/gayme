/* v3.5.486 契约：织梦（dreamweave / d2_dreamweave）与信物拼图（puzzle / d4_puzzle）
   点击后留在池中的「已放 / 已拼」卡片（.placed）不能靠整颗 opacity 压暗文字。
   ① 织梦 .dw-fragment.placed 旧 opacity:0.4：320×480@130% 实测池中已放碎片标签「走廊」3.10（需 4.5）；
      修法：opacity:1，改深底内凹 + 删除线区分已放，标签色 #d8c8e2；复测 11.92。
   ② 拼图 .pz-piece.placed 旧 opacity:0.35 + filter:grayscale(0.6)：已拼卡片标题「碎片·樱」2.78
      （悬停 2.76）、说明「写着半个「樱」字。」1.85（悬停 1.85）；说明文字只在池中显示，
      棋盘格只重复标题。修法：opacity:1、filter:none，暗底内凹区分已拼，标题 #e8cbd6、说明 alpha 0.72；
      复测标题 12.91（悬停 12.94）、说明 10.18。
   证据：qa-results/dreamweave-placed-486-320.log / puzzle-placed-486-320.log（修前）
        与 qa-results/*-placed-486-{320,844,1280}-after.log（修后，全部 0 不达标、pageerrors []）。 */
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

test("① .dw-fragment.placed 不再压 opacity，改深底内凹 + 删除线，标签色 #d8c8e2", () => {
  const m = /\.dw-fragment\.placed\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/games.css 缺少 .dw-fragment.placed 规则");
  assert.doesNotMatch(m[1], /opacity\s*:\s*0?\.\d+/, "已放碎片不能再压整颗 opacity");
  assert.match(m[1], /opacity:\s*1\b/, "应显式保持 opacity 1");
  assert.doesNotMatch(m[1], /grayscale/, "不应保留灰度滤镜");
  assert.match(m[1], /pointer-events:\s*none/, "已放碎片仍不可重复点击");
  assert.match(m[1], /text-decoration:\s*line-through/, "已放碎片保留删除线标识");
  assert.match(m[1], /background:\s*rgba\(10,\s*8,\s*16,\s*0\.45\)/, "已放碎片应改深底区分");
  assert.match(m[1], /border-color:\s*rgba\(220,\s*200,\s*255,\s*0\.12\)/, "已放碎片边线应弱化");
  assert.match(m[1], /box-shadow:\s*inset 0 1px 4px rgba\(0,\s*0,\s*0,\s*0\.35\)/, "已放碎片应有内凹阴影");
  assert.match(css, /\.dw-fragment\.placed \.dw-frag-label\s*\{\s*color:\s*#d8c8e2;\s*\}/, "已放碎片标签色应为 #d8c8e2（仍高对比）");
});

test("② .pz-piece.placed 取消 0.35 透明度与灰度滤镜，暗底内凹并抬高说明字色", () => {
  const m = /\.pz-piece\.placed\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/games.css 缺少 .pz-piece.placed 规则");
  assert.doesNotMatch(m[1], /opacity\s*:\s*0?\.\d+/, "已拼碎片不能再压整颗 opacity");
  assert.match(m[1], /opacity:\s*1\b/, "应显式保持 opacity 1");
  assert.match(m[1], /filter:\s*none/, "必须去掉 grayscale 滤镜");
  assert.match(m[1], /cursor:\s*not-allowed/, "已拼卡片仍显示不可重复点击");
  assert.match(m[1], /background:\s*rgba\(8,\s*5,\s*10,\s*0\.55\)/, "已拼卡片应改暗底区分");
  assert.match(m[1], /border-color:\s*rgba\(255,\s*200,\s*220,\s*0\.12\)/, "已拼卡片边线应弱化");
  assert.match(m[1], /box-shadow:\s*inset 0 1px 5px rgba\(0,\s*0,\s*0,\s*0\.4\)/, "已拼卡片应有内凹阴影");
  assert.match(css, /\.pz-piece\.placed \.pz-piece-label\s*\{\s*color:\s*#e8cbd6;\s*\}/, "已拼卡片标题色应为 #e8cbd6");
  assert.match(css, /\.pz-piece\.placed \.pz-piece-desc\s*\{\s*color:\s*rgba\(255,\s*255,\s*255,\s*0\.72\);\s*\}/, "已拼卡片说明 alpha 应提到 0.72（说明只在池中显示）");
});

test("③ 对比度复算：旧值 3.10/2.78/1.85 不达标，新值 11.92/12.91/10.18 全达标", () => {
  const oldChecks = [
    [[232, 216, 240, 1], [34, 25, 39], 0.4, 3.10, "织梦已放标签旧值"],
    [[255, 216, 228, 1], [33, 23, 31], 0.35, 2.78, "拼图已拼标题旧值"],
    [[255, 216, 228, 1], [38, 25, 34], 0.35, 2.76, "拼图已拼标题旧悬停"],
    [[255, 255, 255, 0.55], [32, 23, 30], 0.35, 1.85, "拼图已拼说明旧值"],
    [[255, 255, 255, 0.55], [38, 26, 34], 0.35, 1.85, "拼图已拼说明旧悬停"],
  ];
  for (const [fg, bg, op, expect, name] of oldChecks) {
    const r = onBg(fg, bg, op);
    assert.ok(r < 4.5 && Math.abs(r - expect) < 0.02, `${name}应复现 ${expect} 且 <4.5（实际 ${r.toFixed(2)}）`);
  }
  const newChecks = [
    [[216, 200, 226, 1], [21, 15, 25], 1, 11.92, "织梦已放标签新值"],
    [[232, 203, 214, 1], [17, 11, 17], 1, 12.91, "拼图已拼标题新值"],
    [[232, 203, 214, 1], [16, 11, 16], 1, 12.94, "拼图已拼标题新悬停"],
    [[255, 255, 255, 0.72], [16, 11, 16], 1, 10.18, "拼图已拼说明新值"],
  ];
  for (const [fg, bg, op, expect, name] of newChecks) {
    const r = onBg(fg, bg, op);
    assert.ok(r >= 4.5 && Math.abs(r - expect) < 0.04, `${name}应约 ${expect} 且 ≥4.5（实际 ${r.toFixed(2)}）`);
  }
});

test("④ 触发路径仍在：点击挂 placed、已放阻止重复点击、重置清除 placed", () => {
  assert.match(perception, /chip\.className = "dw-fragment"/, "织梦碎片类名仍为 dw-fragment");
  assert.match(perception, /if \(chip\.classList\.contains\("placed"\)\) return;/, "织梦已放碎片应阻止重复点击");
  assert.match(perception, /chip\.classList\.add\("placed"\)/, "织梦点击后仍挂 placed");
  assert.match(perception, /querySelectorAll\("\.dw-fragment"\)\.forEach\(c => c\.classList\.remove\("placed"\)\)/, "织梦重置仍应清除 placed");
  assert.match(perception, /chip\.className = "pz-piece"/, "拼图碎片类名仍为 pz-piece");
  assert.match(perception, /if \(chip\.classList\.contains\("placed"\)\) return;/, "拼图已拼碎片应阻止重复点击");
  assert.match(perception, /chip\.classList\.add\("placed"\)/, "拼图点击后仍挂 placed");
  assert.match(perception, /querySelectorAll\("\.pz-piece\.placed"\)\.forEach\(c => c\.classList\.remove\("placed"\)\)/, "拼图重置仍应清除 placed");
});
