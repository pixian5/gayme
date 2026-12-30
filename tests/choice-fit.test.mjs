// v3.5.448 契约：矮屏选项层在「界面字号放大」下要放得下，溢出时要有滚动提示
// 背景：v3.5.207 只按 100% 字号算过矮屏收紧（gap 18→10、按钮内边距 18/32→14/26、提示语 20→18px），
// 844×390 的 day2_choice 4 项落到 371px 刚好在屏内。但 130% 字号下按钮高 66px，同样的 4 项
// 内容 415px > 视口 390，第 4 项「天台透气」bottom=405 又被切掉 15px；而 #choices 虽然
// overflow-y:auto 可滚，却没有任何「还能往下」的提示 —— 玩家看到的是一个半截按钮。
// 本文件锁四件事：
//   ① 矮屏档的按钮垂直内边距必须按 --ui-scale 反向补偿（100% 仍是 14px，放大后自动收回）；
//   ② 按钮高度有 40px 触控底线（7 项时 flex 会把按钮压扁，不能压到点不中）；
//   ③ #choices 必须接公共渐隐（fade-start / fade-end 三组合），内容一屏放得下时不挂类；
//   ④ 转屏/改窗口后要重算（不然转屏前的判断会留着假渐隐）。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const styleCss = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const engineJs = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");

function ruleBody(css, selector) {
  const i = css.indexOf(selector + " {");
  assert.ok(i >= 0, `css 里找不到规则 ${selector}`);
  const open = css.indexOf("{", i);
  const close = css.indexOf("}", open);
  assert.ok(close > open, `规则 ${selector} 没有闭合`);
  return css.slice(open + 1, close);
}

test("矮屏选项的垂直内边距必须按界面字号反向补偿", () => {
  // 矮屏档（@media max-height:600px）里的写法必须带 calc 反向补偿：100% 时仍是 14px
  const compensated = /#choices \.choice-btn \{\s*padding:\s*calc\(14px\s*-\s*\(var\(--ui-scale,\s*1\)\s*-\s*1\)\s*\*\s*\d+(?:\.\d+)?px\)/
    .test(styleCss);
  assert.ok(compensated,
    "矮屏档缺 `padding: calc(14px - (var(--ui-scale,1) - 1) * Npx)` 反向补偿 —— 130% 下 4 项会重新溢出");
  const minH = /#choices \.choice-btn \{\s*min-height:\s*40px/.test(styleCss);
  assert.ok(minH, "选项按钮缺 40px 触控底线（7 项时 flex-shrink 会把按钮压到点不中）");
});

test("选项层溢出时必须有底部渐隐，回到顶部时只有底部", () => {
  const end = ruleBody(styleCss, "#choices.fade-end");
  assert.match(end, /mask-image:\s*linear-gradient\(to bottom, #000 calc\(100% - 12px\)/, "底部渐隐必须是 12px 实色区（与其它可滚区一致）");
  assert.doesNotMatch(end, /rgba\(0,0,0,0\) 0,/, "只滚到顶部时不该有上沿渐隐");
  const both = ruleBody(styleCss, "#choices.fade-start.fade-end");
  assert.match(both, /rgba\(0,0,0,0\) 0,/, "中段必须上下都渐隐");
  assert.match(both, /calc\(100% - 12px\)/, "中段必须保留底部渐隐");
});

test("选项层接线：每次重建都要重新 bind，转屏后要重算", () => {
  const i = engineJs.indexOf("function showChoices(");
  assert.ok(i >= 0, "engine.js 里找不到 showChoices");
  const end = engineJs.indexOf("\n  }", i);
  const body = engineJs.slice(i, end);
  assert.match(body, /SakuraScrollFade\?\.bind\(el\.choices\)/,
    "showChoices 没有接公共渐隐 —— 溢出时玩家看不到「还能往下」");
  const resizeAt = engineJs.indexOf("const refreshChoicesFade");
  assert.ok(resizeAt >= 0, "缺转屏重算（refreshChoicesFade）");
  assert.match(engineJs.slice(resizeAt, resizeAt + 400), /__sakuraFadeRefresh/,
    "重算必须走 SakuraScrollFade 的 refresh，否则转屏后渐隐不会更新");
  // 该条是选择器列表写法（body.reduce-motion #choices.fade-start, ...fade-end { }），按整段取
  const rmAt = styleCss.search(/body\.reduce-motion #choices\.fade-start[^{]*\{([^}]*)\}/);
  assert.ok(rmAt >= 0, "缺少 body.reduce-motion 下撤掉选项层 mask 的规则");
  const rmBody = /\{([^}]*)\}/.exec(styleCss.slice(rmAt))[1];
  assert.match(rmBody, /mask-image:\s*none/, "减少动态效果时必须撤掉选项层 mask");
});
