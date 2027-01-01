/* ========================================
   v3.5.474 契约：账号「登录设备」列表长未知 UA 横向溢出

   现象（320×480@130%）：
   shortUa(ua) 对未识别 UA 兜底 `value.slice(0, 32)`，renderAccount 把它放进
   .acct-session-main 的 <b>；32 位无空格 UA 实测 .acct-session-main scrollWidth 592 > clientWidth 203、
   .acct-session 602/223、#overlay-body 640/299，整个账号面板可横滑。
   修法：.acct-session-main { overflow-wrap:anywhere; word-break:break-word; }（<b> 继承）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

test("① .acct-session-main 必须允许长串折断（源样式 + 压缩样式）", () => {
  const m = /\.acct-session-main\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .acct-session-main 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, "设备主行需要 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /\.acct-session-main\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
});

test("② shortUa 的未知 UA 兜底仍截 32 字且不丢已知设备识别", () => {
  const fn = /function shortUa\(ua\) \{([\s\S]*?)\n  \}/.exec(account);
  assert.ok(fn, "js/account.js 缺少 shortUa()");
  const body = fn[1];
  assert.match(body, /if \(!value\) return "未知设备"/, "空 UA 应显示未知设备");
  assert.match(body, /return value\.slice\(0, 32\)/, "未知 UA 兜底应截前 32 字");
  for (const [re, label] of [["iPhone|iPad", "iPhone / iPad"], ["Android", "Android"], ["Macintosh|Mac OS X", "Mac"], ["Windows", "Windows"], ["Firefox", "Firefox"], ["Edg\\/", "Edge"], ["Chrome", "Chrome"]]) {
    assert.ok(body.includes(re), `shortUa 应保留 ${label} 识别`);
  }
});

test("③ 登录设备主行确实把 shortUa 结果塞进 <b>（因此靠容器继承折行）", () => {
  assert.match(account, /class="acct-session-main"><b>\$\{esc\(shortUa\(s\.userAgent\)\)\}<\/b>/, "设备主行应转义渲染 shortUa");
  assert.match(account, /class="acct-session-main">[\s\S]*?当前设备/, "当前设备标记仍在主行内");
});
