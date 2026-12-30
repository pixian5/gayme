/* v3.5.450 契约：限时回信的倒计时必须挂在卡头那一行，不能回到滚动区末尾。
   背景：v3.5.403 为了在 130% 矮横屏挤下「寄出」按钮，把倒计时塞进了卡内滚动区末尾；
   结果是 320×480@130% 初始完全看不到倒计时、844×390@130% 它整条压住正文 ——
   限时玩法唯一的时效信息成了最看不见的东西。v3.5.450 把它移进卡头行（与头像同行右侧），
   高度零增长、进卡即见。这条契约锁住「不再挂回滚动区末尾」和「卡头行存在」。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panels = readFileSync(new URL('../js/ui/panels.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');

test('倒计时挂在卡头行，不再 append 到滚动区', () => {
  assert.match(panels, /inbox-reply-head/, '卡头行 class 必须存在');
  assert.match(panels, /headRow\s*\|\|\s*scrollArea\)?\.appendChild\(countdown\)/, '倒计时应挂进卡头行（headRow）');
  assert.doesNotMatch(panels, /^\s*scrollArea\.appendChild\(countdown\);$/m, '不得再直接挂到滚动区末尾');
});

test('倒计时样式：右对齐、不占块高度、无 sticky', () => {
  const block = css.slice(css.indexOf('.inbox-countdown {'), css.indexOf('}', css.indexOf('.inbox-countdown {')));
  assert.match(block, /margin-left:\s*auto/, '右对齐贴卡头行右侧');
  assert.match(block, /flex:\s*0 0 auto/, '不得参与收缩（否则窄屏被压到换行）');
  assert.doesNotMatch(block, /position:\s*sticky/, 'sticky 贴底会在 844×390@130% 整条盖住正文，已否决');
});

test('倒计时文案不与按钮重复（行内才塞得下）', () => {
  assert.doesNotMatch(panels, /写不完可先点下方「稍后回复」/, '长尾句与「稍后回复（保留倒计时）」按钮重复，已移除');
});
