// v3.5.415 契约：关键词合成台必须把「尚缺材料」的配方也列出来。
// 起因：结局屏提示「还差合成『樱花信』」，但合成台只筛「两料齐」的配方 —— 缺一料时
// 樱花信这一行根本不存在（它要 祭信+未寄信，这两个本身还得先合成），玩家打开面板像被告诉「没这东西」。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

function renderKeywords() {
  const i = src.indexOf("function renderKeywords()");
  assert.ok(i >= 0, "要找得到 renderKeywords");
  const j = src.indexOf("\n  function ", i + 10);
  return src.slice(i, j > i ? j : i + 30000);
}

test("缺料配方要列出并标缺口，不能只在两料齐时才出现（v3.5.415）", () => {
  const body = renderKeywords();
  assert.match(body, /const lockedRecipes = allRecipes\.filter/, "必须有 lockedRecipes 分组");
  assert.match(body, /class="compose-locked-title"/, "缺料区要有标题行说明规则");
  assert.match(body, /还差 \$\{miss\} 个关键词/, "每条缺料要标还差几个关键词");
  // 缺料条目绝不能带可点的合成按钮（素材不足，点了也不该给出口）
  const lockedBlock = body.slice(body.indexOf("lockedRecipes.forEach"), body.indexOf("html += `</div></div>`", body.indexOf("lockedRecipes.forEach")));
  assert.ok(lockedBlock.length > 100, "要能截到缺料条目模板");
  assert.doesNotMatch(lockedBlock, /compose-btn/, "缺料条目不能有「合成」按钮");
  // 渲染条件不能是「有可合成配方」—— 零关键词的新玩家也要看到合成台存在
  assert.match(body, /if \(allRecipes\.length > 0\)/, "合成台渲染条件必须是「配方总数」而不是「可合成数」");
  assert.doesNotMatch(body, /if \(recipes\.length > 0\) \{/, "不得退回「只筛可合成」的旧条件");
});
