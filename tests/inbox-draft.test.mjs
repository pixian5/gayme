// v3.5.333 契约：收件箱自由回复写一半也不能丢
// 起因：收件箱里 type:"free" 的消息（textarea 上限 160 字）只有点「寄出」才落盘。
// 这封消息还带倒计时，「稍后回复（保留倒计时）」是常见操作 —— 点它或直接关浮层，
// 之前写的全部消失，再打开是空框。修法与 v3.5.332 的自由写信同源：
// 按 `inbox:<msg.id>` 存进同一张草稿表（键前缀区分，不与信件草稿串档），防抖落盘、再开带出、寄出即清。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

// 只截「收件箱回信卡」这一个函数，避免命到别处的同名字符串
const start = panels.indexOf("function showInboxReply(msg) {");
const end = panels.indexOf("function renderMoments(", start); // v3.5.347：签名改成带参数，别再写死空括号
const body = panels.slice(start, end);

test("收件箱自由回复：草稿键带 inbox: 前缀，与信件草稿分开存", () => {
  assert.ok(start > 0 && end > start, "必须能定位到 showInboxReply 与 renderMoments");
  assert.match(body, /const INBOX_DRAFT_KEY = "inbox:" \+ msg\.id;/, "草稿键必须是 inbox:<msg.id>，不能直接复用信件 letter.id 的键");
});

test("接线层：打字防抖落盘、再打开带出、寄出即清、已回复/已过期顺手清残留", () => {
  assert.match(body, /inboxDraftTimer = setTimeout\(flushInboxDraft, 350\)/, "打字必须防抖 350ms 再落盘");
  assert.match(body, /Saves\.saveLetterDraft\(INBOX_DRAFT_KEY, ta\.value\)/, "落盘必须存当前输入内容");
  assert.match(body, /Saves\.getLetterDraft\(INBOX_DRAFT_KEY\)/, "再次打开必须尝试带出草稿");
  assert.match(body, /已带出上次没写完的回复/, "带出草稿时必须给一句提示");
  /* v3.5.334 起口径变更：**只有已回复才清草稿**。过期不再清 —— 超时卡片要把玩家当时写的内容
     只读还给玩家（见 tests/inbox-timeout-draft.test.mjs）。这里只断言「已回复必清」。 */
  assert.match(body, /if \(isReplied\) \{\s*\n\s*try \{ Saves\.clearLetterDraft\(INBOX_DRAFT_KEY\)/,
    "已回复的消息必须清掉残留草稿");
  assert.doesNotMatch(body, /if \(isReplied \|\| isExpired\)[\s\S]{0,120}clearLetterDraft/,
    "过期不能再清草稿（v3.5.334）");

  const send = body.slice(body.indexOf("send.onclick = () => {"), body.indexOf("send.onclick = () => {") + 1200);
  assert.match(send, /clearTimeout\(inboxDraftTimer\)/, "寄出必须停掉未触发的防抖，否则 350ms 后草稿又被写回来");
  assert.match(send, /Saves\.clearLetterDraft\(INBOX_DRAFT_KEY\)/, "寄出必须清草稿");
  assert.match(send, /Saves\.markInboxReplied\(msg\.id, v\)/, "寄出仍然要标记已回复");
});

test("无 deadline 的消息不能 1 秒后被判过期（倒计时只在 msg.deadline > 0 时启动）", () => {
  assert.match(body, /let timer = null;\s*\n\s*if \(msg\.deadline > 0\) \{/,
    "倒计时必须被 msg.deadline > 0 包住，否则 deadline 缺失时 remaining 立即 <= 0，卡片会被自动关闭并标过期");
  assert.match(body, /layer\.remove = function\(\) \{ if \(timer\) clearInterval\(timer\); origRemove\(\); \}/,
    "卸载包装必须容忍 timer 为空");
});
