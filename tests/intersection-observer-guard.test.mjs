// v3.5.434 守卫契约：整个前端只允许 CG 图鉴一处用 IntersectionObserver 做「分批补渲染」，
// 且那处必须带「补批后自查哨兵」的兜底（fillViewport）。
// 背景：observer 是「相交状态翻转即回调一次」，不是「一直相交就一直回调」。内容只比容器高一点的档位
// （390×844）会让哨兵一直处于相交范围内，第二批之后再不翻转 —— 旧实现因此永远只出 8/11 张。
// 将来若给别的列表做懒加载，直接复用 fillViewport 模式 + 三档探针，不要再从零写一个 observer。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// 只扫产品源码：bundle 是构建产物，测试/工具/文档/证据目录不参与
const SKIP_DIRS = new Set(["node_modules", "qa-results", "docs", "经验", "tests", "tools", "assets", "audio", "dist", "server"]);

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith(".")) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.js$/.test(name) && !/\.bundle\.js$/.test(name)) out.push(full);
  }
  return out;
}

test("只有 js/ui/panels.js 会 new IntersectionObserver，且整个前端只有一处", () => {
  const hits = [];
  for (const file of walk(ROOT)) {
    const src = fs.readFileSync(file, "utf8");
    const count = (src.match(/new IntersectionObserver\(/g) || []).length;
    if (count) hits.push({ file: path.relative(ROOT, file), count });
  }
  assert.equal(hits.length, 1, `只允许一处实例化，实际：${JSON.stringify(hits)}`);
  assert.equal(hits[0].count, 1, `只允许一次 new，实际 ${hits[0].count} 次（${hits[0].file}）`);
  assert.match(hits[0].file, /js[\\/]ui[\\/]panels\.js$/, `实例化只该在 js/ui/panels.js，实际在 ${hits[0].file}`);
});

test("那处 observer 必须配套 fillViewport 自查兜底", () => {
  const src = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
  const at = src.indexOf("new IntersectionObserver(");
  const body = src.slice(Math.max(0, at - 3000), at + 3000);
  assert.match(body, /function fillViewport\(\)/, "observer 附近必须有 fillViewport");
  assert.match(body, /sentinelInView\(\)/, "必须有「哨兵是否仍在视口」的自查");
});
