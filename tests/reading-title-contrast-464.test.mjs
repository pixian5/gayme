/* v3.5.464 契约：89 个 gamekit 玩法「结算结果面板」对比度补测（qa-contrast --gk-reading）出的 5 处标题缺陷。

   证据：qa-results/contrast-464-gkreading-320-A.log / -B.log（--scene=gamekit --gk-reading --strict-gamekit
   --w=320 --h=480，89/89 起层成功，结果面板全部注入成功）：
     · kite      .kt-reading-title  4.08  fg=184,96,138  bg=255,253,254  (17px  #b8608a)
     · origami   .og-reading-title  4.22  fg=184,96,80   bg=253,251,250  (17px  #b86050)
     · windchime .wc-reading-title  4.08  fg=184,96,80   bg=253,247,236  (15px  #b86050)
     · bottle    .bt-reading-title  4.11  fg=184,96,80   bg=246,249,251  (15px  #b86050)
     · balance   .bl-reading-title  4.08  fg=184,96,80   bg=253,247,236  (15px  #b86050)
   这五族的结果面板是「浅纸面」（rgba 白/暖白 0.9~0.92），标题 15~17px 非粗体按 WCAG AA 需 ≥4.5；
   v3.5.462 修过同族的按钮 / reading-close，但结果面板标题此前从未被扫到。
   v3.5.464 把 kt 标题 #b8608a → #9a4d72、og/wc/bt/bl 标题 #b86050 → #9a4d40（同色相加深，实测底色上 5.3~6.0）。
   同时把「结果面板对比度可被扫」这个能力本身锁进 ③：tools/qa-contrast.mjs 带 --gk-reading 注入。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/games.css", import.meta.url), "utf8");
const tool = readFileSync(new URL("../tools/qa-contrast.mjs", import.meta.url), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const hex = (s) => {
  const m = /#([0-9a-fA-F]{6})\b/.exec(s || "");
  if (!m) return null;
  return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
};
function ruleBody(sel) {
  const i = css.indexOf(sel);
  assert.ok(i >= 0, `css/games.css 里找不到规则：${sel}`);
  const j = css.indexOf("}", i);
  return css.slice(i, j);
}
const titleColor = (prefix) => hex(/color:\s*#[0-9a-fA-F]{6}/.exec(ruleBody(`.${prefix}-reading-title {`))?.[0]);

/* 实测 320×480 截图底色（见文件头）；反例用旧色复算须对得上实测且 <4.5 */
const CASES = [
  ["kt", [255, 253, 254], [184, 96, 138], 4.08],
  ["og", [253, 251, 250], [184, 96, 80], 4.22],
  ["wc", [253, 247, 236], [184, 96, 80], 4.08],
  ["bt", [246, 249, 251], [184, 96, 80], 4.11],
  ["bl", [253, 247, 236], [184, 96, 80], 4.08],
];

test("① kt / og / wc / bt / bl 结果面板标题：新标题色对实测浅底必须 ≥4.5（旧色为反例）", () => {
  for (const [prefix, bg, oldCol, oldRatio] of CASES) {
    const col = titleColor(prefix);
    assert.ok(col, `.${prefix}-reading-title 没解析到 #rrggbb 文字色`);
    const ratio = contrast(col, bg);
    assert.ok(ratio >= 4.5, `.${prefix}-reading-title 新色 ${col} 对实测底 ${bg} 只有 ${ratio.toFixed(2)}`);
    const oldRatioCalc = contrast(oldCol, bg);
    assert.ok(Math.abs(oldRatioCalc - oldRatio) < 0.1, `旧色复算 ${oldRatioCalc.toFixed(2)} 应与实测 ${oldRatio} 对得上`);
    assert.ok(oldRatioCalc < 4.5, "反例：旧色应 <4.5");
  }
});

test("② 五族结果面板仍是浅纸面（alpha ≥0.9）、正文仍对浅底 ≥4.5", () => {
  for (const prefix of ["kt", "og", "wc", "bt", "bl"]) {
    const body = ruleBody(`.${prefix}-reading {`);
    const m = /background:\s*rgba\(([^)]+)\)/.exec(body);
    assert.ok(m, `.${prefix}-reading 应有 rgba 背景`);
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    assert.ok(p.length === 4 && p[3] >= 0.9, `.${prefix}-reading 背景 alpha 应 ≥0.9（实际 ${p[3]}）`);
    const textCol = hex(/color:\s*#[0-9a-fA-F]{6}/.exec(ruleBody(`.${prefix}-reading-text {`))?.[0]);
    assert.ok(textCol && contrast(textCol, [255, 255, 255]) >= 4.5, `.${prefix}-reading-text 文字色应 ≥4.5`);
  }
});

test("③ qa-contrast 带 --gk-reading：静态提取 kind→prefix、层内注入 showReading 并扫描", () => {
  assert.ok(tool.includes("--gk-reading"), "qa-contrast 应支持 --gk-reading 开关");
  assert.ok(/function gkPrefixMap\(\)/.test(tool), "应静态提取 js/games/*.js 的 kind→prefix");
  assert.ok(/async function scanGkReading\(type\)/.test(tool), "应有 scanGkReading 注入函数");
  assert.ok(tool.includes("window.GameKit.showReading({"), "注入应调用真实 GameKit.showReading");
  assert.ok(tool.includes("-reading-title") || tool.includes("showReading"), "注入应走真实 showReading 生成结果面板");
});
