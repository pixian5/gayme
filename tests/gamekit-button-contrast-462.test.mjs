/* v3.5.462 契约：320×480 的 gamekit 玩法层补测出的 6 个玩法按钮 / 标签对比度缺陷。

   证据：qa-results/contrast-462-gamekit-320.log（--scene=gamekit --w=320 --h=480，88/89 起层成功）
     · lightdraw  .ld-target-label  4.29  fg=131,115,79  bg=6,9,17      (rgba(255,220,140,0.5) → 0.62)
     · origami    .og-reset         4.19  fg=90,64,48    bg=197,167,136 (#5a4030 → #2a1608)
     · kite       .kt-start         2.88  fg=74,26,42    bg=155,94,116  (深玫棕字 + 半透明粉底)
     · windchime  .wc-reset         1.95  fg=58,42,26    bg=108,84,62
     · balance    .bl-confirm       1.76  fg=58,42,26    bg=100,78,57
     · balance    .bl-reset         2.11  fg=58,42,26    bg=114,89,65
     · bottle     .bt-reset         2.99  fg=58,42,26    bg=140,112,84
   v3.5.381 当时把这几颗按钮的字从白改成深色，是按「合成后的米黄底 ~195,167,134」估的；
   但 320×480 真实底色是半透明渐变叠在深色背景上（上面 bg=… 是截屏中位色），所以深字反而不够。
   v3.5.462 把 kt/wc/bt/bl 四族的按钮底改成近乎不透明（alpha 0.92）的浅色渐变 —— 底色不再随背景图
   浮动，深字对比度约 5.6~8.1；og 的底本来就是浅纸面，只把文字加深；ld 标签只提 alpha。

   契约锁：
     ① .ld-target-label 的 alpha ≥ 0.6，且按实测底色 (6,9,17) 复算 ≥4.5（旧 0.5 → 4.29）。
     ② .og-controls button 的文字色对实测底色 (197,167,136) ≥4.5（旧 #5a4030 → 4.19）。
     ③ kt / wc / bt / bl 四个按钮规则的渐变两端 alpha 都 ≥ 0.9（不随背景浮动），
        并在「深背景 (20,15,25) / 浅背景 (240,230,230)」两种极端下复算对比度都 ≥4.5；
        同时用旧渐变/旧底色做反例自检（旧值必 <4.5）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/games.css", import.meta.url), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const over = (fg, a, bg) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)));

/** 从 selector 起到下一个 } 为止的规则体（规则里可能带换行） */
function ruleBody(sel) {
  const i = css.indexOf(sel);
  assert.ok(i >= 0, `css/games.css 里找不到规则：${sel}`);
  const j = css.indexOf("}", i);
  return css.slice(i, j);
}
const rgbaAll = (s) => [...String(s).matchAll(/rgba?\(([^)]+)\)/g)].map((m) => {
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
});
const hex = (s) => {
  const m = /#([0-9a-fA-F]{6})\b/.exec(s || "");
  if (!m) return null;
  return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
};
const colorOf = (body) => hex(/color:\s*#[0-9a-fA-F]{6}/.exec(body)?.[0]) || rgbaAll(/color:\s*rgba?\([^)]+\)/.exec(body)?.[0])[0].rgb;

test("① lightdraw .ld-target-label：alpha ≥ 0.6，按实测深底复算 ≥4.5（旧 0.5 → 4.29）", () => {
  const body = ruleBody(".ld-target-label {");
  const c = rgbaAll(/color:\s*rgba?\([^)]+\)/.exec(body)?.[0])[0];
  assert.ok(c.a >= 0.6, `alpha 只有 ${c.a}`);
  assert.deepEqual(c.rgb, [255, 220, 140]);
  const bg = [6, 9, 17];
  assert.ok(contrast(over(c.rgb, c.a, bg), bg) >= 4.5, "新值应 ≥4.5");
  assert.ok(Math.abs(contrast(over(c.rgb, 0.5, bg), bg) - 4.29) < 0.1, "旧 alpha 0.5 的复算应与实测 4.29 对得上");
  assert.ok(contrast(over(c.rgb, 0.5, bg), bg) < 4.5, "反例：旧 0.5 应 <4.5");
});

test("② origami .og-controls button：文字加深后对实测浅底 ≥4.5（旧 #5a4030 → 4.19）", () => {
  const body = ruleBody(".og-controls button, .og-reading-close");
  const col = colorOf(body);
  const bg = [197, 167, 136];
  assert.ok(contrast(col, bg) >= 4.5, `新文字色 ${col} 对 bg ${bg} 只有 ${contrast(col, bg).toFixed(2)}`);
  assert.ok(Math.abs(contrast([90, 64, 48], bg) - 4.19) < 0.05, "旧 #5a4030 复算应 ≈4.19");
  assert.ok(contrast([90, 64, 48], bg) < 4.5);
});

test("③ kt / wc / bt / bl 按钮：渐变两端 alpha ≥ 0.9，深浅两种背景下复算都 ≥4.5（旧配色必 <4.5）", () => {
  const rules = [
    [".kt-actions button, .kt-reading-close", 155, 94, 116],
    [".wc-actions button, .wc-reading-close", 108, 84, 62],
    [".bt-actions button, .bt-reading-close", 140, 112, 84],
    [".bl-actions button, .bl-reading-close", 100, 78, 57],
  ];
  for (const [sel, br, bg, bb] of rules) {
    const body = ruleBody(sel);
    const grad = rgbaAll(/background:\s*linear-gradient\([^;]+;/.exec(body)?.[0]);
    assert.equal(grad.length, 2, `${sel}: 应能解析出两个渐变端点`);
    for (const g of grad) assert.ok(g.a >= 0.9, `${sel}: 渐变端点 alpha ${g.a} < 0.9，底色会随背景图浮动`);
    const col = colorOf(body);
    for (const backdrop of [[20, 15, 25], [240, 230, 230]]) {
      const c1 = over(grad[0].rgb, grad[0].a, backdrop), c2 = over(grad[1].rgb, grad[1].a, backdrop);
      const mid = [0, 1, 2].map((i) => Math.round((c1[i] + c2[i]) / 2));
      const r = contrast(col, mid);
      assert.ok(r >= 4.5, `${sel}: 背景 ${backdrop} 下对比度 ${r.toFixed(2)} < 4.5（mid=${mid}）`);
    }
    // 反例：旧配色（深字 + 旧实测底）必 <4.5
    const old = contrast(col, [br, bg, bb]);
    assert.ok(old < 4.5, `${sel}: 反例失效 —— 旧底色 [${br},${bg},${bb}] 下算出 ${old.toFixed(2)}，应 <4.5`);
  }
});
