// v3.5.330 契约：同一封信重写保留最近 5 版，回响页可展开回看
// 起因：recordStore 按 letter.id 唯一存放，重写直接覆盖上一封，玩家回看只剩最后一版，
// 只能看到「同一封信只保留最近一次」一行小字（等于告诉你内容被吞了）。现在旧内容进 history。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("存储层：上限是常量、saveLetter 自己实现、内容不变不刷历史", () => {
  assert.match(saves, /const LETTER_HISTORY_MAX = 5;/, "上限必须是单一来源常量 LETTER_HISTORY_MAX = 5");
  // 工厂的 save 必须改名，否则自定义 saveLetter 会被工厂版本覆盖（顺序陷阱）
  assert.match(saves, /\{ list: "getLetters", save: "saveLetterRaw", one: "getLetter" \}/, "工厂 save 必须改名为 saveLetterRaw");
  assert.match(saves, /\n  saveLetter\(nodeId, answers\) \{/, "必须有自定义 saveLetter(nodeId, answers)");
  const fn = saves.slice(saves.indexOf("saveLetter(nodeId, answers) {"), saves.indexOf("letterHistoryMax:"));
  assert.match(fn, /sameAsPrev/, "必须区分「内容相同」（不追加历史）");
  assert.match(fn, /\.\.\.|concat|unshift/, "旧记录必须进 history");
  assert.match(fn, /slice\(0, LETTER_HISTORY_MAX\)/, "历史必须按常量截断");
  assert.match(fn, /prevHistory/, "内容相同时必须保留已有 history");
  assert.match(saves, /letterHistoryMax: LETTER_HISTORY_MAX,/, "上限必须暴露给渲染层（不在 ui 硬编码）");
});

test("渲染层：说明文案取真实上限、旧版默认收起、展开同步 aria", () => {
  assert.match(panels, /window\.Saves && window\.Saves\.letterHistoryMax\) \|\| 0/, "上限必须从 Saves 取，拿不到就不渲染");
  assert.match(panels, /最多 \$\{histMax\} 版/, "说明文案必须用真实上限");
  assert.ok(!panels.includes("同一封信只保留最近一次"), "旧的「只保留最近一次」文案必须去掉");
  assert.match(panels, /button[^`]*class="history-more"[^`]*aria-expanded="false"/, "展开按钮必须有 aria-expanded=false 初值");
  assert.match(panels, /data-older="\$\{escapeHtml\(l\.id\)\}" hidden/, "旧版区必须默认 hidden");
  assert.match(panels, /Array\.isArray\(l\.rec && l\.rec\.history\)/, "旧存档没有 history 字段时必须不崩");
  assert.match(panels, /btn\.setAttribute\("aria-expanded", open \? "true" : "false"\)/, "展开/收起必须同步 aria-expanded");
  assert.match(panels, /const answerText = \(raw\) =>/, "取文逻辑必须抽成 answerText（字符串/content/text 三形态）");
  assert.match(panels, /第 \$\{hist\.length - i\} 版/, "旧版必须标「第 N 版」");
});

test("样式层：折叠区与旧版标签有样式（不靠内联）", () => {
  for (const sel of [".history-more", ".history-older", ".h-old-tag"]) {
    assert.ok(css.includes(sel + " {") || css.includes(sel + "{"), `css 缺少 ${sel}`);
  }
  assert.match(css, /\.history-older \.h-text \{[^}]*rgba\(232, 224, 208, 0\.78\)/, "旧版正文要用弱化色，与当前版区分");
});
