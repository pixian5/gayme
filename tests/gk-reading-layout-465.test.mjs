/* ========================================
   v3.5.465 契约：89 个 gamekit 玩法布局体检（320×480）揪出的两处窄屏横向溢出
   —— 背景：结算结果面板布局探针（qa-results/probe-gk-reading-layout.tmp.mjs）在 320×480 下量到
      breath       .breath-layer     scrollWidth 340 / clientWidth 320（+20px）
      constellation .constellation-layer scrollWidth 336 / clientWidth 320（+16px）
      —— 两处都发生在「初始玩法态」而不是结果面板：层横向可滚、可用区域被撑出屏幕。
   —— 根因：
      breath：.breath-layer padding 30 → 内容宽 320-60=260，而 .br-stage 写死 280px 宽 → 单侧溢出 10px。
      constellation：@media(max-width:768px) 把 .cs-stage 设为 90vmin（320 宽时 =288），
                     而 .constellation-layer padding 24 → 内容宽 272 → 单侧溢出 8px；
                     390×844 时 90vmin=351 > 390-48=342 同样溢出。
   —— 修法：两处 stage 宽度 cap 到 100%，用 aspect-ratio:1/1 + height:auto 保正方形。
   —— 同时修正 qa-contrast 的 --gk-reading：direct.js 的 10 个玩法自己画结算/直接跳节点，
      从不共用 shell.finish/showReading，之前的对比度扫描给它们注入了假结果面板；按文件是否含
      shell.finish 筛掉（89 → 79 个真实结果面板）。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const css = read("css/games.css");
const tool = read("tools/qa-contrast.mjs");

function ruleBody(src, sel) {
  const i = src.indexOf(sel);
  assert.ok(i >= 0, `找不到规则：${sel}`);
  const j = src.indexOf("}", i);
  return src.slice(i, j);
}

/* 取 @media (max-width: 768px) 这一整块（花括号配对） */
function mobileBlock(src) {
  const start = src.indexOf("@media (max-width: 768px) {");
  assert.notEqual(start, -1, "找不到 @media (max-width: 768px) 块");
  let depth = 0;
  const i = src.indexOf("{", start);
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") {
      depth--;
      if (depth === 0) return src.slice(i, j + 1);
    }
  }
  throw new Error("媒体查询块未闭合");
}

test("① breath 的 .br-stage 宽度 cap 到 100%（旧写死 280px 在 320×480 内容宽 260 下溢出 20px）", () => {
  const body = ruleBody(css, ".br-stage {");
  assert.match(body, /width:\s*min\(\s*280px\s*,\s*100%\s*\)/, ".br-stage 宽度应为 min(280px, 100%)");
  assert.match(body, /aspect-ratio:\s*1\s*\/\s*1/, ".br-stage 应用 aspect-ratio: 1 / 1 保持正方形");
  assert.match(body, /height:\s*auto/, ".br-stage 高度应交还 aspect-ratio（height: auto）");
  assert.doesNotMatch(body, /width:\s*280px;/, "旧固定宽 280px 是缺陷写法，不应残留");
});

test("② constellation 移动端 .cs-stage 宽度 cap 到 100%（旧 90vmin 在 320×480 为 288 > 内容宽 272）", () => {
  const block = mobileBlock(css);
  const body = ruleBody(block, ".cs-stage {");
  assert.match(body, /width:\s*min\(\s*90vmin\s*,\s*100%\s*\)/, "移动端 .cs-stage 宽度应为 min(90vmin, 100%)");
  assert.match(body, /aspect-ratio:\s*1\s*\/\s*1/, "移动端 .cs-stage 应用 aspect-ratio: 1 / 1");
  assert.match(body, /height:\s*auto/, "移动端 .cs-stage 高度应交还 aspect-ratio（height: auto）");
  assert.doesNotMatch(body, /width:\s*90vmin;/, "旧固定 90vmin 是缺陷写法，不应残留");
  // 桌面端默认规则仍保留原尺寸上限
  assert.match(ruleBody(css, ".cs-stage {"), /width:\s*min\(80vmin,\s*520px\)/, "桌面端 .cs-stage 默认宽应保持 min(80vmin, 520px)");
});

test("③ qa-contrast --gk-reading 只注入共用 shell.finish/showReading 的玩法（direct.js 10 个不注入假面板）", () => {
  assert.ok(tool.includes("function gkReadingKinds()"), "应有 gkReadingKinds() 静态筛选真实走 showReading 的玩法");
  assert.ok(/if \(!GK_READING_KINDS\.has\(type\)\) return;/.test(tool), "scanGkReading 应对非共用玩法直接跳过");
  const files = fs.readdirSync(path.join(ROOT, "js/games")).filter((f) => f.endsWith(".js"));
  let shared = 0;
  for (const f of files) {
    const src = read(`js/games/${f}`);
    const kinds = [...src.matchAll(/register\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
    if (src.includes("shell.finish")) shared += kinds.length;
  }
  assert.equal(shared, 79, "共用 shell.finish/showReading 的玩法应为 79 个（89 - direct.js 10）");
  const direct = read("js/games/direct.js");
  assert.ok(!direct.includes("shell.finish"), "direct.js 应仍然不调用共用 shell.finish");
  assert.equal([...direct.matchAll(/register\(\s*["']([^"']+)["']/g)].length, 10, "direct.js 应保持 10 个自绘结算玩法");
});
