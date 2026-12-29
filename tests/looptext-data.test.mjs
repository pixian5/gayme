// v3.5.435 契约：多周目差异文本（loopText）的数据形态必须保持不变 ——
// 渲染层 `loopText[min(loopCount, len-1)]` 一旦碰到空段，玩家会读到一屏空白；
// 段数掉到 1 或整体缺失，则「第二/三周目文本」整批失效，而这些文本没有任何 UI 会报错。
// 实测（tools/qa-looptext.mjs）：217 个节点、459 个段位屏上都对得上，本文件守住「数据别被改坏」。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");

/* 从 script.js 文本里抽出所有 loopText 数组（不执行剧本，避免引入浏览器依赖） */
function collectLoopTexts() {
  const out = [];
  const re = /loopText:\s*\[([\s\S]{0,4000}?)\]\s*,/g;
  let m;
  while ((m = re.exec(src))) {
    const raw = m[1];
    /* 段是按引号分隔的字符串字面量：按顶层逗号切最稳的方式是用引号配对扫描 */
    const segs = [];
    let i = 0;
    while (i < raw.length) {
      const q = raw[i];
      if (q !== '"') { i++; continue; }
      let j = i + 1, cur = "";
      while (j < raw.length) {
        if (raw[j] === "\\") { cur += raw[j] + raw[j + 1]; j += 2; continue; }
        if (raw[j] === '"') break;
        cur += raw[j]; j++;
      }
      segs.push(cur);
      i = j + 1;
    }
    out.push(segs);
  }
  return out;
}

const lists = collectLoopTexts();

test("loopText 覆盖量不缩水", () => {
  assert.ok(lists.length >= 200, `应有 ≥200 个 loopText 节点，实际 ${lists.length}`);
  const multi = lists.filter((s) => s.length >= 3).length;
  assert.ok(multi >= 150, `三周目及以上文本的节点应 ≥150 个，实际 ${multi}`);
});

test("每个段位都有正文，且段数在 2~5 之间", () => {
  const bad = [];
  lists.forEach((segs, i) => {
    if (segs.length < 2 || segs.length > 5) bad.push(`#${i} 段数=${segs.length}`);
    segs.forEach((t, idx) => {
      if (!String(t).replace(/\s/g, "").length) bad.push(`#${i} 第 ${idx} 段为空`);
    });
  });
  assert.equal(bad.length, 0, `存在异常段：${bad.slice(0, 8).join("；")}`);
});

test("loopText 段内用了中文引号，不会提前截断字符串", () => {
  // 历史坑：changelog 与段落里写英文双引号会把 JS 字符串切断（v3.5.434 曾因此 SyntaxError）
  lists.forEach((segs, i) => {
    segs.forEach((t, idx) => {
      assert.ok(!/"/.test(t.replace(/\\"/g, "")), `#${i} 第 ${idx} 段含未转义的英文双引号`);
    });
  });
});
