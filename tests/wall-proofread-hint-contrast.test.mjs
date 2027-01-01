/* v3.5.461 契约：后日谈「留言墙」与「校刊校对」卡片里那行 11px 提示文字，在点选后的
   选中态 / 已匹配态也必须过 WCAG AA（≥4.5）。

   背景：`qa-contrast --scene=afterword --aw-only=wall,proofread --aw-states --w=390 --h=844`
   真实点选后实测（qa-results/contrast-461-awstates-before-390.log，修前 alpha 0.62）：
     · 留言墙·选中态   ✗ 4.26 < 4.5  fg=187,162,127 bg=76,61,47（.wall-selected 浅金底）
     · 留言墙·已匹配态 ✗ 4.38 < 4.5  fg=188,160,126 bg=79,56,44（.wall-assigned 更深的棕底）
     · 校对·选中态     ✗ 4.24 < 4.5  fg=161,166,183 bg=66,64,65（.proofread-selected）
     · 校对·已匹配态   ✗ 4.17 < 4.5  fg=156,167,192 bg=51,67,89（.proofread-assigned）
   （初始静态态两者分别是 5.1 / 5.06，所以只量静态态永远看不到这 4 处。）
   v3.5.461 照 v3.5.460 收件箱分拣的同口径把两条规则的 alpha 0.62 → 0.78：
   按实测底色复算 5.72 / 5.92 / 5.68 / 5.58。

   本契约锁：
     ① 从 css/games.css 解析两条规则的 color alpha，必须 ≥ 0.74（0.72 时已匹配态贴线）；
     ② 用实测底色 + WCAG 2.1 公式复算四态都 ≥ 4.5；并用旧值 0.62 做反例自检
        （复算值应与修前实测 4.26 / 4.38 / 4.24 / 4.17 一致 ±0.05，证明公式没写错）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/games.css", import.meta.url), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const over = (fg, a, bg) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)));

/** 取某条选择器规则体（从 selector 起到匹配的 } 为止） */
function ruleBody(sel) {
  const i = css.indexOf(sel);
  assert.ok(i >= 0, `css/games.css 里找不到规则：${sel}`);
  const j = css.indexOf("}", i);
  return css.slice(i, j);
}
const rgba = (s) => {
  const m = /rgba?\(([^)]+)\)/.exec(s || "");
  assert.ok(m, `取不到颜色：${s}`);
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
};

const WALL_SEL = ".wall-note small, .wall-bin small {";
const PROOF_SEL = ".proofread-quote small, .proofread-bin small {";

test("① 留言墙 / 校对两条 11px 提示行规则的 alpha 已提到 ≥ 0.74，色相与字号不变", () => {
  const w = ruleBody(WALL_SEL);
  const wc = rgba(/color:\s*rgba?\([^)]+\)/.exec(w)?.[0]);
  assert.ok(wc.a >= 0.74, `留言墙提示行 alpha 只有 ${wc.a}，已匹配态会低于 4.5`);
  assert.deepEqual(wc.rgb, [255, 224, 176], "留言墙提示行只调 alpha，不改色相/亮度");
  assert.match(w, /font-size:\s*calc\(11px \* var\(--ui-scale, 1\)\)/, "留言墙提示行字号保持 11px*缩放");

  const p = ruleBody(PROOF_SEL);
  const pc = rgba(/color:\s*rgba?\([^)]+\)/.exec(p)?.[0]);
  assert.ok(pc.a >= 0.74, `校对提示行 alpha 只有 ${pc.a}，已匹配态会低于 4.5`);
  assert.deepEqual(pc.rgb, [220, 228, 255], "校对提示行只调 alpha，不改色相/亮度");
  assert.match(p, /font-size:\s*calc\(11px \* var\(--ui-scale, 1\)\)/, "校对提示行字号保持 11px*缩放");
});

test("② 按实测底色复算：四态都 ≥ 4.5；旧 alpha 0.62 复算值与修前实测一致且必 < 4.5", () => {
  const wallHint = rgba(/color:\s*rgba?\([^)]+\)/.exec(ruleBody(WALL_SEL))[0]);
  const proofHint = rgba(/color:\s*rgba?\([^)]+\)/.exec(ruleBody(PROOF_SEL))[0]);
  // 底色来自 qa-contrast 的真实截屏中位色（修前日志里报的 bg=…），不是按 CSS 叠出来的估算
  const cases = [
    ["留言墙·选中态  (.wall-selected)", wallHint, [76, 61, 47], 4.26],
    ["留言墙·已匹配态(.wall-assigned)", wallHint, [79, 56, 44], 4.38],
    ["校对·选中态    (.proofread-selected)", proofHint, [66, 64, 65], 4.24],
    ["校对·已匹配态  (.proofread-assigned)", proofHint, [51, 67, 89], 4.17],
  ];
  for (const [name, hint, bg, measuredOld] of cases) {
    const got = contrast(over(hint.rgb, hint.a, bg), bg);
    assert.ok(got >= 4.5, `${name} 对比度 ${got.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
    // 反例自检：旧 alpha 0.62 的复算值应与修前实测读数吻合（±0.05），且确实不达标
    const old = contrast(over(hint.rgb, 0.62, bg), bg);
    assert.ok(Math.abs(old - measuredOld) < 0.05, `${name} 反例复算 ${old.toFixed(2)} 与修前实测 ${measuredOld} 对不上，公式或底色抄错了`);
    assert.ok(old < 4.5, `${name} 反例失效：旧 alpha 0.62 算出 ${old.toFixed(2)}（应 <4.5）`);
  }
});
