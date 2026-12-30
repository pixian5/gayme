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

test("收件箱回信卡：横屏把「寄出」留在视口内（卡片竖排 + 正文滚动 + 回复区常驻）", () => {
  // v3.5.403：844×390（iPhone 横屏）实测卡片 472px / 130% 档 522px，视口只有 390，
  // 「✉ 寄出」落在 366–422（130% 档完全在视口外），「稍后回复」430–464 —— 限时消息只能等过期。
  const card = ruleBody(styleCss, ".inbox-reply-card");
  assert.match(card, /display:\s*flex/, "回信卡必须是 flex 容器（否则正文区收缩不了）");
  assert.match(card, /flex-direction:\s*column/, "回信卡必须竖排");
  assert.match(card, /max-height:\s*calc\(100vh/, "回信卡必须夹到视口高度内，否则按钮会被顶出屏幕");
  assert.match(card, /overflow:\s*hidden/, "回信卡自身不能整卡滚（会连带把回复区滚出视野）");
  // 除正文滚动区以外的直接子项都不许收缩 —— 否则矮档下 flex 先压按钮
  const noShrink = ruleBody(styleCss, ".inbox-reply-card > *");
  assert.match(noShrink, /flex:\s*0\s+0\s+auto/, "卡片里的按钮/回复区必须 flex:0 0 auto，不能被压没");
  // 正文滚动区三件套缺一不可（min-height:0 是关键）
  const scroll = ruleBody(styleCss, ".inbox-reply-card > .inbox-reply-scroll");
  assert.match(scroll, /flex:\s*1\s+1\s+auto/, "正文滚动区必须 flex:1 1 auto");
  assert.match(scroll, /min-height:\s*0/, "漏了 min-height:0 会顶住不缩，等于没滚");
  assert.match(scroll, /overflow-y:\s*auto/, "正文滚动区必须可纵向滚动");
  const form = ruleBody(styleCss, ".inbox-reply-form");
  assert.match(form, /flex:\s*0\s+0\s+auto/, "回复区（输入框 + 寄出 + 稍后回复）必须常驻，不许收缩");
  // 矮档把输入框压矮，把高度让给来信正文
  const narrow = styleCss.slice(styleCss.indexOf("@media (max-height: 480px)"));
  assert.match(narrow, /\.inbox-reply-card textarea \{ height: 56px !important; \}/, "矮档（≤480 高）输入框必须压到 56px");
});

test("收件箱回信卡：结构上「稍后回复」必须挂在回复区、正文包在滚动区里", () => {
  const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
  // 稍后回复原来 append 到 card，卡片内滚时它会滚出视野，玩家只剩寄出这一条路
  assert.ok(
    /replyArea\.appendChild\(later\)/.test(panels),
    "「稍后回复」必须挂进 .inbox-reply-form（replyArea），挂回 card 会在矮横屏里滚出视野",
  );
  assert.ok(
    !/card\.appendChild\(later\)/.test(panels),
    "「稍后回复」不能再挂回 card",
  );
  // 来信正文必须在 .inbox-reply-scroll 里，否则卡片 flex 分区没有可滚的那一段
  assert.ok(
    /card\.innerHTML = `\s*\n\s*<div class="inbox-reply-scroll"[^>]*>/.test(panels),
    "来信正文必须包在 .inbox-reply-scroll 里（卡片内唯一滚动区）",
  );
  // 已回复 / 已过期的说明块也要进滚动区，否则 130% 矮横屏下会被卡片裁掉
  assert.ok(/scrollArea\.appendChild\(replyShow\)/.test(panels), "「你的回复」块必须进滚动区");
  assert.ok(/scrollArea\.appendChild\(note\)/.test(panels), "「已过期」说明块必须进滚动区");
  /* v3.5.450：倒计时从滚动区末尾改成挂进卡头行（与头像/发信人同行右侧）。
     原契约要求它进滚动区是 v3.5.403 的决定（为挤出「寄出」的位置），但代价是 130% 字号下
     它落在滚动区外（320×480@1.3 初始完全不可见）或压住正文（844×390@1.3）。
     挂卡头行后高度零增长、进卡即见，滚动区也少 35px 内容。判据同步改锁「挂卡头行」。 */
  assert.ok(
    /headRow \|\| scrollArea\)\.appendChild\(countdown\)/.test(panels),
    "倒计时必须挂进卡头行（.inbox-reply-head），否则 130% 字号下进卡看不到它",
  );
  assert.ok(
    !/^\s*scrollArea\.appendChild\(countdown\);$/m.test(panels),
    "倒计时不能再挂回滚动区末尾（会在滚动区外/压住正文）",
  );
});

test("收件箱回信卡滚动区两端渐隐：公共实现 + 三组合规则（v3.5.404）", () => {
  const fade = fs.readFileSync(path.join(ROOT, "js/ui/scroll-fade.js"), "utf8");
  // 公共工具必须挂在 window 上，玩法层与面板共用一份判据
  assert.match(fade, /window\.SakuraScrollFade\s*=\s*\{\s*bind:\s*bindFade\s*\}/, "渐隐公共实现必须挂到 window.SakuraScrollFade");
  // 判据不能被改成静态渐隐：内容不足一屏（差 ≤ 2px）不许挂类，滚到边要撤
  assert.match(fade, /scrollHeight\s*-\s*el\.clientHeight\s*\)\s*>\s*2|max\s*>\s*2/, "必须只在真能滚时挂渐隐类");
  assert.match(fade, /scrollTop\s*>\s*2/, "fade-start 只在往上还有内容时挂");
  assert.match(fade, /scrollTop\s*<\s*max\s*-\s*2/, "fade-end 只在往下还有内容时挂");

  // 构建顺序：scroll-fade 必须在 panels 之前，否则面板首次绑定拿到 undefined
  const build = fs.readFileSync(path.join(ROOT, "tools/build_bundles.py"), "utf8");
  const iFade = build.indexOf('"js/ui/scroll-fade.js"');
  const iPanels = build.indexOf('"js/ui/panels.js"');
  assert.ok(iFade > 0 && iPanels > 0, "build_bundles.py 必须同时收录 scroll-fade.js 与 panels.js");
  assert.ok(iFade < iPanels, "scroll-fade.js 必须排在 panels.js 之前（POST_VENDOR 顺序即执行顺序）");

  // 接线：面板绑到滚动区；后日谈改成薄封装但保留本地兜底
  const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
  assert.match(panels, /window\.SakuraScrollFade\.bind\(scrollArea\)/, "回信卡必须给 .inbox-reply-scroll 绑渐隐");
  assert.match(panels, /refreshInboxFade\(\)/, "内容变化（已回复/过期/倒计时）后必须重算渐隐");
  const aft = fs.readFileSync(path.join(ROOT, "js/games/afterword.js"), "utf8");
  assert.match(aft, /window\.SakuraScrollFade\.bind\(el\)/, "后日谈四层必须改用公共实现");

  // 样式：三组合都要有（上fade、下fade、双fade），14px 与后日谈一致
  const styleCss = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  for (const sel of [".inbox-reply-scroll.fade-end", ".inbox-reply-scroll.fade-start", ".inbox-reply-scroll.fade-start.fade-end"]) {
    const body = ruleBody(styleCss, sel);
    assert.match(body, /mask-image:\s*linear-gradient\(180deg/, `${sel} 必须给 mask-image（两端渐隐）`);
    assert.match(body, /14px/, `${sel} 的渐隐带必须与后日谈一致（14px）`);
  }
});

test("收件箱回信卡滚动区可键盘聚焦（v3.5.405）", () => {
  const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
  // 可滚容器不给 tabindex 就进不了 Tab 序列，键盘玩家只能停在 textarea 里，PageDown 被吃
  assert.match(
    panels,
    /<div class="inbox-reply-scroll" tabindex="0" role="region" aria-label="来信正文">/,
    "回信卡滚动区必须 tabindex=0 + role=region + aria-label（否则键盘到不了、读屏听不出可滚）",
  );
  // 焦点环走全局 [tabindex]:focus-visible（css/style.css 顶部 #ffd8e4），不需要新规则；
  // 若有人把它改成不可聚焦的写法要立刻打红
  assert.ok(!/class="inbox-reply-scroll"[^>]*tabindex="-1"/.test(panels), "滚动区不能是 tabindex=-1");
});

test("时光胶囊投递层：卡片内分区 + 层内可滚兜底 + 渐隐（v3.5.406）", () => {
  const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");
  // 结构：标题 + 胶囊进 .tc-deliver-scroll，「读完」留在 wrap 里（常驻卡底）
  assert.ok(/<div class="tc-deliver-scroll">/.test(engine), "投递层必须有 .tc-deliver-scroll（卡内唯一滚动区）");
  assert.ok(
    /<div class="tc-deliver-scroll">[\s\S]{0,200}tc-deliver-title[\s\S]{0,400}<\/div>\s*\n\s*<button class="tc-deliver-close">/.test(engine),
    "标题与胶囊必须在滚动区内，「读完」必须在滚动区外的 wrap 里（常驻卡底）",
  );
  // 渐隐必须绑在 appendChild 之后：没挂进文档时 scrollHeight/clientHeight 都是 0，首帧判不可滚就再也不挂
  const iAppend = engine.indexOf('document.getElementById("game").appendChild(layer);\n    /* v3.5.406：卡内滚动区两端渐隐');
  assert.ok(iAppend > 0, "渐隐绑定必须紧跟在 appendChild(layer) 之后（先挂载再量高度）");
  assert.ok(/window\.SakuraScrollFade\.bind\(tcScroll\)/.test(engine), "投递层滚动区必须绑公共渐隐");

  const styleCss = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  // 层：交叉轴安全对齐 + 可滚兜底（原来 center + overflow:visible，390×844 收 3 颗满字时卡片顶 -315）
  const layer = ruleBody(styleCss, ".timecapsule-deliver-layer");
  assert.match(layer, /align-items:\s*safe\s+center/, "投递层必须 align-items:safe center（装不下退顶对齐，不再上下均分溢出）");
  assert.match(layer, /overflow-y:\s*auto/, "投递层必须层内可滚兜底");
  // 卡片：竖排分区 + 高度上限 + 不整卡溢出
  const wrap = ruleBody(styleCss, ".tc-deliver-wrap");
  assert.match(wrap, /max-height:\s*calc\(100vh\s*-\s*90px\)/, "卡片必须有高度上限（对应层内边距 60+30）");
  assert.match(wrap, /overflow:\s*hidden/, "卡片必须 overflow:hidden（滚动交给内层）");
  const scroll = ruleBody(styleCss, ".tc-deliver-scroll");
  assert.match(scroll, /flex:\s*1\s+1\s+auto/, "内容区必须 flex:1 1 auto");
  assert.match(scroll, /min-height:\s*0/, "内容区必须 min-height:0（否则顶住不缩，等于没滚）");
  assert.match(scroll, /overflow-y:\s*auto/, "内容区必须可纵向滚动");
  const closeRule = ruleBody(styleCss, ".tc-deliver-wrap > .tc-deliver-close");
  assert.match(closeRule, /flex:\s*0\s+0\s+auto/, "「读完」必须常驻，不许被压缩");
  // 渐隐三组合
  for (const sel of [".tc-deliver-scroll.fade-end", ".tc-deliver-scroll.fade-start", ".tc-deliver-scroll.fade-start.fade-end"]) {
    const body = ruleBody(styleCss, sel);
    assert.match(body, /mask-image:\s*linear-gradient\(180deg/, `${sel} 必须给 mask-image`);
    assert.match(body, /14px/, `${sel} 的渐隐带必须与其它层一致（14px）`);
  }
});

test("时光胶囊投递层：字号跟随「界面字号」（v3.5.407）", () => {
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  // 基础档 4 处
  for (const [sel, px] of [
    [".tc-deliver-title", 18],
    [".tc-deliver-label", 12],
    [".tc-deliver-msg", 17],
    [".tc-deliver-close", 15],
  ]) {
    const body = ruleBody(css, sel);
    assert.ok(
      new RegExp(`font-size:\\s*calc\\(${px}px\\s*\\*\\s*var\\(--ui-scale,\\s*1\\)\\)`).test(body),
      `${sel} 的字号必须跟随 --ui-scale（写死 ${px}px 时 130% 下投递层不动，与对白/说明栏脱节）`,
    );
  }
  // 矮屏档 4 处（同一文件里同名选择器第二次出现，逐行匹配）
  for (const line of [
    ".tc-deliver-title { font-size: calc(15px * var(--ui-scale, 1));",
    ".tc-deliver-label { font-size: calc(11px * var(--ui-scale, 1));",
    ".tc-deliver-msg { font-size: calc(14px * var(--ui-scale, 1));",
    ".tc-deliver-close { min-height: 40px; margin-top: 2px; padding: 8px 24px; font-size: calc(14px * var(--ui-scale, 1)); }",
  ]) {
    assert.ok(css.includes(line), `矮屏档必须同步跟随：${line}`);
  }
});

test("梦境 / 回响 / 气味闪回三层：字号跟随界面字号 + 溢出可滚兜底（v3.5.408）", () => {
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  // 1) 三层 21 处字号必须 calc + var(--ui-scale)（图标 .ds-icon 26px / .echo-icon 22px 属刻意固定的装饰，白名单）
  for (const [sel, px] of [
    [".dream-scene", 14], [".dream-title", 20], [".dream-hint", 13],
    [".echo-head", 16], [".echo-quote", 22], [".echo-ctx", 13], [".echo-acknowledged", 14], [".echo-choice", 16], [".echo-close", 13],
    [".scent-recall-label", 12], [".scent-recall-text", 20], [".scent-recall-flashback", 16], [".scent-recall-btn", 17],
  ]) {
    const body = ruleBody(css, sel);
    assert.ok(
      new RegExp(`font-size:\\s*calc\\(${px}px\\s*\\*\\s*var\\(--ui-scale,\\s*1\\)\\)`).test(body),
      `${sel} 字号必须跟随 --ui-scale（写死 ${px}px 时 130% 下不动）`,
    );
  }
  // 2) 窄屏 / 矮屏档的同名规则（第二次出现，ruleBody 取不到）逐行比对
  // 档位规则（窄屏 / 矮屏档，同名选择器第二次或第三次出现，ruleBody 取不到）：
  // 按「calc(Npx * var(--ui-scale, 1))」这一唯一组合断言存在性
  for (const px of [12, 16, 18, 10, 15, 13, 14, 17]) {
    assert.ok(
      css.includes(`calc(${px}px * var(--ui-scale, 1))`),
      `档位规则必须同步跟随界面字号：calc(${px}px * var(--ui-scale, 1)) 缺失`,
    );
  }
  assert.ok(css.includes(".dream-scene { width: 130px; height: 130px; font-size: calc(12px * var(--ui-scale, 1)); }"), "窄屏场景圆字号必须跟随");
  // 3) 回响 / 气味闪回层：溢出可滚兜底 + 安全对齐（原来 flex center 无 overflow，放大后会把溢出量上下均分到屏外）
  for (const sel of [".echo-layer", ".scent-recall-layer"]) {
    const body = ruleBody(css, sel);
    assert.match(body, /align-items:\s*safe\s+center/, `${sel} 必须 align-items: safe center`);
    assert.match(body, /overflow-y:\s*auto/, `${sel} 必须 overflow-y: auto 兜底`);
  }
  // 4) 梦境网格顶部留白跟随缩放（标题绝对定位不占流，放大后变高压住首排场景圆）
  const grid = ruleBody(css, ".dream-grid");
  assert.match(grid, /padding:\s*calc\(calc\(56px\s*\*\s*var\(--ui-scale,\s*1\)\)/, ".dream-grid 顶部留白必须跟随界面缩放");
  // 5) 窄屏标题必须左对齐让开右上「醒来」（居中时 130% 下与按钮重叠 30px）
  assert.ok(
    /\.dream-title \{[^}]*left: 12px; transform: none; text-align: left; max-width: calc\(100% - 128px\);/.test(css),
    "窄屏 .dream-title 必须左对齐并让开「✕ 醒来」",
  );
});

test("回响 / 气味闪回层：两端渐隐直接绑在滚动层上（v3.5.409）", () => {
  const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");
  const styleCss2 = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  // 两层自身就是滚动容器（overflow-y:auto），渐隐必须绑在层上而不是内部某个 div
  assert.ok(/function bindLayerScrollFade\(el\)/.test(engine), "必须有统一的层渐隐绑定入口");
  const re = /appendChild\(layer\);\s*\n\s*bindLayerScrollFade\(layer\);/g;
  const hits = [...engine.matchAll(re)].map((m) => m.index);
  assert.equal(hits.length, 3, "回响（已确认态 / 正常态）与气味闪回三处都必须挂载后绑定渐隐");
  // 三处都必须落在两个触发器函数体内（不能在函数外空绑）
  const iEcho = engine.indexOf("function triggerEcho(");
  const iScent = engine.indexOf("function triggerScentRecall(");
  const iNext = engine.indexOf("function deliverTimecapsules(");
  assert.ok(hits.every((i) => i > iEcho && i < iNext), "三处绑定必须都在回响 / 闪回函数体内");
  assert.ok(hits.some((i) => i > iScent && i < iNext), "气味闪回的绑定不能被漏掉");
  // 三组合 × 两层
  for (const sel of [
    ".echo-layer.fade-end,\n.scent-recall-layer.fade-end {",
    ".echo-layer.fade-start,\n.scent-recall-layer.fade-start {",
    ".echo-layer.fade-start.fade-end,\n.scent-recall-layer.fade-start.fade-end {",
  ]) {
    const i = styleCss2.indexOf(sel);
    assert.ok(i > 0, `css 里缺规则：${sel.split("\n")[0]} …`);
    const body2 = styleCss2.slice(i, styleCss2.indexOf("}", i));
    assert.match(body2, /mask-image:\s*linear-gradient\(180deg/, `${sel.split("\n")[0]} 必须给 mask-image`);
    assert.match(body2, /14px/, `${sel.split("\n")[0]} 的渐隐带必须与全项目一致（14px）`);
  }
});
