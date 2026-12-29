import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

// v3.5.423：收件箱 / 朋友圈的空态原本只有一行居中字（「收件箱是空的」「还没有动态」），
// 玩家点开空面板不知道「什么时候会有内容」，与 CG 图鉴的空态说明卡（图标 + 主标题 + 指引）不一致。
// 这里锁三件事：①两处空态都走 emptyStateCard；②卡片三要素齐全；③样式随 --ui-scale 缩放且窄屏收紧内边距。
function emptyStateCardBody() {
  const i = panels.indexOf("function emptyStateCard(");
  assert.ok(i > 0, "应存在 emptyStateCard 空态卡构造器");
  const j = panels.indexOf("\n  function ", i + 20);
  return panels.slice(i, j > i ? j : i + 900);
}

test("空态卡三要素齐全（图标 / 主标题 / 指引）", () => {
  const body = emptyStateCardBody();
  for (const cls of ["empty-card", "empty-card-icon", "empty-card-title", "empty-card-hint"]) {
    assert.ok(body.includes(`class="${cls}"`), `空态卡应包含 .${cls}`);
  }
  // 图标对读屏无意义，必须有 aria-hidden；卡片整体用 role="status" 让读屏播报「空」这件事
  assert.match(body, /aria-hidden="true"/, "图标应 aria-hidden");
  assert.match(body, /role="status"/, "空态卡应是 role=status");
});

test("收件箱与朋友圈的空态都走同一套卡片，且带「什么时候会有内容」的指引", () => {
  const inbox = panels.indexOf("function renderInbox()");
  assert.ok(inbox > 0);
  const inboxBody = panels.slice(inbox, inbox + 900);
  assert.ok(inboxBody.includes("emptyStateCard("), "收件箱空态应调用 emptyStateCard");
  assert.ok(!inboxBody.includes("收件箱是空的</div>"), "收件箱不应再是裸一行 div");
  assert.ok(/诗雨/.test(inboxBody), "收件箱空态应说明来信人是谁");

  const moments = panels.indexOf("function renderMoments(");
  assert.ok(moments > 0);
  const momentsBody = panels.slice(moments, moments + 900);
  assert.ok(momentsBody.includes("emptyStateCard("), "朋友圈空态应调用 emptyStateCard");
  assert.ok(/朋友圈会出现在这里|走完新的一天/.test(momentsBody), "朋友圈空态应说明什么时候有动态");
});

test("空态卡样式随界面字号缩放，窄屏收紧内边距（130% 下不溢出）", () => {
  // 四条规则全部用 calc(... * var(--ui-scale, 1))，与面板其余字号同一套缩放口径
  for (const sel of [".empty-card-icon {", ".empty-card-title {", ".empty-card-hint {"]) {
    const i = css.indexOf(sel);
    assert.ok(i > 0, `应存在 ${sel}`);
    const line = css.slice(i, css.indexOf("}", i) + 1);
    assert.match(line, /var\(--ui-scale, 1\)/, `${sel} 字号应随 --ui-scale 缩放`);
  }
  // max-width 兜宽屏：卡片不能拉成一整行长句
  const card = css.slice(css.indexOf(".empty-card {"), css.indexOf("}", css.indexOf(".empty-card {")) + 1);
  assert.match(card, /max-width:\s*420px/, "空态卡应有 max-width 上限");
  // 窄屏（max-width:480px）块里必须有收紧内边距那条，否则 320@130% 卡片吃掉大半屏
  const narrowStart = css.lastIndexOf("@media (max-width: 480px)");
  assert.ok(narrowStart > 0, "应存在 max-width:480px 媒体查询");
  const narrow = css.slice(narrowStart, narrowStart + 6000);
  assert.ok(narrow.includes(".empty-card {"), "窄屏块应有 .empty-card 覆盖");
  assert.match(narrow.slice(narrow.indexOf(".empty-card {")), /padding:\s*18px 14px/, "窄屏应收紧内边距");
});
