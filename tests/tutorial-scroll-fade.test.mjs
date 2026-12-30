// v3.5.447 契约：新手引导卡教程列表的上下边缘渐隐
// 背景：v3.5.262 把教程卡改成「标题固定 + 列表自己滚 + 按钮在滚动区外」后，只给列表加了
// 「已经滚离顶部时」的上沿渐隐；静态停在顶部时下沿永远留一截半行。320×480 @130% 实测
// 列表可视区 153–363px、第 3 条 li 占 348–465px，露出的半个 <kbd> 胶囊看着像列表底下
// 多出来一个按钮。本文件锁四件事：
//   ① engine 的 syncScrolled 必须同时维护 is-scrolled 与 is-end；
//   ② 可滚且未滚离顶部时，列表必须有底部 30px 渐隐；
//   ③ 滚到底（is-end）时下沿渐隐必须撤掉，否则最后一条被渐隐吃掉；
//   ④ 减少动态效果时不加 mask（与 .overlay-body 同口径）。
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

test("教程列表滚动同步必须同时维护 is-scrolled 与 is-end", () => {
  const i = engineJs.indexOf("const syncScrolled = () => {");
  assert.ok(i >= 0, "engine.js 里找不到 syncScrolled");
  const body = engineJs.slice(i, engineJs.indexOf("};", i));
  assert.match(body, /classList\.toggle\("is-scrolled"/, "syncScrolled 丢了 is-scrolled");
  assert.match(body, /classList\.toggle\("is-end"/, "syncScrolled 丢了 is-end（下沿渐隐靠它撤掉）");
  assert.match(body, /scrollHeight - 4/, "is-end 判定容差丢了（滚到底 4px 内必须算到底）");
});

test("静态停在顶部时必须有下沿渐隐", () => {
  const body = ruleBody(styleCss, ".tutorial-list.is-scrollable:not(.is-scrolled)");
  assert.match(body, /mask-image:\s*linear-gradient\(to bottom, #000 calc\(100% - 30px\)/, "下沿渐隐必须保留 30px 实色区");
  const rm = ruleBody(styleCss, "body.reduce-motion .tutorial-list.is-scrollable");
  assert.match(rm, /mask-image:\s*none/, "减少动态效果时必须撤掉 mask");
});

test("滚到底必须撤掉下沿渐隐，滚动中要上下都渐隐", () => {
  const atEnd = ruleBody(styleCss, ".tutorial-list.is-scrollable.is-scrolled.is-end");
  assert.doesNotMatch(atEnd, /calc\(100% - 30px\)/, "滚到底还留着下沿渐隐，最后一条会被吃掉");
  const mid = ruleBody(styleCss, ".tutorial-list.is-scrollable.is-scrolled:not(.is-end)");
  assert.match(mid, /transparent 0/, "滚动中缺上沿渐隐");
  assert.match(mid, /calc\(100% - 30px\)/, "滚动中缺下沿渐隐");
});
