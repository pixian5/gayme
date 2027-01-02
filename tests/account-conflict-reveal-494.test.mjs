// v3.5.494 契约：云端冲突选择块与数据保护块在所有出现路径都必须登记 revealKind，
// 紧随其后的重复说明必须走 setMessageQuiet，不得把视口抢回下方全局提示。
// 场景（真实本地账号服务 + 真实点击）：本机新增关键词、外部设备把云端更新为 rev2，
// 点「上传到云端」命中 reconcileCloudAhead 冲突分支；修前 320×480@130% 冲突块 -83~233
// （可视区 113~412），「用云端覆盖本机」按钮 86~126 被裁；844×390@130% 冲突块顶部 8px 被裁。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① reconcileCloudAhead 冲突登记 revealKind，doUpload 冲突分支用安静提示", () => {
  assert.match(noComment, /state\.conflict = \{\s*serverRevision: cloudRev,\s*serverUpdatedAt: state\.cloud\.updatedAt,\s*serverBytes: state\.cloud\.bytes,\s*\};\s*state\.autoPaused = true;[\s\S]{0,240}state\.revealKind = "conflict";\s*return "conflict";/, "reconcileCloudAhead 进入冲突必须登记 revealKind");
  const ahead = /if \(ahead === "conflict"\) \{\s*setBusy\(false\);\s*render\(\);\s*setMessageQuiet\("云端已被其它设备更新，请选择保留哪一份"\);\s*return;\s*\}/.exec(noComment);
  assert.ok(ahead, "doUpload 的 ahead conflict 分支必须 render 后用 setMessageQuiet 说明，不得调 setMessage 抢滚动");
});

test("② 超时核对冲突两条路径都登记 revealKind 并用安静提示", () => {
  const timed = /async function reconcileTimedOutUpload\([\s\S]*?\n  \}/.exec(noComment);
  assert.ok(timed, "应存在 reconcileTimedOutUpload");
  assert.match(timed[0], /state\.conflict = \{[\s\S]{0,160}state\.autoPaused = true;\s*state\.revealKind = "conflict";\s*render\(\);\s*setMessageQuiet\("上传超时，云端已有更新，请选择保留哪一份"\);/, "超时核对冲突需揭示冲突块且安静提示");
  const uncertain = /async function resolveUncertainUpload\([\s\S]*?\n  \}/.exec(noComment);
  assert.ok(uncertain, "应存在 resolveUncertainUpload");
  assert.match(uncertain[0], /clearUploadUncertain\(\);\s*state\.cloud = save;\s*state\.conflict = \{[\s\S]{0,180}state\.autoPaused = true;\s*state\.revealKind = "conflict";\s*render\(\);\s*setMessageQuiet\("上传超时，云端已有更新，请选择保留哪一份"\);/, "待核对上传冲突需揭示冲突块且安静提示");
});

test("③ 自动同步失败与勾选自动同步的数据保护都登记揭示并安静提示", () => {
  const autoFail = /function handleAutoFailure\(e\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(autoFail, "应存在 handleAutoFailure");
  assert.match(autoFail[1], /applyServerSnapshot\(e\.data\);\s*state\.conflict = e\.data;\s*state\.autoPaused = true;\s*state\.revealKind = "conflict";\s*setMessageQuiet\("自动同步暂停：云端已被其它设备更新，请选择保留哪一份"\);/, "自动同步 save_conflict 需先合并服务端快照、登记 revealKind 且安静提示");
  assert.match(autoFail[1], /applyServerSnapshot\(e\.data\);\s*state\.guard = normalizeGuard\(e\.code, e\.data\);\s*state\.autoPaused = true;\s*state\.revealKind = "guard";\s*setMessageQuiet\("自动同步暂停：" \+ errText\(e\.code\)\);/, "自动同步数据保护需先合并服务端快照、登记 revealKind 且安静提示");
  const change = /state\.guard = blocked;\s*state\.autoPaused = true;\s*state\.revealKind = "guard";\s*render\(\);\s*setMessageQuiet\(blocked\.code === "empty_overwrite"/.exec(noComment);
  assert.ok(change, "勾选自动同步触发数据保护需先登记 revealKind=guard，render 后安静提示");
});

test("④ detectConflict 登记 revealKind，登录成功提示在冲突时安静写入", () => {
  const detect = /function detectConflict\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(detect, "应存在 detectConflict");
  assert.match(detect[1], /state\.conflict = \{[\s\S]{0,260}state\.autoPaused = true;\s*if \(!state\.ownerMismatch\) state\.revealKind = "conflict";/, "detectConflict 需登记 revealKind=conflict（归属冲突存在时不覆盖 owner）");
  assert.match(noComment, /await refreshAfterAuth\(data\);\s*render\(\);\s*if \(state\.conflict \|\| state\.ownerMismatch\) setMessageQuiet\("登录成功", "ok"\);\s*else setMessage\("登录成功", "ok"\);/, "doLogin 成功需 render 切到账号面板，存在冲突时不能把视口滚到全局「登录成功」");
});

test("⑤ 窄屏冲突块收紧按钮间距，整块高度能落入 320×480@130% 可视区", () => {
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  assert.match(css, /@media \(max-width: 480px\) \{[\s\S]*?\.acct-conflict \{ padding: 5px 8px; \}[\s\S]*?\.acct-conflict \.acct-actions \{ gap: 6px; margin-top: 6px; \}/, "窄屏需收紧冲突块内边距与按钮行间距，使 316px 高冲突块在不压 40px 触控高度的前提下完整入屏");
});
