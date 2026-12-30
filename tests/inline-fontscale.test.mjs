// v3.5.444 契约：剧情互动浮层里「文字类」内联字号必须跟随界面字号（calc(Npx * var(--ui-scale,1))）。
//
// 背景：v3.5.408 把梦境/回响/气味闪回三层的 CSS 字号全改成跟随缩放，但「运行时创建元素时写的
// style.cssText」漏了 11 处（梦境卡 15/13/13/13、选项提示 20、输入标题 22、副提示 14、输入提示 12、
// 寄出按钮 15），外加 layoutFlashHint() 默认档写死 "16px" 每帧覆盖。130% 下这些文字仍按 100% 显示。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const engine = readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

/* 允许的固定字号白名单：装饰性 emoji 图标（👁 18px）与注释里的说明文字 */
const ALLOWED = [
  /^\s*\/\//,                       // 注释行
  /^\s*\*/,                          // 块注释
];

/** 抽出「真正会生效的内联样式里的 font-size:Npx」：
 *  只看含 cssText / style="..." / innerHTML 的行（changelog 的 note 里提到像素值不算代码）；
 *  块注释与行注释整行跳过。 */
function fixedFontSizes(src) {
  const out = [];
  let inBlock = false;
  src.split("\n").forEach((line, i) => {
    if (inBlock) { if (/\*\//.test(line)) inBlock = false; return; }
    if (/^\s*\/\*/.test(line)) { if (!/\*\//.test(line)) inBlock = true; return; }
    if (/^\s*(\/\/|\*)/.test(line)) return;
    if (!/cssText|innerHTML|style="/.test(line)) return;      // 非内联样式行
    const m = /font-size:\s*(\d+(?:\.\d+)?)px(?!\s*\*)/g;
    let hit;
    while ((hit = m.exec(line))) out.push({ line: i + 1, px: Number(hit[1]), ctx: line.trim().slice(0, 120) });
  });
  return out;
}

test("engine.js 里不再有「文字类」固定 px 内联字号（emoji 图标除外）", () => {
  const bad = fixedFontSizes(engine).filter((h) => h.px !== 18);  // 18px 是 👁 视角按钮的 emoji
  assert.equal(bad.length, 0, "仍写死字号的文字：\n" + bad.map((b) => `L${b.line} ${b.px}px`).join("\n"));
});

test("11 处曾漏网的内联字号都已带 var(--ui-scale)", () => {
  for (const px of [20, 22, 14, 12, 16, 15, 13]) {
    const re = new RegExp(`font-size:calc\\(${px}px \\* var\\(--ui-scale, 1\\)\\)`);
    assert.match(engine, re, `${px}px 的跟随写法缺失`);
  }
});

test("layoutFlashHint 默认档必须是 calc，不能写死 16px", () => {
  const fn = engine.slice(engine.indexOf("function layoutFlashHint"));
  const body = fn.slice(0, 2600);
  assert.match(body, /calc\(16px \* var\(--ui-scale, 1\)\)/, "默认档仍写死 16px 会每帧覆盖创建时的 calc");
  assert.doesNotMatch(body, /: "16px"\)/, "默认档不允许再出现 \"16px\" 字面量");
});

test("提示条按「心条下沿 → 对话框上沿」的可用高度逐级降档（长提示不再压正文）", () => {
  const i = engine.indexOf("function layoutFlashHint");
  const body = engine.slice(i, i + 5200);
  assert.match(body, /const FITS = \[/, "降档档位表缺失");
  assert.match(body, /hint\.offsetHeight > avail/, "必须按实测高度判断是否降档");
  assert.match(body, /calc\(\$\{cand\.fs\}px \* var\(--ui-scale, 1\)\)/, "降档后字号仍必须跟随界面字号");
  assert.match(body, /finalTop/, "必须有最终位置兜底（装不下时顶到能放的最高处）");
});

test("js/ui 与 js/games 下的内联字号全量跟随缩放（含「关于」页标题 36px）", () => {
  // v3.5.446：原来这里只列了 panels.js 与 about-route.js 两个文件，标题却写着「ui 与 games」——
  // js/games/*.js 从来没被扫过，于是 lazy-loader.js 的「玩法准备中…」提示条 15px 一直漏着。
  // 改成扫目录全量：以后新加的游戏模块不用再改这张清单。
  const files = [
    ...readdirSync(new URL("../js/ui", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => "js/ui/" + f),
    ...readdirSync(new URL("../js/games", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => "js/games/" + f),
  ];
  assert.ok(files.length >= 8, `扫描文件太少（${files.length}），目录口径可能不对`);
  for (const f of files) {
    const src = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    const bad = fixedFontSizes(src);
    assert.equal(bad.length, 0, `${f} 仍写死字号：` + bad.map((b) => `L${b.line} ${b.px}px`).join(", "));
  }
  const about = readFileSync(new URL("../js/ui/about-route.js", import.meta.url), "utf8");
  assert.match(about, /font-size:calc\(36px \* var\(--ui-scale, 1\)\)/, "关于页标题 36px 必须跟随缩放");
});

test("章节加载等待提示条（玩法准备中…）字号跟随缩放", () => {
  const lazy = readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /font-size:calc\(15px \* var\(--ui-scale, 1\)\)/,
    "lazy-loader 的等待提示条必须用 calc(15px * var(--ui-scale, 1))");
  assert.match(lazy, /letter-spacing:calc\(2px \* var\(--ui-scale, 1\)\)/,
    "字距也要跟随，否则大字号下会挤成一团");
});
