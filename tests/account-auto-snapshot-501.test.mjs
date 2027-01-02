// v3.5.501 契约：服务端 409 快照必须合并进 state.cloud（手动上传 + 后台自动同步共用）。
// 真实本地账号服务 320×480@130% 复现（qa-results/auto-snapshot-501-before.log）：
//   ① 后台自动同步 PUT 撞 save_conflict：冲突块写「rev 2」，但「云端版本」仍显示 rev 1，
//      冲突提示写「云端 1 项」，而服务端 rev 2 实际进度是 2 项；
//   ② 手动上传 PUT 撞 save_conflict：修订号同步到了 rev 4，但 cloudProgress 仍是 rev 3 的旧值，
//      冲突提示写「云端 2 项」，而服务端 rev 4 实际是 6 项。
// 修法：server/api.mjs 冲突响应补 serverProgress；js/account.js 抽出 applyServerSnapshot(data)，
// 由 doUpload 的 save_conflict / 数据保护 catch 与 handleAutoFailure 的两处 catch 统一调用。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const accountSrc = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = accountSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const apiSrc = fs.readFileSync(path.join(ROOT, "server/api.mjs"), "utf8");

function loadApplyServerSnapshot() {
  const m = /function applyServerSnapshot\(data\) \{[\s\S]*?\n  \}/.exec(noComment);
  assert.ok(m, "js/account.js 应定义 applyServerSnapshot(data)");
  return new Function("state", `${m[0]}; return applyServerSnapshot;`);
}

test("① applyServerSnapshot 合并最新修订号/时间/大小/进度并保留其它云端元信息", () => {
  const make = loadApplyServerSnapshot();
  const state = {
    cloud: {
      revision: 1,
      updatedAt: "2027-01-02T08:00:00.000Z",
      bytes: 663,
      sha256: "old-sha",
      exportedAt: "2027-01-02T07:59:00.000Z",
      progress: { slots: 0, hasAutosave: true, collect: 1, hasProgress: true },
    },
  };
  const apply = make(state);
  apply({
    serverRevision: 2,
    serverUpdatedAt: "2027-01-02T08:01:00.000Z",
    serverBytes: 1530,
    serverProgress: { slots: 1, hasAutosave: true, collect: 2, hasProgress: true },
  });
  assert.deepEqual(state.cloud, {
    revision: 2,
    updatedAt: "2027-01-02T08:01:00.000Z",
    bytes: 1530,
    sha256: "old-sha",
    exportedAt: "2027-01-02T07:59:00.000Z",
    progress: { slots: 1, hasAutosave: true, collect: 2, hasProgress: true },
  });
});

test("② 字段缺失时保留原值/不伪造；state.cloud 为空也能建立最小快照；无修订号时不动作", () => {
  const make = loadApplyServerSnapshot();
  const state = {
    cloud: { revision: 1, updatedAt: "old", bytes: 100, progress: { collect: 1 } },
  };
  const apply = make(state);
  apply({ serverRevision: 2, serverUpdatedAt: "new" });
  assert.equal(state.cloud.revision, 2);
  assert.equal(state.cloud.updatedAt, "new");
  assert.equal(state.cloud.bytes, 100, "缺 serverBytes 时保留旧值");
  assert.deepEqual(state.cloud.progress, { collect: 1 }, "缺 serverProgress 时保留旧进度");

  const empty = { cloud: null };
  make(empty)({ serverRevision: 4, serverUpdatedAt: "t4", serverBytes: 1728 });
  assert.deepEqual(empty.cloud, { revision: 4, updatedAt: "t4", bytes: 1728 });

  const untouched = { cloud: { revision: 7 } };
  make(untouched)({ serverUpdatedAt: "no-rev" });
  assert.equal(untouched.cloud.revision, 7, "没有 serverRevision 时不应改写");
});

test("③ 手动上传与自动同步的冲突/保护四条 catch 都先调用 applyServerSnapshot", () => {
  const calls = noComment.match(/applyServerSnapshot\(e\.data\);/g) || [];
  assert.ok(calls.length >= 4, `应有至少 4 处 catch 调用 applyServerSnapshot（实际 ${calls.length}）`);

  const doUpload = /async function doUpload\(force = false, \{ allowEmpty = false, allowShrink = false \} = \{\}\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(doUpload, "应存在 doUpload");
  assert.match(
    doUpload[1],
    /if \(e\.code === "save_conflict" && e\.data\) \{\s*applyServerSnapshot\(e\.data\);\s*state\.conflict = e\.data;/,
    "doUpload 的 save_conflict catch 需先合并快照"
  );
  assert.match(
    doUpload[1],
    /else if \(\(e\.code === "empty_overwrite" \|\| e\.code === "progress_shrink"\) && e\.data\) \{\s*applyServerSnapshot\(e\.data\);\s*state\.guard = normalizeGuard\(e\.code, e\.data\);/,
    "doUpload 的数据保护 catch 需先合并快照"
  );

  const autoFail = /function handleAutoFailure\(e\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(autoFail, "应存在 handleAutoFailure");
  assert.match(
    autoFail[1],
    /if \(e\.code === "save_conflict" && e\.data\) \{\s*applyServerSnapshot\(e\.data\);\s*state\.conflict = e\.data;/,
    "自动同步 save_conflict catch 需先合并快照，云端版本区不能停留在旧修订号"
  );
  assert.match(
    autoFail[1],
    /if \(\(e\.code === "empty_overwrite" \|\| e\.code === "progress_shrink"\) && e\.data\) \{\s*applyServerSnapshot\(e\.data\);\s*state\.guard = normalizeGuard\(e\.code, e\.data\);/,
    "自动同步数据保护 catch 需先合并快照"
  );
});

test("④ 服务端 save_conflict 409 响应携带云端当前进度 serverProgress", () => {
  assert.match(
    apiSrc,
    /throw new ApiError\(409, "save_conflict", "云端存档已被其它设备更新", \{\s*serverRevision: currentRevision,\s*serverUpdatedAt: current \? iso\(current\.updated_at\) : null,\s*serverBytes: current \? Number\(current\.bytes \|\| 0\) : 0,\s*\/\/[^\n]*\n\s*serverProgress: parseProgress\(current && current\.progress\),\s*\}\);/,
    "save_conflict 响应必须带 serverProgress，供客户端刷新冲突提示里的云端收集进度"
  );
});
