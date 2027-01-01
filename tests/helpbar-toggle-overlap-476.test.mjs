/* ========================================
   v3.5.476 契约：玩法说明条收起胶囊「展开」按钮压住「怎么玩」标题

   现象：窄屏（≤480 宽或 ≤600 高）媒体查询给 .gh-toggle 加 padding:12px 10px + margin:-12px -10px
   把热区撑到 40px，但左负 margin 把按钮拉进 .gh-head 的 6px gap 4px：
   320 宽实测 100% title.right 61 / toggle.left 57；130% title.right 71.8 / toggle.left 67.8，均重叠 4px。
   键盘焦点描边（outline offset 3 + width 3 = 向外 6px）直接盖住「怎么玩」的「玩」字。
   修：收起态 .gh-toggle margin-left:0、.gh-head gap:10px，胶囊 max-width 放宽到 calc(100vw - 20px)
   防 130% 宽 253.5px 顶到 78vw=249.6px 上限折行；按钮仍保 padding 12px 10px + 44×40 热区。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const css = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (sel) => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(`${esc}\\s*\\{([^{}]*)\\}`).exec(css);
  return m ? m[1] : "";
};

test("① 收起态取消 .gh-toggle 左负 margin 并把标题列间距加到 10px", () => {
  const toggle = rule(".game-help-bar.collapsed .gh-toggle");
  assert.match(toggle, /margin-left\s*:\s*0\s*;/, "收起态必须 margin-left:0，否则左负 margin 拉进标题");
  assert.match(toggle, /min-height\s*:\s*40px\s*;/, "触控热区高度不能缩水");
  assert.match(toggle, /min-width\s*:\s*44px\s*;/, "触控热区宽度不能缩水");
  const head = rule(".game-help-bar.collapsed .gh-head");
  assert.match(head, /gap\s*:\s*10px\s*;/, "标题与展开之间留 10px，焦点描边（向外 6px）不贴字");
});

test("② 收起胶囊放宽 max-width，130% 下不因 78vw 上限折成两行", () => {
  const bar = rule(".game-help-bar.collapsed");
  assert.match(bar, /max-width\s*:\s*calc\(100vw - 20px\)\s*;/, "收起胶囊宽度上限应为视口减左右各 10px");
  assert.match(bar, /gap\s*:\s*0 16px\s*;/, "与跳过按钮的列间距 16px 保留，避免热区/焦点框相压");
});

test("③ 原 40px 热区补偿仍在（只取消左边负 margin，不改按钮尺寸）", () => {
  assert.match(css, /\.gh-toggle\s*\{[^}]*padding\s*:\s*12px 10px[^}]*margin\s*:\s*-12px -10px/, "媒体查询应保留 .gh-toggle 热区 padding/margin 规则");
  assert.match(css, /\.game-help-bar\.gh-modal \.gh-toggle\s*\{[^}]*margin\s*:\s*0\s*;/, "模态说明卡按钮仍还原正常盒模型");
});
