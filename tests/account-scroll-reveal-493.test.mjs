// v3.5.493 契约：账号面板确认块与全局提示在矮屏必须滚入可视区；429 退避倒计时每秒刷新文案时
// 不得重复调用 scrollIntoView 把玩家滚回原处。场景：真实本地账号服务 + 真实点击四档实测。
// 修前：320×480@130% 下载确认块 242~433 超 #overlay-body 可视底 412、按钮被裁，空云端错误
// top 531 完全在屏外；844×390@130% 错误 top 340 超底 324；退出确认按钮 320 档 431~471 > 412，
// 844×390 档 310~343 > 324；429 倒计时四档 scrollTop 全部被拉走（390×844@130% 0 → 1533）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① render 末尾消费 state.revealKind，统一把新确认块滚入视口", () => {
  assert.match(noComment, /revealKind:\s*null/, "state 需有 revealKind 字段");
  assert.match(noComment, /function revealPendingBlock\(\)\s*\{[\s\S]*?querySelector\(`\[data-acct-reveal="\$\{kind\}"\]`\)[\s\S]*?scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\)/);
  const renderBody = /function render\(\)\s*\{([\s\S]*?)\n  \}\n/.exec(noComment);
  assert.ok(renderBody, "应存在 render()");
  const tail = renderBody[1].slice(-500);
  assert.match(tail, /paintMessage\(\);[\s\S]*syncFormControls\(\);[\s\S]*revealPendingBlock\(\);/, "正常账号面板 render 末尾必须在 paintMessage/syncFormControls 后调用 revealPendingBlock");
});

test("② 六类确认块带 data-acct-reveal，点击入口都登记对应 revealKind", () => {
  for (const kind of ["owner", "conflict", "guard", "confirm-guard", "confirm-download", "confirm-logout"]) {
    assert.ok(noComment.includes(`data-acct-reveal="${kind}"`), `确认块缺少 data-acct-reveal="${kind}"`);
  }
  assert.match(noComment, /action === "download"\)\s*\{[^}]*state\.confirmDownload = true;\s*state\.revealKind = "confirm-download";\s*render\(\);/, "从云端恢复需揭示确认块");
  assert.match(noComment, /action === "restore-version"[\s\S]{0,220}state\.confirmDownload = true;\s*state\.revealKind = "confirm-download";/, "历史版本恢复需揭示确认块");
  assert.match(noComment, /action === "guard-force"[\s\S]{0,200}state\.confirmGuard =[\s\S]{0,120}state\.revealKind = "confirm-guard";/, "仍用本机覆盖云端需揭示确认块");
  assert.match(noComment, /action === "logout"\)\s*\{[^}]*state\.confirmLogout = true;\s*state\.revealKind = "confirm-logout";\s*render\(\);/, "退出登录需揭示确认块");
  assert.match(noComment, /state\.confirmGuard = \{ \.\.\.blocked, force \};[\s\S]{0,140}state\.revealKind = "confirm-guard";[\s\S]{0,80}render\(\);/, "本机覆盖被数据保护拦下时需揭示确认块");
  assert.match(noComment, /state\.conflict = e\.data;[\s\S]{0,140}state\.revealKind = "conflict";/, "上传撞修订号冲突需揭示冲突选择块");
  assert.match(noComment, /state\.guard = normalizeGuard\(e\.code, e\.data\);[\s\S]{0,200}state\.revealKind = state\.confirmGuard \? "confirm-guard" : "guard";/, "服务端返回 empty_overwrite/progress_shrink 需揭示数据保护块");
});

test("③ paintMessage 默认不滚动，只有 reveal 时才 scrollIntoView；倒计时只改文案不滚动", () => {
  assert.match(noComment, /function paintMessage\(\{ reveal = false \} = \{\}\)/, "paintMessage 必须默认 reveal=false");
  assert.match(noComment, /if \(reveal && typeof el\.scrollIntoView === "function"\) el\.scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\)/, "就近表单提示仅在 reveal 时滚入");
  assert.match(noComment, /if \(reveal && !formShown && !box\.hidden && typeof box\.scrollIntoView === "function"\) \{\s*box\.scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\)/, "全局 .acct-message 仅在 reveal 时滚入");
  const tick = /function tickBackoff\(\)\s*\{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(tick, "应存在 tickBackoff()");
  assert.match(tick[1], /paintMessage\(\{ reveal: false \}\);/, "倒计时更新必须显式 reveal:false");
  assert.ok(!/paintMessage\(\s*\)/.test(tick[1]), "倒计时内不得出现会触发滚动或默认行为的 paintMessage() 调用");
});

test("④ setMessage 默认揭示新提示，确认块优先时用 setMessageQuiet 不抢滚动", () => {
  assert.match(noComment, /function setMessage\(text, type = "error", formKind = null\)\s*\{\s*state\.message = text \? \{ type, text, \.\.\.\(formKind \? \{ form: formKind \} : \{\}\) \} : null;\s*const reveal = !state\.quietReveal;/, "setMessage 需保持三参签名并默认凭 quietReveal 决定是否揭示");
  assert.match(noComment, /function setMessageQuiet\(text, type = "error", formKind = null\)\s*\{\s*state\.quietReveal = true;\s*try \{ setMessage\(text, type, formKind\); \}\s*finally \{ state\.quietReveal = false; \}/, "setMessageQuiet 需临时打开 quietReveal 并在 finally 复位");
  assert.match(noComment, /setMessageQuiet\("云端已被其它设备更新，请选择保留哪一份"\)/, "save_conflict 说明提示需安静写入");
  assert.match(noComment, /setMessageQuiet\(errText\(e\.code\)\)/, "empty_overwrite/progress_shrink 说明提示需安静写入");
  assert.ok((noComment.match(/setMessageQuiet\(/g) || []).length >= 3, "至少三处确认块后续说明需走安静写入");
  const showBackoff = /function showBackoff\([\s\S]*?\n  \}/.exec(noComment);
  assert.ok(showBackoff, "showBackoff 仍存在");
  assert.match(showBackoff[0], /setMessage\(backoffText\(code, sec\), "error", formKind\);/, "首次退避提示沿用 setMessage 默认 reveal=true");
});
