// v3.5.495 契约：登录成功后必须显式 render() 切到已登录账号面板（v3.5.491 setBusy 不重绘后漏掉）；
// 存在冲突/归属冲突时「登录成功」安静写入；归属冲突块登记 revealKind=owner，且 revealPendingBlock
// 在 scrollIntoView 后按 .overlay-body 实际 rect 再校正一次，避免底部内边距导致按钮被裁。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① doLogin 在 refreshAfterAuth 后显式 render()，冲突/归属冲突时安静提示", () => {
  const login = /async function doLogin\(form\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(login, "应存在 doLogin");
  assert.match(login[1], /await refreshAfterAuth\(data\);\s*render\(\);\s*if \(state\.conflict \|\| state\.ownerMismatch\) setMessageQuiet\("登录成功", "ok"\);\s*else setMessage\("登录成功", "ok"\);/, "doLogin 成功路径必须 render 切到账号面板，且冲突/归属冲突时安静写入登录成功");
});

test("② applyOwnerPolicy 登记 revealKind=owner；detectConflict 不覆盖归属冲突揭示", () => {
  const owner = /function applyOwnerPolicy\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(owner, "应存在 applyOwnerPolicy");
  assert.match(owner[1], /state\.ownerMismatch = owner;\s*state\.revealKind = "owner";/, "检出归属冲突需登记 revealKind=owner");
  const detect = /function detectConflict\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(detect, "应存在 detectConflict");
  assert.match(detect[1], /state\.autoPaused = true;\s*if \(!state\.ownerMismatch\) state\.revealKind = "conflict";/, "detectConflict 不得覆盖归属冲突的揭示优先级");
});

test("③ revealPendingBlock 在 scrollIntoView 后按 .overlay-body rect 校正底/顶越界", () => {
  const reveal = /function revealPendingBlock\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(reveal, "应存在 revealPendingBlock");
  assert.match(reveal[1], /el\.scrollIntoView\(\{\s*block:\s*"nearest",\s*inline:\s*"nearest"\s*\}\);/, "保留 scrollIntoView 最近滚动");
  assert.match(reveal[1], /const scroller = el\.closest\("\.overlay-body"\);/, "需定位 .overlay-body 滚动容器");
  assert.match(reveal[1], /const fix = \(\) => \{/, "校正逻辑需抽成函数以便补测下一帧");
  assert.match(reveal[1], /if \(er\.bottom > sr\.bottom\) scroller\.scrollTop \+= er\.bottom - sr\.bottom \+ 1;/, "底部越界需补滚");
  assert.match(reveal[1], /else if \(er\.top < sr\.top\) scroller\.scrollTop -= sr\.top - er\.top \+ 1;/, "顶部越界需回滚");
  assert.match(reveal[1], /if \(er2\.height <= sr2\.bottom - sr2\.top && er2\.top < sr2\.top\) \{\s*scroller\.scrollTop -= sr2\.top - er2\.top \+ 1;\s*\}/, "块能放下时需保证顶部也完整可见");
  assert.match(reveal[1], /fix\(\);\s*if \(typeof requestAnimationFrame === "function"\) requestAnimationFrame\(fix\);/, "滚动事件触发提示条显示、滚动区缩短后，下一帧必须再校正一次");
});
