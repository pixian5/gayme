/* v3.5.458 契约：设置面板的「背景音乐音量」行必须有试听入口。
   背景：音效音量行从 v3.4.32 起就有「▶ 试听」按钮、滑杆松手也自动试听一次；
   音乐音量行（v3.3.5 才补的滑杆）一直没有 —— 玩家拖 BGM 滑杆时，若音乐没在播、
   被自动播放策略拦着、或干脆关着，就完全没声音，只能凭猜拖到哪一档。
   本契约锁五件事：
     ① 音乐音量行有按钮，可访问名写清是「试听背景音乐」；
     ② 按钮必须走 __game.retryBgm() —— 与状态行「立即重试」共用同一份实现，不另写一套起播；
     ③ 音乐关着时必须给「先打开再试听」，不许对着关闭状态做无效播放；
     ④ 成功/失败两种结果都要有反馈；
     ⑤ 音乐音量行必须与音效行同结构（config-row--sfx + config-slider-line），
        否则窄屏下按钮会把滑杆挤窄，五条滑杆就不再对齐。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const panelsSrc = readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("音乐音量行有试听按钮，且有可访问名", () => {
  const m = panelsSrc.match(/<button id="cfg-bgm-test"[^>]*>/);
  assert.ok(m, "缺少 #cfg-bgm-test 试听按钮");
  assert.match(m[0], /type="button"/, "必须是 button，不能被表单提交带走");
  assert.match(m[0], /aria-label="试听背景音乐"/, "可访问名要写清试听的是背景音乐");
  assert.match(panelsSrc, /id="cfg-bgm-test"[^>]*>▶ 试听<\/button>/, "文案要与音效行一致「▶ 试听」");
});

test("试听复用 __game.retryBgm()，不另写起播", () => {
  const i = panelsSrc.indexOf("const previewBgm = async");
  assert.ok(i > 0, "找不到 previewBgm");
  const seg = panelsSrc.slice(i, i + 1200);
  assert.match(seg, /__game\?\.retryBgm/, "试听必须走 __game.retryBgm");
  assert.match(panelsSrc, /bgmTestBtn\.onclick = \(\) => \{ previewBgm\(false\); \}/, "按钮点击要给反馈（quiet=false）");
});

test("音乐关着时给「先打开再试听」，不做无效播放", () => {
  const i = panelsSrc.indexOf("const previewBgm = async");
  const seg = panelsSrc.slice(i, i + 900);
  assert.match(seg, /if \(!Saves\.settings\.bgm\)/, "必须先判断音乐开关");
  assert.match(seg, /先打开再试听/, "关闭态要给可执行提示");
  // 关闭分支要在调用 retryBgm 之前返回
  const closeIdx = seg.indexOf("先打开再试听");
  const callIdx = seg.indexOf("retryBgm");
  assert.ok(closeIdx > 0 && callIdx > closeIdx, "关闭态必须先 return，不能仍去起播");
});

test("成功与失败两种结果都有反馈", () => {
  assert.match(panelsSrc, /背景音乐已在播放（音量/, "成功要说出正在播放与当前音量");
  assert.match(panelsSrc, /音乐被系统拦下：点一下屏幕，或检查设备静音/, "失败要给出可执行的自救动作");
});

test("滑杆松手静默试听一次（与音效行同口径）", () => {
  assert.match(panelsSrc, /bgmSlider\.onchange = \(\) => \{[\s\S]{0,200}?previewBgm\(true\)/, "松手要静默试听（quiet=true）");
  assert.match(panelsSrc, /if \(\(Saves\.settings\.bgmVolume \?\? 0\.4\) > 0\)/, "音量为 0 时不要试听");
});

test("音乐音量行与音效行同结构，窄屏不挤滑杆", () => {
  const i = panelsSrc.indexOf('aria-label="背景音乐音量"');
  assert.ok(i > 0, "找不到背景音乐音量滑杆");
  const rowStart = panelsSrc.lastIndexOf('class="config-row', i);
  const rowTag = panelsSrc.slice(rowStart, rowStart + 80);
  assert.match(rowTag, /config-row--sfx/, "音乐音量行也要套 config-row--sfx 才走两段式");
  const seg = panelsSrc.slice(i - 400, i + 200);
  assert.match(seg, /config-slider-line/, "滑杆要包在 config-slider-line 里");
  assert.ok(css.includes(".config-sfx-test"), "样式要复用 .config-sfx-test（同一颗胶囊按钮）");
});
