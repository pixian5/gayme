// v3.5.500 契约：设置浮层用 ✕/Esc 关闭后，未点「取消」的临时确认态不得残留到重开或下一次常规恢复。
// 真实本地账号服务 320×480@130% 修前实测：注册后上传 rev1(k1)/rev2(k1,k2)/rev3(k1,k2,k3) →
// 打开历史版本点 rev1「恢复到此设备」→ 用右上角 ✕ 关设置（不点取消）→ 重开仍显示旧「将把历史版本
// rev 1 恢复到本机…」确认块；点常规「从云端恢复」后确认框仍写 rev1 且 pendingRevision=1，点确认
// 真的把本机恢复成 rev1（k2/k3 丢失、restoredVersion=1、云端仍 rev3）。根因：state 是模块级，
// mount() 重开时不清理 confirmDownload/pendingRevision/confirmGuard/confirmLogout 及对应 revealKind，
// 常规 download 动作也不重置 pendingRevision。修法：mount 清临时确认态（保留 conflict/guard/owner
// 等持续块与它们的 revealKind）；download 动作清 pendingRevision 与其它确认；restore-version /
// guard-force / logout / dismiss-conflict 互斥清理；afterUpload 成功也收掉恢复确认。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① mount 重开设置清理临时确认态，但保留 conflict/guard/owner 的揭示", () => {
  const fn = /function mount\(container\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 mount()");
  const body = fn[1];
  assert.match(body, /state\.confirmDownload = false;/, "重开必须清 confirmDownload");
  assert.match(body, /state\.pendingRevision = null;/, "重开必须清 pendingRevision，否则常规恢复沿用旧历史修订号");
  assert.match(body, /state\.confirmGuard = null;/, "重开必须清 confirmGuard");
  assert.match(body, /state\.confirmLogout = false;/, "重开必须清 confirmLogout");
  assert.match(
    body,
    /if \(state\.revealKind === "confirm-download" \|\| state\.revealKind === "confirm-guard" \|\| state\.revealKind === "confirm-logout"\) \{\s*state\.revealKind = null;\s*state\.quietReveal = false;\s*\}/,
    "只清临时确认框对应的 revealKind，不能连 conflict/guard/owner 的待揭示一起清掉"
  );
  assert.equal((body.match(/state\.revealKind = null;/g) || []).length, 1, "只在临时确认框条件分支里清一次 revealKind");
  assert.doesNotMatch(body, /state\.conflict = null;/, "mount 不得清持续冲突态");
  assert.doesNotMatch(body, /state\.guard = null;/, "mount 不得清数据保护态");
});

test("② 常规 download 动作必须清 pendingRevision 与其它确认框状态", () => {
  const m = /else if \(action === "download"\) \{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(m, "应存在 download 动作分支");
  const body = m[1];
  assert.match(body, /state\.pendingRevision = null;/, "常规从云端恢复/用云端覆盖本机必须清历史 pendingRevision");
  assert.match(body, /state\.confirmGuard = null;/, "download 应清 confirmGuard");
  assert.match(body, /state\.confirmLogout = false;/, "download 应清 confirmLogout");
  assert.match(body, /state\.confirmDownload = true;/, "download 仍要打开确认框");
  assert.match(body, /state\.revealKind = "confirm-download";/, "download 揭示确认框不变");
});

test("③ 历史恢复确认、保护二次确认、退出确认、暂缓处理互斥清理", () => {
  const restore = /else if \(action === "restore-version"\) \{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(restore, "restore-version 分支存在");
  assert.match(restore[1], /state\.pendingRevision = Number\(btn\.dataset\.rev\);/, "历史恢复必须写入目标修订号");
  assert.match(restore[1], /state\.confirmGuard = null;/, "restore-version 应清 confirmGuard");
  assert.match(restore[1], /state\.confirmLogout = false;/, "restore-version 应清 confirmLogout");
  assert.match(restore[1], /state\.confirmDownload = true;/, "restore-version 仍打开确认");

  const guard = /else if \(action === "guard-force"\) \{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(guard, "guard-force 分支存在");
  assert.match(guard[1], /state\.confirmDownload = false;\s*state\.pendingRevision = null;\s*state\.confirmLogout = false;/, "guard-force 必须清恢复确认与历史修订残留");
  assert.match(guard[1], /state\.confirmGuard = \{ \.\.\.\(state\.guard \|\| \{\}\), force: false \};/, "guard-force 仍带 force:false 等二次确认");

  const logout = /else if \(action === "logout"\) \{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(logout, "logout 分支存在");
  assert.match(logout[1], /state\.confirmDownload = false;\s*state\.pendingRevision = null;\s*state\.confirmGuard = null;\s*state\.confirmLogout = true;/, "logout 必须清其它确认残留");

  const dismiss = /else if \(action === "dismiss-conflict"\) \{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(dismiss, "dismiss-conflict 分支存在");
  assert.match(dismiss[1], /state\.confirmDownload = false;\s*state\.pendingRevision = null;\s*state\.confirmGuard = null;/, "暂不处理必须清临时恢复/保护确认");
});

test("④ 上传成功收尾清恢复确认，历史恢复成功路径仍设置 restoredVersion", () => {
  const after = /function afterUpload\(save, gen\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(after, "afterUpload 存在");
  assert.match(after[1], /state\.confirmDownload = false;\s*state\.pendingRevision = null;/, "上传成功必须清确认框与历史 pendingRevision");
  const dl = /async function doDownload\(revision = null\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(dl, "doDownload 存在");
  assert.match(dl[1], /state\.confirmDownload = false;/, "恢复成功继续关闭确认框");
  assert.match(dl[1], /state\.pendingRevision = null;/, "恢复成功继续清 pendingRevision");
  assert.match(dl[1], /if \(revision != null\) \{[\s\S]*?state\.restoredVersion = revision;/, "历史恢复路径仍设置 restoredVersion");
  assert.match(dl[1], /state\.restoredVersion = null;/, "最新恢复路径仍清 restoredVersion");
});
