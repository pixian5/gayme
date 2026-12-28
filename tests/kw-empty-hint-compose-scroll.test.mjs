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
