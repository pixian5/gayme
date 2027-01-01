// v3.5.479 契约：账号归属提示条 .acct-message 必须允许任意断点。
// 触发路径：本机存档属于其它账号（localStorage gayme_local_owner 存旧用户名）且本机有存档进度，
// 登录/注册当前账号后账号页显示归属冲突；再点「上传到云端」会走 doUpload 的 ownerMismatch 分支：
//   setMessage(`此浏览器上的存档属于账号 ${state.ownerMismatch}，请先在上方选择是否上传到当前账号`)
// 服务端用户名允许 3-20 位字母/数字/下划线，20 位无空格串在 320×480@130% 实测把提示条撑到 290/223，
// 文字溢出红框并让 #overlay-body 328/299 可横滑。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

test("① .acct-message 规则必须包含任意断点属性", () => {
  const m = /\.acct-message\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .acct-message 规则");
  assert.match(m[1], /overflow-wrap:\s*anywhere/, ".acct-message 必须 overflow-wrap:anywhere");
  assert.match(m[1], /word-break:\s*break-word/, ".acct-message 需要 word-break:break-word 兼容旧内核");
});

test("② 发布用 css/style.min.css 已同步压缩规则", () => {
  assert.match(minCss, /\.acct-message\{[^}]*overflow-wrap:anywhere[^}]*word-break:break-word[^}]*\}/,
    "style.min.css 中的 .acct-message 缺断点属性（构建未同步）");
});

test("③ 缺陷触发路径仍在：归属冲突手动上传把 ownerMismatch 拼进提示条", () => {
  assert.match(account, /setMessage\(`此浏览器上的存档属于账号 \$\{state\.ownerMismatch\}，请先在上方选择是否上传到当前账号`\)/,
    "doUpload 的 ownerMismatch 分支应继续给出含用户名的长提示");
  assert.match(account, /<div class="acct-message" role="status" aria-live="polite" hidden><\/div>/,
    "账号页应保留 .acct-message 容器");
});
