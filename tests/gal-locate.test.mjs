// v3.5.365 契约：图鉴「本页 N 项新解锁，点此定位」
// 背景：v3.5.364 给未看条目挂了「新」角标，但 CG 图鉴首批只渲染 4 张（滚动到哨兵才追加）——
// 新解锁的 CG 若排在后面，玩家打开面板时角标根本不在 DOM 里：红点亮着、面板里一个「新」都看不到。
// 实测 844×390 解锁列表最后 3 张：打开后 banner 写「本页 3 项新解锁」而 .gal-new 数为 0。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("三类图鉴都渲染「本页 N 项新解锁」定位条，且 N 取真实未看数", () => {
  assert.match(panels, /function galNewBanner\(count, kind\) \{[\s\S]{0,400}data-gal-locate="\$\{kind\}"/,
    "要有统一的 banner helper");
  assert.match(panels, /galNewBanner\(newEndings\.size, "endings"\)\}/, "结局图鉴");
  assert.match(panels, /galNewBanner\(newCgs\.size, "cgs"\)\}/, "CG 图鉴");
  assert.match(panels, /galNewBanner\(newKeywords\.size, "keywords"\)\}/, "关键词页");
  // v3.5.365 定稿：定位条必须塞进「收集进度」那一行（插值），不许再独占一行 ——
  // 整行按钮会把 844x390@130% 首屏完整 CG 卡从 4 张压到 0 张（缺陷用例 1bk 打红）。
  assert.ok(!/progressBar \+ galNewBanner\(/.test(panels), "定位条不许独占一行");
  assert.match(panels, /function galNewBanner\(count, kind\) \{\s*if \(!count\) return "";/, "没有新条目不能占位");
});

test("定位到第一条「新」：滚动 + 短暂描边高亮", () => {
  const at = panels.indexOf("function locateFirstNew(root)");
  assert.ok(at > 0, "要有 locateFirstNew");
  const block = panels.slice(at, at + 600);
  assert.match(block, /closest\("\.gallery-card, \.cg-card"\)/, "结局/关键词卡与 CG 卡都要能命中");
  assert.match(block, /scrollIntoView\(\{ block: "center"/, "滚到视口中间");
  assert.match(block, /classList\.add\("gal-flash"\)/, "高亮");
  assert.match(css, /\.gal-flash \{ animation: galFlash/, "要有高亮动画");
  assert.match(css, /\.gal-banner \{[\s\S]{0,400}display: inline-flex/, "定位条是进度行内的紧凑胶囊（不占首屏高度）");
  assert.match(css, /\.gal-banner \{[\s\S]{0,400}margin: 0 0 0 auto/, "靠右，待在进度行里");
});

test("CG 图鉴点击定位时先把批次补渲染到出现「新」（否则角标在未渲染部分）", () => {
  const at = panels.indexOf('el.overlayBody.querySelector("[data-gal-locate]")?.addEventListener("click", () => {\n      if (locateFirstNew(grid)) return;');
  assert.ok(at > 0, "CG 面板要有专属定位分支（先判已渲染）");
  const block = panels.slice(at, at + 520);
  assert.match(block, /while \(!grid\.querySelector\("\.gal-new"\) && rendered < CGS\.length && guard\+\+ < 60\) appendBatch\(\);/,
    "循环补渲染，必须有 guard 上限防死循环");
  assert.match(block, /locateFirstNew\(grid\);/, "补完再定位");
});

test("关闭面板仍走「关闭才清零」的口径（定位条不改变语义）", () => {
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(engine, /if \(galleryPendingKind\) \{[\s\S]{0,260}markGallerySeen\(kind, galleryAllIds\(kind\)\)/, "364 的关闭清零语义不能被 365 改掉");
});
