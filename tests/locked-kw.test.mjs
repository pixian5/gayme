// v3.5.429 契约：未解锁关键词从「三行卡」改成「一行锁位 chip」。
// 改前实测（tools/qa-locked-kw.mjs 同源数据）：新玩家 11 张锁卡在 320×480@130% 单列排 11 行、
// 锁位区 1280px、面板 scrollHeight 1821 —— 新玩家打开 🔑 看到两屏「你还没有」。
// 改后：锁位区 383px、面板 994；390×844 锁位区 304 / 面板 639。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("锁位是一行 chip：🔒 + ？？？？ + 稀有度，带 aria-label，不再有「尚未发现」三行卡", () => {
  assert.match(panels, /class="kw-locked-chip" aria-label="未发现的关键词"/, "锁位要有 class 与 aria-label（读屏要知道这是个未发现的位置）");
  assert.match(panels, /class="kw-locked-mark" aria-hidden="true">🔒</, "锁位要有锁图标");
  assert.match(panels, /class="kw-locked-name">？？？？</, "锁位正文保持「？？？？」");
  const lockedBranch = panels.slice(panels.indexOf("lockedChips.push("), panels.indexOf("lockedChips.push(") + 400);
  assert.doesNotMatch(lockedBranch, /g-desc/, "锁位不许再带 .g-desc（这行就是被砍掉的两行废话）");
  // 允许 title="尚未发现"（鼠标悬停提示），但不许有可见文字节点「尚未发现」
  assert.doesNotMatch(lockedBranch, />尚未发现</, "锁位不许再有可见的「尚未发现」文字行");
});

test("解锁卡仍保留三行结构（要在卡片里读描述）", () => {
  assert.match(panels, /unlockedCards\.push\(`<div class="gallery-card unlocked">/, "解锁卡还是 .gallery-card.unlocked");
  assert.match(panels, /<div class="g-type">关键词\$\{tag\}\$\{newKeywords\.has\(kw\) \? galNewTag : ""\}<\/div>/, "解锁卡保留 type 行与「新」角标");
  assert.match(panels, /<div class="g-desc">\$\{escapeHtml\(desc\)\}<\/div>/, "解锁卡保留描述行");
});

test("锁位容器是两列起排的独立网格，不占 .gallery-grid 的单列", () => {
  assert.match(panels, /class="kw-locked-grid"/, "锁位要放进独立容器");
  assert.match(css, /\.kw-locked-grid \{[\s\S]{0,200}repeat\(auto-fill, minmax\(104px, 1fr\)\)/, "锁位网格最小 104px（320 档能排两列）");
  assert.match(css, /\.kw-locked-chip \{[\s\S]{0,300}min-height: calc\(44px \* var\(--ui-scale, 1\)\)/, "锁位高度跟界面字号走");
  assert.match(css, /\.kw-locked-name \{[^}]*text-overflow: ellipsis/, "锁位名字要能收缩，不许撑破 chip");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:locked-kw"/, "package.json 要有 qa:locked-kw");
});
