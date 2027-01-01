/* ========================================
   v3.5.467 契约：面板/视角浮层对比度盲区 + 扫描器裁剪修正 + 130% 字号扫描参数

   ① qa-contrast 面板清单原先写着两个不存在的 overlay key（settings/memory），设置面板只量到 2 个字，
      真正的 config/save/history/gallery/about 五个玩家必看面板从未扫过；
   ② 视角浮层 #perspective-layer 从未被任何场景打开，.perspective-tag 12px 粉字 0.5 实测 3.83；
   ③ 历史面板旧版本展开后 .h-old-tag 实测 4.05/4.08；关于页 .about-credits 实测 3.16；
   ④ 扫描器 rect 裁剪只夹视口、不夹滚动祖先，朋友圈第三张卡头像只露 7/36px 被量成 1.05 假红；
   ⑤ 新增 --ui-scale=1.3 / --font-scale=1.3 真实缩放扫描。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const style = read("css/style.css");
const about = read("js/ui/about-route.js");
const panels = read("js/ui/panels.js");
const tool = read("tools/qa-contrast.mjs");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => {
  const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b));
  return (hi + 0.05) / (lo + 0.05);
};
const over = (fg, a, bg) => fg.map((c, i) => c * a + bg[i] * (1 - a));
function ruleBody(src, sel) {
  const i = src.indexOf(sel);
  assert.ok(i >= 0, `找不到规则：${sel}`);
  const j = src.indexOf("}", i);
  return src.slice(i, j);
}
function parseRgba(s) {
  const m = /rgba?\(([^)]+)\)/.exec(s || "");
  assert.ok(m, `取不到颜色：${s}`);
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
}

test("① 视角浮层 .perspective-tag：0.5 旧值实测 3.83 不达标，已提到 ≥0.9 并复算 ≥4.5", () => {
  const body = ruleBody(style, ".perspective-tag {");
  const c = parseRgba(/color:\s*rgba?\([^)]+\)/.exec(body)?.[0]);
  assert.ok(c.a >= 0.9, `.perspective-tag alpha=${c.a} 太低，需 ≥0.9`);
  // 卡片渐变两端（40,20,55）→（60,30,75）
  for (const bg of [[40, 20, 55], [60, 30, 75]]) {
    const r = contrast(over(c.rgb, c.a, bg), bg);
    assert.ok(r >= 4.5, `.perspective-tag 对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例：旧 0.5 压 (60,30,75) 仅 3.60（实测 3.83）
  const old = contrast(over([255, 200, 220], 0.5, [60, 30, 75]), [60, 30, 75]);
  assert.ok(old < 4.0, `旧 0.5 应 <4.0，算得 ${old.toFixed(2)}`);
});

test("② 历史面板 .h-old-tag 与 .history-limit-note：旧 .42/.45 已提到 .66，深底 ≥8", () => {
  const tagBody = ruleBody(style, ".h-old-tag {");
  const tag = parseRgba(/color:\s*rgba?\([^)]+\)/.exec(tagBody)?.[0]);
  assert.ok(tag.a >= 0.6, `.h-old-tag alpha=${tag.a} 太低`);
  const noteBody = ruleBody(style, ".history-limit-note {");
  const note = parseRgba(/color:\s*rgba?\([^)]+\)/.exec(noteBody)?.[0]);
  assert.ok(note.a >= 0.6, `.history-limit-note alpha=${note.a} 太低`);
  for (const bg of [[16, 12, 24], [24, 20, 36]]) {
    assert.ok(contrast(over(tag.rgb, tag.a, bg), bg) >= 4.5, `.h-old-tag 对比度不足 bg=${bg.join(",")}`);
    assert.ok(contrast(over(note.rgb, note.a, bg), bg) >= 4.5, `.history-limit-note 对比度不足 bg=${bg.join(",")}`);
  }
  // 反例：旧 0.42 在 (16,12,24) 复算 4.08（实测 4.05/4.08）
  assert.ok(contrast(over([255, 255, 255], 0.42, [16, 12, 24]), [16, 12, 24]) < 4.5);
});

test("③ 关于页 .about-credits 内联色：旧 0.35 实测 3.16，已提到 ≥0.6", () => {
  const m = /class="about-credits"\s+style="color:rgba\(([^)]+)\)/.exec(about);
  assert.ok(m, "about-route.js 找不到 .about-credits 内联色");
  const p = m[1].split(",").map(Number);
  assert.ok(p[3] >= 0.6, `.about-credits alpha=${p[3]} 太低`);
  for (const bg of [[11, 12, 21], [24, 20, 36]]) {
    const r = contrast(over(p.slice(0, 3), p[3], bg), bg);
    assert.ok(r >= 4.5, `.about-credits 对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例：旧 0.35 压实测底 (11,12,21) 约 3.2
  assert.ok(contrast(over([255, 255, 255], 0.35, [11, 12, 21]), [11, 12, 21]) < 3.5);
  assert.ok(!about.includes("rgba(255,255,255,0.35);margin-top:22px;"), "旧 0.35 不应残留");
});

test("④ 结局图鉴解锁卡片 note：旧 0.55 复算 4.35，已提到 0.78 并让造数真正解锁 4 个结局", () => {
  assert.ok(!panels.includes("color:rgba(255,216,228,0.55);\">${escapeHtml(e.note)}"), "旧 0.55 note 不应残留");
  const m = /color:rgba\(255,224,236,([\d.]+)\);\">\$\{escapeHtml\(e\.note\)\}/.exec(panels);
  assert.ok(m, "找不到已提亮的图鉴 note 内联色");
  const a = Number(m[1]);
  assert.ok(a >= 0.7, `图鉴 note alpha=${a} 太低`);
  for (const bg of [[63, 35, 57], [70, 40, 60]]) {
    const r = contrast(over([255, 224, 236], a, bg), bg);
    assert.ok(r >= 4.5, `图鉴 note 对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例：旧 0.55 在 (63,35,57) 复算 4.35
  assert.ok(contrast(over([255, 216, 228], 0.55, [63, 35, 57]), [63, 35, 57]) < 4.5);
  // ENDINGS 是 script.js 顶层 const，不在 window 上；工具必须用 typeof 词法绑定读取
  assert.match(tool, /typeof ENDINGS !== "undefined" \? ENDINGS : \(window\.ENDINGS \|\| \[\]\)/);
});

test("⑤ qa-contrast：12 个真实面板 key、视角场景、滚动裁剪与非整块可见跳过、--ui-scale=1.3", () => {
  // 无效 key settings/memory 不再出现在 PANELS 数组里
  assert.match(tool, /const PANELS = \["config", "save", "load", "history", "gallery", "about", "keywords", "cg", "flowchart", "stats", "moments", "inbox"\]/);
  assert.ok(!/const PANELS = \[[^\]]*"settings"/.test(tool), "PANELS 里不应再有无效 key settings");
  assert.ok(!/const PANELS = \[[^\]]*"memory"/.test(tool), "PANELS 里不应再有无效 key memory");
  assert.match(tool, /needScene\("perspective"\)/);
  assert.match(tool, /gotoNode\("prologue_8"\)/);
  assert.match(tool, /#perspective-btn/);
  assert.match(tool, /关于面板·滚到底/, "关于面板必须滚到底量鸣谢");
  assert.match(tool, /朋友圈面板·滚到底/, "朋友圈面板必须滚到底量后几张动态");
  // 滚动祖先裁剪 + 累计面积<60% 跳过（朋友圈头像假红回归）
  assert.match(tool, /overflowX|overflowY/, "rects 裁剪需要检查滚动/裁剪祖先");
  assert.match(tool, /w \* h < Math\.max\(1, r\.width \* r\.height\) \* 0\.6/, "只露一小条的元素应跳过");
  // 130% 字号参数（两个名字都支持）
  assert.match(tool, /arg\("ui-scale", arg\("font-scale", "1"\)\)/);
  assert.match(tool, /Math\.min\(1\.3, Math\.max\(0\.9, Math\.round\(n \* 100\) \/ 100\)\)/);
  assert.match(tool, /window\.Saves\.__qaFontScalePatched/);
  assert.match(tool, /document\.documentElement\.style\.setProperty\("--ui-scale", String\(s\)\)/);
});
