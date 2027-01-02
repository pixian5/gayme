/* v3.5.482 契约：账号面板 .acct-note 提示文字必须在找回码页粉底上达到 WCAG AA 4.5:1。
   缺陷：320×480@130% 真实账号服务实测，注册后找回码页 .acct-recovery 粉底
   rgba(180,80,120,0.16) 上，.acct-note 旧色 rgba(255,220,235,0.52) 叠底后 (154,126,143) /
   底色 (44,25,43)，对比度仅 4.49:1（11.5px×1.3=14.95px 正文门限 4.5:1）。
   修法：alpha 0.52 → 0.60，同底实测 5.54:1；账号面板其它提示底实测 5.74~5.95。
   证据：qa-results/acct-contrast-482-320.log（修前 4.49）、acct-contrast-482-320-all.log（修后 5.54）。
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));

function noteAlpha() {
  const m = /\.acct-note\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .acct-note 规则");
  const c = /color:\s*rgba\(\s*255\s*,\s*220\s*,\s*235\s*,\s*([0-9.]+)\s*\)/.exec(m[1]);
  assert.ok(c, ".acct-note 应使用 rgba(255,220,235,alpha) 颜色");
  return Number(c[1]);
}

test("① .acct-note 新 alpha 在找回码粉底实测底色 (44,25,43) 上必须 ≥4.5，旧 0.52 为反例", () => {
  const alpha = noteAlpha();
  assert.ok(alpha >= 0.6, `.acct-note alpha 必须 ≥0.60（实际 ${alpha}）`);
  const bg = [44, 25, 43];
  const now = contrast(blend([255, 220, 235], alpha, bg), bg);
  assert.ok(now >= 4.5, `新 alpha ${alpha} 对粉底只有 ${now.toFixed(2)}`);
  const old = contrast(blend([255, 220, 235], 0.52, bg), bg);
  assert.ok(Math.abs(old - 4.49) < 0.02, `旧 alpha 复算 ${old.toFixed(2)} 应复现实测 4.49`);
  assert.ok(old < 4.5, "反例：旧 alpha 0.52 应不达标");
});

test("② 发布用 css/style.min.css 已同步压缩后的颜色", () => {
  // 0.60 × 255 = 153 = 0x99；sass/css 压缩器把 rgba(255,220,235,.6) 写成 #ffdceb99
  assert.match(minCss, /\.acct-note\{[^}]*color:#ffdceb99[^}]*\}/,
    "style.min.css 的 .acct-note 应为 #ffdceb99（alpha 0.60）；若压缩器格式变化请同步契约");
  assert.match(style, /\.acct-recovery\s*\{[^}]*background:\s*rgba\(180,\s*80,\s*120,\s*0\.16\)/,
    "找回码粉底 rgba(180,80,120,0.16) 是对比度反例底色，不应被改掉");
});

test("③ 触发路径仍在：注册后一次性找回码页把提示文字渲染在 .acct-recovery 的 .acct-note 中", () => {
  assert.match(account, /<div class="acct-recovery">\s*<div class="acct-note">这是你的一次性找回码，只显示这一次：<\/div>/,
    "注册后找回码页应保留 .acct-recovery > .acct-note 结构");
  assert.match(account, /忘记密码时，在登录页选择「用找回码重置」/,
    "找回码页底部提示文案仍在");
});
