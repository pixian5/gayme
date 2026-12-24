// v3.5.332 契约：未寄出的信件草稿不能丢
// 起因：自由信写一半回标题或刷新，textarea 直接回到空（实测 40 字全丢）。200 字重写成本很高，
// 而玩家默认「还没寄，应该还在」。现在按 letter.id 存草稿：防抖落盘、进信带出、寄出即清。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

test("存储层：草稿键单一来源、写空即删、截断 200、纳入清空与导出清单", () => {
  assert.match(saves, /const LETTER_DRAFT_KEY = "sakura_letters_letter_drafts_v1";/, "草稿键必须是单一来源常量");
  assert.match(saves, /getLetterDraft\(letterId\) \{/, "必须有 getLetterDraft");
  assert.match(saves, /saveLetterDraft\(letterId, text\) \{/, "必须有 saveLetterDraft");
  assert.match(saves, /clearLetterDraft\(letterId\) \{/, "必须有 clearLetterDraft");
  // 写空 = 删除（否则下次进来会填一堆空白）
  const fn = saves.slice(saves.indexOf("saveLetterDraft(letterId, text) {"), saves.indexOf("clearLetterDraft(letterId) {"));
  assert.match(fn, /if \(!body\.trim\(\)\)/, "空内容必须走删除分支");
  assert.match(fn, /delete all\[letterId\]/, "空内容必须删掉这一条");
  assert.match(fn, /slice\(0, 200\)/, "草稿必须按输入框上限 200 截断");
  // 清空所有数据 / 导出备份必须覆盖到它（GAME_STORAGE_KEYS 是唯一清单）
  assert.match(saves, /HELP_SEEN_KEY, GESTURE_DEMO_KEY, LETTER_DRAFT_KEY\]/, "草稿键必须登记进 GAME_STORAGE_KEYS");
});

test("接线层：防抖落盘、进信带出、寄出即清，且「改回某一版」优先于草稿", () => {
  const body = engine.slice(engine.indexOf('if (letter.type === "free") {'), engine.indexOf("const sendBtn = document.createElement"));
  assert.match(body, /draftTimer = setTimeout\(flushDraft, 350\)/, "打字必须防抖 350ms 再落盘（不要每敲一个字写一次）");
  assert.match(body, /Saves\.saveLetterDraft\(letter\.id, ta\.value\)/, "落盘必须按 letter.id 存当前正文");
  // 优先级：改回某一版（玩家明确点的）> 上次没寄出的草稿
  assert.match(body, /const pendingDraft = takePendingLetterDraft\(letter\.id\);[\s\S]*else \{[\s\S]*Saves\.getLetterDraft\(letter\.id\)/,
    "必须 pendingDraft 优先，没点「改回」时才带出草稿");
  assert.match(body, /已带出上次没寄出的草稿/, "带出草稿时必须给一句提示（否则玩家以为是自己记错了）");

  const send = engine.slice(engine.indexOf('sendBtn.onclick = () => {'), engine.indexOf('sendBtn.onclick = () => {') + 1800);
  assert.match(send, /Saves\.saveLetter\(letter\.id/, "寄出仍然要存信");
  assert.match(send, /clearTimeout\(draftTimer\)/, "寄出必须停掉未触发的防抖，否则 350ms 后草稿又被写回来");
  assert.match(send, /Saves\.clearLetterDraft\(letter\.id\)/, "寄出必须清草稿");
});
