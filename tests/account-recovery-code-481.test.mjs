// v3.5.481 契约：账号页「重新生成找回码」在窄屏（≤480 宽）必须让 14 位找回码整串单行显示。
// 缺陷：320×480@130% 下，登录后的找回码 .acct-recovery 嵌在 .acct-block（左右各 12px 内边距）里，
// 内容宽只剩 198.8px；22.1px 等宽字 + 2px 字距自然宽 214.2px，被 word-break:break-all 折成
// 「12 个字符 + 2 个字符」两行（真实账号服务实测 Range 两段：183.6px 与 30.6px），像断码。
// 修法：窄屏媒体查询里 .acct-code 字距收到 0.5px，自然宽约 193.2px，整串单行居中。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const account = fs.readFileSync(path.join(ROOT, "js/account.js"), "utf8");
const auth = fs.readFileSync(path.join(ROOT, "server/auth.mjs"), "utf8");

test("① 窄屏媒体查询里 .acct-code 必须收紧字距（0.5px），避免 14 位找回码折成 12+2", () => {
  const rules = [...style.matchAll(/\.acct-code\s*\{([^}]*)\}/g)];
  assert.ok(rules.length >= 2, "css/style.css 应同时有宽屏基础规则与窄屏覆盖规则");
  const narrow = rules.at(-1);
  const body = narrow[1];
  assert.match(body, /font-size:\s*calc\(17px \* var\(--ui-scale,\s*1\)\)/, "窄屏找回码字号应为 17px × 界面缩放");
  assert.match(body, /letter-spacing:\s*0\.5px/, "窄屏找回码字距必须收到 0.5px，14 位才能单行放下");
  const ctx = style.slice(Math.max(0, narrow.index - 600), narrow.index);
  assert.match(ctx, /@media\s*\(max-width:\s*480px\)\s*\{/, "0.5px 字距规则必须位于 max-width:480px 媒体查询内，宽屏保持 2px");
});

test("② 发布用 css/style.min.css 已同步压缩规则", () => {
  assert.match(minCss, /\.acct-code\{font-size:calc\(17px \* var\(--ui-scale, 1\)\);letter-spacing:\.5px\}/,
    "style.min.css 缺少窄屏 .acct-code 字距规则（构建未同步）");
  // 宽屏仍保留原字距，避免把桌面端找回码的字间距一起改掉
  assert.match(minCss, /\.acct-code\{[^}]*letter-spacing:2px[^}]*\}/, "宽屏 .acct-code 基础字距 2px 不应被改掉");
});

test("③ 触发路径仍在：登录后「重新生成找回码」会把 4-4-4 共 14 位码渲染进 .acct-code", () => {
  assert.match(account, /data-acct-form="recovery"[\s\S]*?重新生成找回码/,
    "账号页应保留「重新生成找回码」表单入口");
  assert.match(account, /state\.recoveryCode\s*\?\s*`<div class="acct-recovery"><div class="acct-code">\$\{esc\(state\.recoveryCode\)\}<\/div>/,
    "找回码应继续渲染进 .acct-recovery > .acct-code 容器");
  assert.match(auth, /generateRecoveryCode[\s\S]*?RECOVERY_ALPHABET\[crypto\.randomInt\(0,\s*RECOVERY_ALPHABET\.length\)\][\s\S]*?for \(let g = 0; g < 3; g \+= 1\)/,
    "找回码生成逻辑应保持 3 组 × 4 位（共 14 字符含连字符），与样式单行宽度依据一致");
});
