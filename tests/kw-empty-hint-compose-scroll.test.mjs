/* ========================================
   v3.5.420 契约（第一块）：零关键词面板必须有一句「关键词从哪来」；合成成功后要把新卡滚进视野
   —— 背景：v3.5.419 把缺料清单折叠后，零关键词新玩家打开 🔑 首屏只剩「0/12」+ 一排锁定的「？？？」
      与一个折叠按钮，面板没有一句话说关键词来自哪；而「✦ 已合成概念」区在面板中部，
      合成成功时新卡落在滚动区之外，玩家点完「合成」看到提示却看不到产物。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const panels = read("js/ui/panels.js");

test("v3.5.420：零关键词/零合成时必须给「关键词来自剧情」的来源说明，且有词后自动消失", () => {
  assert.match(panels, /class="kw-empty-hint"/, "缺少来源说明块");
  assert.match(panels, /关键词来自剧情/, "说明文案被换掉/删掉了");
  assert.match(panels, /if \(unlocked\.length === 0 && composed\.length === 0\) \{[\s\S]{0,400}?kw-empty-hint/,
    "来源说明必须挂在「关键词与合成都为 0」的条件里 —— 否则有词的玩家首屏也要读它");
});

test("v3.5.420：合成成功后把新产物卡片滚进视野（data-composed 锚点 + scrollIntoView）", () => {
  assert.match(panels, /data-composed="\$\{escapeHtml\(c\)\}"/, "已合成概念卡片缺 data-composed 锚点");
  const at = panels.indexOf('querySelectorAll("[data-composed]")');
  assert.ok(at > 0, "合成回调里没找锚点");
  const cb = panels.slice(at, at + 400);
  assert.match(cb, /scrollIntoView\(\{ block: "center"/, "找到新卡却没滚过去 —— 玩家看不到产物");
});

test("v3.5.421：收集进度计数拆成三个 nowrap 片段，换行只能发生在「·」处", () => {
  /* 320×480@130% 实测旧写法把这串折成「… · 记忆」+「0 段」，「记忆」与数值分处两行且第二行右对齐顶边，
     看起来像错位的两个字段。三段各自 nowrap 后，换行只可能发生在段与段之间。 */
  const at = panels.indexOf("关键词 ${unlocked.length}/${kwTotal}");
  assert.ok(at > 0, "找不到收集进度计数串");
  const ctx = panels.slice(at - 400, at + 500);
  assert.match(ctx, /<span style="white-space:nowrap;">关键词 \$\{unlocked\.length\}\/\$\{kwTotal\}<\/span>/, "「关键词 N/M」必须整段不换行");
  assert.match(ctx, /<span style="white-space:nowrap;"> · 合成 \$\{composed\.length\}\/\$\{recipeTotal\}<\/span>/, "「合成 N/M」必须整段不换行");
  assert.match(ctx, /<span style="white-space:nowrap;"> · 记忆 \$\{memoryList\.length\} 段<\/span>/, "「记忆 N 段」必须整段不换行");
});
