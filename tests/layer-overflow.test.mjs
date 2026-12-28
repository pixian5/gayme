// v3.5.400 契约：非玩法层的矮屏溢出防线
// 背景：css/games.css 里 v3.5.284 那条 `[class$="-layer"]:not(.touch-layer){padding-block:10px;row-gap:8px}`
// 是给 37 个玩法层写的，但用的是 class 后缀通配 —— 非玩法层（投递 / 气味 / 回声 / 梦境 / 视角…）
// 在矮屏下内边距与 gap 也会被静默压掉，特异性 (0,2,0) 高过各层自己的 (0,1,0) 规则。
// 本文件锁三件事，防止任何一处被改回去：
//   ① 通配规则必须显式排除已知非玩法层；
//   ② 投递层矮屏档必须有「顶端对齐 + 层内可滚 + 顶部让开玩法说明条」；
//   ③ 视角浮层的样式必须留在 CSS 里（不能退回内联 cssText —— 内联写不了媒体查询）。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const styleCss = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const gamesCss = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const engineJs = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");

// 取某个选择器在源码里第一次出现后的规则体（到第一个 } 为止）
function ruleBody(css, selector) {
  const i = css.indexOf(selector + " {");
  assert.ok(i >= 0, `css 里找不到规则 ${selector}`);
  const open = css.indexOf("{", i);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}

test("玩法层矮屏通配必须排除非玩法层（否则会压掉它们的内边距与 gap）", () => {
  const nonGameLayers = [
    "timecapsule-deliver-layer",
    "scent-recall-layer",
    "echo-layer",
    "dream-layer",
    "perspective-layer",
    "cg-viewer-layer",
    "tutorial-layer",
    "inbox-reply-layer",
  ];
  // 找到那条 padding-block:10px 的通配规则所在行
  const idx = gamesCss.indexOf("padding-block: 10px; row-gap: 8px;");
  assert.ok(idx > 0, "找不到 v3.5.284 的玩法层矮屏通配规则");
  // 选择器在本行内（同一行写法）
  const lineStart = gamesCss.lastIndexOf("\n", idx);
  const line = gamesCss.slice(lineStart, idx);
  for (const name of nonGameLayers) {
    assert.ok(
      line.includes(`:not(.${name})`),
      `玩法层矮屏通配规则没有排除 .${name} —— 矮屏下它的 padding/gap 会被静默压成 10px/8px`,
    );
  }
  assert.ok(line.includes(":not(.touch-layer)"), "通配规则丢了 .touch-layer 的排除");
});

test("投递层矮屏档：顶端对齐 + 可滚 + 顶部让开玩法说明条", () => {
  // 矮屏档是第二个 .timecapsule-deliver-layer 规则
  const first = styleCss.indexOf(".timecapsule-deliver-layer {");
  const second = styleCss.indexOf(".timecapsule-deliver-layer {", first + 1);
  assert.ok(second > first, "找不到投递层的矮屏档规则");
  const open = styleCss.indexOf("{", second);
  const body = styleCss.slice(open, styleCss.indexOf("}", open));
  assert.match(body, /align-items:\s*flex-start/, "矮屏档必须顶端对齐（center 会把标题挤出屏顶）");
  assert.match(body, /justify-content:\s*flex-start/, "矮屏档必须取消垂直居中");
  assert.match(body, /overflow-y:\s*auto/, "矮屏档必须可滚（否则内容高过视口就完全够不到）");
  const m = body.match(/padding:\s*(\d+)px/);
  assert.ok(m, "矮屏档找不到 padding");
  assert.ok(
    Number(m[1]) >= 44,
    `矮屏档顶部内边距只有 ${m[1]}px —— 玩法说明条（top:10px、高约 44px、z-index 55）会把标题咬掉，至少要 44px`,
  );
});

test("视角浮层样式必须留在 CSS（不得退回内联 cssText）", () => {
  const base = ruleBody(styleCss, ".perspective-layer");
  assert.match(base, /overflow-y:\s*auto/, ".perspective-layer 基础档必须可滚兜底");
  for (const sel of [".perspective-card", ".perspective-tag", ".perspective-who", ".perspective-text", ".perspective-close"]) {
    assert.ok(styleCss.includes(sel + " {"), `css 里缺少 ${sel} —— 视角浮层的样式被退回内联了`);
  }
  // 矮屏档：取 .perspective-close 之后第一个 @media 块的开头片段（够覆盖到 .perspective-layer 那条）
  const i = styleCss.indexOf("@media (max-height: 560px)", styleCss.indexOf(".perspective-close {"));
  assert.ok(i > 0, "找不到视角浮层的矮屏档");
  const media = styleCss.slice(i, i + 400);
  assert.match(media, /\.perspective-layer\s*\{\s*align-items:\s*flex-start/, "视角浮层矮屏档必须顶端对齐");
  // engine 里 showPerspective 不得再写内联布局（只看真正赋给 cssText 的那一行，跳过中文注释）
  const fn = engineJs.slice(engineJs.indexOf("function showPerspective(p)"), engineJs.indexOf("function showPerspective(p)") + 2000);
  assert.ok(fn.includes('className = "perspective-card"'), "showPerspective 必须用 .perspective-card 类");
  const cssTextLine = (fn.match(/layer\.style\.cssText = ["'`][^"'`]*["'`]/) || [""])[0];
  assert.ok(cssTextLine, "找不到 showPerspective 里给 layer 赋 cssText 的那一行");
  assert.ok(!/padding|display\s*:\s*flex|align-items/.test(cssTextLine), "layer 的 cssText 里又写回布局了 —— 布局与媒体查询必须留在 CSS");
});

// v3.5.401：触觉关怀层的「立绘被切头」防线
// 背景：.touch-layer 是 flex column + place-center，.touch-stage 又写死 height:50vh（@media max-width:768px），
// 390×844 下立绘 664px 被压进 422px 的框，图片从框顶向上溢出 75px，人物头部滚也滚不回来。
// 锁四件事：①层用 safe center（内容超高时退化顶对齐）；②stage / portrait 禁止 flex 收缩；
// ③窄屏档 stage 不再写死 height；④点完部位有一次「按吸底按钮顶沿」的补齐滚动。
test("触觉关怀层：立绘不得被 flex 压扁切头", () => {
  const layer = ruleBody(gamesCss, ".touch-layer");
  assert.match(layer, /justify-content:\s*safe\s+center/, ".touch-layer 必须 justify-content: safe center（center 会把溢出部分分到滚动区之外）");
  const stage = ruleBody(gamesCss, ".touch-stage");
  assert.match(stage, /flex:\s*0\s+0\s+auto/, ".touch-stage 必须禁收缩");
  const portrait = ruleBody(gamesCss, ".touch-portrait");
  assert.match(portrait, /flex:\s*0\s+0\s+auto/, ".touch-portrait 必须禁收缩");
  // 窄屏档（max-width:768px）里不允许再出现写死高度的 touch-stage
  const mqStart = gamesCss.indexOf("@media (max-width: 768px)");
  assert.ok(mqStart >= 0);
  const mqBody = gamesCss.slice(mqStart, gamesCss.indexOf("\n}", mqStart));
  assert.ok(!/\.touch-stage\s*\{[^}]*height:\s*\d/.test(mqBody), "窄屏档 .touch-stage 不得写死 height（会让立绘溢出框顶）");
});

test("触觉关怀层：点完部位要把对白滚进可读区（避开吸底按钮）", () => {
  const direct = fs.readFileSync(path.join(ROOT, "js/games/direct.js"), "utf8");
  assert.match(direct, /requestAnimationFrame\(\(\)\s*=>\s*\{[\s\S]{0,600}?visibleBottom/, "缺少点后补齐滚动");
  assert.match(direct, /ab\.top\s*-\s*12/, "可读底线必须取吸底按钮实际顶沿（只减按钮高度会重叠 8~14px）");
});

// v3.5.402：后日谈四层（时间线 / 回信分拣 / 纸条墙 / 校刊校对）的「确认」常驻防线
// 背景：390×844 实测这四层原来整卡滚动，中间内容一长（分拣 708 / 纸条墙 908 / 校对 1043 高），
// 玩家要把卡片往下拖 200 / 400 / 558px 才看得到「确认」——没有任何提示，多数人会以为没做对。
// 矮屏档（≤560 高）从 v3.5.297 起就是「卡片竖排、中间滚动、按钮留在卡底」，这次把同一套提到全部档位。
// 锁三件事：①四张卡片必须是竖排 flex 容器且自身不滚；②四块内容区必须是能收缩的独立滚动区；
// ③两端渐隐在全局（非矮屏）也要有，否则非矮屏滚动区没有任何「下面还有」的提示。
test("后日谈四层：确认按钮常驻卡底（卡片竖排 + 中间独立滚动）", () => {
  // 注意：.proofread-card 前面还有一条只写 max-height 的窄屏规则，必须从「width: min(940px」那条取
  const cards = [
    [".timeline-card", ".timeline-card {\n  width: min(760px"],
    [".triage-card", ".triage-card {\n  width: min(900px"],
    [".wall-card", ".wall-card {\n  width: min(920px"],
    [".proofread-card", ".proofread-card {\n  width: min(940px"],
  ];
  for (const [sel, anchor] of cards) {
    const at = gamesCss.indexOf(anchor);
    assert.ok(at > 0, `找不到 ${sel} 的主规则（${anchor}）`);
    const open = gamesCss.indexOf("{", at);
    const body = gamesCss.slice(open + 1, gamesCss.indexOf("}", open));
    assert.match(body, /display:\s*flex/, `${sel} 必须是 flex 容器（否则中间滚动区收缩不了）`);
    assert.match(body, /flex-direction:\s*column/, `${sel} 必须竖排`);
    assert.match(body, /overflow:\s*hidden/, `${sel} 自身不能再整卡滚（会连带把「确认」滚出屏幕）`);
    assert.ok(!/overflow:\s*auto/.test(body), `${sel} 不能退回 overflow:auto`);
  }
  // 四块内容区：同一条合并规则里必须同时出现 flex 收缩三件套
  const i = gamesCss.indexOf("flex: 1 1 auto;\n  min-height: 0;\n  overflow-y: auto;");
  assert.ok(i > 0, "找不到后日谈滚动区的 flex 收缩规则");
  const head = gamesCss.slice(Math.max(0, i - 260), i);
  for (const sel of [".timeline-stage", ".triage-columns", ".wall-columns", ".proofread-columns"]) {
    assert.ok(head.includes(sel), `滚动区规则漏了 ${sel} —— 漏掉的那层会顶住不缩，等于还是整卡滚`);
  }
});

test("后日谈四层：滚动区两端渐隐在非矮屏档也要有（不能让内容看起来被切断）", () => {
  const shortMedia = gamesCss.indexOf("@media (max-height: 560px)");
  assert.ok(shortMedia > 0);
  const globalFade = gamesCss.indexOf(".triage-columns.fade-end");
  assert.ok(globalFade > 0, "找不到滚动区的 fade-end 规则");
  assert.ok(
    globalFade < shortMedia,
    "fade-end 只写在矮屏档里 —— 非矮屏（390 竖屏、1280 宽屏）滚动时就没有「下面还有内容」的提示",
  );
  for (const sel of [".timeline-stage.fade-start", ".wall-columns.fade-start", ".proofread-columns.fade-start"]) {
    assert.ok(gamesCss.indexOf(sel) > 0 && gamesCss.indexOf(sel) < shortMedia, `${sel} 也必须写在全局，且不能只在矮屏档`);
  }
});
