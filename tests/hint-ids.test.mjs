// v3.5.325 契约：玩家可见的浮字提示不能直出内部 id
//   1) 全量扫描 flashHint 模板：出现 ${xxx.id} 的必须同时带 title/memoryTitle 兜底，禁止裸 id
//   2) 三处已修点逐项断言（序章线索记忆 / 回声选项记忆 / 收件箱回复触发）
//   3) 收件箱 matchings 的 id 确实是英文内部 id——这就是提示不能念 id 的理由
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");
const engine = read("js/engine.js");
const panels = read("js/ui/panels.js");
const script = read("js/script.js");

// 收集所有 flashHint(`...`) 单行模板（含 ? : 三元的一行写法）
function flashTemplates(src) {
  const out = [];
  const re = /flashHint\(([^\n]*)\)/g;
  let m;
  while ((m = re.exec(src))) out.push({ text: m[1], at: m.index });
  return out;
}

test("flashHint 模板里不得裸出 .id", () => {
  const bad = [];
  for (const src of [engine, panels]) {
    for (const t of flashTemplates(src)) {
      if (!/\$\{[^}]*\.id\}/.test(t.text)) continue;
      // 允许的写法：同一插值里有 title 兜底（a.memory.title || a.memory.id）
      const ok = /\$\{[^}]*\.title\s*\|\|[^}]*\.id\}/.test(t.text)
        || /\$\{[^}]*memoryTitle[^}]*\}/.test(t.text);
      if (!ok) bad.push(t.text.trim().slice(0, 120));
    }
  }
  assert.deepEqual(bad, [], `这些提示把内部 id 直接念给玩家：\n${bad.join("\n")}`);
});

test("序章线索的记忆提示念标题", () => {
  const i = engine.indexOf("function renderClues(");
  assert.ok(i >= 0, "找不到 renderClues");
  const body = engine.slice(i, i + 6000);
  assert.match(body, /flashHint\(`✦ 记忆片段：\$\{clue\.memory\.title \|\| clue\.memory\.id\}`\)/,
    "线索记忆提示仍是裸 id（应 memory.title || memory.id）");
});

test("回声选项的记忆提示念标题", () => {
  const i = engine.indexOf("c.memory && !Saves.isMemoryUnlocked(c.memory.id)");
  assert.ok(i >= 0, "找不到回声选项的记忆解锁点");
  const body = engine.slice(i, i + 600);
  assert.match(body, /flashHint\(`✦ 记忆片段：\$\{c\.memory\.title \|\| c\.memory\.id\}`\)/,
    "回声记忆提示仍是裸 id");
});

test("收件箱「回复触发」不念内部 id，念记忆标题", () => {
  assert.doesNotMatch(panels, /回复触发：\$\{matched\[0\]\.id\}/, "收件箱提示又在念内部 id 了");
  assert.match(panels, /`✦ 回复触发：\$\{matched\[0\]\.memoryTitle \|\| matched\[0\]\.title \|\| "有回应"\}`/,
    "收件箱回复触发提示应 memoryTitle → title → 「有回应」三级兜底");
});

test("收件箱 / 信件 matchings 的 id 混着英文内部 id，故提示不得拿它当文案", () => {
  const ids = [...script.matchAll(/matchings:\s*\[([\s\S]*?)\]/g)]
    .flatMap((blk) => [...blk[1].matchAll(/id:\s*"([^"]+)"/g)].map((x) => x[1]));
  assert.ok(ids.length >= 6, `期望至少 6 条 matchings 项，实得 ${ids.length}`);
  // 同一套 matchings 里既有英文内部 id（brave/calm/write_on…）也有中文（勇敢/留下），
  // 拿 id 当玩家文案就会出现「✦ 回复触发：brave」这种漏内部命名的情况——所以统一改念标题。
  const english = ids.filter((x) => /^[a-z_]+$/.test(x));
  assert.ok(english.length >= 4, `期望至少 4 条英文内部 id，实得 ${english.length}：${english.join(",")}`);
  const chinese = ids.filter((x) => /[\u4e00-\u9fa5]/.test(x));
  assert.ok(chinese.length >= 1, "中文 id 不见了？契约前提需复核");
});
