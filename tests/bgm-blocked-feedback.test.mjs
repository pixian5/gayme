/* v3.5.455 契约：配乐被浏览器自动播放策略拦下时，玩家必须能看见，不能继续静默。
   缺陷实测（修复前）：覆盖 HTMLMediaElement.play 成 reject(NotAllowedError) 后
   el.paused=true、#flash-hint 根本不存在 —— 设置里音乐显示「开启」，实际一点声都没有。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const pick = (from, to) => {
  const i = src.indexOf(from);
  assert.ok(i > 0, `找不到锚点：${from}`);
  const j = src.indexOf(to, i);
  assert.ok(j > i, `找不到结束锚点：${to}`);
  return src.slice(i, j);
};

test("被拦提示只有一处实现，两个入口共用（play 被拒 / 回前台恢复失败）", () => {
  const fn = pick("function noteBgmBlocked()", "function resumeAudioForShown()");
  assert.match(fn, /bgmBlocked = true/, "必须置 bgmBlocked 状态位");
  assert.match(fn, /bindBgmUnlock\(\)/, "必须挂一次性手势解锁重试");
  assert.match(fn, /flashAction\(/, "必须给玩家可见提示，不能静默");

  // 入口一：真实曲目 play() 被自动播放策略拒
  const catchBlock = pick("if (err && err.name === \"NotAllowedError\") noteBgmBlocked()", "else if (track.onerror) track.onerror();");
  assert.ok(catchBlock.length > 0, "NotAllowedError 分支必须走 noteBgmBlocked()");

  // 入口二：回前台恢复播放失败（iOS 内存回收后 play 同样可能失败）
  const resume = pick("function resumeAudioForShown()", "function playBgmForScene");
  assert.match(resume, /\.catch\(\(\) => noteBgmBlocked\(\)\)/, "回前台 play 失败也必须走同一个提示，不许静默 catch");

  // 不许再出现「被拒就静默」的旧写法
  assert.ok(!/NotAllowedError"\)\s*bindBgmUnlock\(\);/.test(src), "旧写法（只重试不提示）不许回潮");
});

test("同一次会话只打扰一次，且重试结果要给闭环", () => {
  const fn = pick("function noteBgmBlocked()", "function resumeAudioForShown()");
  assert.match(fn, /if \(!bgmBlockedHinted\)/, "「被拦」提示必须去重，不能每次 play 失败都弹");
  assert.match(fn, /bgmBlockedHinted = true/, "去重位必须置真");

  const retry = pick("function bindBgmUnlock()", "function stopBgm()");
  assert.match(retry, /const recovered = Boolean\(bgmAudioEl && !bgmAudioEl\.paused\)/, "重试后要判定是否真的起来了");
  assert.match(retry, /音乐已恢复播放/, "成功要有闭环提示");
  assert.match(retry, /bgmRetryFailed = true/, "再次失败要停止无限重绑（原来每点一次都重试）");
  assert.match(retry, /bindBgmUnlock\(\) 会在|不再重绑|可在设置里关掉音乐/, "失败要给出可执行的下一步");
});

test("bgmState 暴露 blocked 只读位（真实曲目不插 DOM，e2e 只能从闭包读）", () => {
  const state = pick("bgmState: () => ({", "showClueTip: (clue, anchor)");
  assert.match(state, /blocked: bgmBlocked/, "bgmState 必须暴露 blocked");
  assert.match(state, /el: bgmAudioEl \?/, "原有 el 字段不许丢");
  assert.match(state, /ctx: audioCtx \? audioCtx\.state : null/, "原有 ctx 字段不许丢");
});

test("提示走动作回执通道（抢占），免得玩家点完还要等排队", () => {
  const fn = pick("function noteBgmBlocked()", "function resumeAudioForShown()");
  assert.match(fn, /flashAction\(/, "必须用 flashAction（preempt）而不是 flashHint 排队");
  assert.ok(!/flashHint\(/.test(fn), "noteBgmBlocked 不许用会排队的 flashHint");
});
