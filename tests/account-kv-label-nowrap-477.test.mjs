/* ========================================
   v3.5.477 契约：账号面板键值行标签被压成折行

   现象：320×480@130% 下 .acct-kv 的左侧标签未禁止收缩；右侧值一长（云端更新时间/本机存档时间/
   「待同步」说明），左侧标签就被 flex 压窄 0.4~4px：
   云端更新时间 93.2/93.6、本机存档 58.7/62.4、待同步 42.6/46.8，分别被拆成两行（「云端更新时/间」）。
   修：.acct-kv > span 固定不缩不折（flex:0 0 auto + white-space:nowrap），
   右侧 b 独立收缩 + min-width:0 + overflow-wrap:anywhere 断词。
   实测 130% 三处标签均恢复 1 行，body 299/299、文档 320/320、0 溢出。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const min = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const rule = (css, sel) => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(`${esc}\\s*\\{([^{}]*)\\}`).exec(css);
  return m ? m[1] : "";
};

test("① 账号键值行标签固定不收缩、不折行", () => {
  const span = rule(src, ".acct-kv > span");
  assert.match(span, /flex\s*:\s*0 0 auto\s*;/, "标签 span 不能参与 flex 收缩");
  assert.match(span, /white-space\s*:\s*nowrap\s*;/, "标签不得折行");
});

test("② 右侧值独立收缩并允许长串断词", () => {
  const b = rule(src, ".acct-kv b");
  assert.match(b, /min-width\s*:\s*0\s*;/, "右侧值必须允许收缩到容器内");
  assert.match(b, /overflow-wrap\s*:\s*anywhere\s*;/, "超长连续串要能断行不撑宽面板");
  assert.match(b, /text-align\s*:\s*right\s*;/, "右侧值仍保持右对齐");
  const kv = rule(src, ".acct-kv");
  assert.match(kv, /gap\s*:\s*12px\s*;/, "标签与值间距保持 12px");
});

test("③ 发布用的 style.min.css 已同步修复", () => {
  assert.match(min, /\.acct-kv>span\{flex:0 0 auto;white-space:nowrap\}/, "压缩样式缺少标签不折行规则");
  assert.match(min, /\.acct-kv b\{[^}]*min-width:0[^}]*overflow-wrap:anywhere/, "压缩样式缺少右侧值收缩/断词规则");
});
