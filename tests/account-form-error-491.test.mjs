/* v3.5.491 契约：已登录账号面板底部表单/设备操作失败时，错误/成功提示必须出现在对应操作附近，
   不再只写到该面板顶部云存档区的 .acct-message，并且提交请求前不得整块重绘清空已输入表单。
   缺陷旧实测（390×844@130% 真实账号服务）：改密码两次不一致/当前密码错/找回码密码错/注销密码错/
   昵称空错误时，全局 .acct-message 分别位于视口上方 msgTop=-277/-277/-579/-648/-112，全部 inView=false；
   且 setBusy(true) 的 render() 把刚输入的昵称/密码清空。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const acct = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");

const toLin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };

test("① 四个底部表单 + 登录设备区都有就近提示槽位，样式沿用账号提示配色", () => {
  for (const kind of ["profile", "password", "recovery", "delete", "sessions"]) {
    assert.match(acct, new RegExp(`<div class="acct-form-msg" data-acct-form-msg="${kind}" role="alert" hidden></div>`), `renderAccount 缺少 ${kind} 就近提示槽位`);
  }
  assert.match(css, /\.acct-form-msg\s*\{[^}]*background:\s*rgba\(130,30,55,0\.45\)[^}]*border:\s*1px solid rgba\(255,110,130,0\.35\)[^}]*color:\s*#ffd0d6[^}]*overflow-wrap:\s*anywhere/s, "就近错误提示需与 .acct-message 同底色/边框/#ffd0d6 且可断长串");
  assert.match(css, /\.acct-form-msg\.ok\s*\{[^}]*background:\s*rgba\(50,110,80,0\.35\)[^}]*color:\s*#c8f0d8/s, "就近成功提示需与 .acct-message.ok 同配色");
});

test("② setMessage 携带 formKind，paintMessage 只填对应槽位/无槽位回退全局并滚入视口", () => {
  assert.match(acct, /function setMessage\(text, type = "error", formKind = null\)\s*\{\s*state\.message = text \? \{ type, text, \.\.\.\(formKind \? \{ form: formKind \} : \{\}\) \} : null;/, "setMessage 需保存 form 字段");
  assert.match(acct, /state\.root\.querySelectorAll\("\.acct-form-msg"\)/, "paintMessage 需遍历就近槽位");
  assert.match(acct, /const active = !!state\.message && state\.message\.form === kind;/, "只点亮 form 匹配的槽位");
  assert.match(acct, /if \(active\) \{\s*formShown = true;[\s\S]{0,500}?el\.scrollIntoView\(\{ block: "nearest", inline: "nearest" \}\);/, "激活的就近提示需滚动到最近可视位置（极矮屏按钮贴底边时新提示会落到视口外 1~7px）");
  assert.match(acct, /box\.className = "acct-message" \+ \(state\.message && !formShown \? ` \$\{state\.message\.type\}` : ""\);/, "命中就近槽位时不得同时点亮全局消息");
  assert.match(acct, /box\.textContent = state\.message && !formShown \? state\.message\.text : "";/, "命中就近槽位时全局消息应为空");
  assert.match(acct, /box\.hidden = !state\.message \|\| formShown;/, "命中就近槽位时隐藏全局消息，无槽位时回退显示全局消息");
});

test("③ setBusy 不再整块 render() 清空输入，忙碌禁用由 syncFormControls 承担", () => {
  const busy = /function setBusy\(busy\)\s*\{([\s\S]*?)\n  \}/.exec(acct);
  assert.ok(busy, "缺少 setBusy");
  const busyCode = busy[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(busyCode, /\brender\s*\(/, "setBusy 不得再 render() 清空登录后表单输入");
  assert.match(busyCode, /syncFormControls\(\)/, "setBusy 需调用 syncFormControls 切换 disabled");
  assert.match(acct, /"owner-adopt": "upload", "owner-keep": "upload"/, "ACTION_SCOPES 需覆盖 owner-keep 以保持忙碌禁用");
  assert.match(acct, /"restore-version": "cloud"/, "ACTION_SCOPES 需覆盖 restore-version 以保持忙碌禁用");
  assert.match(acct, /function doDownload[\s\S]*?state\.autoPaused = false;\s*\n\s*restoredVersion|function doDownload[\s\S]*?render\(\);\s*\n\s*if \(typeof window\.flashHint === "function"\)/, "doDownload 成功路径需显式 render() 补回面板刷新");
});

test("④ 昵称/改密码/找回码/注销/设备操作错误与成功都路由到各自就近槽位", () => {
  assert.match(acct, /setError\(e, FORM_SCOPES\.profile, "profile"\)/, "保存昵称错误需挂 profile");
  assert.match(acct, /setError\(e, FORM_SCOPES\.password, "password"\)/, "修改密码错误需挂 password");
  assert.match(acct, /setError\(e, FORM_SCOPES\.recovery, "recovery"\)/, "重新生成找回码错误需挂 recovery");
  assert.match(acct, /setError\(e, FORM_SCOPES\.delete, "delete"\)/, "注销账号错误需挂 delete");
  assert.match(acct, /setError\(e, "sessions", "sessions"\)/, "退出设备/导出错误需挂 sessions");
  assert.match(acct, /setMessage\("两次输入的密码不一致", "error", "password"\)/, "两次新密码不一致需就地提示");
  assert.match(acct, /setMessage\("请先勾选确认注销", "error", "delete"\)/, "未勾选注销确认需就地提示");
  assert.match(acct, /setMessage\("昵称已更新", "ok", "profile"\)/, "昵称更新成功需就近提示");
  assert.match(acct, /setMessage\("密码已修改，其它设备已退出", "ok", "password"\)/, "改密码成功需就近提示");
  assert.match(acct, /setMessage\("新找回码已生成，请立即保存", "ok", "recovery"\)/, "新找回码成功需就近提示");
  assert.match(acct, /showBackoff\(scope, code, seconds, formKind = null\)[\s\S]*?setMessage\(backoffText\(code, sec\), "error", formKind\)/, "429 退避倒计时也需留在对应槽位");
});

test("⑤ 对比度复算：真实像素实测错误底上 #ffd0d6 与成功底上 #c8f0d8 均 ≥9", () => {
  const fgErr = [255, 208, 214]; // #ffd0d6
  // qa-results/acct-error-491-after.log 实测就近错误提示背景像素：390×844@130% rgb(73,26,43)、320×480@130% rgb(56,21,37)
  assert.ok(contrast(fgErr, [73, 26, 43]) >= 9, `390 档错误提示对比度 ${contrast(fgErr, [73, 26, 43]).toFixed(2)} 应 ≥9`);
  assert.ok(contrast(fgErr, [56, 21, 37]) >= 9, `320 档错误提示对比度 ${contrast(fgErr, [56, 21, 37]).toFixed(2)} 应 ≥9`);
  const fgOk = [200, 240, 216]; // #c8f0d8
  // 成功底 rgba(50,110,80,.35) 叠 .acct-block rgba(255,255,255,.035) 叠深底 (16,12,24) ≈ rgb(33,52,49)
  assert.ok(contrast(fgOk, [33, 52, 49]) >= 9, `成功提示对比度 ${contrast(fgOk, [33, 52, 49]).toFixed(2)} 应 ≥9`);
});
