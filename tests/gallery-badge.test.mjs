// v3.5.363 契约：图鉴「新解锁未查看」红点（结局 / CG / 关键词含合成产物）
// 背景：与 v3.5.351 的朋友圈同构 —— 解锁了但入口没有任何提示，玩家只能反复翻面板才发现。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("Saves 有独立的「图鉴已看」存储与三类未读统计", () => {
  assert.match(saves, /const GALLERY_SEEN_KEY = "sakura_letters_gallery_seen_v1"/, "要有独立键，别复用 MOMENT_SEEN_KEY");
  assert.match(saves, /getGallerySeen\(\)/, "要有读取已看清单");
  assert.match(saves, /markGallerySeen\(kind, ids\)/, "要有标记已看");
  assert.match(saves, /galleryUnread\(\)/, "要有未读统计");
  assert.match(saves, /keywords: count\(this\.getKeywords\(\)\.concat\(this\.getComposed\(\)\), seen\.keywords\)/,
    "关键词一类要把合成产物算进去（合成是真结局门票，最容易漏）");
  assert.doesNotMatch(saves, /markGallerySeen\(kind, ids\) \{[\s\S]{0,200}\.remove\(\)/, "标记已看不能删数据");
});

test("五个入口都挂了红点（标题页 3 + 顶栏 2），且带 data-badge", () => {
  const badges = html.match(/class="gal-badge hidden" data-badge="/g) || [];
  assert.equal(badges.length, 5, "标题页结局/CG/关键词 + 顶栏 🔑/🖼️ 共 5 个");
  assert.match(html, /data-action="gallery">结局图鉴<span class="gal-badge hidden" data-badge="endings">/);
  assert.match(html, /data-action="cg">CG 图鉴<span class="gal-badge hidden" data-badge="cgs">/);
  assert.match(html, /data-action="keywords">关键词收集<span class="gal-badge hidden" data-badge="keywords">/);
  assert.match(html, /id="btn-keywords"/, "顶栏 🔑 要有 id 方便刷新与读屏标注");
  assert.match(html, /id="btn-cg"/, "顶栏 🖼️ 要有 id");
});

test("打开图鉴只记 pending，关闭面板才整类标记已看（v3.5.364 改口径）", () => {
  const at = engine.indexOf('if (type === "gallery" || type === "cg" || type === "keywords") {');
  assert.ok(at > 0, "openOverlay 里要有图鉴分支");
  const block = engine.slice(at, at + 300);
  assert.match(block, /galleryPendingKind = type;/, "打开时只记待标记的类");
  assert.doesNotMatch(block, /markGallerySeen/, "打开时不能直接清零 —— 否则玩家永远看不到哪几张是新的");
  const cat = engine.indexOf("if (galleryPendingKind) {");
  assert.ok(cat > 0, "closeOverlay 里要处理 pending");
  const cblock = engine.slice(cat, cat + 400);
  assert.match(cblock, /Saves\.markGallerySeen\(kind, galleryAllIds\(kind\)\)/, "关闭时才标记已看");
  assert.match(cblock, /galleryPendingKind = null;/, "标记后要复位，不能每关一次面板都刷");
  assert.match(cblock, /updateGalleryBadges\(\)/, "关闭后刷新红点");
  const g = engine.indexOf("function galleryAllIds(kind)");
  assert.ok(g > 0, "要有统一的「全部条目」口径");
  const gb = engine.slice(g, g + 420);
  assert.match(gb, /Saves\.getKeywords\(\)\.concat\(Saves\.getComposed\(\)\)/, "关键词一类含合成产物");
  assert.match(engine, /window\.__gaymeGalleryNewSet = function \(kind\)/, "面板要能拿「还没看过」的集合");
});

test("panels 三类卡片（结局 / CG / 关键词含合成）都挂「新」角标", () => {
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  assert.match(panels, /const newEndings = galleryNewSet\("endings"\)/, "结局卡");
  assert.match(panels, /const newCgs = galleryNewSet\("cgs"\)/, "CG 卡（分批渲染，每批都要判）");
  assert.match(panels, /const newKeywords = galleryNewSet\("keywords"\)/, "关键词卡");
  assert.match(panels, /unlocked && newEndings\.has\(e\.id\) \? galNewTag/, "结局：已解锁且未看过才挂");
  assert.match(panels, /const isNewCg = unlocked && newCgs\.has\(cg\.id\)/, "CG：同上");
  /* v3.5.429：关键词列表拆成「解锁卡（unlockedCards）」与「锁位 chip（lockedChips）」两路，
     角标写在解锁卡分支里（isUnlocked 已恒真），断言随之收紧到该分支内。 */
  assert.match(panels, /if \(isUnlocked\) \{[\s\S]{0,200}newKeywords\.has\(kw\) \? galNewTag/, "关键词：解锁且未看过（在解锁卡分支内）");
  assert.match(panels, /newKeywords\.has\(c\) \? galNewTag/, "合成概念卡也要挂");
  assert.match(panels, /aria-label="查看 CG：[^"]*\$\{isNewCg \? "（新）" : ""\}/, "读屏也要念得出「新」");
});

test("解锁与合成路径都要即时刷新红点（否则要等重启才亮）", () => {
  assert.match(engine, /playSfx\("keyword"\); updateGalleryBadges\(\);/, "节点解锁关键词");
  assert.match(engine, /updateGalleryBadges\(\); {3}\/\/ v3\.5\.363：🖼️ 红点/, "节点解锁 CG");
  assert.match(engine, /updateGalleryBadges\(\); {3}\/\/ v3\.5\.363：线索也能解锁关键词/, "线索解锁关键词");
  assert.match(engine, /if \(isNew\) updateGalleryBadges\(\);/, "结局解锁");
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  assert.match(panels, /window\.__gaymeUpdateGalleryBadges\?\.\(\);/, "合成成功后（panels 侧）也要刷新");
  assert.match(engine, /window\.__gaymeUpdateGalleryBadges = updateGalleryBadges;/, "工具要挂 window 给 panels 用");
});

test("读屏：红点数字写进宿主按钮的 aria-label，清零时回退为基础名", () => {
  const at = engine.indexOf("function updateGalleryBadges()");
  const block = engine.slice(at, at + 1600);
  assert.match(block, /项新解锁未查看/, "aria-label 要说明「几项新解锁未查看」");
  assert.match(block, /n > 9 \? "9\+"/, "9+ 封顶（与收件箱/朋友圈一致）");
  assert.match(block, /classList\.remove\("pulse"\)/, "清零要撤掉 pulse 动画");
  assert.match(block, /aria-hidden/, "读屏不该重复读角标数字");
});

test("启动时刷一次（存量玩家解锁过但没看过图鉴也要亮）", () => {
  assert.match(engine, /存量玩家（解锁过但没看过图鉴）一启动就看到红点[\s\S]{0,200}updateGalleryBadges\(\);/, "init 里要刷新");
});

test("「新」角标不参与文字流（绝对定位到卡片右上角）", () => {
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const m = css.match(/\.gal-new \{([\s\S]{0,900}?)\}/);
  assert.ok(m, "要有 .gal-new 样式");
  assert.match(m[1], /position:\s*absolute/, "必须是绝对定位 —— 行内标签在 390×844@130% 两列卡（153 宽）会把「NORMAL · 林诗雨」顶成 2 行、与同排 GOOD 卡高低不齐（v3.5.328 刚收好的类型行）");
  assert.match(m[1], /pointer-events:\s*none/, "角标不能吃点击（CG 卡整卡可点开大图）");
  // 定位上下文
  assert.match(css, /\.gallery-card \{\s*position: relative;/, "结局/关键词卡要成为定位上下文");
  assert.match(css, /\.cg-card \{\s*position: relative;/, "CG 卡要成为定位上下文");
  // 窄屏再收一档
  assert.match(css, /@media \(max-width: 480px\)[\s\S]{0,900}\.gal-new \{/, "两列窄屏下角标要再小一档");
});
