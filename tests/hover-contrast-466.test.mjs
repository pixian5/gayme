/* ========================================
   v3.5.466 契约：真实悬停态（:hover）对比度普查 + 本轮揪出的三处低对比

   ① --states 扫描器：新增悬停态扫描并修两个扫描器自身 bug
      - 默认态 scan() 恢复时以前直接 removeProperty("color")，会把元素原有的内联
        style="color:#1a1020" 删掉（收件箱头像在后面的悬停扫描里变白字 1.77 假红）→
        必须保存/恢复原内联值；
      - 顶部图标按钮（📩/⚙️/▶▶ 等）直接文本是纯 emoji/符号，不受 CSS color 控制，
        不该按正文 4.5:1 判 → 跳过纯符号直接文本。
   ② 标题页 / 结局按钮悬停：原 rgba(216,112,144,.6)→rgba(180,80,160,.6) 上白字
      1280×800 实测 4.45 < 4.5 → 改深玫红/深紫（0.92 不透明），白字压最亮底也 ≥5:1。
   ③ 气味闪回选项按钮悬停：原浅绿渐变（0.6/0.5）配近白字 #f0f8e0，在层底 (20,30,20)
      复算最浅侧 3.25:1 → 改深绿 0.95 不透明，最浅侧 ≥6.9:1。
   ④ 关键词面板折叠提示：11px「· 点开」rgba(255,200,220,0.45) 在深底实测 3.43 < 4.5，
      同段里还有 0.55 紫色提示（复算 3.52）与展开后的 0.5 箭头/0.34 问号 → 提 alpha 到合规，
      并把展开态纳入 panels 场景（关键词面板·展开）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const style = read("css/style.css");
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
function gradientStops(body) {
  const m = /background:\s*linear-gradient\([^,]+,\s*([^)]+(?:\)[^,]*)?)\s*,\s*([^)]+\))/.exec(body)
    || /background:\s*linear-gradient\([^,]+,\s*(rgba?\([^)]+\))\s*,\s*(rgba?\([^)]+\))\s*\)/.exec(body);
  assert.ok(m, `解析不到双端渐变：${body.slice(0, 120)}`);
  return [parseRgba(m[1]), parseRgba(m[2])];
}

test("① 标题页/结局按钮悬停：白字压最亮底（纯白）也 ≥4.5，旧 0.6 渐变在实测底 170,95,139 上只有 4.45", () => {
  const titleHover = ruleBody(style, ".title-menu button:hover {");
  const stops = gradientStops(titleHover);
  for (const st of stops) {
    assert.ok(st.a >= 0.9, `标题页悬停渐变 alpha ${st.a} 太低（需 ≥0.9 才有余量）`);
    for (const bg of [[20, 10, 20], [155, 117, 107], [255, 255, 255]]) {
      const r = contrast([255, 255, 255], over(st.rgb, st.a, bg));
      assert.ok(r >= 4.5, `标题页悬停白字对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
    }
  }
  // 反例自检：旧渐变 0.6 压实测底 170,95,139 确实是 4.45 < 4.5
  const oldRatio = contrast([255, 255, 255], [170, 95, 139]);
  assert.ok(oldRatio < 4.5 && Math.abs(oldRatio - 4.45) < 0.02, `旧实测对比度应约 4.45，算得 ${oldRatio.toFixed(2)}`);
  // 结局按钮悬停同步为深底高不透明
  const endHover = ruleBody(style, ".ending-actions button:hover {");
  assert.match(endHover, /rgba\(154,\s*58,\s*94,\s*0\.92\)/);
  assert.match(endHover, /rgba\(108,\s*42,\s*120,\s*0\.92\)/);
});

test("② 气味闪回选项按钮悬停：近白字 #f0f8e0 在层底 (20,30,20) 与最亮白底都 ≥4.5", () => {
  const hover = ruleBody(style, ".scent-recall-btn:hover {");
  const stops = gradientStops(hover);
  const text = [240, 248, 224];
  for (const st of stops) {
    assert.ok(st.a >= 0.95, `气味悬停渐变 alpha ${st.a} 应 ≥0.95`);
    for (const bg of [[20, 30, 20], [40, 50, 40], [255, 255, 255]]) {
      const r = contrast(text, over(st.rgb, st.a, bg));
      assert.ok(r >= 4.5, `气味悬停近白字对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
    }
  }
  // 反例自检：旧浅绿 0.6 压层底 (20,30,20) 只有 3.25
  const old = contrast(text, over([180, 220, 150], 0.6, [20, 30, 20]));
  assert.ok(old < 4.5, `旧气味悬停 0.6 应 <4.5，算得 ${old.toFixed(2)}`);
});

test("②b 折纸玩法 .fd-action:hover 下 11px 说明文字：0.5 实测 4.38/4.46 < 4.5，已提到 0.62", () => {
  const gamesCss = read("css/games.css");
  const body = ruleBody(gamesCss, ".fd-action-desc {");
  const c = parseRgba(/color:\s*rgba?\([^)]+\)/.exec(body)?.[0]);
  assert.ok(c.a >= 0.6, `.fd-action-desc alpha 只有 ${c.a}，悬停底上不够`);
  // 实测悬停底 (60,51,39) / (57,49,38)
  for (const bg of [[60, 51, 39], [57, 49, 38], [40, 34, 26]]) {
    const r = contrast(over(c.rgb, c.a, bg), bg);
    assert.ok(r >= 4.5, `.fd-action-desc 悬停对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例：旧 0.5 压实测底 (60,51,39) 为 4.38
  const oldR = contrast(over([255, 255, 255], 0.5, [60, 51, 39]), [60, 51, 39]);
  assert.ok(oldR >= 4.3 && oldR < 4.5, `旧 0.5 对比度应约 4.38，算得 ${oldR.toFixed(2)}`);
});

test("③ 关键词面板折叠提示 alpha 已提够：0.45 实测 3.43 / 紫色 0.55 复算 3.52 都不再出现", () => {
  assert.ok(!panels.includes("rgba(255,200,220,0.45)"), "11px 粉提示的 0.45 已不合规，不应残留");
  assert.ok(!panels.includes("rgba(255,200,220,0.5);letter-spacing:1px;\">还差"), "还差 N 个关键词仍用 0.5，应提到 0.68");
  const purple = parseRgba("rgba(200,168,224,0.75)");
  for (const bg of [[7, 5, 13], [48, 32, 58]]) {
    const r = contrast(over(purple.rgb, purple.a, bg), bg);
    assert.ok(r >= 4.5, `紫色折叠提示对比度 ${r.toFixed(2)} < 4.5（bg=${bg.join(",")}）`);
  }
  // 反例：旧紫色 0.55 在深底 7,5,13 确实不达标
  const oldPurple = contrast(over([200, 168, 224], 0.55, [7, 5, 13]), [7, 5, 13]);
  assert.ok(oldPurple < 4.5, `旧紫色 0.55 应 <4.5，算得 ${oldPurple.toFixed(2)}`);
  assert.match(panels, /color:rgba\(255,200,220,0\.68\);">\$\{composeLackOpen \? " · 收起" : " · 点开"\}/);
  assert.match(panels, /color:rgba\(255,216,138,0\.65\);">\$\{composeDoneOpen/);
  assert.match(panels, /color:rgba\(200,168,224,0\.75\);">\$\{composeMemOpen/);
});

test("④ qa-contrast --states：悬停扫描 + 内联样式保存恢复 + 跳过纯 emoji + 对话选项与关键词展开态", () => {
  assert.match(tool, /--states/, "缺少 --states 开关说明");
  assert.match(tool, /const STATES = process\.argv\.includes\("--states"\)/);
  assert.match(tool, /async function scanHoverStates\(label\)/);
  assert.match(tool, /e\.dataset\.qaPrevColor = e\.style\.getPropertyValue\("color"\)/, "默认态隐藏前要保存原内联 color");
  assert.match(tool, /restore\(e, "color", "qaPrevColor"\)/, "恢复时要按原内联值恢复而不是一律 removeProperty");
  assert.match(tool, /\[\\p\{L\}\\p\{N\}\]\/u\.test\(direct\)/, "纯 emoji/符号直接文本应跳过");
  assert.match(tool, /对话页·选项/, "dialog 场景应量到真实选项页");
  assert.match(tool, /window\.__game\.gotoNode\("day2_choice"\)/);
  assert.match(tool, /关键词面板·展开/, "keywords 面板应把折叠段展开后再扫");
  assert.match(tool, /needScene\("scent"\)/, "应新增气味闪回场景覆盖 .scent-recall-btn:hover");
  assert.match(tool, /d4_scent_recall/, "气味闪回场景要真实进入 d4_scent_recall 触发层");
});
