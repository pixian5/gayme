// v3.5.427 契约：「本页 N 项新解锁」定位条要先展开折叠段再定位。
// 背景：v3.5.426 把关键词面板「已合成概念」默认折叠后，v3.5.365 的 locateFirstNew()
// 直接 scrollIntoView 到第一条 .gal-new —— 目标卡在 hidden 容器里，rect 全 0，
// 滚动既不报错也不生效：banner 写着「本页 3 项新解锁」，点下去屏幕上什么都不动。
// 实测（修复前）320×480@130% / 390×844：afterClickFolded=true、cardTop=0、inView=false。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const pkg = fs.readFileSync(new URL("../package.json", import.meta.url), "utf8");

test("locateFirstNew 必须先处理隐藏祖先，再 scrollIntoView", () => {
  const at = panels.indexOf("function locateFirstNew(root)");
  assert.ok(at > 0, "要有 locateFirstNew");
  const body = panels.slice(at, at + 1400);
  const iHidden = body.indexOf('card.closest("[hidden]")');
  const iScroll = body.indexOf("card.scrollIntoView");
  assert.ok(iHidden > 0, '要检查目标卡是否在 [hidden] 容器里');
  assert.ok(iScroll > 0, "仍要真的滚动过去");
  assert.ok(iHidden < iScroll, "展开必须排在滚动之前，否则滚动对 display:none 元素无效");
  assert.match(body, /button\[aria-controls="\$\{hiddenBox\.id\}"\]/,
    "要按容器 id 反查折叠按钮，复用同一套 toggle（aria 与箭头一起更新）");
  assert.match(body, /toggle\.click\(\)/, "要真的触发折叠按钮，而不是自己改 hidden");
});

test("合成产物卡仍在折叠容器内、且有 id 供反查", () => {
  assert.match(panels, /class="compose-done-body" id="compose-done-body"/,
    "折叠容器必须有稳定 id，否则 aria-controls 反查失效");
  assert.match(panels, /class="compose-done-toggle"[^>]*aria-controls="compose-done-body"/,
    "折叠头必须 aria-controls 指向该 id");
  assert.match(panels, /data-composed="\$\{escapeHtml\(c\)\}"/, "合成卡要有 data-composed 锚点");
});

test("缺陷回归探针已接进命令表（下一轮可直接跑）", () => {
  assert.match(pkg, /"qa:gal-locate-fold"/, "package.json 要有 qa:gal-locate-fold");
});
