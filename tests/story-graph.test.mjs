import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import { ENTRY_NODES, danglingEdges, reachable, unreachableNodes } from "../tools/story-graph-lib.mjs";

const source = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
const engineSource = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const savesSource = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const panelsSource = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const context = { console, window: {} };
vm.createContext(context);
vm.runInContext(source + "\nthis.__out = { SCRIPT, START_NODE, KEYWORDS, COMPOSE_RECIPES, ENDINGS, hasAllGoodEndings, isTrueEndUnlocked };", context);
const { SCRIPT, START_NODE, KEYWORDS, COMPOSE_RECIPES, ENDINGS, isTrueEndUnlocked } = context.__out;
const ids = new Set(Object.keys(SCRIPT));

function collectRefs(value, refs, from) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(item => collectRefs(item, refs, from));
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (typeof child === "string" && ids.has(child)) refs.push([from, child]);
    collectRefs(child, refs, from);
  }
}

const refs = [];
for (const [id, node] of Object.entries(SCRIPT)) collectRefs(node, refs, id);

function collectNextRefs(value, refs, from) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(item => collectNextRefs(item, refs, from));
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "next" && typeof child === "string" && ids.has(child)) refs.push([from, child]);
    collectNextRefs(child, refs, from);
  }
}

test("剧情引用全部指向已定义节点", () => {
  const missing = refs.filter(([, target]) => !SCRIPT[target]);
  assert.deepEqual(missing, []);
});

test("主线和真结局入口可达", () => {
  const roots = [START_NODE, "true_end_entry"];
  const reachable = new Set(roots);
  const queue = roots.slice();
  while (queue.length) {
    const current = queue.shift();
    for (const [from, target] of refs) {
      if (from === current && SCRIPT[target] && !reachable.has(target)) {
        reachable.add(target);
        queue.push(target);
      }
    }
  }
  for (const id of [
    "d1_night_stars", "d6_kite", "d7_firefly", "d8_compass",
    "d9_metronome", "d10_eclipse", "d11_kaleido", "d12_sundial",
    "d13_mosaic", "d14_stele", "d15_chess", "d5_loop_arrival",
    "common_day3_afternoon",
    "common_day5_afternoon"
  ]) assert.equal(reachable.has(id), true, `${id} 不可达`);
});

test("时间回溯有明确的叙事承接", () => {
  assert.equal(SCRIPT.d5_piano.next, "d5_rewind");
  assert.equal(SCRIPT.d5_rewind.timeLoop, true);
  assert.match(SCRIPT.d5_rewind.text, /第 5 日.*第 4 日/);
  assert.equal(SCRIPT.d15_flag.next, "d15_rewind");
  assert.equal(SCRIPT.d15_rewind.timeLoop, true);
  assert.match(SCRIPT.d15_rewind.text, /第 15 日.*第 5 日/);
  assert.equal(SCRIPT.d15_rewind.next, "d5_loop_arrival");
  assert.equal(SCRIPT.d5_loop_choice.choice.options.length, 3);
  assert.deepEqual(
    [...SCRIPT.d5_loop_choice.choice.options].map(option => option.next),
    ["d5_loop_letter", "d5_mimic", "d5_loop_signature"]
  );
  assert.equal(SCRIPT.d5_loop_letter.next, "d5_mimic");
  assert.equal(SCRIPT.d5_loop_signature.next, "d5_mimic");
  assert.match(SCRIPT.d5_loop_arrival.text, /匿名信/);
});

test("星座解读都会经过父母冲突收束", () => {
  const constellation = SCRIPT.d1_night_stars.constellation;
  assert.equal(SCRIPT.d1_night_stars.next, "d1_night_home");
  assert.equal(SCRIPT.d1_night_home.next, "common_day2_morning");
  for (const branch of constellation.constellations) {
    assert.equal(branch.next, "d1_night_home", `${branch.tag} 绕过了父母冲突收束`);
  }
  assert.equal(constellation.fallback.next, "d1_night_home");
});

test("全部结局节点都可达（v3.4.14 契约：ENDINGS 全量 BFS）", () => {
  // 真结局/后日谈入口是运行时门控（标题按钮，通关解锁），无数据边——按既有测试惯例特设为 BFS 根
  const roots = [START_NODE, "true_end_entry", "afterword_entry"];
  const reachable = new Set(roots);
  const queue = roots.slice();
  while (queue.length) {
    const current = queue.shift();
    for (const [from, target] of refs) {
      if (from === current && SCRIPT[target] && !reachable.has(target)) {
        reachable.add(target);
        queue.push(target);
      }
    }
  }
  // 图鉴 id 是结局对象 id（如 shiyu_good），非节点 id（sy_ending_good）——经可达节点的 ending.id 比对
  const reachableEndingIds = new Set(
    [...reachable].map((id) => SCRIPT[id]).filter((n) => n && n.ending).map((n) => n.ending.id)
  );
  const unreachable = ENDINGS.filter((e) => !reachableEndingIds.has(e.id)).map((e) => e.id);
  // ENDINGS 来自 vm 跨 realm，filter 结果原型不同——spread 归一化到主 realm 再比较
  assert.deepEqual([...unreachable], [], `以下结局从入口不可达（引用完整≠可达）：${unreachable.join("、")}`);
});

test("真结局后日谈和明信片分支可达", () => {
  const roots = ["afterword_entry"];
  const reachable = new Set(roots);
  const queue = roots.slice();
  while (queue.length) {
    const current = queue.shift();
    for (const [from, target] of refs) {
      if (from === current && SCRIPT[target] && !reachable.has(target)) {
        reachable.add(target);
        queue.push(target);
      }
    }
  }
  for (const id of [
    "afterword_three", "afterword_postcard", "afterword_stamp", "afterword_4",
    "afterword_signature", "afterword_signature_meet", "afterword_signature_care",
    "afterword_signature_blank", "afterword_reply_arrival", "afterword_reply",
    "afterword_reply_meet", "afterword_reply_release", "afterword_reply_write",
    "afterword_reply_default", "afterword_timeline", "afterword_autumn",
    "afterword_mailbox", "afterword_mailbox_reply", "afterword_mailbox_stay",
    "afterword_mailbox_step", "afterword_mailbox_listen", "afterword_mailbox_default",
    "afterword_mailbox_rules", "afterword_mailbox_rule_sign",
    "afterword_mailbox_rule_ask", "afterword_mailbox_rule_space", "afterword_mailbox_triage", "afterword_wall", "afterword_wall_reflection",
    "afterword_proofread", "afterword_proofread_clean", "afterword_proofread_recheck", "afterword_ending"
  ]) {
    assert.equal(reachable.has(id), true, `${id} 不可达`);
  }
  assert.equal(SCRIPT.afterword_postcard.postcard.max, 2);
  assert.equal(SCRIPT.afterword_postcard.postcard.interpretations.length, 4);
  assert.match(SCRIPT.afterword_postcard.text, /两枚印记/);
  for (const branch of SCRIPT.afterword_postcard.postcard.interpretations) {
    assert.equal(branch.stamps.length, 2);
    assert.equal(branch.next, "afterword_stamp");
  }
  assert.equal(SCRIPT.afterword_postcard.postcard.fallback.next, "afterword_stamp");
  assert.equal(SCRIPT.afterword_4.speaker, "沈屿");
  assert.equal(SCRIPT.afterword_4.next, "afterword_signature");
  assert.equal(SCRIPT.afterword_signature.choice.options.length, 3);
  assert.equal(SCRIPT.afterword_signature_meet.next, "afterword_reply_arrival");
  assert.equal(SCRIPT.afterword_reply.letter.type, "free");
  assert.equal(SCRIPT.afterword_reply.letter.matchings.length, 3);
  assert.equal(SCRIPT.afterword_reply.letter.defaultReply.next, "afterword_reply_default");
  assert.match(SCRIPT.afterword_reply_arrival.text, /新城市打开了一扇窗/);
  for (const id of ["afterword_reply_meet", "afterword_reply_release", "afterword_reply_write", "afterword_reply_default"]) {
    assert.equal(SCRIPT[id].next, "afterword_timeline");
  }
  assert.deepEqual([...SCRIPT.afterword_timeline.timeline.correctOrder], [
    "festival_letter", "school_cleanup", "postcard_reply", "today_reply"
  ]);
  assert.equal(SCRIPT.afterword_timeline.timeline.events.length, 4);
  assert.match(SCRIPT.afterword_timeline.text, /没有倒流/);
  assert.equal(SCRIPT.afterword_timeline.next, "afterword_autumn");
  assert.match(SCRIPT.afterword_autumn.text, /半年后/);
  assert.match(SCRIPT.afterword_autumn.text, /署名和日期/);
  assert.equal(SCRIPT.afterword_mailbox_reply.letter.type, "free");
  assert.equal(SCRIPT.afterword_mailbox_reply.letter.matchings.length, 3);
  assert.equal(SCRIPT.afterword_mailbox_reply.letter.defaultReply.next, "afterword_mailbox_default");
  for (const id of ["afterword_mailbox_stay", "afterword_mailbox_step", "afterword_mailbox_listen", "afterword_mailbox_default"]) {
    assert.equal(SCRIPT[id].next, "afterword_mailbox_rules");
  }
  assert.equal(SCRIPT.afterword_mailbox_rules.choice.options.length, 3);
  for (const id of ["afterword_mailbox_rule_sign", "afterword_mailbox_rule_ask", "afterword_mailbox_rule_space"]) {
    assert.equal(SCRIPT[id].next, "afterword_mailbox_triage");
  }
  assert.match(SCRIPT.afterword_mailbox_rule_sign.text, /匿名信不一样/);
  assert.equal(SCRIPT.afterword_mailbox_triage.triage.notes.length, 3);
  assert.equal(SCRIPT.afterword_mailbox_triage.triage.replies.length, 3);
  assert.equal(JSON.stringify(SCRIPT.afterword_mailbox_triage.triage.correctMapping), JSON.stringify({
    room: "space", step: "step", listen: "listen"
  }));
  assert.equal(SCRIPT.afterword_mailbox_triage.next, "afterword_wall");
  assert.equal(SCRIPT.afterword_wall.wall.notes.length, 4);
  assert.equal(SCRIPT.afterword_wall.wall.bins.length, 3);
  assert.deepEqual(
    Object.fromEntries(SCRIPT.afterword_wall.wall.notes.map(note => [note.id, note.target])),
    { poster: "public", private: "private", unfinished: "hold", friend: "hold" }
  );
  assert.equal(SCRIPT.afterword_wall.wall.success.next, "afterword_wall_reflection");
  assert.equal(SCRIPT.afterword_wall.wall.retry.next, "afterword_wall_reflection");
  assert.equal(SCRIPT.afterword_wall_reflection.next, "afterword_proofread");
  assert.equal(SCRIPT.afterword_proofread.proofread.cards.length, 6);
  assert.equal(SCRIPT.afterword_proofread.proofread.bins.length, 3);
  assert.deepEqual(
    Object.fromEntries(SCRIPT.afterword_proofread.proofread.cards.map(card => [card.id, card.target])),
    {
      senior_school: "fact",
      senior_return: "inference",
      senior_leave: "fact",
      anonymous_watch: "inference",
      sunian_gallery: "private",
      mailbox_answer: "inference"
    }
  );
  assert.equal(SCRIPT.afterword_proofread.proofread.success.next, "afterword_proofread_clean");
  assert.equal(SCRIPT.afterword_proofread.proofread.retry.next, "afterword_proofread_recheck");
  assert.equal(SCRIPT.afterword_proofread_clean.next, "afterword_ending");
  assert.equal(SCRIPT.afterword_proofread_recheck.next, "afterword_ending");
  assert.match(SCRIPT.afterword_proofread.text, /事实.*猜测/);
});

test("后日谈入口只由真结局解锁", () => {
  assert.match(engineSource, /function updateAfterwordAccess\(\)[\s\S]*?const unlocked = isTrueEndUnlocked\(\);/);
});

test("旧版第 5 日存档仍能恢复到路线选择", () => {
  assert.match(engineSource, /const SAVE_NODE_ALIASES = Object\.freeze\(\{[\s\S]*d5_check_xiazhi: "d5_route_check"/);
  assert.match(engineSource, /d5_check_sunian: "d5_route_check"/);
  assert.match(engineSource, /d5_default_choice: "d5_route_check"/);
  assert.match(engineSource, /function normalizeSaveNodeId\(nodeId\) \{[\s\S]*return SAVE_NODE_ALIASES\[nodeId\] \|\| nodeId;/);
  assert.match(engineSource, /const nodeId = normalizeSaveNodeId\(data\?\.nodeId\);[\s\S]*if \(!data \|\| !SCRIPT\[nodeId\]\)/);
  assert.match(engineSource, /state\.currentNode = nodeId;[\s\S]*gotoNode\(nodeId, \{ restoring: true \}\)/);
});

test("所有关键词和合成原料都有剧情解锁点", () => {
  const unlockedByStory = new Set();
  for (const node of Object.values(SCRIPT)) {
    const keywords = Array.isArray(node.keyword) ? node.keyword : [node.keyword];
    keywords.filter(Boolean).forEach(keyword => unlockedByStory.add(keyword));
  }
  for (const keyword of Object.keys(KEYWORDS)) {
    assert.equal(unlockedByStory.has(keyword), true, `${keyword} 没有剧情解锁点`);
  }
  const recipeResults = new Set(COMPOSE_RECIPES.map(recipe => recipe.result));
  const baseInputs = new Set(
    COMPOSE_RECIPES.flatMap(recipe => [recipe.a, recipe.b]).filter(keyword => !recipeResults.has(keyword))
  );
  for (const keyword of baseInputs) {
    assert.equal(unlockedByStory.has(keyword), true, `合成原料 ${keyword} 不可达`);
  }
  assert.match(engineSource, /Array\.isArray\(node\.keyword\)/);
});

test("真结局状态只由真正的破环结局授予", () => {
  assert.equal(SCRIPT.true_ending.ending.id, "true_unbroken");
  assert.equal(SCRIPT.true_break_ending.ending.id, "true_end");
  assert.equal(ENDINGS.some(ending => ending.id === "true_unbroken"), true);
  assert.match(source, /function isTrueEndUnlocked\(\)[\s\S]*?Saves\.isEndingUnlocked\("true_end"\)/);
  assert.match(engineSource, /function startAfterword\(\)[\s\S]*?if \(!isTrueEndUnlocked\(\)/);
  const unlocked = new Set(["shiyu_good", "xiazhi_good", "sunian_good"]);
  context.Saves = { isEndingUnlocked: id => unlocked.has(id) };
  assert.equal(isTrueEndUnlocked(), false);
  unlocked.add("true_end");
  assert.equal(isTrueEndUnlocked(), true);
});

test("无时间回溯标记的剧情边不会倒退", () => {
  const order = { morning: 0, noon: 1, afternoon: 2, evening: 3, night: 4 };
  const edges = [];
  for (const [id, node] of Object.entries(SCRIPT)) collectNextRefs(node, edges, id);
  const reverse = [];
  for (const [from, to] of edges) {
    const sourceNode = SCRIPT[from];
    const targetNode = SCRIPT[to];
    if (!sourceNode.day || !targetNode.day || sourceNode.timeLoop) continue;
    const sourceTime = sourceNode.day * 5 + order[sourceNode.time];
    const targetTime = targetNode.day * 5 + order[targetNode.time];
    if (sourceTime > targetTime) reverse.push(`${from} -> ${to}`);
  }
  assert.deepEqual(reverse, []);
});

test("剧情时间跨度和关键文本相互一致", () => {
  assert.equal(SCRIPT.d4_timecapsule.timecapsule.deliverAt, "d5_foggy");
  assert.match(SCRIPT.d4_timecapsule.text, /明早醒来/);
  assert.deepEqual(
    [SCRIPT.sy_13_good.day, SCRIPT.xz_12_good.day, SCRIPT.sn_12_good.day],
    [35, 35, 35]
  );
  // 口径：市赛第 21 日 → 全国赛第 35 日 = 十四天，「一个月」是把 15 天的约定读错了（v3.5.98 修）
  assert.match(SCRIPT.xz_12_normal.text, /两个星期后/);
  assert.match(SCRIPT.xz_12_good.text, /两个星期后/);
  assert.match(SCRIPT.sy_13_good.text, /一个星期后/);
  assert.match(SCRIPT.sn_13_good.text, /新作.*不是同一张/);
  assert.match(SCRIPT.afterword_postcard.text, /新城市的收件地址/);
  assert.match(SCRIPT.afterword_autumn.text, /明确选择匿名/);
  assert.match(SCRIPT.d1_night_home.text, /重新说上了话/);
  assert.equal(SCRIPT.d5_route_check.choice.options.length, 3);
  assert.equal(SCRIPT.d5_route_check.if, undefined);
});

test("day2 学姐线入口门槛：真结局一次或普通结局两次即可进入", () => {
  // 背景：day2 的「★ 旧校舍后面（？）★」原门槛为 playCount >= 1，而 playCount 只在真结局 +1，
  // 连续走普通结局的玩家 loopCount 一直涨、playCount 永远是 0 —— 这条线对其永久锁死。
  // v3.4.25 起放宽为 playCount >= 1 || loopCount >= 2，本契约锁死这四种组合的预期。
  const entry = SCRIPT.day2_choice.choice.options.find((opt) => opt.next === "d2_senior_easter");
  assert.ok(entry, "day2_choice 缺少学姐线入口");
  assert.equal(typeof entry.requires, "function", "学姐线入口必须带 requires 门槛");

  const probe = (playCount, loopCount) => {
    context.window.__game = { state: { playCount, loopCount } };
    return !!entry.requires();
  };
  try {
    assert.equal(probe(0, 0), false, "首周目不应出现入口");
    assert.equal(probe(0, 1), false, "仅一次普通结局仍不应出现入口（保留多周目奖励意味）");
    assert.equal(probe(1, 0), true, "真结局一次应出现入口");
    assert.equal(probe(0, 2), true, "两次普通结局应出现入口（普通结局玩家不再永久锁死）");
  } finally {
    delete context.window.__game;
  }
});

test("学姐线入口、结局与回信分支元数据正确", () => {
  const loopChoice = SCRIPT.d5_route_check.choice.loopChoice;
  assert.equal(loopChoice.length, 1);
  // v3.5.368 口径更新（不是放宽）：原来 `minLoop: 1` + `requires_ending: "true_unbroken"` 会让
  // 「照 true_5 提示去合成樱花信、一轮直接打通真结局」的玩家永远拿不到学姐线 —— true_unbroken
  // 从未解锁，真结局又把 loopCount 清零，两个条件同时不满足。改成 minLoop 0 + requires_ending_any，
  // 认「进过真结局路径」即解锁（true_unbroken 或 true_end 任一）。实测八组建模见
  // qa-results/tmp-senior-fix-verify2.mjs 与 tests/senior-route-unlock.test.mjs。
  assert.equal(loopChoice[0].minLoop, 0);
  assert.equal(loopChoice[0].requires_ending_any.join(","), "true_unbroken,true_end");
  assert.equal(loopChoice[0].next, "route_senior_1");
  assert.match(engineSource, /opt\.requires_ending && !Saves\.isEndingUnlocked\(opt\.requires_ending\)/);
  assert.match(engineSource, /opt\.requires_ending_any\s*\n?\s*&& !opt\.requires_ending_any\.some\(/);

  assert.equal(SCRIPT.senior_ending.ending.id, "senior_shadow");
  assert.equal(SCRIPT.senior_ending.ending.type, "SIDE ENDING");
  assert.equal(ENDINGS.filter(ending => ending.id === "senior_shadow").length, 1);
  assert.equal(ENDINGS.length, 13);

  const letter = SCRIPT.senior_12.letter;
  assert.equal(letter.type, "free");
  assert.equal(letter.matchings.length, 3);
  const replies = [...letter.matchings, letter.defaultReply];
  for (const reply of replies) {
    let id = reply.next;
    let guard = 0;
    while (id && !SCRIPT[id]?.ending && guard++ < 10) id = SCRIPT[id].next;
    assert.equal(SCRIPT[id]?.ending?.id, "senior_shadow", `${reply.id || "默认"} 未接回学姐结局`);
  }
});

test("学姐线全部节点可达且不改真结局判定", () => {
  const roots = ["route_senior_1"];
  const reachable = new Set(roots);
  const queue = roots.slice();
  while (queue.length) {
    const current = queue.shift();
    for (const [from, target] of refs) {
      if (from === current && SCRIPT[target] && !reachable.has(target)) {
        reachable.add(target);
        queue.push(target);
      }
    }
  }
  const routeIds = Object.keys(SCRIPT).filter(id => id === "route_senior_1" || id.startsWith("senior_"));
  assert.equal(routeIds.length, 24);
  assert.deepEqual(routeIds.filter(id => !reachable.has(id)), []);
  assert.match(source, /function isTrueEndUnlocked\(\)[\s\S]*?Saves\.isEndingUnlocked\("true_end"\)/);
  assert.doesNotMatch(source, /function isTrueEndUnlocked\(\)[\s\S]*?senior_shadow/);
});

test("真结局隐藏选项只由「合成樱花信」解锁，不再依赖循环次数（v3.5.111）", () => {
  const extra = SCRIPT.true_choice.choice.loopChoice[0];
  assert.equal(extra.minLoop, 0, "隐藏项不应再要求 loopCount≥1");
  assert.equal(extra.requires_compose, "樱花信", "解锁条件只能是合成樱花信");
  assert.equal(extra.next, "true_break_loop");
  // 引擎必须用 ?? 而不是 ||：|| 会把 minLoop: 0 当成 1，写 0 等于没写
  assert.equal((engineSource.match(/\(extra\.minLoop \?\? 1\)/g) || []).length, 2, "showChoices 与 showLetter 都要改用 ??");
  // 真结局会把 loopCount 清零：若隐藏项仍要求 loopCount≥1，通关后再进真结局永远看不到它
  assert.match(engineSource, /ending\.id === "true_end"[\s\S]{0,220}Saves\.setFlag\("loopCount", 0\)/);
  // 合成成功后面板要广播，引擎关闭浮层时重绘选项（否则现场合成也看不到刚解锁的项）
  const panelsSource = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  assert.match(panelsSource, /dispatchEvent\(new CustomEvent\("gayme:compose"/);
  assert.match(engineSource, /refreshChoicesAfterCompose\(\);/);
  // 真结局入口只校验三线 GOOD：不合成即走「未 破 环」，那是设计好的 LOOP 结局，不是漏判
  assert.equal(SCRIPT.true_ending.ending.id, "true_unbroken");
  assert.equal(SCRIPT.true_break_ending.ending.id, "true_end");
});

test("自由回信按命中关键词个数分支，四条回信都接回 true_end（v3.5.112）", () => {
  // 旧逻辑取「第一个命中的分支」：写「我想写下那年春天」会先撞上「写下」被判成勇敢
  // v3.5.113：排序与否定词护栏收进 Saves.rankReplies，letter 与收件箱共用
  assert.match(savesSource, /rankReplies\(matchings, text\)/);
  assert.match(savesSource, /\.sort\(\(a, b\) => b\.hits - a\.hits \|\| a\.order - b\.order\)/);
  assert.match(savesSource, /\.filter\(\(k\) => hit\(k, spans\)\)\.length/);
  assert.match(engineSource, /Saves\.rankReplies\(letter\.matchings, content\)/);
  assert.match(panelsSource, /Saves\.rankReplies\(msg\.matchings, v\)/);
  assert.doesNotMatch(engineSource, /\(letter\.matchings \|\| \[\]\)/);
  assert.doesNotMatch(panelsSource, /\(msg\.matchings \|\| \[\]\)\.filter/);

  const letter = SCRIPT.true_break_4.letter;
  assert.equal(letter.type, "free");
  assert.equal(letter.matchings.length, 3);
  assert.equal(letter.defaultReply.next, "true_break_5d");

  // 回信开头不能假定玩家具体写了哪个字（可能由「勇气」「走」「樱花」等词命中）
  assert.doesNotMatch(SCRIPT.true_break_5a.text, /第一个字/);
  assert.doesNotMatch(SCRIPT.true_break_5c.text, /你说你想念/);

  for (const reply of [...letter.matchings, letter.defaultReply]) {
    let id = reply.next;
    let guard = 0;
    while (id && !SCRIPT[id]?.ending && guard++ < 10) id = SCRIPT[id].next;
    assert.equal(SCRIPT[id]?.ending?.id, "true_end", `${reply.id || "默认"} 未接回 true_end`);
  }
});

test("收件箱自由回复与信件共用命中数排序，否定词不误判（v3.5.113）", () => {
  // 收件箱三封自由回复此前仍是「第一个命中谁就赢」，同一句话在信件与收件箱里会判成不同分支
  const kw = (cfg, id) => (cfg.matchings.find((m) => m.id === id)?.keywords) || [];
  const d2 = SCRIPT.d2_noon.inbox;
  const sy5 = SCRIPT.sy_5.inbox;
  const xz6 = SCRIPT.xz_6.inbox;

  // 「别急着走，等一等」：勇敢只中「走」1 个，calm 中「别急」「等」2 个
  assert.ok(kw(d2, "calm").includes("别走"));
  // 「写不下去了，先歇歇」：write_on 不能再靠「下去」凑命中；休息支要能接住「写不下去」「睡一觉」
  assert.ok(!kw(sy5, "write_on").includes("下去"));
  for (const k of ["写不下去", "写不动", "睡一觉"]) assert.ok(kw(sy5, "take_break").includes(k), `休息支缺少「${k}」`);
  // 「不能跑了，先治伤」：否定词护栏跳过「能」「跑」，休息支用完整短语接住
  for (const k of ["不能跑", "没戏"]) assert.ok(kw(xz6, "rest_first").includes(k), `歇养支缺少「${k}」`);
  // 「我会继续写下去」：写下去要能与「继续」打平后胜出
  assert.ok(kw(SCRIPT.afterword_reply.letter, "reply_write").includes("写下去"));
  // 「你可以先试试」：stay 不能再靠泛词「可以」抢走 step 的「试试」
  assert.ok(!kw(SCRIPT.afterword_mailbox_reply.letter, "mailbox_stay").includes("可以"));
  assert.ok(kw(SCRIPT.afterword_mailbox_reply.letter, "mailbox_stay").includes("慢慢"));

  // 否定词护栏本身：关键词自身以否定词开头（不用 / 别停 / 没关系 / 不走）仍按原语义计数
  assert.match(savesSource, /const negators = \["不", "没", "别", "未", "勿", "莫"\]/);
  assert.match(savesSource, /if \(negators\.includes\(keyword\[0\]\)\) return content\.includes\(keyword\)/);
});

test("自由回信双重否定与屏蔽词 avoid（v3.5.117）", () => {
  // ① 屏蔽词：关键词落在 avoid 短语内部（「走廊」里的「走」）不算命中，但不排除整个分支
  const withAvoid = [
    [SCRIPT.d2_noon.inbox, "brave"],
    [SCRIPT.true_break_4.letter, "勇敢"],
    [SCRIPT.senior_12.letter, "自由"],
    [SCRIPT.afterword_reply.letter, "reply_release"],
  ];
  for (const [cfg, id] of withAvoid) {
    const m = cfg.matchings.find((x) => x.id === id);
    assert.equal((m.avoid || []).join(","), "走廊", `${id} 应对「走廊」屏蔽单字「走」`);
    assert.ok(m.keywords.includes("走"), `${id} 仍应保留「走」关键词，否则屏蔽无意义`);
  }
  assert.match(savesSource, /const spans = avoidSpans\(m\.avoid\)/);
  assert.match(savesSource, /spans\.some\(\(\[start, end\]\) => at < end && start < at \+ keyword\.length\)/);
  // 只跳过被屏蔽的那一次出现，continue 继续找后面的真命中
  assert.match(savesSource, /from = at \+ 1;\s*\n\s*continue;/);

  // ② 双重否定：v3.5.118 起改用「同一子句否定词个数奇偶」判定，替代旧的 doubleNeg 写法
  assert.match(savesSource, /if \(negCountAt\(at\) % 2 === 0\) return true/);
  assert.match(savesSource, /const NEG_WINDOW = 8/);
});

test("否定词作用域扩到整个子句（v3.5.118）", () => {
  // 边界表：docs/20261212-0059-否定词作用域边界表-v3.5.118-Doubao.md
  // ① 截断：标点/空白止步，转折并列词与体标记（了/过）之前不算同一作用域
  assert.ok(savesSource.includes("const clauseCut = /["), "否定作用域要按标点截断");
  assert.ok(savesSource.includes("【】…\\s]/;"), "标点集合要含省略号与空白");
  assert.match(savesSource, /const turns = \["但是", "可是", "不过", "而是", "但", "却", "也", "又", "了", "过"\]/);
  // ② 奇偶判定让「不是不想走」「我没说不想留下」「不得不走」都按肯定算
  assert.match(savesSource, /const negCountAt = \(at\) => \{/);
  assert.match(savesSource, /for \(let pos = at - 1; pos >= end; pos--\)/);
  // ③ 固定搭配里的「不」不算否定：不管走多远 / 不仅… / 不但…
  assert.match(savesSource, /const nonNegAfter = \["管", "论", "仅", "同", "少", "断", "停", "如", "外", "觉"\]/);
  assert.match(savesSource, /nonNegAfter\.includes\(content\[pos \+ 1\]\)/);
  // ④ 「并非 / 绝非」不含否定字，单独计一次
  assert.match(savesSource, /ch === "非" && \(content\[pos - 1\] === "并" \|\| content\[pos - 1\] === "绝"\)/);
  // ⑤ 后缀否定：走不了 / 走不动 / 走不开，只跳过这一次出现
  assert.match(savesSource, /const suffixNeg = \/不\[了动开下起完住\]\//);
  assert.match(savesSource, /if \(suffixNeg\.test\(content\.slice\(at \+ keyword\.length, at \+ keyword\.length \+ 2\)\)\)/);
  // ⑥ 否定护栏认得「不想走」之后，挽留句要有正面落点
  const stay = SCRIPT.senior_12.letter.matchings.find((m) => m.id === "留下");
  for (const k of ["别走", "不要走"]) assert.ok(stay.keywords.includes(k), `留下支缺少「${k}」`);
});

test("夏织 BAD 结局链补回医院两访（v3.5.119）", () => {
  // 背景：第 28 日消息之后原本直接进结局，「两次去医院」那一段没人看得到，
  // 结局最后一句「把那双钉鞋放到最上层」因此没有前身。
  assert.equal(SCRIPT.xz_13_bad.next, "xz_13_bad_b", "消息之后要先经过医院两访，再进结局");
  assert.equal(SCRIPT.xz_13_bad_b.next, "xz_ending_bad", "医院段之后要接回结局");
  assert.equal(SCRIPT.xz_13_bad_b.day, 31, "两访要落在消息当天之后，不能同日");
  assert.equal(SCRIPT.xz_ending_bad.day, 31, "结局不能早于医院段");
  const bridge = SCRIPT.xz_13_bad_b.text;
  assert.ok(bridge.includes("转院"), "父亲签字转院是 BAD 的转折，不能丢");
  assert.ok(bridge.includes("旧钉鞋"), "医院段要交代旧钉鞋，结尾「那双钉鞋」才有着落");
  assert.match(SCRIPT.xz_ending_bad.text, /那双钉鞋/);
  // 第 5 日正文里没有肌贴，市赛不能回指一个玩家没见过的场景
  assert.ok(!SCRIPT.xz4_1.text.includes("第 5 日那天"), "赛前不能回指第 5 日没出现过的肌贴");
});

test("剧情图没有孤儿：所有节点可达（v3.5.126）", () => {
  // 口径：任意层级里字符串值等于节点 id 即算边（覆盖 next/then/else、选项、信件、
  // scoreJump/moodJump、thresholds/interpretations/recipes 结果表）。
  // 这条测试的来历：此前审计器漏边，两次把可达节点误报成孤儿（common 第 3–5 日、
  // 13 个玩法结果态节点）；而真正的断链（夏织 BAD 链接被跳过）反倒没被发现。
  // v3.5.126：夏织第 5 日两拍旧草稿不再单独挂节点。磨穿的钉鞋与「光脚跑」并进 xz_6（
  // 它给 BAD 结局「那双钉鞋」做前身）；肌贴、11.8 的来历与照片、旧钉鞋问答删掉——肌贴
  // 在第 6 日 xz2_3b／市赛 xz4_1 已出现，11.8 来历在 xz_9_pre 已讲过，不重复。8 个孤儿全删，
  // KNOWN_ORPHANS 清空。夏织线保持 7,986 字（8,000 软上限内），删节点不影响可达字数。
  const seen = reachable(SCRIPT, ENTRY_NODES);
  assert.ok(seen.has("prologue_1") && seen.has("route_shiyu_1") && seen.has("route_xiazhi_1") && seen.has("route_sunian_1"),
    "三个线入口都必须可达，否则说明审计器又漏了边");
  const orphans = unreachableNodes(SCRIPT);
  assert.deepEqual(orphans, [],
    `出现不可达节点：${orphans.join(", ")}；新断链先接线，确需保留请加回 KNOWN_ORPHANS 并写进 HANDOFF`);
  // 并入主链的细节不能丢：磨穿的钉鞋是 BAD 结局最后那双鞋的前身。
  assert.ok(SCRIPT.xz_6.text.includes("钉鞋前端磨穿"), "xz_6 要交代磨穿的钉鞋，BAD 结局「那双钉鞋」才有前身");
  assert.ok(SCRIPT.xz_6.text.includes("光脚跑"), "「它要是先退役，我就得光脚跑」这句要留在主链");
  // 旧孤儿节点不能重新出现（改名重加会把可达字数顶过 8,000）
  for (const id of ["xz_4b", "xz_4c", "xz_4d", "xz_4e", "xz_6b", "xz_6c", "xz_6d", "xz_6e"]) {
    assert.equal(SCRIPT[id], undefined, `${id} 是 v3.5.126 删除的旧草稿，不要再加回来`);
  }
});

test("条件门分支键写在 if 内、目标存在、引擎按 if 读取（v3.5.121）", () => {
  // 来历：v3.5.78 引入条件门起，剧本把 then/else 写在 node.if 里，引擎却只读 node.else，
  // 于是 21 个条件门的 else 支全部静默失效——玩家走到另一条分支就卡在门节点上（空对话、点不动、不报错）。
  // 静态可达性审计两条边都在、看不出问题；夏织线 e2e 第一次点 GOOD 结局才暴露。
  const gates = Object.entries(SCRIPT).filter(([, node]) => node.if);
  assert.equal(gates.length, 22, "条件门数量变了：请同步更新本条、tests/browser/conditional.e2e.mjs 与 HANDOFF");
  for (const [id, node] of gates) {
    const cond = node.if;
    const thenTarget = cond.then !== undefined ? cond.then : node.then;
    const elseTarget = cond.else !== undefined ? cond.else : node.else;
    assert.ok(ids.has(thenTarget), `${id}.then 指向不存在的节点：${thenTarget}`);
    assert.ok(ids.has(elseTarget), `${id}.else 指向不存在的节点：${elseTarget}`);
    assert.ok(!node.text, `${id} 是纯判定节点，不该带正文（否则玩家会看到空白对话框）`);
  }
  // 引擎源码守卫：必须从 if 内部读分支，并保留节点级回退与缺 else 的告警
  assert.match(engineSource, /cond\.then !== undefined \? cond\.then : node\.then/);
  assert.match(engineSource, /cond\.else !== undefined \? cond\.else : node\.else/);
  assert.match(engineSource, /条件节点缺少 else 分支/);
});

test("所有 next/then/else 必须指向存在的节点（v3.5.130 契约）", () => {
  // 来历：edgesOf 只把「目标存在的字符串」算边，因此拼错的 next 会被静默丢掉——
  // 节点本身仍可达，审计照样 0 孤儿，运行时却在该节点末尾推不动。
  // 先造一份带断链的小剧本，确认探测器会红；再扫真实 SCRIPT。
  const probe = {
    a: { next: "b" },
    b: { next: "missing" },
    c: { choice: { options: [{ next: "a" }, { next: "nope" }] } },
    d: { moodJump: { 激动: "a", 平静: "missing2" }, scoreJump: { good: "b", bad: "missing3" } },
  };
  const fake = danglingEdges(probe);
  assert.deepEqual(fake.problems.sort(),
    ["b.next → missing", "c.choice.options.1.next → nope", "d.moodJump.平静 → missing2", "d.scoreJump.bad → missing3"].sort(),
    "断链探测器没有抓全合成样本里的四条（含 moodJump / scoreJump）");
  const real = danglingEdges(SCRIPT);
  assert.ok(real.edges > 900, `只扫到 ${real.edges} 条边，抽取口径可能失效`);
  assert.deepEqual(real.problems, [], `存在指向不存在节点的 next/then/else：${real.problems.slice(0, 8).join(" | ")}`);
});


test("苏念第 3 章要回应她交没交省展（v3.5.136 契约）", () => {
  // 来历：sn_track 直到第 4 章 sn4_open_0 才被读取；选「先别交」的玩家，第 8 日天台
  // 仍听到同一段「复审要交原件」，像她从没做过那个选择。在 sn3_open_0 与 sn3_open_0b
  // 之间加一个纯判定门，按交件状态给一句物证；两个分支都回到原来的反应。
  assert.equal(SCRIPT.sn3_open_0.next, "sn3_open_0_track");
  const gate = SCRIPT.sn3_open_0_track;
  assert.ok(gate && !gate.text, "sn3_open_0_track 应是纯判定节点，不带正文");
  assert.equal(gate.if?.var, "sn_track");
  assert.equal(gate.if?.then, "sn3_open_0_expo");
  assert.equal(gate.if?.else, "sn3_open_0_web");
  assert.match(SCRIPT.sn3_open_0_expo.text, /回执/);
  assert.match(SCRIPT.sn3_open_0_web.text, /报名表/);
  assert.equal(SCRIPT.sn3_open_0_expo.next, "sn3_open_0b");
  assert.equal(SCRIPT.sn3_open_0_web.next, "sn3_open_0b");
});


test("苏念第 11 日先说清画是松手后卷的、还是按住后没再开（v3.5.137 契约）", () => {
  // 来历：sn4_2 原写「画筒立在墙角，里面是那张紫——不管前面怎么走，她今天都把它带来了」，
  // 两句把 sn_loose 的松手/按住两支抹平：松手支画一直在画架上，不可能凭空进筒；按住支
  // 从第 8 日封筒后也没再打开。改成同一句里点明两支的物证，总字数仍为 89，不加预算。
  assert.equal(SCRIPT.sn4_2.next, "sn_choice_1");
  assert.match(SCRIPT.sn4_2.text, /松手那回她今早卷进去/);
  assert.match(SCRIPT.sn4_2.text, /按住那回，那天起就没再打开/);
  assert.equal(SCRIPT.sn4_gate_a.if?.var, "sn_loose");
  assert.equal(SCRIPT.sn4_gate_a.if?.eq, "hold");
});


test("苏念 web 支第 8 日要认出截止已过（v3.5.138 契约）", () => {
  // 来历：sn_track=web 是第 6 日「先别交」，截止当天 5:30；第 8 日天台原只写
  // 「报名表还在桌上」，没交代截止，玩家会不懂她为什么还在问「交原件」和
  // 「系办几点下班」。补「截止了」三个字，把「没交」的后果落到台面上；
  // 不改 next、不加节点，苏念 7,995→7,999，仍在 8,000 内。
  assert.equal(SCRIPT.sn3_open_0_web.next, "sn3_open_0b");
  assert.match(SCRIPT.sn3_open_0_web.text, /报名表还在桌上，截止了/);
  assert.equal(SCRIPT.sn3_open_0_track.if?.else, "sn3_open_0_web");
});


test("真结局入口只认三线 GOOD，不认 loopCount≥3（v3.5.139 口径）", () => {
  // 来历：v3.3.22 changelog 写「真结局线仅 loopCount≥3 可达」，是当时的实际路径；
  // 现在标题页只校验三线 GOOD，handleTitleAction("trueend") 也只校验同一个函数。
  // 这不是漏判：不合成樱花信会走 true_unbroken，是设计好的 LOOP 结局，必须保留提示。
  assert.equal(typeof context.__out.hasAllGoodEndings, "function");
  const updateStart = engineSource.indexOf("function updateTrueEndAccess()");
  assert.ok(updateStart > 0, "找不到 updateTrueEndAccess");
  const updateBody = engineSource.slice(updateStart, updateStart + 520);
  assert.match(updateBody, /hasAllGoodEndings\(\)/, "标题按钮必须按三线 GOOD 显隐");
  assert.doesNotMatch(updateBody, /loopCount/, "标题按钮不应再读 loopCount");
  const actionStart = engineSource.indexOf('else if (a === "trueend")');
  assert.ok(actionStart > 0, "找不到标题页 trueend 动作");
  const actionBody = engineSource.slice(actionStart, actionStart + 620);
  assert.match(actionBody, /if \(!hasAllGoodEndings\(\)\)/, "动作必须先校验三线 GOOD");
  assert.match(actionBody, /先完成三位女主的 GOOD 结局/);
  assert.doesNotMatch(actionBody, /loopCount/, "动作不应再读 loopCount");
  // 历史 changelog 保留原文，不再作为当前入口条件；本契约防止有人按旧描述把 loopCount 加回来。
  assert.match(source, /function hasAllGoodEndings\(\)[\s\S]{0,220}shiyu_good[\s\S]{0,160}xiazhi_good[\s\S]{0,160}sunian_good/);
});


test("scentRecall 的 acknowledgedNext/skipNext 与 timecapsule.deliverAt 也要查断链（v3.5.140 契约）", () => {
  // 来历：这三条边不叫 next/then/else，旧审计的 keys 白名单漏掉了它们；edgesOf 仍会把
  // 「目标存在」的字符串算边，所以真实图一直是可达的；一旦拼错目标，边被静默丢掉，
  // 目标节点若还有别的入口就查不出来。合成样本先红，再扫真实 977 条。
  const probe = {
    a: { scentRecall: { acknowledgedNext: "a", skipNext: "missing4" } },
    b: { timecapsule: { deliverAt: "missing5" } },
  };
  const fake = danglingEdges(probe);
  assert.equal(fake.edges, 3);
  assert.deepEqual(fake.problems.sort(),
    ["a.scentRecall.skipNext → missing4", "b.timecapsule.deliverAt → missing5"].sort());
  const real = danglingEdges(SCRIPT);
  assert.ok(real.edges >= 977, `只扫到 ${real.edges} 条边：acknowledgedNext/skipNext/deliverAt 可能又被漏掉`);
  assert.deepEqual(real.problems, []);
});


test("诗雨 BAD 结局补旧书摊与空桌收尾（v3.5.145 契约）", () => {
  // 来历：BAD 链原本 sy_11_bad（空课桌）→ sy_12_bad（抽屉稿纸）→ sy_ending_bad（三十五字总结），
  // 最终选择之后只剩三句概述，情绪落得太快。补两拍实地痕迹——旧书摊主的「她说以后还来」、
  // 图书馆空桌与指甲划痕——再让结局收在她带走的那本外婆集子上；不加分支、不改落点。
  assert.equal(SCRIPT.sy_12_bad.next, "sy_13_bad");
  assert.equal(SCRIPT.sy_13_bad.next, "sy_13_bad_2");
  assert.equal(SCRIPT.sy_13_bad_2.next, "sy_ending_bad");
  assert.equal(SCRIPT.sy_13_bad.day, 18);
  assert.equal(SCRIPT.sy_13_bad_2.day, 18);
  assert.match(SCRIPT.sy_13_bad.text, /旧书摊/);
  assert.match(SCRIPT.sy_13_bad.text, /那本集子，她给过五块，说以后还来/);
  assert.match(SCRIPT.sy_13_bad_2.text, /靠窗那张桌子空着/);
  assert.match(SCRIPT.sy_13_bad_2.text, /用指甲划的/);
  assert.match(SCRIPT.sy_ending_bad.text, /北方一座很远的城市/);
  assert.match(SCRIPT.sy_ending_bad.text, /五块钱的旧书都抱得那么紧/);
  assert.ok(SCRIPT.sy_13_bad.text.length >= 100, "旧书摊一拍不应退回概述");
  assert.ok(SCRIPT.sy_13_bad_2.text.length >= 80, "空桌一拍不应退回概述");
});
