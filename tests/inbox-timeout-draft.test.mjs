// v3.5.334 契约：限时消息超时不能让玩家写过的内容无痕
// 起因：超时一到卡片自动关闭、消息标死、草稿被删，最后几秒写的东西连界面痕迹都没有
// （实测写 22 字到点，重开只看到「未在限时内回复」，finalDraft 为 null）。
// 修法：过期不清草稿、过期卡片只读展示当时内容；倒计时最后 5 秒提示可走「稍后回复」。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const start = panels.indexOf("function showInboxReply(msg) {");
const end = panels.indexOf("function renderMoments(", start); // v3.5.347：签名改成带参数，别再写死空括号
const body = panels.slice(start, end);

test("过期不再清草稿：只有已回复才清（超时的内容要留给玩家看）", () => {
  assert.ok(start > 0 && end > start, "必须能定位 showInboxReply 函数体");
  assert.match(body, /if \(isReplied\) \{\s*\n\s*try \{ Saves\.clearLetterDraft\(INBOX_DRAFT_KEY\); \} catch \(e\) \{\}/,
    "清草稿的条件必须是「已回复」，不能再把 isExpired 一起清掉");
  assert.doesNotMatch(body, /if \(isReplied \|\| isExpired\)[\s\S]{0,120}clearLetterDraft/,
    "禁止回到 isReplied || isExpired 一起清草稿的旧写法");
});

test("过期卡片只读展示玩家当时写的内容", () => {
  const expiredBlock = body.slice(body.indexOf("} else if (isExpired) {"), body.indexOf("} else {"));
  assert.match(expiredBlock, /Saves\.getLetterDraft\(INBOX_DRAFT_KEY\)/, "过期分支必须去取草稿");
  assert.match(expiredBlock, /你写了一半（没能寄出）：/, "必须有一句说明这是自己写的内容");
  assert.match(expiredBlock, /escapeHtml\(lostDraft\.text\)/, "展示时必须转义（玩家输入不能当 HTML）");
  assert.match(expiredBlock, /user-select:text/, "只读内容必须允许选中，否则玩家没法复制拿走");
});

/* v3.5.450 改写：原契约要求「最后 5 秒在倒计时文案里追加一行"写不完可先点下方『稍后回复』"」。
   v3.5.450 起倒计时从滚动区末尾挪到卡头行（与发信人同一行右侧），那行长尾文案会把卡头行撑爆，
   而且它和卡片底部的按钮文案「稍后回复（保留倒计时）」本来就重复 —— 出路提示改由常显按钮承担：
   玩家随时都能看到「稍后回复（保留倒计时）」，不必等到最后 5 秒。契约因此改为锁住这两件事：
   ①倒计时文案始终是短句（不再按秒数分叉成长文案）；②「保留倒计时」这句出路说明在按钮上常显；
   ③最后 10 秒仍然变色警示（原来 5 秒的紧迫感靠文案，现在靠颜色）。 */
test("最后 5 秒的出路提示由常显按钮承担（v3.5.450）", () => {
  assert.doesNotMatch(body, /s <= 5 && s > 0/, "最后 5 秒不再单独分叉长文案（会撑爆卡头行）");
  assert.match(body, /countdown\.textContent = `⏳ 限时 \$\{s\}s`;/, "倒计时文案必须是单一句式（v3.5.451 收短成「限时」，给名字列腾宽度）");
  assert.match(body, /countdown\.classList\.toggle\("warn", s <= 10\)/, "最后 10 秒仍要有变色警示");
  assert.match(body, /稍后回复（保留倒计时）/, "出路说明必须在「稍后回复」按钮上常显，否则玩家不知道可以先退出");
});

/* v3.5.413：超时文案必须与 v3.5.412 的「跨周目可重试」机制一致 ——
   此前只写「消息已过期」，玩家会以为这封信永久失效，不会再去下一轮碰它。 */
test("超时文案要说明「下一轮循环还会再来」（v3.5.413）", () => {
  const i = body.indexOf('note.textContent = "未在限时内回复');
  assert.ok(i > 0, "应能定位过期说明文案");
  const line = body.slice(i, body.indexOf(";", i));
  assert.ok(/下一轮循环/.test(line), "过期说明必须提到下一轮循环还能再回");
  assert.ok(!/永久/.test(line), "不能写成永久失效（跨周目会重置）");
  const flashI = body.indexOf('flashAction("消息超时未回复');
  assert.ok(flashI > 0, "应能定位超时提示条");
  const flashLine = body.slice(flashI, body.indexOf(");", flashI));
  assert.ok(/下一轮循环/.test(flashLine), "提示条同样要告知可重试，否则玩家不会点开卡片");
});
