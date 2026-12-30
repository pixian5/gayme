/* v3.5.451 契约：回信卡卡头行的中间列必须可收缩 + 名字/标题单行省略。
   背景：v3.5.450 把倒计时挪进卡头行后，中间那列（发信人 + 标题）是不可收缩的自动宽度，
   130% 档遇到长名字/长标题时整列只能换行 —— 320×480@130% 卡头行 51→162px、滚动区内容 233→322，
   一封短信变成「要滚着读」，玩家反而看得更少。
   现在中间列 flex:1 1 96px + min-width:0（换行判断按 96px 基准而非名字自然宽度），
   名字行与标题行 nowrap + ellipsis。这条契约锁住三件事。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panels = readFileSync(new URL('../js/ui/panels.js', import.meta.url), 'utf8');

test('卡头行中间列可收缩（min-width:0 + flex:1 1 96px）', () => {
  assert.match(panels, /<div style="min-width:0;flex:1 1 96px;">/, '中间列必须 min-width:0 且 flex-basis 固定 96px（不能 auto，auto 会按名字自然宽度判换行）');
  assert.doesNotMatch(panels, /<div style="min-width:0;flex:1 1 auto;">/, '不得回到 flex:1 1 auto');
});

test('名字与标题单行省略（不换行吃掉读信区）', () => {
  const headBlock = panels.slice(panels.indexOf('class="inbox-reply-head"'), panels.indexOf('class="inbox-reply-scroll"', panels.indexOf('class="inbox-reply-head"')));
  const nowrap = (headBlock.match(/white-space:nowrap/g) || []).length;
  const ellipsis = (headBlock.match(/text-overflow:ellipsis/g) || []).length;
  assert.ok(nowrap >= 2, '名字行与标题行都要 nowrap');
  assert.ok(ellipsis >= 2, '名字行与标题行都要 ellipsis');
});

test('倒计时文案收短为「⏳ 限时 Ns」（给名字列腾宽度）', () => {
  assert.match(panels, /countdown\.textContent = `⏳ 限时 \$\{s\}s`;/);
  assert.doesNotMatch(panels, /⏳ 倒计时/, '「⏳ 倒计时」在 320 档占 117px，会把名字列压到必须省略');
});
