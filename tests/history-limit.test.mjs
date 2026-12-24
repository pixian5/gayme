// v3.5.328 契约：历史保留上限必须对玩家可见，图鉴 type 行窄屏不许撑出卡片
//   1) engine 暴露 maxHistory（唯一来源），panels 的「对话」页必须用这个值写说明；
//      说明里不许硬编码条数（改上限时不会留下过期数字）
//   2) 达到上限与未达上限的措辞必须分开：未达说「显示最近 N 条」，达顶说「只保留最近 N 条」
//   3) .gallery-card .g-type 必须允许词内断行，窄屏字距必须小于等于基础字距
//      （390×844@130% 实测「AFTERWORD · 三人」首行 129px 撑出 115px 内容框）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync("css/style.css", "utf8");
const panels = fs.readFileSync("js/ui/panels.js", "utf8");
const engine = fs.readFileSync("js/engine.js", "utf8");

function historyDialogBlock() {
  const i = panels.indexOf("function renderHistory(");
  assert.ok(i >= 0, "找不到 renderHistory");
  // v3.5.331：回响页加了「改回这一版」之后函数变长，固定窗口会被截断——
  // 改成按下一个函数边界切，之后再加功能也不会影响这两条断言。
  const end = panels.indexOf("function renderGallery(", i);
  return panels.slice(i, end > i ? end : i + 16000);
}

test("历史保留上限只有一处定义，并通过 __game.maxHistory 交给面板", () => {
  const constant = engine.match(/const MAX_HISTORY = (\d+);/);
  assert.ok(constant, "engine 里找不到 MAX_HISTORY 常量");
  assert.match(engine, /maxHistory: MAX_HISTORY/, "__game 必须暴露 maxHistory: MAX_HISTORY");
  // 截断必须真的发生在写入处（上限不是摆设）
  assert.match(engine, /state\.history\.length > MAX_HISTORY\) state\.history\.shift\(\)/);
});

test("「历史」页写明真实条数与上限，且不硬编码数字", () => {
  const block = historyDialogBlock();
  assert.match(block, /window\.__game && window\.__game\.maxHistory/, "上限必须从 __game.maxHistory 取");
  assert.match(block, /history-limit-note/, "必须渲染 .history-limit-note 说明");
  // 两种状态措辞分开
  assert.match(block, /只保留最近 \$\{histLimit\} 条/, "达上限时要说「只保留最近 N 条」");
  assert.match(block, /显示最近 \$\{histCount\} 条/, "未达上限时要说「显示最近 N 条」");
  assert.ok(!/只保留最近 200 条|最多保留 200 条/.test(block), "说明文案不许硬编码上限数字");
  // 拿不到上限就不显示（宁可不写也不写错）
  assert.match(block, /!histLimit \? ""/, "拿不到 maxHistory 时不应渲染说明");
});

test("图鉴 type 行：窄屏字距收紧，且规则写在基础规则之后", () => {
  const base = css.match(/\.gallery-card \.g-type \{([^}]*)\}/);
  assert.ok(base, "找不到 .gallery-card .g-type 基础规则");
  const baseLS = base[1].match(/letter-spacing:\s*(\d+)px/);
  assert.ok(baseLS && baseLS[1] === "3", "宽屏基础字距应保持 3px（1280×800@100% 是单行）");
  // 不许用 anywhere 兜底：实测会把「LOOP ENDING · 真结局前章」切成 3 行，卡片比同类高一行
  assert.ok(!/overflow-wrap:\s*anywhere/.test(base[1]), "type 行不应加 overflow-wrap: anywhere（会切成 3 行）");
  const baseIdx = css.indexOf(".gallery-card .g-type {");
  const narrow = css.indexOf(".gallery-card .g-type-ending { letter-spacing: 1px; font-size: calc(11px * var(--ui-scale, 1)); }");
  // 必须只作用于结局卡：关键词 / 记忆 / 合成概念卡片的 .g-type 要保持 12px（缺陷回归 1bx 要求 130% 下 15.6px）
  assert.ok(!/\.gallery-card \.g-type \{ letter-spacing: 1px/.test(css), "窄屏规则不许一刀切到所有 .g-type");
  assert.match(fs.readFileSync("js/ui/panels.js", "utf8"), /class="g-type g-type-ending"/, "结局卡片的类型行必须带 g-type-ending");
  assert.ok(narrow > baseIdx, "窄屏字距规则必须写在基础规则之后，否则被同特异性规则静默覆盖");
  const mediaStart = css.lastIndexOf("@media (max-width: 480px)", narrow);
  const mediaBlock = css.slice(mediaStart, css.indexOf("\n}", narrow) + 2);
  assert.ok(mediaStart >= 0 && mediaBlock.includes("g-type-ending"), "窄屏字距规则必须在 (max-width: 480px) 媒体查询内");
});
