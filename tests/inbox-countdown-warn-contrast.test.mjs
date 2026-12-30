/* v3.5.451 契约：倒计时警示态（最后 10 秒）必须满对比度，脉冲不得靠降透明度。
   起因：`.inbox-countdown.warn` 原是 #ff5050 + `@keyframes countdownPulse { 50% { opacity: .5 } }`
   —— 文字在脉下半周期实测对比度只有 2.1~2.25:1（压深紫卡底），
   而那是「最后 10 秒最该看清还剩几秒」的时刻，文字反而周期性变暗。
   修法：颜色提亮到 #ff7272（6.34:1 / 5.34:1），脉冲改成只动 text-shadow、不动 opacity。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('.inbox-countdown.warn'), css.indexOf('.moment-new'));
// 注意：不能直接用 css.indexOf('@keyframes countdownPulse') —— 上面的注释里也提到这个名字，
// 切到注释会读到注释中的 「opacity: 0.5」 造成假红。必须锚定行首的真正规则。
const kfStart = css.indexOf('\n@keyframes countdownPulse {');
const keyframes = kfStart < 0 ? '' : css.slice(kfStart, css.indexOf('\n}', kfStart) + 2);

function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
function lum(rgb) { const [r, g, b] = rgb.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function ratio(a, b) { const x = lum(a), y = lum(b); const hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05); }

test('警示态颜色对回信卡渐变两端都 ≥ 4.5:1', () => {
  const m = block.match(/color:\s*#([0-9a-fA-F]{6})/);
  assert.ok(m, '必须能定位 .inbox-countdown.warn 的颜色');
  const hex = m[1];
  const fg = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  // 回信卡背景 linear-gradient(135deg, rgba(40,20,55,.95), rgba(60,30,75,.95))，取两端
  for (const bg of [[40, 20, 55], [60, 30, 75]]) {
    const r = ratio(fg, bg);
    assert.ok(r >= 4.5, `#${hex} 对 ${bg.join(',')} 只有 ${r.toFixed(2)}:1，低于 4.5:1`);
  }
});

test('脉冲动画不得用 opacity 降透明度（半透明那一半会掉到 2.1:1）', () => {
  assert.doesNotMatch(keyframes, /opacity/, 'countdownPulse 不得再出现 opacity，改用 text-shadow');
  assert.match(keyframes, /text-shadow/, '脉冲必须靠 text-shadow 光晕起伏');
});

test('警示态仍要有动画（紧迫感不能丢）', () => {
  assert.match(block, /animation:\s*countdownPulse/, '警示态必须仍挂 countdownPulse');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, '系统减弱动效时必须能关掉（全局规则已存在）');
});
