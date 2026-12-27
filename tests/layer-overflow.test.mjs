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
