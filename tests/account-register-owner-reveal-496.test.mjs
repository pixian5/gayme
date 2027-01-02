// v3.5.496 契约：注册成功先展示找回码页（view="registered"），doRegister 里 applyOwnerPolicy 登记的
// revealKind="owner" 会被那次 render 消费且页面上没有归属块；finish-register 进入账号面板前若仍有
// ownerMismatch 必须重新登记 revealKind="owner"，否则归属冲突块停在可视区外（320/390/844 实测）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① doRegister 仍走 applyOwnerPolicy + render 展示找回码页", () => {
  const reg = /async function doRegister\(form\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(reg, "应存在 doRegister");
  assert.match(reg[1], /state\.view = "registered";[\s\S]{0,120}applyOwnerPolicy\(\);\s*render\(\);/, "注册成功展示找回码页前仍应执行归属策略");
});

test("② finish-register 切账号面板前若 ownerMismatch 重新登记 revealKind=owner", () => {
  const action = /action === "finish-register"\)\s*\{([\s\S]*?)\n      \}/.exec(noComment);
  assert.ok(action, "应存在 finish-register 动作");
  assert.match(action[1], /state\.view = "account";\s*state\.recoveryCode = null;/, "先切账号视图并清找回码");
  assert.match(action[1], /if \(state\.ownerMismatch\) state\.revealKind = "owner";\s*render\(\);\s*scheduleAutoUpload\(\);/, "有归属冲突时须重新登记 owner 再 render，随后再排自动上传");
});

test("③ render 末尾仍统一消费 revealKind 并校正滚动（不破坏 v3.5.493/495 契约）", () => {
  assert.match(noComment, /function revealPendingBlock\(\) \{[\s\S]*?querySelector\(`\[data-acct-reveal="\$\{kind\}"\]`\)[\s\S]*?scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\)/, "revealPendingBlock 仍按 data-acct-reveal 查找并滚入");
  assert.match(noComment, /const fix = \(\) => \{[\s\S]*?fix\(\);\s*if \(typeof requestAnimationFrame === "function"\) requestAnimationFrame\(fix\);/, "同步 + rAF 两轮校正保留");
});
