// v3.5.498 契约：设置页关闭时后台自动同步命中「本机进度比云端少/本机为空」的数据保护，
// 或命中云端被其它设备更新的冲突，重新打开设置后必须自动把确认块滚入视口。
// 真实本地账号服务三档实测（修前 320×480@130%）：autoUpload 本地数据保护分支未登记 revealKind、
// 用 setMessage 抢滚到下方全局提示，重开设置 scrollTop=0，保护块在 1525~1789、按钮 563 起全部在
// 可视区 112~419 之外；且隐藏的 #overlay 容器 isConnected 仍为 true，后台 render 会在不可见时
// 提前消费 revealKind，导致重新挂载设置页后也不会再滚入。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① autoUpload 本地数据保护分支登记 revealKind=guard 且用安静提示", () => {
  const fn = /async function autoUpload\(\{ keepalive = false \} = \{\}\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 autoUpload()");
  assert.match(
    fn[1],
    /const blocked = localBlocked\(localProgress\(\)\);\s*if \(blocked\) \{\s*state\.guard = blocked;\s*state\.autoPaused = true;\s*state\.revealKind = "guard";\s*setMessageQuiet\("自动同步暂停：" \+ errText\(blocked\.code\)\);\s*return;\s*\}/,
    "自动同步本地数据保护必须先登记 revealKind=guard，再安静写入提示"
  );
  assert.doesNotMatch(
    fn[1],
    /const blocked = localBlocked\(localProgress\(\)\);\s*if \(blocked\) \{\s*state\.guard = blocked;\s*state\.autoPaused = true;\s*setMessage\(/,
    "不得再走默认会滚到全局提示的 setMessage"
  );
});

test("② isAccountPanelVisible 同时检查连接、#overlay.hidden 与真实布局盒", () => {
  assert.match(
    noComment,
    /function isAccountPanelVisible\(\) \{\s*if \(!state\.root \|\| !state\.root\.isConnected\) return false;\s*const overlay = state\.root\.closest && state\.root\.closest\("#overlay"\);\s*if \(overlay && overlay\.classList\.contains\("hidden"\)\) return false;\s*if \(typeof state\.root\.getClientRects === "function" && state\.root\.getClientRects\(\)\.length === 0\) return false;\s*return true;\s*\}/,
    "隐藏浮层里的账号容器 isConnected 仍为 true，必须显式判 #overlay.hidden / getClientRects"
  );
});

test("③ revealPendingBlock 隐藏时保留 revealKind，真正可见后才清标记并滚入", () => {
  const fn = /function revealPendingBlock\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 revealPendingBlock()");
  const body = fn[1];
  const visIdx = body.indexOf("isAccountPanelVisible()");
  const clearIdx = body.indexOf("state.revealKind = null");
  assert.ok(visIdx >= 0, "revealPendingBlock 必须检查面板可见性");
  assert.ok(clearIdx > visIdx, "必须先判断可见性，再清空 revealKind，避免后台隐藏 render 吞掉提示");
  assert.match(
    body,
    /if \(!kind \|\| !state\.root\) return;\s*if \(!isAccountPanelVisible\(\)\) return;\s*state\.revealKind = null;/,
    "隐藏态直接返回且保留 revealKind"
  );
  assert.match(body, /querySelector\(`\[data-acct-reveal="\$\{kind\}"\]`\)[\s\S]*?scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\)/, "可见后仍按 data-acct-reveal 查找并滚入");
});

test("④ 后台自动冲突/数据保护登记与同步+rAF 校正保持有效", () => {
  const autoFail = /function handleAutoFailure\(e\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(autoFail, "应存在 handleAutoFailure()");
  assert.match(autoFail[1], /state\.revealKind = "conflict";/, "自动同步冲突分支仍须登记 conflict");
  assert.match(autoFail[1], /state\.revealKind = "guard";/, "自动同步数据保护分支仍须登记 guard");
  const reveal = /function revealPendingBlock\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.match(reveal[1], /fix\(\);\s*if \(typeof requestAnimationFrame === "function"\) requestAnimationFrame\(fix\);/s, "滚动容器 rect 同步 + rAF 两轮校正必须保留");
});
