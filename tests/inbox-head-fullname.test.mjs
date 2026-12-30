/* v3.5.452 契约：卡头行被省略的名字/标题必须能「点一下看全名」，且只在真被截断时才打扰。
   背景：v3.5.451 把卡头行改成单行省略后留下一个可见缺口 —— 320×480@130% 下 8 字名字只露 4 个字，
   而截断后没有任何途径看全名（触屏没有 hover、也没有 Tab 站），玩家分不清这封信是谁寄的、
   主题是什么。存档槽在 v3.5.307 / 3.5.320 / 3.5.349 已经立过这条规矩，这里补上同一条。
   本条契约锁四件事：① 有全名副本与桌面 hover ② 只在 scrollWidth 真超过 clientWidth 时才提示
   ③ 点按与键盘两条路径都在 ④ Tab 站与 button 语义按「是否真截断」动态给，且字体就绪后重判一次。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panels = readFileSync(new URL('../js/ui/panels.js', import.meta.url), 'utf8');
const headAt = panels.indexOf('class="inbox-head-name"');
const headBlock = panels.slice(headAt, headAt + 2000);

test('名字与标题都带 data-full-name 与 title（触屏点按 + 桌面 hover 两条途径）', () => {
  assert.ok(headAt > 0, '卡头行名字必须有 class="inbox-head-name"');
  assert.match(headBlock, /class="inbox-head-name"[^>]*title="\$\{escapeHtml\(ch\.name\)\}"/, '名字要带 title（桌面 hover 看全名）');
  assert.match(headBlock, /class="inbox-head-name"[^>]*data-full-name="\$\{escapeHtml\(ch\.name\)\}"/, '名字要带 data-full-name（触屏点按看全名）');
  assert.match(headBlock, /class="inbox-head-title"[^>]*data-full-name="\$\{escapeHtml\(msg\.title\)\}"/, '标题同样要带 data-full-name');
});

test('只在真被截断时才提示（未被截断点它应当没反应，而不是复述已经显示的字）', () => {
  assert.match(panels, /const showHeadFull = \(node\) => \{/, '必须有 showHeadFull');
  assert.match(panels, /if \(node\.scrollWidth <= node\.clientWidth \+ 1\) return;/, '必须按 scrollWidth/clientWidth 判真截断');
  assert.match(panels, /flashHint\(node\.dataset\.fullName \|\| node\.textContent \|\| "", 1200, true\)/, '提示要用 preempt（点按立刻回显，不排队）');
});

test('点按与键盘（Enter / 空格）两条路径都要绑，空格要 preventDefault', () => {
  assert.match(panels, /node\.addEventListener\("click", \(\) => showHeadFull\(node\)\)/);
  assert.match(panels, /node\.addEventListener\("keydown", \(e\) => \{/);
  assert.match(panels, /e\.key !== "Enter" && e\.key !== " " && e\.key !== "Spacebar"/);
  assert.match(panels, /e\.preventDefault\(\); *\/\/ ?空格否则会让卡内滚动区跟着滚一屏/);
});

test('Tab 站与 button 语义按是否真截断动态给，且字体就绪后重判一次', () => {
  assert.match(panels, /const syncHeadFullAffordance = \(\) => \{/);
  assert.match(panels, /node\.tabIndex = cut \? 0 : -1;/, '未截断时不占 Tab 站（口径同 v3.5.405 滚动区）');
  assert.match(panels, /if \(!cut\) \{\s*\n\s*node\.removeAttribute\("role"\);\s*\n\s*node\.removeAttribute\("aria-label"\);/, '未截断时去掉 button 语义，免得读屏多报一次');
  assert.match(panels, /requestAnimationFrame\(syncHeadFullAffordance\)/, '下一帧先判一次');
  assert.match(panels, /document\.fonts\.ready\.then\(syncHeadFullAffordance\)/, '字体就绪后再判一次（首帧字体未上会把「已截断」误判成「没截断」）');
});
