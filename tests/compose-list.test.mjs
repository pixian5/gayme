// v3.5.430 契约：合成台只列「还没合成」的配方。
// 改前：recipes（原料已齐）连已合成的也照列（结果名换真名 + 标「已合成」），
// 满收集（11 条合了 10 条）时 10 条死行在 320×480@130% 合计 1485px（5.2 屏），
// 而同一批信息在下面「✦ 已合成概念」折叠段里已有一份（含名字与说明）。
// 改后实测：10/11 → 列表 1 条、合成台段 1563→239px、面板 3190→? ；11/11 → 列表空 + 「N 条配方已全部合成」提示、段 88px。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("合成台按「未合成」过滤，已合成的交给「已合成概念」段", () => {
  const at = panels.indexOf("const pendingRecipes = recipes.filter");
  assert.ok(at > 0, "要先算出 pendingRecipes");
  assert.match(panels.slice(at, at + 120), /!composed\.includes\(r\.result\)/, "过滤条件是「尚未合成」");
  const body = panels.slice(at, at + 1600);
  assert.match(body, /pendingRecipes\.forEach/, "列表只遍历未合成配方");
  assert.doesNotMatch(body, /已合成<\/span>/, "列表项里不许再出现「已合成」死行");
  assert.doesNotMatch(body, /isComposed \?/, "不要再按「已合成」切换结果名/按钮");
});

test("全部合成完要明确告诉玩家，不能只剩一个空列表", () => {
  assert.match(panels, /pendingRecipes\.length === 0 && lockedRecipes\.length === 0/, "判空要同时看缺料组");
  assert.match(panels, /条配方已全部合成 —— 点下面「已合成概念」回看/, "要给回看指路，而不是静默空列表");
});

test("「已合成概念」段仍在，信息没有因为过滤而丢", () => {
  assert.match(panels, /class="compose-done-body" id="compose-done-body"/, "已合成段必须在");
  assert.match(panels, /data-composed="\$\{escapeHtml\(c\)\}"/, "已合成卡仍在渲染");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:compose-list"/, "package.json 要有 qa:compose-list");
});
