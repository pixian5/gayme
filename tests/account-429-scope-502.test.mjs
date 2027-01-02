// v3.5.502 契约：429 退避作用域按服务端真实限流桶拆分。
// 缺陷旧实测（真实本地账号服务 GAYME_RATE_ACCOUNT=1，390×844）：
// 改密码第一次 401、第二次 429 后，服务端只耗尽 password 桶（profile/recovery/delete 桶仍可用，
// 直接 POST /api/account/profile 返回 200 且昵称已改），客户端却把保存昵称/重新生成找回码/注销
// 四个表单与云端恢复/刷新状态/退出确认按钮全部禁用 15 分钟。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const acct = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

test("① 四个账号表单各自映射到服务端独立桶 account:profile/password/recovery/delete", () => {
  const block = /const FORM_SCOPES = \{([\s\S]*?)\};/.exec(acct);
  assert.ok(block, "缺少 FORM_SCOPES");
  const body = block[1];
  assert.match(body, /profile:\s*"account:profile"/, "保存昵称需独立 account:profile 作用域");
  assert.match(body, /password:\s*"account:password"/, "修改密码需独立 account:password 作用域");
  assert.match(body, /recovery:\s*"account:recovery"/, "重新生成找回码需独立 account:recovery 作用域");
  assert.match(body, /delete:\s*"account:delete"/, "注销账号需独立 account:delete 作用域");
  assert.doesNotMatch(body, /:\s*"account"/, "不得再共用模糊的 account 作用域");
});

test("② 云存档/设备/退出操作不再共用 account，各自挂独立作用域", () => {
  const block = /const ACTION_SCOPES = \{([\s\S]*?)\};/.exec(acct);
  assert.ok(block, "缺少 ACTION_SCOPES");
  const body = block[1];
  for (const action of ["download", "download-confirm", "refresh-cloud", "restore-version"]) {
    assert.match(body, new RegExp(`"${action}":\\s*"cloud"`), `${action} 应挂 cloud 作用域`);
  }
  assert.match(body, /"revoke-session":\s*"sessions", "export-data":\s*"sessions"/, "设备退出/导出应挂 sessions 作用域");
  assert.match(body, /"logout-keep":\s*"logout", "logout-clear":\s*"logout"/, "退出确认按钮应挂 logout 作用域");
  assert.doesNotMatch(body, /:\s*"account"/, "动作按钮不得再共用 account 作用域");
});

test("③ 表单失败按各自作用域记退避，云端/设备失败也写对应作用域", () => {
  assert.match(acct, /setError\(e, FORM_SCOPES\.profile, "profile"\)/, "保存昵称失败需用 profile 作用域");
  assert.match(acct, /setError\(e, FORM_SCOPES\.password, "password"\)/, "改密失败需用 password 作用域");
  assert.match(acct, /setError\(e, FORM_SCOPES\.recovery, "recovery"\)/, "找回码失败需用 recovery 作用域");
  assert.match(acct, /setError\(e, FORM_SCOPES\.delete, "delete"\)/, "注销失败需用 delete 作用域");
  assert.match(acct, /function doDownload[\s\S]*?setError\(e, "cloud"\)/, "云端恢复失败需用 cloud 作用域");
  assert.match(acct, /function doRefreshCloud[\s\S]*?setError\(e, "cloud"\)/, "刷新云端失败需用 cloud 作用域");
  assert.match(acct, /async function revokeSession[\s\S]*?setError\(e, "sessions", "sessions"\)/, "退出设备失败需用 sessions 作用域");
  assert.match(acct, /async function doExport[\s\S]*?setError\(e, "sessions", "sessions"\)/, "导出失败需用 sessions 作用域");
  assert.doesNotMatch(acct, /setError\(e, "account"/, "不应再写旧的共享 account 退避");
});

test("④ 按钮禁用按各自作用域判定，tickBackoff 到期只解除对应作用域", () => {
  const sync = /function syncFormControls\(\)[\s\S]*?\n  \}/.exec(acct);
  assert.ok(sync, "缺少 syncFormControls");
  assert.match(sync[0], /btn\.disabled = Boolean\(state\.busy \|\| formBlock\(kind, form\)\);/, "表单只按自己的作用域判断");
  assert.match(acct, /function formBlock\(kind, form\)[\s\S]*?const scope = FORM_SCOPES\[kind\];/, "formBlock 按表单类型取各自作用域");
  assert.match(sync[0], /const scope = ACTION_SCOPES\[action\];/, "动作按钮只按自己的作用域判断");
  assert.match(acct, /function tickBackoff\(\)[\s\S]*?for \(const scope of Object\.keys\(state\.backoffs\)\)/, "倒计时遍历各作用域独立判断");
  assert.match(acct, /state\.backoffs\[scope\] = \{ until:/, "退避状态按 scope 键保存");
});
