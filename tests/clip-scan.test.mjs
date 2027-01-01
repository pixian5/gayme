// v3.5.443 契约：面板「文字被裁切」普查必须落在带文本的最深层元素，且不算可滚容器。
// 这个判据一次抓到 14 处锁位问号（130% 字号），是 v3.5.443 缺陷的直接发现手段。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../tools/qa-clip.mjs", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("qa:clip 已登记进 npm scripts", () => {
  assert.match(pkg.scripts["qa:clip"], /tools\/qa-clip\.mjs/);
});

test("判据落在「直接含文本节点」的元素上，不是拿到 textContent 的祖先", () => {
  assert.match(src, /nodeType === 3/, "必须只扫直接含文本节点的元素");
  assert.match(src, /hasOwnText/);
});

test("只有被不可滚的 overflow:hidden 祖先真正裁掉才算缺陷", () => {
  assert.match(src, /scrollable \? null : n/, "可滚容器里的溢出不算裁切");
  assert.match(src, /hiddenSelf/);
});

test("自带静态服务，不依赖外部 41799", () => {
  assert.match(src, /server\.listen\(0/, "必须自己起 server");
});

test("默认覆盖 100% 与 130% 两档字号、四档视口、12 面板", () => {
  assert.match(src, /"1,1\.3"/, "默认字号档要含 130%");
  assert.match(src, /\[320, 480\], \[390, 844\], \[844, 390\], \[1280, 800\]/);
  assert.equal((src.match(/"save", "load", "config", "history", "gallery", "about", "keywords", "cg", "flowchart", "inbox", "moments", "stats"/g) || []).length, 1);
});

test("有命中时以非 0 退出", () => {
  assert.match(src, /process\.exit\(1\)/);
});
