// v3.5.431 契约：信件层打开时必须收起对话框，对白改由「上一句」引用承载。
// 缺陷：showLetter 打开 #choices（inset:0 全屏层，rgba(10,8,18,0.66) + blur(4px)）时没有收起 #dialog-box，
// 本节点刚打完的对白整块留在暗层底下；320×480@130% 实测对话框 316~466 与选项按钮完全重叠，
// 正文中心的 elementFromPoint 直接是 BUTTON#.choice-btn —— 玩家看到「按钮压着半透明灰字」，
// 既读不全又显脏（qa-results/click-fail-431diag2-155.png）。
// 修法：①.showLetter 里收起 #dialog-box；②prompt 下插入 .letter-lastline 引用（两行截断）；
// ③选项/信件层打开时淡出日期条与好感心条（原来「你的回信——」被两者夹住）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("showLetter 打开信纸层时收起对话框", () => {
  const at = engine.indexOf("function showLetter(");
  assert.ok(at > 0, "要有 showLetter");
  const body = engine.slice(at, at + 2200);
  assert.match(body, /el\.dialogBox\.classList\.add\("hidden"\)/, "信件层必须收起 #dialog-box");
  // 顺序：先在信纸层里补「上一句」，再收起对话框（收起在前会让 dialogText 提前失去布局也没关系，
  // 但 readable 顺序是「引用已入层 → 再藏原文」，避免中间出现一帧空屏）
  assert.ok(body.indexOf("letter-lastline") < body.indexOf('el.dialogBox.classList.add("hidden")'), "引用行要先入层");
});

test("「上一句」引用取自对话框正文，两行截断且不挡点击", () => {
  assert.match(engine, /const lastLine = \(\(el\.dialogText && el\.dialogText\.textContent\) \|\| ""\)\.trim\(\)/, "取正文文本");
  assert.match(engine, /quote\.className = "letter-lastline"/, "class 固定，便于契约钉住");
  assert.match(engine, /上一句：\$\{lastLine\}/, "文案要明确是上一句");
  assert.match(css, /\.letter-lastline\s*\{/, "样式必须在");
  assert.match(css, /-webkit-line-clamp: 2;/, "两行截断，长对白不撑爆信纸");
  assert.match(css, /pointer-events: none;/, "引用行不参与点击（否则会挡住信纸按钮）");
});

test("选项/信件层打开时淡出日期条与好感心条", () => {
  assert.match(css, /#game:has\(#choices:not\(\.hidden\)\) #day-bar/, "日期条规则要在");
  assert.match(css, /#game:has\(#choices:not\(\.hidden\)\) #heart-bar/, "心条规则要在");
  const at = css.indexOf("#game:has(#choices:not(.hidden)) #day-bar");
  const block = css.slice(at, at + 300);
  assert.match(block, /opacity: 0 !important;/, "必须真的淡出（过渡期也不能参与视觉）");
});

test("探针已挂进命令表", () => {
  assert.match(pkg, /"qa:letter-layer"/, "package.json 要有 qa:letter-layer");
});

test("软键盘弹出时「上一句」让位（v3.5.432 回归防线）", () => {
  // 431 的引用行让自由写信界面高 36px，键盘弹出后「✉ 寄出」被顶出可见区（defects 1l inView=false）
  assert.match(css, /#choices\.kb-open \.letter-lastline \{ display: none; \}/, "kb-open 必须收起引用行");
});
