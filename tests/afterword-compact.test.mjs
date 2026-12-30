// v3.5.449 契约：后日谈三层（回信分拣 / 纸条墙 / 校刊校对）在「矮屏 + 界面字号放大」下，
// 中间滚动区必须留得下一张卡。
// 背景：这三层是同一个双列匹配工厂产出的同构卡（`{kind}-card` 竖排 prompt / hint / progress /
// columns / info / actions），v3.5.402 刻意把滚动交给 columns、`确认`按钮常驻卡底。但 columns 是
// 唯一的 flex:1 可收缩项：字号放大后 header / info / 按钮全变高，收缩全部落在它身上 ——
// 320×480@130% 实测校对层 columns 只剩 49px（内容 1432px），一张 146px 的稿件卡连顶边都看不全，
// 要滑 30 次才能做完 6 条；分拣与纸条墙只剩 70px。想放大的玩家反而看得更少。
// 修法沿用项目既定手法：按 --ui-scale 做**反向补偿**（v3.5.445 涂色 / v3.5.448 选项层同款），
// 100% 档一分不动，放大后按比例收回卡片内边距与 header 间距，把高度还给滚动区。
// 本文件锁三件事：
//   ① 矮屏档（@media max-height:600px）里必须存在这组反向补偿，且三层的选择器都在；
//   ② hint / progress / info 的上下间距同样要收（hint 是 130% 下最大的一块空白，实测 70px）；
//   ③ 补偿只能挂在矮屏档里 —— 宽敞布局（390×844 / 桌面）不许被这套紧凑值污染。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gamesCss = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");

/** 取包含 v3.5.449 反向补偿的那段（从它所在的 `@media` 头到下一个 `@media` 头） */
function compactBlock(css) {
  const anchor = ".triage-card, .wall-card, .proofread-card {";
  const at = css.indexOf(anchor);
  assert.ok(at >= 0, "css 里找不到 v3.5.449 的三层反向补偿块 —— 后日谈三层在 130% 下又会只剩 49px");
  const mediaAt = css.lastIndexOf("@media", at);
  assert.ok(mediaAt >= 0, "这段补偿不在任何 @media 里 —— 会污染宽敞布局");
  const head = css.slice(mediaAt, css.indexOf("{", mediaAt));
  assert.ok(/max-height:\s*600px/.test(head),
    `这段补偿挂在了「${head.trim()}」里，但问题只发生在矮屏（max-height:600px）`);
  const next = css.indexOf("@media", at);
  return css.slice(at, next < 0 ? css.length : next);
}

test("矮屏档：后日谈三层的卡片内边距按界面字号反向补偿", () => {
  const blk = compactBlock(gamesCss);
  const sel = /padding:\s*calc\(28px\s*-\s*\(var\(--ui-scale,\s*1\)\s*-\s*1\)\s*\*\s*\d+(?:\.\d+)?px\)/;
  assert.ok(sel.test(blk),
    "缺 `padding: calc(28px - (var(--ui-scale,1) - 1) * Npx)` —— 130% 下卡片上下内边距白吃 40px 高度");
});

test("矮屏档：hint / progress / info 的上下间距也按字号收回", () => {
  const blk = compactBlock(gamesCss);
  const hint = /\.triage-hint,\s*\.wall-hint,\s*\.proofread-hint\s*\{[^}]*margin-top:\s*calc\(10px\s*-\s*\(var\(--ui-scale,\s*1\)\s*-\s*1\)/;
  const prog = /\.triage-progress,\s*\.wall-progress,\s*\.proofread-progress\s*\{[^}]*margin-bottom:\s*calc\(14px\s*-\s*\(var\(--ui-scale,\s*1\)\s*-\s*1\)/;
  const info = /\.triage-info,\s*\.wall-info,\s*\.proofread-info\s*\{[^}]*margin-top:\s*calc\(14px\s*-\s*\(var\(--ui-scale,\s*1\)\s*-\s*1\)/;
  assert.ok(hint.test(blk), "缺 hint 上下间距的反向补偿 —— hint 在 130% 下高 70px，是全层最大的一块空白");
  assert.ok(prog.test(blk), "缺 progress 下间距的反向补偿");
  assert.ok(info.test(blk), "缺 info 上间距的反向补偿");
});

test("这套紧凑值只在矮屏档里生效，宽敞布局不许被污染", () => {
  const blk = compactBlock(gamesCss);
  const outside = gamesCss.slice(0, gamesCss.indexOf(blk)) + gamesCss.slice(gamesCss.indexOf(blk) + blk.length);
  assert.ok(!/padding:\s*calc\(28px\s*-/.test(outside),
    "反向补偿漏到了矮屏档外面 —— 390×844 与桌面的卡片内边距会被一起改小");
});
