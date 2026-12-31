/* v3.5.456 契约：设置面板必须能常驻说明「音乐的真实状态」。
   背景：v3.5.455 只给一次性 toast（1.8s），玩家事后回到设置仍然只看到「开启」。
   两个约束同样重要：
     ① 异常态必须说得清（文案 + role=status + aria-live）；
     ② 正常态必须零占位 —— .config-row 是 display:flex，会盖掉 UA 的 [hidden]{display:none}，
        漏了这条 CSS，正常态就平白多出 48px 空白（探针实测）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const panelsSrc = readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const engineSrc = readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

test("设置面板有音乐状态行，且默认 hidden（正常态不许占位）", () => {
  const m = panelsSrc.match(/<div class="config-row config-row--bgm-state" id="cfg-bgm-state"[^>]*>/);
  assert.ok(m, "缺少 #cfg-bgm-state 行");
  assert.match(m[0], /\bhidden\b/, "必须默认 hidden，否则正常态平白多一块空白");
  assert.match(m[0], /role="status"/, "状态行必须是 role=status（读屏要能播）");
  assert.match(m[0], /aria-live="polite"/, "状态行必须 aria-live=polite");

  // 坑：.config-row 的 display:flex 会盖掉 [hidden]
  const rule = css.match(/\.config-row\[hidden\]\s*\{[^}]*display:\s*none[^}]*\}/);
  assert.ok(rule, "必须有 .config-row[hidden]{display:none} —— 否则 hidden 时仍占 48px");
});

test("两种异常态文案都在，且正常态一律隐藏（不许出现「播放中」这种噪音）", () => {
  assert.match(panelsSrc, /音乐被系统拦下，点一下屏幕即可播放/, "被拦文案必须在");
  assert.match(panelsSrc, /当前为合成音（音频文件不可用）/, "退化合成音文案必须在");
  const fn = panelsSrc.slice(panelsSrc.indexOf("const syncBgmState ="), panelsSrc.indexOf("syncBgmState();"));
  assert.match(fn, /bgmStateRow\.hidden = !msg/, "没有文案时必须隐藏整行");
  assert.match(fn, /st\.blocked/, "被拦判定必须读 blocked");
  assert.match(fn, /st\.program/, "退化判定必须读 program");
  assert.match(fn, /st\.enabled/, "关掉音乐时不该提示（enabled 前置）");
});

test("状态变化要能即时刷新：引擎派发、面板监听且未挂载时自动解绑", () => {
  assert.match(engineSrc, /function emitBgmState\(\)/, "引擎必须有 emitBgmState()");
  assert.match(engineSrc, /document\.dispatchEvent\(new CustomEvent\("game:bgmstate"\)\)/, "事件名必须是 game:bgmstate");
  // 至少 4 处状态变化点要通知：被拦 / 恢复 / 起播 / 停播
  const n = (engineSrc.match(/emitBgmState\(\);/g) || []).length;
  assert.ok(n >= 5, `emitBgmState() 调用点应 ≥5（被拦/恢复/起播/停播/退化），实际 ${n}`);

  assert.match(panelsSrc, /document\.addEventListener\("game:bgmstate"/, "面板必须监听该事件");
  assert.match(panelsSrc, /isConnected/, "面板卸载后必须自动解绑监听（否则重复开面板会累积）");
});

test("状态行样式：小字可读、不横向溢出（320@130% 允许两行）", () => {
  const at = css.indexOf(".config-row--bgm-state .config-state-text {");
  assert.ok(at > 0, "缺少状态行样式块");
  const block = css.slice(at, at + 400);
  assert.match(block, /font-size: calc\(12px \* var\(--ui-scale, 1\)\)/, "字号必须跟界面字号");
  assert.match(block, /color: #ffe0a8/, "颜色必须足够亮（深紫底 12px 小字要过 4.5:1）");
  assert.match(block, /word-break: break-word/, "长文案必须能断行，不许撑出横向溢出");
  /* v3.5.457：窄屏下状态文本要与「立即重试」按钮同排（按钮 flex:0 0 auto + margin-left:auto），
     所以文本从「整行 100%」改成「可伸缩 flex:1 1 auto」；不许取消 min-width:0，否则长文案撑破行。 */
  assert.match(css, /\.config-row--bgm-state \.config-state-text \{ flex: 1 1 auto; min-width: 0; \}/,
    "窄屏文本必须可伸缩且 min-width:0（与重试按钮同排，不许撑破行）");
});
