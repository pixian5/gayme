/**
 * v3.5.412：限时收件箱消息在**新一轮循环**里必须重新可回复。
 *
 * 背景（真缺陷）：`saveInbox` 按 id 去重后直接 `return false`，于是玩家只要在某一轮
 * 30/45 秒限时里没写完（或关键词没匹配上），这条消息就永久停在「已超时」，之后再玩多少轮
 * 都不会重新给机会。而 `js/script.js` 里有两个「视角」节点只认这些限时消息产出的记忆：
 *   - `诗雨·敢`        ← 只来自 `msg_shiyu_d2`（deadline 30000）
 *   - `诗雨·凌晨·写下去` ← 只来自 `msg_shiyu_night`（deadline 45000）
 * 也就是说：一次限时失败 = 两段内心独白永久不可见，且玩家完全无从得知。
 * 修法：消息记录所属周目 `loop`；同一周目重访不重置（防回退刷时限），周目变了且「已过期未回复」才重置。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");

let store;
let Saves;

function loadSaves() {
  store = new Map();
  const localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const context = { localStorage, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.__Saves = Saves;`, context);
  Saves = context.__Saves;
}

test.beforeEach(loadSaves);

const MSG = {
  id: "msg_shiyu_d2",
  char: "shiyu",
  from: "林诗雨",
  title: "关于小说",
  body: "给我一点建议，30秒内回我。",
  deadline: 30000,
};

test("首轮入队记下所属周目 loop=0", () => {
  assert.equal(Saves.saveInbox(MSG), true, "首轮应入队");
  const m = Saves.getInbox().find((x) => x.id === MSG.id);
  assert.equal(m.loop, 0);
  assert.equal(m.expired, false);
  assert.equal(m.replied, null);
});

test("同一周目内重访同一节点不重置（防止回退/回放刷时限）", () => {
  Saves.saveInbox(MSG);
  const firstOpenedAt = Saves.markInboxOpened(MSG.id);
  Saves.markInboxExpired(MSG.id);
  assert.equal(Saves.getInbox().find((x) => x.id === MSG.id).expired, true);
  assert.equal(Saves.saveInbox(MSG), false, "同周目已存在 → 不重新入队");
  const m = Saves.getInbox().find((x) => x.id === MSG.id);
  assert.equal(m.expired, true, "同周目不得续命");
  assert.equal(m.openedAt, firstOpenedAt, "同周目 openedAt 必须保持首次打开时间（不能靠重访刷新）");
});

test("进入下一轮循环后超时消息重新可用（v3.5.412 核心修复）", () => {
  Saves.saveInbox(MSG);
  Saves.markInboxOpened(MSG.id);
  Saves.markInboxExpired(MSG.id);
  Saves.setFlag("loopCount", 1); // 一轮结局 → 循环 +1
  assert.equal(Saves.saveInbox(MSG), true, "新周目应重新入队并提示新消息");
  const m = Saves.getInbox().find((x) => x.id === MSG.id);
  assert.equal(m.expired, false, "新周目要清掉超时");
  assert.equal(m.openedAt, null, "倒计时重新从打开那一刻起算");
  assert.equal(m.read, false, "重新算未读，红点要亮");
  assert.equal(m.loop, 1, "记录所属周目要跟上");
});

test("已回复的消息跨周目不重置（回复是不可撤销的事实）", () => {
  Saves.saveInbox(MSG);
  Saves.markInboxOpened(MSG.id);
  Saves.markInboxReplied(MSG.id, "敢，推开门试试。");
  Saves.setFlag("loopCount", 2);
  assert.equal(Saves.saveInbox(MSG), false, "已回复不重新打开话题");
  const m = Saves.getInbox().find((x) => x.id === MSG.id);
  assert.equal(m.replied, "敢，推开门试试。");
  assert.equal(m.expired, false);
});

test("老存档没有 loop 字段时按第 0 轮处理，跨周目仍能救回", () => {
  /* 直接写一条 v3.5.411 及更早版本留下的记录（无 loop、已超时未回复） */
  store.set(
    "sakura_letters_inbox_v2",
    JSON.stringify([{ ...MSG, ts: Date.now(), read: true, replied: null, expired: true, openedAt: 1 }]),
  );
  Saves.setFlag("loopCount", 3);
  assert.equal(Saves.saveInbox(MSG), true, "老存档在后续周目也该重新可回复");
  const m = Saves.getInbox().find((x) => x.id === MSG.id);
  assert.equal(m.expired, false);
  assert.equal(m.loop, 3);
});

test("带 deadline 的三条剧本消息都走同一路径（防只改一条）", () => {
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const ids = [...script.matchAll(/id:\s*"(msg_[a-z0-9_]+)"[\s\S]{0,400}?deadline:\s*\d+/g)].map((m) => m[1]);
  assert.ok(ids.length >= 3, `应至少找到 3 条带 deadline 的消息，实际 ${ids.length}`);
  for (const id of ids) {
    loadSaves();
    const msg = { id, deadline: 30000, from: "测试" };
    Saves.saveInbox(msg);
    Saves.markInboxOpened(id);
    Saves.markInboxExpired(id);
    Saves.setFlag("loopCount", 1);
    assert.equal(Saves.saveInbox(msg), true, `${id} 在新周目应可重试`);
    assert.equal(Saves.getInbox().find((x) => x.id === id).expired, false, `${id} 超时要被清掉`);
  }
});
