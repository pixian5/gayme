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
  assert.match(panels, /function showGalBanner\(count, kind\) \{[\s\S]{0,900}data-gal-locate="\$\{kind\}"/,
    "要有统一的 banner helper");
  assert.match(panels, /showGalBanner\(newEndings\.size, "endings"\)/, "结局图鉴");
  assert.match(panels, /showGalBanner\(newCgs\.size, "cgs"\)/, "CG 图鉴");
  assert.match(panels, /showGalBanner\(newKeywords\.size, "keywords"\)/, "关键词页");
  // v3.5.365 定稿三：定位条必须挂在 .overlay-panel 上、绝对定位脱流 ——
  // 只要它占正文布局高度（整行 +26px，或塞进进度行 +2~26px），844x390@130% 首屏完整 CG 卡
  // 就会从 4 张掉到 0 张（缺陷用例 1bk 打红，实测两轮都撞）。
  assert.match(panels, /closest\("\.overlay-panel"\)/, "要挂到面板上，而不是正文里");
  assert.match(panels, /panel\.insertAdjacentHTML\("beforeend"/, "追加到面板（不在 .overlay-body 内）");
  assert.match(panels, /function showGalBanner\(count, kind\) \{[\s\S]{0,200}if \(!count\) return null;/, "没有新条目不能出现");
});

test("定位到第一条「新」：滚动 + 短暂描边高亮", () => {
  const at = panels.indexOf("function locateFirstNew(root)");
  assert.ok(at > 0, "要有 locateFirstNew");
  const block = panels.slice(at, at + 600);
  assert.match(block, /closest\("\.gallery-card, \.cg-card"\)/, "结局/关键词卡与 CG 卡都要能命中");
  assert.match(block, /scrollIntoView\(\{ block: "center"/, "滚到视口中间");
  assert.match(block, /classList\.add\("gal-flash"\)/, "高亮");
  assert.match(css, /\.gal-flash \{ animation: galFlash/, "要有高亮动画");
  assert.match(css, /\.gal-banner \{[\s\S]{0,120}position: absolute/, "定位条必须绝对定位（零占用正文高度）");
  assert.match(css, /\.gal-banner \{[\s\S]{0,200}bottom: calc\(12px/, "浮在面板底部");
});

test("CG 图鉴点击定位时先把批次补渲染到出现「新」（否则角标在未渲染部分）", () => {
  const at = panels.indexOf("galBtn?.addEventListener(\"click\", () => {\n      if (locateFirstNew(grid)) return;");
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
