/* v3.5.460 契约：后日谈「收件箱分拣」卡片里那行 11px 提示文字必须过 WCAG AA（≥4.5）。
   背景：`qa-contrast --scene=afterword --w=320 --h=480` 实测 `.triage-note small`（「点击后选择回应」，
   color rgba(216,241,220,0.6)）对比度 4.35 < 4.5。按 CSS 复算另外两态更低：
   选中态（.triage-selected 背景 rgba(255,216,138,.16)）3.79、已匹配态（.triage-assigned 背景
   rgba(118,176,128,.26) 更亮）3.67。v3.5.459 把 alpha 0.6 → 0.78 后三态为 6.14 / 4.99 / 5.18。
   本契约锁：
     ① 从 css/games.css 解析出该规则的 color alpha，必须 ≥ 0.74（0.72 时已匹配态只有 4.50 贴线）；
     ② 用 WCAG 2.1 公式按三态背景复算对比度都 ≥ 4.5；并用旧值 0.6 做反例自检（证明公式没写错）。 */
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

test("① .triage-note small 的 alpha 已提到 ≥ 0.74", () => {
  const body = ruleBody(".triage-note small, .triage-reply small {");
  const c = rgba(/color:\s*rgba?\([^)]+\)/.exec(body)?.[0]);
  assert.ok(c.a >= 0.74, `alpha 只有 ${c.a}，已匹配态会低于 4.5`);
  assert.deepEqual(c.rgb, [216, 241, 220], "色相/亮度不应改，只调 alpha");
  assert.match(body, /font-size:\s*calc\(11px \* var\(--ui-scale, 1\)\)/, "字号保持 11px*缩放");
});

test("② 默认 / 选中 / 已匹配 三态对比度都 ≥ 4.5（旧 alpha 0.6 会不达标）", () => {
  const hint = rgba(/color:\s*rgba?\([^)]+\)/.exec(ruleBody(".triage-note small, .triage-reply small {"))[0]);
  const note = rgba(/background:\s*rgba?\([^)]+\)/.exec(ruleBody(".triage-note, .triage-reply {"))[0]);
  const sel = rgba(/background:\s*rgba?\([^)]+\)/.exec(ruleBody(".triage-note.triage-selected {"))[0]);
  const asg = rgba(/background:\s*rgba?\([^)]+\)/.exec(ruleBody(".triage-note.triage-assigned {"))[0]);
  // 实测基准：qa-contrast 在 320×480 量到的 .triage-note 默认态底色 = (43,68,49)
  // （qa-results/contrast-459-afterword-320.log 报的 bg=43,68,49）。卡片底色不能直接拿
  // rgba(24,38,30,.95) 压黑算 —— 层底是径向渐变、比纯黑亮，会高估对比度；这里从实测值反推：
  //   measured = note.a * note.rgb + (1 - note.a) * cardBg
  const cardBg = [43, 68, 49].map((v, i) => (v - note.rgb[i] * note.a) / (1 - note.a));
  const states = {
    "默认": over(note.rgb, note.a, cardBg),
    "选中": over(sel.rgb, sel.a, cardBg),
    "已匹配": over(asg.rgb, asg.a, cardBg),
  };
  const got = {};
  for (const [name, bg] of Object.entries(states)) {
    const fg = over(hint.rgb, hint.a, bg);
    got[name] = contrast(fg, bg);
    assert.ok(got[name] >= 4.5, `${name}态对比度 ${got[name].toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例自检：旧 alpha 0.6 时三态应当都不达标，证明上面的公式/状态枚举没有写错
  for (const [name, bg] of Object.entries(states)) {
    const old = contrast(over(hint.rgb, 0.6, bg), bg);
    assert.ok(old < 4.5, `反例失效：旧 alpha 0.6 在${name}态算出 ${old.toFixed(2)}（应 <4.5）`);
  }
  // 留个读数，方便以后换色/换底时对照（与 20270101-0620 文档里的数字一致）
  assert.ok(got["默认"] > 5.5, `默认态 ${got["默认"].toFixed(2)} 比预期低`);
});
