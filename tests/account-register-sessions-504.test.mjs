// v3.5.504 契约：注册成功设置 state.me 后必须 await refreshSessions()，否则进入账号面板时
// state.sessions 仍是 resetAuthState() 清空后的 []，登录设备区显示「暂无设备信息」（真实本地账号
// 服务实测：注册完成 GET /api/account/sessions 0 次、0 台设备；刷新页面后才 1 次请求并显示当前设备）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const noComment = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("① doRegister 设置 state.me / state.session 后、render 前 await refreshSessions()", () => {
  const fn = /async function doRegister\(form\)\s*\{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 async function doRegister(form)");
  const body = fn[1];
  const meAt = body.indexOf("state.me = data.user");
  const sessAt = body.indexOf("await refreshSessions()");
  const renderAt = body.indexOf("render();");
  assert.ok(meAt >= 0, "doRegister 应设置 state.me = data.user");
  assert.ok(sessAt > meAt, "refreshSessions() 必须在 state.me 赋值之后调用");
  assert.ok(renderAt > sessAt, "refreshSessions() 必须在 render() 之前完成，不能先渲染空列表");
  assert.match(body.slice(sessAt, renderAt), /await refreshSessions\(\);/, "必须 await，避免 render 时 sessions 尚未回来");
});

test("② refreshSessions 真实请求 /api/account/sessions 并写入 state.sessions", () => {
  const fn = /async function refreshSessions\(\)\s*\{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn, "应存在 async function refreshSessions()");
  assert.match(fn[1], /request\("\/api\/account\/sessions"\)/, "应调用 GET /api/account/sessions");
  assert.match(fn[1], /state\.sessions = data\.sessions \|\| \[\]/, "应把返回的 sessions 写入 state.sessions");
});

test("③ 注册路径不得在 await refreshSessions 之前先 render()", () => {
  const fn = /async function doRegister\(form\)\s*\{([\s\S]*?)\n  \}/.exec(noComment);
  assert.ok(fn);
  const beforeRender = fn[1].slice(0, fn[1].indexOf("render();"));
  assert.doesNotMatch(beforeRender, /render\(\)/, "render() 只能在 refreshSessions 完成后调用一次");
});

test("④ .acct-session-sub 不得再用 0.5 透明度（真实服务实测 4.41:1 < 4.5）", () => {
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  const rule = /\.acct-session-sub\s*\{([^}]*)\}/.exec(css.replace(/\/\*[\s\S]*?\*\//g, ""));
  assert.ok(rule, "应存在 .acct-session-sub 规则");
  const m = /color:\s*rgba\(255,220,235,\s*([0-9.]+)\)/.exec(rule[1]);
  assert.ok(m, ".acct-session-sub 颜色应为 rgba(255,220,235,a)");
  assert.ok(Number(m[1]) >= 0.58, `alpha ${m[1]} 过低，0.5 实测仅 4.41:1`);
});
