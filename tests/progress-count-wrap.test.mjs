import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

/* v3.5.424：关键词面板「收集进度」计数串的横向溢出。
   病根不是宽度不够，而是**没有断行机会**：三段各自 white-space:nowrap 且彼此紧邻（中间没有文本节点），
   浏览器不会在 inline 边界处断行，于是 320×480@130% 整串 253px 硬塞进 229px，右端被卡片边切掉 24px。
   而「三段 top 相同」的旧判据把这种溢出判成通过（同一行恰恰是溢出时的样子）。
   这里锁住三件事：①段与段之间有真实空白；②段用 inline-block（可整体折行）；③判据脚本查溢出而不是查同行。*/
test("计数三段之间有真实空白、且是 inline-block（放得下才同行，放不下在「·」处折行）", () => {
  const i = panels.indexOf("关键词 ${unlocked.length}/${kwTotal}");
  assert.ok(i > 0, "应找到关键词面板的计数串");
  const seg = panels.slice(Math.max(0, i - 260), i + 420);
  // 段之间必须有空格文本节点，否则浏览器没有断行机会
  assert.match(seg, /<\/span> <span class="kw-prog-seg"/, "段与段之间应有真实空白字符");
  // 段自身不改回裸 inline + nowrap 的写法
  assert.ok(seg.includes('class="kw-prog-seg"'), "每段应带 .kw-prog-seg");
  const n = (seg.match(/class="kw-prog-seg"/g) || []).length;
  assert.equal(n, 3, `应有 3 个 .kw-prog-seg 段，实际 ${n}`);
});

test(".kw-prog-seg 是 inline-block + nowrap（整段一起折行，不把标签和数值拆开）", () => {
  const i = css.indexOf(".kw-prog-seg {");
  assert.ok(i > 0, "应有 .kw-prog-seg 规则");
  const rule = css.slice(i, css.indexOf("}", i) + 1);
  assert.match(rule, /display:\s*inline-block/, "段必须是 inline-block");
  assert.match(rule, /white-space:\s*nowrap/, "段内不允许拆行");
});

test("放得下普查查的是「不溢出」而不是「同一行」（旧判据会把溢出判成通过）", () => {
  const tool = fs.readFileSync(new URL("../tools/qa-copy-fit.mjs", import.meta.url), "utf8");
  assert.ok(tool.includes("segOverflowRight"), "普查应计算段的右端溢出量");
  assert.ok(tool.includes("holderFits"), "普查应检查计数容器自身无横向滚动");
  assert.ok(/scale:\s*0\.9/.test(tool) && /scale:\s*1\.3/.test(tool), "字号档应覆盖 0.9 与 1.3 两端");
  // 旧判据 sameLine 仍在输出里做展示可以，但不能单独决定通过
  const okLine = tool.split("\n").find((l) => /const ok =/.test(l));
  assert.ok(okLine && !/^const ok = r\.sameLine/.test(okLine.trim()), "通过条件不能只靠「同一行」");
});
