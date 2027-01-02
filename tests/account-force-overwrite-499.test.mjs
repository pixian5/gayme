// v3.5.499 契约：冲突块「用本机覆盖云端」点后必须真正带 force 上传，不能又被客户端拦截回同一冲突块。
// 真实本地账号服务三档实测（修前 320×480@130%）：本机改动后另一设备把云端更新到 rev2，点「上传到云端」
// 命中冲突块；随后点「用本机覆盖云端」两次，冲突块原样停在 113~411、cloudRev 仍 2、localMetaRev 仍 1、
// autoPaused 仍 true，云端 GET 仍 revision=2/bytes=2065，无任何成功或失败提示。
// 根因：doUpload(force=true) 拿锁后先 localAlreadySynced()（dirty=false 且指纹相同会直接提示已是最新），
// 紧接着 reconcileCloudAhead() 不认 force，发现云端修订号领先且内容不同就再次设 conflict 返回；两处都在
// 真正 PUT 之前。另：PUT 撞 409 save_conflict 时 catch 只写 state.conflict 未同步 state.cloud 修订元信息，
// 冲突块与云端版本区会显示旧修订号。服务端 force 只豁免修订号冲突，empty_overwrite/progress_shrink 仍由
// allowEmpty/allowShrink 把守（原有 server/test_api.mjs 覆盖）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const accountSrc = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = accountSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const dbSrc = fs.readFileSync(path.join(ROOT, "server/db.mjs"), "utf8");
const apiSrc = fs.readFileSync(path.join(ROOT, "server/api.mjs"), "utf8");

test("① doUpload 强制覆盖跳过 localAlreadySynced 客户端拦截", () => {
  const fn = /async function doUpload\(force = false, \{ allowEmpty = false, allowShrink = false \} = \{\}\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 doUpload(force, opts)");
  assert.match(
    fn[1],
    /if \(!force && localAlreadySynced\(\)\) \{/,
    "force=true 是玩家明确确认覆盖，必须跳过 localAlreadySynced，否则本机未改动时被误判已是最新"
  );
  assert.doesNotMatch(fn[1], /if \(localAlreadySynced\(\)\) \{/, "不得保留无条件已同步拦截");
});

test("② doUpload 强制覆盖跳过 reconcileCloudAhead，把 force 交给服务端事务", () => {
  const fn = /async function doUpload\(force = false, \{ allowEmpty = false, allowShrink = false \} = \{\}\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 doUpload(force, opts)");
  assert.match(
    fn[1],
    /const ahead = force \? "none" : await reconcileCloudAhead\(gen\);/,
    "force=true 时不得再走不认 force 的 reconcileCloudAhead 判冲突返回"
  );
  assert.match(fn[1], /body: \{ data: payload, baseRevision, force, allowEmpty, allowShrink \}/, "PUT 请求仍必须携带 force 标记");
});

test("③ PUT 409 save_conflict 捕获时同步云端修订号/时间/大小到 state.cloud", () => {
  const fn = /async function doUpload\(force = false, \{ allowEmpty = false, allowShrink = false \} = \{\}\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 doUpload(force, opts)");
  assert.match(
    fn[1],
    /if \(e\.code === "save_conflict" && e\.data\) \{\s*state\.conflict = e\.data;\s*if \(state\.cloud && e\.data\.serverRevision != null\) \{\s*state\.cloud = \{\s*\.\.\.state\.cloud,\s*revision: e\.data\.serverRevision,\s*updatedAt: e\.data\.serverUpdatedAt \|\| state\.cloud\.updatedAt,\s*bytes: e\.data\.serverBytes != null \? e\.data\.serverBytes : state\.cloud\.bytes,\s*\};\s*\}/,
    "409 catch 必须先补齐 state.cloud 元信息再渲染，避免云端版本区显示旧修订号"
  );
  assert.match(fn[1], /state\.autoPaused = true;\s*state\.revealKind = "conflict";\s*render\(\);\s*setMessageQuiet\("云端已被其它设备更新，请选择保留哪一份"\);/, "冲突块揭示与安静提示保持");
});

test("④ 冲突块按钮与数据保护二次确认仍把 force / allowEmpty / allowShrink 正确送达", () => {
  assert.match(noComment, /else if \(action === "upload-force"\) doUpload\(true\);/, "冲突块用本机覆盖云端必须调用 doUpload(true)");
  assert.match(
    noComment,
    /else if \(action === "guard-force-confirm"\) \{\s*const force = Boolean\(state\.confirmGuard && state\.confirmGuard\.force\);\s*state\.confirmGuard = null;\s*doUpload\(force, \{ allowEmpty: true, allowShrink: true \}\);\s*\}/,
    "数据保护二次确认必须保留 confirmGuard.force 并放行 allowEmpty/allowShrink"
  );
  assert.match(
    dbSrc,
    /if \(!force && expectedRevision !== currentRevision\)/,
    "服务端 force 只豁免修订号冲突"
  );
  assert.match(
    apiSrc,
    /function checkOverwrite\(cloudProgress, localProgress, body\) \{\s*if \(cloudProgress\.hasProgress && !localProgress\.hasProgress && body\.allowEmpty !== true\)/,
    "服务端空覆盖保护不因 force 豁免"
  );
  assert.match(
    apiSrc,
    /if \(localProgress\.collect < cloudProgress\.collect && body\.allowShrink !== true\)/,
    "服务端进度变少保护不因 force 豁免"
  );
});
