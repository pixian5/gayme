/* v3.5.457 契约：被拦态必须有一个显式「立即重试」入口。
   背景：v3.5.455/456 解决的是「说得清」，但自救动作只有隐式的一条 —— 指针手势重试
   （「点一下屏幕就能播放」）。玩家在设置面板里想主动救一次时，只能去点别处，
   而点位往往正好落在对话框上，顺手推进了一句对白。本契约锁四件事：
     ① 状态行里有按钮，默认 hidden（非被拦态不许出现）；
     ② 显隐条件必须同时要求 enabled && blocked（关掉音乐/退化合成音时不给按钮）；
     ③ 点击必须走 __game.retryBgm()，并按结果给「已恢复 / 仍失败」两种反馈；
     ④ 引擎侧 retryBgmPlay 必须真的判定「起了没」（读 bgmAudioEl.paused），不能乐观返回。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const panelsSrc = readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const engineSrc = readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

test("状态行有「立即重试」按钮，且默认 hidden", () => {
  const m = panelsSrc.match(/<button type="button" class="config-state-retry"[^>]*>/);
  assert.ok(m, "缺少 .config-state-retry 按钮");
  assert.match(m[0], /\bhidden\b/, "按钮必须默认 hidden，非被拦态不许出现");
  assert.match(panelsSrc, /class="config-state-retry"[^>]*>立即重试<\/button>/, "按钮文案必须是「立即重试」");
});

test("按钮只在「开着音乐且真被拦」时显示", () => {
  const i = panelsSrc.indexOf("const syncBgmState = () => {");
  assert.ok(i > 0, "找不到 syncBgmState");
  const seg = panelsSrc.slice(i, i + 1600);
  assert.match(seg, /retryBtn\.hidden\s*=\s*!\(st\s*&&\s*st\.enabled\s*&&\s*st\.blocked\)/,
    "显隐必须同时要求 enabled 与 blocked（关门/合成音不该给重试）");
});

test("点击走 __game.retryBgm()，并给两种结果反馈", () => {
  assert.match(panelsSrc, /__game\??\.retryBgm/, "面板必须调用 __game.retryBgm");
  assert.match(panelsSrc, /音乐已恢复播放/, "成功要有「音乐已恢复播放」");
  assert.match(panelsSrc, /仍无法播放/, "失败要有「仍无法播放」");
  // 重试期间按钮要禁用，否则连点会并发起播
  assert.match(panelsSrc, /bgmRetryBtn\.disabled = true/, "重试期间必须禁用按钮");
  assert.match(panelsSrc, /bgmRetryBtn\.disabled = false/, "结束后必须恢复按钮");
});

test("引擎 retryBgmPlay 真的判定起播结果，并清 blocked 位", () => {
  const i = engineSrc.indexOf("async function retryBgmPlay()");
  assert.ok(i > 0, "缺少 retryBgmPlay");
  const seg = engineSrc.slice(i, i + 900);
  assert.match(seg, /bgmAudioEl && !bgmAudioEl\.paused/, "必须读真实 paused 判定，不能乐观返回 ok");
  assert.match(seg, /bgmBlocked = false/, "起播成功要清 bgmBlocked");
  assert.match(seg, /emitBgmState\(\)/, "起播成功要通知面板刷新");
  assert.match(engineSrc, /retryBgm:\s*\(\)\s*=>\s*retryBgmPlay\(\)/, "必须挂到 __game.retryBgm");
});

test("按钮样式存在、hidden 显式不占位、窄屏有规则", () => {
  const rule = css.match(/\.config-row--bgm-state \.config-state-retry\s*\{[^}]*\}/);
  assert.ok(rule, "缺少 .config-state-retry 样式");
  assert.match(rule[0], /min-height:\s*32px/, "按钮要给足可点高度（≥32px）");
  assert.match(css, /\.config-row--bgm-state \.config-state-retry\[hidden\]\s*\{[^}]*display:\s*none/,
    "flex 子项要显式 display:none，否则 hidden 仍占位");
  const narrow = css.slice(css.indexOf("@media (max-width: 480px)"));
  assert.match(narrow, /\.config-row--bgm-state \.config-state-retry\s*\{[^}]*margin-left:\s*auto/,
    "窄屏下按钮要右对齐");
});
