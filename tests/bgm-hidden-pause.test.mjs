/* v3.5.453/454 契约：切后台 / 锁屏 / 进 bfcache 时必须暂停音频，回前台再恢复。
   背景：visibilitychange 的 visible 分支一直有「从后台回前台恢复音频」（AudioContext.resume +
   BGM 媒体元素 play），但 hidden 分支只有 autoSave(true)，一个字节的音频处理都没有 ——
   手机锁屏、切到别的 App、切标签，配乐照旧在响，既扰人又耗电；也说明设计意图本来就是「前台才播」，
   hidden 侧是漏掉的。这条契约锁住三件事：
     ① hidden 时同时处理真实曲目（HTMLAudioElement.pause）与程序化配乐（AudioContext.suspend）；
     ② 暂停动作在 autoSave(true) 之后（存档优先，不能因为音频异常打断落盘）；
     ③ 回前台仍按「设置了 BGM 才恢复」的条件恢复，不越过玩家关掉的开关。
   另：window.__game.bgmState 是纯只读诊断口（供 e2e 断言，正式环境无害）。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const engine = readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');

/* 取 visibilitychange 监听体的整段（从 addEventListener 到对应的 '});'） */
function visibilityBlock() {
  const start = engine.indexOf('document.addEventListener("visibilitychange"');
  assert.ok(start > 0, '必须存在 visibilitychange 监听');
  const hiddenIdx = engine.indexOf('=== "hidden"', start);
  const visibleIdx = engine.indexOf('=== "visible"', start);
  assert.ok(hiddenIdx > 0 && visibleIdx > hiddenIdx, 'hidden / visible 两个分支都要在');
  return { start, hiddenIdx, visibleIdx };
}

test('切后台必须先落盘、再暂停音频', () => {
  const { start, hiddenIdx, visibleIdx } = visibilityBlock();
  const hiddenBlock = engine.slice(hiddenIdx, visibleIdx);
  assert.match(hiddenBlock, /autoSave\(true\)/, 'hidden 分支原来就有强制落盘，不能丢');
  assert.match(hiddenBlock, /suspendAudioForHidden\(\)/, 'hidden 分支必须调 suspendAudioForHidden()');
  assert.ok(hiddenBlock.indexOf('autoSave(true)') < hiddenBlock.indexOf('suspendAudioForHidden()'),
    '顺序：先 autoSave(true) 再暂停音频（音频异常不得影响落盘）');
});

test('暂停覆盖真实曲目与程序化配乐两条路径', () => {
  const defIdx = engine.indexOf('function suspendAudioForHidden');
  assert.ok(defIdx > -1, '必须新增 suspendAudioForHidden()');
  /* 函数体取到下一个顶层 function 声明为止 */
  const rest = engine.slice(defIdx);
  const nextFn = rest.indexOf('\n  function ', 10);
  const body = nextFn > 0 ? rest.slice(0, nextFn) : rest.slice(0, 1200);
  assert.match(body, /bgmAudioEl\.pause\(\)/, '真实曲目要 pause()');
  assert.match(body, /audioCtx\.suspend\(\)/, '程序化配乐要 AudioContext.suspend()');
});

test('回前台走共用恢复函数，不许在分支里内联条件', () => {
  /* v3.5.454：恢复逻辑已抽成 resumeAudioForShown()，visible 分支只负责调用。
     这里锁「不许内联」——v3.5.453 的缺陷本质就是同一件事写了两处、只改了一处。 */
  const visIdx = engine.indexOf('document.visibilityState === "visible"');
  assert.ok(visIdx > 0, 'visible 分支必须存在');
  const visTail = engine.slice(visIdx, visIdx + 140);
  assert.match(visTail, /resumeAudioForShown\(\)/, 'visible 分支必须调 resumeAudioForShown()');
  assert.doesNotMatch(visTail, /bgmAudioEl\.play/, '不许在 visible 分支里再内联一份 play 逻辑');
  /* 开关条件仍然生效（只是搬进了共用函数） */
  const fnIdx = engine.indexOf('function resumeAudioForShown');
  const body = engine.slice(fnIdx, fnIdx + 420);
  assert.match(body, /Saves\.settings\.bgm/, '恢复前必须看 settings.bgm（玩家关掉的不许自动放）');
});

test('只读诊断口 bgmState 已暴露给 e2e', () => {
  assert.match(engine, /bgmState:/, 'window.__game 上要有 bgmState');
  const idx = engine.indexOf('bgmState:');
  const tail = engine.slice(idx, idx + 800);
  assert.match(tail, /bgmAudioEl/, '诊断要能读到真实曲目');
  assert.match(tail, /audioCtx/, '诊断要能读到 AudioContext 状态');
});

/* ===== v3.5.454：只发 pagehide 的内核（Safari 进 bfcache、pagehide 先于 visibilitychange）===== */

test('pagehide 也要停音频（不能只认 visibilitychange）', () => {
  const idx = engine.indexOf('window.addEventListener("pagehide"');
  assert.ok(idx > 0, 'pagehide 监听必须存在');
  const block = engine.slice(idx, idx + 260);
  assert.match(block, /autoSave\(true\)/, 'pagehide 的强制落盘不能丢');
  assert.match(block, /suspendAudioForHidden\(\)/, 'pagehide 分支同样要暂停音频');
});

test('pageshow（bfcache 恢复）必须把音频找回来', () => {
  const idx = engine.indexOf('window.addEventListener("pageshow"');
  assert.ok(idx > 0, 'pageshow 监听必须存在');
  const block = engine.slice(idx, idx + 220);
  assert.match(block, /e\.persisted/, '只在 bfcache 恢复时做（正常首次加载不重复起播）');
  assert.match(block, /resumeAudioForShown\(\)/, 'pageshow 必须调共用恢复函数');
});

test('恢复逻辑只有一份实现（visible 与 pageshow 共用，不许漂移）', () => {
  const defs = (engine.match(/function resumeAudioForShown/g) || []).length;
  assert.equal(defs, 1, 'resumeAudioForShown 只能定义一次');
  const idx = engine.indexOf('function resumeAudioForShown');
  const body = engine.slice(idx, idx + 420);
  assert.match(body, /audioCtx\.resume\(\)/, '程序化配乐要 resume');
  assert.match(body, /bgmAudioEl\.play\(\)/, '真实曲目要 play 回来');
  assert.match(body, /Saves\.settings\.bgm/, '恢复前必须看 settings.bgm');
  /* visible 分支改为调共用函数，不许再把条件内联抄一遍 */
  const visIdx = engine.indexOf('document.visibilityState === "visible"');
  assert.ok(visIdx > 0);
  const visTail = engine.slice(visIdx, visIdx + 120);
  assert.match(visTail, /resumeAudioForShown\(\)/, 'visible 分支必须调 resumeAudioForShown()');
});
