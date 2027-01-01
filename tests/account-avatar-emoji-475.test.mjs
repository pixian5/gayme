/* ========================================
   v3.5.475 契约：账号头像把 emoji 昵称截成半个代理对

   现象：服务端 validNickname() 用 Array.from 按码点允许 1–24 个字符，昵称可以保存 emoji；
   旧实现 <div class="acct-avatar">${esc((u.nickname || u.username).slice(0, 1))}</div>
   用 UTF-16 码元 slice(0, 1)，emoji（如 🌸）只取到高代理项，头像显示为乱码/替换符。
   修法：新增 avatarChar(user)，用 Array.from(name)[0] 按码点取首字符，取不到时回退 "?"。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");

function loadAvatarChar() {
  const m = /function avatarChar\(user\) \{([\s\S]*?)\n  \}/.exec(account);
  assert.ok(m, "js/account.js 缺少 avatarChar()");
  return new Function("user", m[1]);
}

test("① 账号头像改用按码点取首字符的 avatarChar(u)，不再对昵称直接 slice(0, 1)", () => {
  assert.match(account, /<div class="acct-avatar">\$\{esc\(avatarChar\(u\)\)\}<\/div>/, "头像应通过 avatarChar(u) 渲染并转义");
  assert.doesNotMatch(account, /\.slice\(0, 1\)\)\}<\/div>/, "不应再对 (nickname || username) 做 UTF-16 slice(0, 1)");
});

test("② emoji 昵称取到完整首字符（单一码点，无孤立代理项）", () => {
  const avatarChar = loadAvatarChar();
  const flower = avatarChar({ nickname: "🌸小樱", username: "sakura_user" });
  assert.equal(flower, "🌸");
  assert.equal(Array.from(flower).length, 1);
  assert.equal(flower.length, 2, "完整 emoji 应由一对代理项组成");
  assert.equal(flower.charCodeAt(0) >= 0xd800 && flower.charCodeAt(0) <= 0xdbff, true, "首码元应为合法高代理项");
  assert.equal(avatarChar({ nickname: "👨‍👩‍👧‍👦家庭", username: "family" }), "👨", "组合 emoji 至少取完整基础码点而非半个代理对");
});

test("③ 普通昵称、空昵称回退用户名、都为空回退 ?", () => {
  const avatarChar = loadAvatarChar();
  assert.equal(avatarChar({ nickname: "小明", username: "ming" }), "小");
  assert.equal(avatarChar({ nickname: "", username: "alice" }), "a");
  assert.equal(avatarChar({ nickname: "", username: "" }), "?");
  assert.equal(avatarChar(null), "?");
});
