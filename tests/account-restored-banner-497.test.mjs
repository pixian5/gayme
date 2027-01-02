// v3.5.497 契约：历史版本恢复到本机后，账号面板首屏必须常驻显示「已把历史版本 rev X 恢复到本机，
// 自动同步已暂停」，且恢复瞬间的 toast 用 preempt 立即替换引擎通用「备份已导入」提示。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("① renderAccount 在账号头部下方渲染 restoredVersion 常驻横幅", () => {
  const render = /function renderAccount\(\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(render, "应存在 renderAccount");
  assert.match(render[1], /<span class="acct-pill">已登录<\/span>\s*<\/div>\s*\$\{state\.restoredVersion != null \? `<div class="acct-restored-banner" role="status" aria-live="polite" data-acct-restored-banner>\$\{esc\(pauseReasonText\(\)\)\}<\/div>` : ""\}/, "头部后应按 restoredVersion 条件显示暂停横幅并使用 pauseReasonText");
  assert.match(noComment, /if \(state\.restoredVersion != null\) \{\s*return `已把历史版本 rev \$\{state\.restoredVersion\} 恢复到本机，自动同步已暂停。`/, "pauseReasonText 需保留历史恢复口径");
});

test("② doDownload 历史恢复 toast 抢占并延长，云端恢复仍排队", () => {
  const dl = /async function doDownload\(revision = null\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(dl, "应存在 doDownload");
  assert.match(dl[1], /state\.restoredVersion = revision;\s*state\.autoPaused = true;/, "历史恢复置 restoredVersion 并暂停自动同步");
  assert.match(dl[1], /window\.flashHint\(revision != null\s*\?\s*`已把历史版本 rev \$\{revision\} 恢复到本机，自动同步已暂停`\s*:\s*"云端存档已恢复，请点「继续游戏」", revision != null \? 1800 : 1200, revision != null\);/, "历史恢复提示需 preempt=true 立即替换通用导入提示，其它恢复保持默认排队");
});

test("③ 横幅同配色样式与 restoredVersion 清理时机保持", () => {
  assert.match(css, /\.acct-restored-banner\s*\{[^}]*background:\s*rgba\(50,110,80,0\.35\)[^}]*border:\s*1px solid rgba\(120,220,170,0\.35\)[^}]*color:\s*#c8f0d8[^}]*overflow-wrap:\s*anywhere[^}]*word-break:\s*break-word/s, "横幅需与 .acct-message.ok 同配色且可断长串");
  assert.match(noComment, /state\.autoPaused = false;\s*state\.autoError = null;\s*state\.clearedLocally = false;\s*state\.restoredVersion = null;/, "afterUpload 成功上传后需清除 restoredVersion 让横幅消失");
  assert.match(noComment, /state\.clearedLocally = false;\s*state\.restoredVersion = null;\s*state\.view = "login";/, "resetAuthState 退出/切换账号需清除 restoredVersion");
});

test("④ 历史恢复写入 meta.restoredVersion 并在刷新/重登后恢复，且不被「已是最新」拦截上传", () => {
  const dl = /async function doDownload\(revision = null\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(dl, "应存在 doDownload");
  assert.match(dl[1], /saveLocalMeta\(\{[\s\S]*?fingerprint: localFingerprint\(\),\s*\.\.\.\(revision != null \? \{ restoredVersion: revision \} : \{\}\),\s*\}\);/, "历史恢复需把 restoredVersion 持久化进本地同步锚点，云端恢复则清除");
  assert.match(noComment, /function syncRestoredVersionFromMeta\(\) \{[\s\S]*?state\.restoredVersion = Number\.isInteger\(rv\) && rv > 0 \? rv : null;[\s\S]*?if \(state\.restoredVersion != null\) state\.autoPaused = true;/, "需能从 meta 恢复 restoredVersion 并保持暂停");
  assert.match(noComment, /detectConflict\(\);\s*syncRestoredVersionFromMeta\(\);\s*await refreshSessions\(\);/, "boot 启动后应恢复历史恢复待回传状态");
  const ra = /async function refreshAfterAuth\(data\) \{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(ra, "应存在 refreshAfterAuth");
  assert.match(ra[1], /detectConflict\(\);\s*syncRestoredVersionFromMeta\(\);/, "登录成功后也应从当前账号 meta 恢复历史恢复待回传状态");
  assert.match(noComment, /if \(state\.restoredVersion != null\) return false;\s*const meta = state\.localMeta;\s*if \(meta && meta\.restoredVersion != null\) return false;/, "待回传的历史恢复不能被 localAlreadySynced 判成已同步而拦截上传");
});
