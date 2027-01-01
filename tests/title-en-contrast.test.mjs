/* v3.5.462 契约：标题页英文副标题（`.title-en` 的两段 `span.title-en-seg`，11px）必须过 WCAG AA（≥4.5）。

   背景：320×480 补跑 `qa-contrast --scene=title --w=320 --h=480` 实测两处不达标
   （qa-results/contrast-462-titledialog-320.log）：
     ✗ 4.10 < 4.5  11px  span.title-en-seg  「in · Cherry · Time」   fg=218,188,205 bg=108,78,107
     ✗ 4.33 < 4.5  11px  span.title-en-seg  「Sakura · Letters」     fg=217,187,205 bg=103,74,104
   根因：`.title-en { color: rgba(255,225,238,0.75) }` —— 0.75 的 alpha 压在偏亮的紫红渐变底上不够；
   同屏其它元素（.title-sub 4.74、按钮 5.57+、h1 10.43）都是过的，只有这两段英文。
   修：alpha 0.75 → 0.9（按实测底色复算 5.11 / 5.45）。

   本契约锁：
     ① 从 css/style.css 解析 `.title-en` 规则的 color alpha，必须 ≥ 0.86（0.82 只 4.58 贴线）；
     ② 用实测底色复算两段都 ≥ 4.5；并用旧 alpha 0.75 做反例自检（复算 4.10 / 4.33，±0.05）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const over = (fg, a, bg) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)));

function ruleBody(sel) {
  const i = css.indexOf(sel);
  assert.ok(i >= 0, `css/style.css 里找不到规则：${sel}`);
  const j = css.indexOf("}", i);
  return css.slice(i, j);
}
const rgba = (s) => {
  const m = /rgba?\(([^)]+)\)/.exec(s || "");
  assert.ok(m, `取不到颜色：${s}`);
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
};

test("① .title-en 的 color alpha 已提到 ≥ 0.86，色相不变", () => {
  const c = rgba(/color:\s*rgba?\([^)]+\)/.exec(ruleBody(".title-en {"))?.[0]);
  assert.ok(c.a >= 0.86, `.title-en alpha 只有 ${c.a}，偏亮底上会低于 4.5`);
  assert.deepEqual(c.rgb, [255, 225, 238], "只调 alpha，不改色相/亮度");
});

test("② 按实测底色复算两段都 ≥ 4.5；旧 alpha 0.75 复算与修前实测（4.10 / 4.33）一致且 < 4.5", () => {
  const col = rgba(/color:\s*rgba?\([^)]+\)/.exec(ruleBody(".title-en {"))[0]);
  const cases = [
    ["in · Cherry · Time", [108, 78, 107], 4.10],
    ["Sakura · Letters", [103, 74, 104], 4.33],
  ];
  for (const [name, bg, measuredOld] of cases) {
    const got = contrast(over(col.rgb, col.a, bg), bg);
    assert.ok(got >= 4.5, `「${name}」对比度 ${got.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
    const old = contrast(over(col.rgb, 0.75, bg), bg);
    assert.ok(Math.abs(old - measuredOld) < 0.05, `「${name}」反例复算 ${old.toFixed(2)} 与修前实测 ${measuredOld} 对不上`);
    assert.ok(old < 4.5, `「${name}」反例失效：旧 alpha 0.75 算出 ${old.toFixed(2)}（应 <4.5）`);
  }
});
