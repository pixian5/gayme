/* ========================================
   v3.5.350 契约：触控 40px 底线要覆盖「浮层之外」的界面
   —— 背景：v3.5.198 的 40px 底线只写在 `#overlay` 里面，CG 大图查看器、回信卡、关于页这些
      不在 #overlay 里的界面一直是「看得见、点不准」（实测 CG 翻页 39px、关闭 38px、
      回信卡「稍后回复」29px、关于页折叠标题 24px、署名外链 17px）。
   —— 这些断言只锁「做法与数字」，具体几何（命中区边界、是否抢邻居的点击）由
      qa-results/tap-geom-350-*.json 与 tmp-350opt.mjs 实测把关。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const css = read("css/style.css");
const panels = read("js/ui/panels.js");
const about = read("js/ui/about-route.js");

/* 取出 `@media (pointer: coarse), (max-width: 480px) { ... }` 这一段（触控底线所在的块） */
function coarseBlock(src) {
  const start = src.indexOf("@media (pointer: coarse), (max-width: 480px) {");
  assert.notEqual(start, -1, "找不到触控底线媒体查询块");
  let i = src.indexOf("{", start), depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") {
      depth--;
      if (depth === 0) return src.slice(i, j + 1);
    }
  }
  throw new Error("媒体查询块未闭合");
}

test("触控底线：全局 40px 基线仍在（v3.5.198 不许被后来者改松）", () => {
  const blk = coarseBlock(css);
  assert.match(blk, /#overlay button,\s*\n\s*#overlay \[role=button\],\s*\n\s*#overlay select \{ min-height: 40px; min-width: 40px; \}/);
});

test("触控底线：CG 大图查看器的按钮补到 40px 盒子", () => {
  const blk = coarseBlock(css);
  assert.match(blk, /#cg-viewer-layer button \{ min-height: 40px; min-width: 40px; \}/);
});

test("触控底线：回信卡「稍后回复」用透明命中区，盒子不撑高", () => {
  const blk = coarseBlock(css);
  assert.match(blk, /#inbox-reply-layer button\.inbox-later \{ position: relative; \}/);
  assert.match(blk, /#inbox-reply-layer button\.inbox-later::after \{\s*\n\s*content: ""; position: absolute; left: 0; right: 0; top: -6px; bottom: -5px;/);
  /* 按钮必须挂上这个类，否则上面两条规则是死规则 */
  assert.match(panels, /later\.className = "inbox-later";/);
  /* 上边距必须 ≥ 上扩的 6px，否则会盖住上方「选项」按钮的底边（实测 4px 时盖住 2px，点选项反而触发稍后回复） */
  const m = panels.match(/later\.style\.cssText = "margin-top:(\d+)px;padding:6px 14px;/);
  assert.ok(m, "找不到「稍后回复」的内联样式");
  assert.ok(Number(m[1]) >= 6, `上边距 ${m[1]}px 小于命中区上扩量 6px，会抢走上方选项的点击`);
});

test("触控底线：关于页折叠标题用透明命中区，details 高度不变", () => {
  const blk = coarseBlock(css);
  assert.match(blk, /#about-changelog > summary \{ position: relative; \}/);
  assert.match(blk, /#about-changelog > summary::after \{\s*\n\s*content: ""; position: absolute; left: 0; right: 0; top: -8px; bottom: -8px;/);
});

test("触控底线：署名外链提命中区但行间不重叠（行距 × 字号 > 链接高）", () => {
  const blk = coarseBlock(css);
  assert.match(blk, /#overlay a\.about-credit \{ display: inline-block; padding: 6px 3px; \}/);
  const m = blk.match(/#overlay p\.about-credits \{ line-height: ([\d.]+); \}/);
  assert.ok(m, "找不到署名行距规则");
  /* 署名 12px 字 + 上下各 6px 内边距 = 24px 内容高；行距必须是 2.6 倍 12px = 31.2px 才不互相压 */
  assert.ok(Number(m[1]) * 12 > 24 + 2, `行距 ${m[1]} × 12px 不足以隔开 24px 高的链接`);
  assert.equal((about.match(/class="about-credit"/g) || []).length, 6, "署名外链应恰好 6 个（缺类名就等于没修）");
  assert.equal((about.match(/class="about-credits"/g) || []).length, 1, "署名段落缺 class=\"about-credits\"");
});
