// v3.5.492 契约：气味描述弹窗 .scent-desc-popup 与织梦解读面板 .dw-reading 在窄屏/130% 字号下
// 必须给出明确宽度并限制最大高度。缺陷：两处都只写 position:absolute + left:50% + max-width，
// 没有 width，shrink-to-fit 可用宽度只有视口一半；320×480@130% 实测两者都只有 160px 宽（正文 94px），
// 气味弹窗高 513.5px 上下各裁约 17px；织梦解读高 569px 上下各裁 44.5px，「继续」按钮底 495.5 掉出
// 480 视口。修法同 v3.5.480 塔罗：明确宽度 + max-height + overflow-y:auto + border-box。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const gamesCss = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const direct = fs.readFileSync(path.join(ROOT, "js/games/direct.js"), "utf8");
const perception = fs.readFileSync(path.join(ROOT, "js/games/perception.js"), "utf8");
const gamekit = fs.readFileSync(path.join(ROOT, "js/gamekit.js"), "utf8");
const script = fs.readFileSync(path.join(ROOT, "js/script.js"), "utf8");
const cssNoComment = gamesCss.replace(/\/\*[\s\S]*?\*\//g, "");

function ruleBody(selector) {
  const m = new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`).exec(cssNoComment);
  assert.ok(m, `css/games.css 缺少 ${selector} 规则`);
  return m[1];
}

test("① 气味描述弹窗 .scent-desc-popup 必须有明确宽度、最大高度与内部滚动", () => {
  const body = ruleBody(".scent-desc-popup");
  assert.match(body, /width:\s*min\(460px,\s*calc\(100vw - 20px\)\)/, "弹窗需明确宽度（窄屏 100vw - 20px，宽屏 460px）");
  assert.match(body, /box-sizing:\s*border-box/, "border-box 防止 padding 把宽度撑出视口");
  assert.match(body, /max-height:\s*calc\(100vh - 16px\)/, "必须限制最大高度，长描述不得超出视口");
  assert.match(body, /overflow-y:\s*auto/, "超过最大高度时应可在弹窗内滚动");
  assert.ok(!/(^|[;{\s])width:\s*auto\b/.test(body), "不得退回 width:auto 的半屏 shrink-to-fit 写法");
});

test("② 织梦解读面板 .dw-reading 必须有明确宽度、最大高度与内部滚动", () => {
  const body = ruleBody(".dw-reading");
  assert.match(body, /width:\s*min\(540px,\s*calc\(100vw - 20px\)\)/, "解读面板需明确宽度（窄屏 100vw - 20px，宽屏 540px）");
  assert.match(body, /box-sizing:\s*border-box/, "border-box 防止 padding 把宽度撑出视口");
  assert.match(body, /max-height:\s*calc\(100vh - 16px\)/, "必须限制最大高度，长解读不得超出视口");
  assert.match(body, /overflow-y:\s*auto/, "超过最大高度时应可在面板内滚动");
  assert.ok(!/(^|[;{\s])width:\s*auto\b/.test(body), "不得退回 width:auto 的半屏 shrink-to-fit 写法");
});

test("③ 两处真实渲染路径与窄屏复现文案仍在（会走到对应弹窗）", () => {
  assert.match(direct, /desc\.className\s*=\s*"scent-desc-popup"/, "气味收集点击卡片应创建 .scent-desc-popup");
  assert.ok(script.includes("纸张被夜风吹得发干，混着一点墨。像被人翻过很多次。"), "剧本应保留匿名信气味描述文案（320 档窄弹窗复现依据）");
  assert.match(perception, /createShell\(\{\s*kind:\s*"dreamweave",\s*prefix:\s*"dw",\s*nodeId\s*\}\)/, "织梦壳应使用 prefix=dw（结果面板类名为 .dw-reading）");
  assert.match(gamekit, /reading\.className\s*=\s*`\$\{prefix\}-reading`/, "共享结果面板应按 prefix 生成 .dw-reading");
  assert.ok(script.includes("走廊尽头那人回头，是学姐。她手里那封信被风吹起，樱花盖住字迹，她在喊——你的名字。"), "剧本应保留完整梦 42 字解读文案（最长结算文案复测依据）");
});
