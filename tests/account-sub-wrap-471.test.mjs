/* ========================================
   v3.5.471 契约：账号面板头部副信息「@用户名 · 注册于…」被长用户名撑出

   现象（320×480@130%）：≤480 宽时 .acct-sub 取消 nowrap 省略号改折行，但 @用户名 是一整段
   无空格串；16 位普通用户名 scrollWidth 142 > clientWidth 123，压到右侧「已登录」胶囊；
   20 位用户名（注册/登录输入上限）把 #overlay-body 撑到 345/299，整面板可横滑。
   修法：.acct-sub 加 overflow-wrap:anywhere + word-break:break-word（宽屏仍保持单行省略号）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

test("① .acct-sub 必须允许长串折断（源样式 + 压缩样式都在）", () => {
  const m = /\.acct-sub\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .acct-sub 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "@用户名 需要 overflow-wrap:anywhere 才能断行");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(m[1], /white-space:\s*nowrap/, "宽屏仍应保持单行省略号");
  assert.match(minCss, /\.acct-sub\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
});

test("② 窄屏落回折行时 .acct-sub 的断行规则仍然生效", () => {
  const media = /@media\s*\(max-width:\s*480px\)\s*\{[^}]*\.acct-sub\s*\{([^}]*)\}/.exec(style);
  assert.ok(media, "应有 ≤480 宽的 .acct-sub 规则");
  assert.match(media[1], /white-space:\s*normal/, "窄屏应取消单行省略改折行");
  assert.match(media[1], /overflow:\s*visible/, "窄屏应让副信息正常显示");
});

test("③ 账号头部确实把用户名拼进 .acct-sub，且用户名上限 20 位", () => {
  assert.match(account, /class="acct-sub">@\$\{esc\(u\.username\)\} · 注册于/, "头部副信息应展示用户名");
  assert.match(account, /<input name="username" maxlength="20"/, "用户名输入上限应保持 20 位");
});
