import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
let store;
let failWrites;
let failRemoves;
let quotaBytes;
let Saves;

function loadSaves() {
  store = new Map();
  failWrites = false;
  failRemoves = false;
  quotaBytes = Infinity;
  const localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => {
      // 模拟浏览器配额：按字符总量估算，允许缩小旧值的回滚写入。
      const old = store.get(key) ?? "";
      const total = [...store.values()].reduce((sum, item) => sum + item.length, 0);
      if (failWrites || total - old.length + value.length > quotaBytes) {
        const err = new Error("quota");
        err.name = "QuotaExceededError";
        throw err;
      }
      store.set(key, value);
    },
    removeItem: key => {
      if (failRemoves) throw new Error("denied");
      store.delete(key);
    },
  };
  const context = { localStorage, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.__Saves = Saves;`, context);
  Saves = context.__Saves;
}

test.beforeEach(loadSaves);

test("槽位边界和损坏结构安全处理", () => {
  assert.equal(Saves.data.slots.length, 9);
  assert.equal(Saves.save(-1, { nodeId: "x" }), false);
  assert.equal(Saves.save(9, { nodeId: "x" }), false);
  assert.equal(Saves.load(9), null);
  store.set("sakura_letters_keywords_v2", "{}");
  assert.deepEqual(Array.from(Saves.getKeywords()), []);
  store.set("sakura_letters_scent_v2", "[]");
  const scents = Saves.getScents();
  assert.deepEqual(Object.keys(scents), ["collected", "recalled"]);
  assert.deepEqual(Object.keys(scents.collected), []);
  assert.deepEqual(Object.keys(scents.recalled), []);
});

test("存档和回声写入失败会回滚", () => {
  const snapshot = { nodeId: "prologue_1", variables: { affection: {} }, history: [] };
  assert.equal(Saves.save(1, snapshot), true);
  failWrites = true;
  assert.equal(Saves.save(1, { nodeId: "prologue_2" }), false);
  assert.equal(Saves.load(1).nodeId, "prologue_1");
  failWrites = false;
  assert.equal(Saves.saveEcho("echo", "测试"), true);
  failWrites = true;
  assert.equal(Saves.acknowledgeEcho("echo", "admit"), false);
  assert.equal(Saves.getEcho("echo").acknowledged, undefined);
});

test("清空失败返回 false，成功后恢复默认状态", () => {
  failRemoves = true;
  assert.equal(Saves.clearAll(), false);
  failRemoves = false;
  assert.equal(Saves.clearAll(), true);
  assert.equal(Saves.data.slots.length, 9);
  assert.deepEqual(Array.from(Saves.endings.unlocked), []);
});

test("备份导出、导入和版本校验", () => {
  assert.equal(Saves.save(2, { nodeId: "prologue_1", variables: {}, history: [] }), true);
  const backup = Saves.exportData();
  assert.equal(backup.schemaVersion, 3);
  assert.equal(typeof backup.records.sakura_letters_saves_v2, "object");

  assert.equal(Saves.clearAll(), true);
  assert.equal(Saves.load(2), null);
  assert.equal(Saves.importData(backup), true);
  assert.equal(Saves.load(2).nodeId, "prologue_1");
  assert.equal(Saves.importData({ schemaVersion: 999, records: {} }), false);
  assert.equal(Saves.importData({ schemaVersion: 3, records: { unknown: true } }), false);
});

test("导入超出本机配额时回滚并记录原因", () => {
  assert.equal(Saves.save(1, { nodeId: "prologue_1", variables: {}, history: ["旧档"] }), true);
  const oldRaw = store.get("sakura_letters_saves_v2");
  const backup = Saves.exportData();
  // 合法但巨大的合成记录：写入到一半就会撞配额。
  backup.records["sakura_letters_composed_v2"] = ["x".repeat(8000)];
  const current = [...store.values()].reduce((sum, item) => sum + item.length, 0);
  quotaBytes = current + 2000;
  assert.equal(Saves.importData(backup), false);
  assert.equal(Saves.lastImportError.key, "sakura_letters_composed_v2");
  assert.equal(Saves.lastImportError.error.name, "QuotaExceededError");
  assert.equal(store.get("sakura_letters_saves_v2"), oldRaw);
  assert.equal(Saves.load(1).nodeId, "prologue_1");
});

test("自动存档写入、读取与清空覆盖", () => {
  assert.equal(Saves.getAutoSnapshot(), null);
  assert.equal(Saves.autoSave(null), false);
  assert.equal(Saves.autoSave({ variables: {} }), false);          // 缺 nodeId 拒绝
  assert.equal(Saves.autoSave({ nodeId: "d4_puzzle", variables: {} }), true);
  const auto = Saves.getAutoSnapshot();
  assert.equal(auto.snapshot.nodeId, "d4_puzzle");
  assert.ok(typeof auto.savedAt === "number");
  // 损坏数据安全回退为空（清缓存模拟页面重载后的冷读）
  store.set("sakura_letters_autosave_v2", "{bad json");
  Saves.cache.clear();
  assert.equal(Saves.getAutoSnapshot(), null);
  // clearAll 清空所有存储键时覆盖自动存档
  Saves.autoSave({ nodeId: "d5_perfume" });
  Saves.clearAll();
  assert.equal(Saves.getAutoSnapshot(), null);
  // 导出包含自动存档，导入可恢复
  Saves.autoSave({ nodeId: "d15_flag", variables: { affection: { shiyu: 3 } } });
  const exported = Saves.exportData();
  assert.ok(exported.records["sakura_letters_autosave_v2"]);
  Saves.clearAll();
  assert.equal(Saves.getAutoSnapshot(), null);
  assert.equal(Saves.importData(exported), true);
  assert.equal(Saves.getAutoSnapshot().snapshot.nodeId, "d15_flag");
});

test("后日谈回信分拣记录可写入并被清空", () => {
  const assignment = { room: "space", step: "step", listen: "listen" };
  assert.equal(Saves.saveTriageRecord("afterword_mailbox_triage", assignment, true, "correct"), true);
  assert.equal(JSON.stringify(Saves.getTriageRecord("afterword_mailbox_triage").assignment), JSON.stringify(assignment));
  assert.equal(Saves.getTriageRecord("afterword_mailbox_triage").correct, true);
  assert.equal(Saves.clearAll(), true);
  assert.equal(Saves.getTriageRecord("afterword_mailbox_triage"), undefined);
});

test("后日谈留言墙记录可写入并被清空", () => {
  const assignment = { poster: "public", private: "private", unfinished: "hold", friend: "hold" };
  assert.equal(Saves.saveWallRecord("afterword_wall", assignment, true, "correct"), true);
  assert.equal(JSON.stringify(Saves.getWallRecord("afterword_wall").assignment), JSON.stringify(assignment));
  assert.equal(Saves.getWallRecord("afterword_wall").correct, true);
  assert.equal(Saves.clearAll(), true);
  assert.equal(Saves.getWallRecord("afterword_wall"), undefined);
});

test("后日谈校刊校对记录可写入并被清空", () => {
  const assignment = { senior_school: "fact", senior_return: "inference", sunian_gallery: "private" };
  assert.equal(Saves.saveProofreadRecord("afterword_proofread", assignment, true, "correct"), true);
  assert.equal(JSON.stringify(Saves.getProofreadRecord("afterword_proofread").assignment), JSON.stringify(assignment));
  assert.equal(Saves.getProofreadRecord("afterword_proofread").correct, true);
  assert.equal(Saves.clearAll(), true);
  assert.equal(Saves.getProofreadRecord("afterword_proofread"), undefined);
});
