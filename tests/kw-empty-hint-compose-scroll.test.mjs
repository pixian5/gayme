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

test("v3.5.421：收集进度计数拆成三段，段内不拆行、换行只在段与段之间（v3.5.424 改为 .kw-prog-seg）", () => {
  /* 320×480@130% 实测旧写法把这串折成「… · 记忆」+「0 段」，「记忆」与数值分处两行且第二行右对齐顶边，
     看起来像错位的两个字段 —— 所以「段内不拆行」这个意图必须守住。
     但 v3.5.424 实测又发现：三段各自 nowrap 且彼此紧邻、没有文本节点时，浏览器压根没有断行机会，
     320 宽下整串 253px 挤进 229px、右端溢出 24px 被卡片边切掉。于是段改用 .kw-prog-seg（inline-block + nowrap）、
     段间留真实空格 —— 段内仍然不拆，只在「·」处整体折行。此处按意图断言，不锁死旧的 inline style 写法。 */
  const at = panels.indexOf("关键词 ${unlocked.length}/${kwTotal}");
  assert.ok(at > 0, "找不到收集进度计数串");
  const ctx = panels.slice(at - 400, at + 500);
  const segs = [...ctx.matchAll(/<span class="kw-prog-seg">([^<]*)<\/span>/g)].map((m) => m[1]);
  assert.equal(segs.length, 3, `计数应有 3 个 .kw-prog-seg 段，实际 ${segs.length}`);
  assert.match(segs[0], /关键词 \$\{unlocked\.length\}\/\$\{kwTotal\}/, "第一段应是「关键词 N/M」");
  assert.match(segs[1], /· 合成 \$\{composed\.length\}\/\$\{recipeTotal\}/, "第二段应是「· 合成 N/M」");
  assert.match(segs[2], /· 记忆 \$\{memoryList\.length\} 段/, "第三段应是「· 记忆 N 段」");
  assert.match(ctx, /<\/span> <span class="kw-prog-seg">/, "段与段之间必须留真实空白（否则浏览器没有断行机会）");
});


test("v3.5.422：来源说明必须压在 30 字以内（130% 下超过 3 行会把合成台标题挤出首屏）", () => {
  /* 320×480@130% 实测：39 字 → 4 行 137px，合成台标题被压到 391（视口底 412，只剩 21px）；
     26 字 → 3 行 109px，标题上到 363。文案再长回去，首屏就又看不到「合成台」。 */
  const at = panels.indexOf('class="kw-empty-hint"');
  assert.ok(at > 0, "找不到来源说明块");
  const block = panels.slice(at, at + 700);
  const m = block.match(/>\s*([^<>]*关键词来自剧情[^<>]*)\s*</);
  assert.ok(m, "找不到来源说明文案");
  const text = m[1].trim();
  assert.ok([...text].length <= 30, `来源说明 ${[...text].length} 字，超过 30 字上限：${text}`);
});
