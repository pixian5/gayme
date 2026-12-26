/* v3.5.374：禁止把箭头函数写成**字符串**传给 Playwright 的 evaluate。
   原因（真实事故）：page.evaluate("() => !!(...)") 里的字符串会被 Playwright 当成
   JS **表达式**求值，得到的是函数对象本身，序列化成 undefined 返回。于是
   `const x = await page.evaluate("() => ...")` 恒为 undefined：
     - 放在 if 里 → 分支永不进入；放在断言里 → 恒假；
     - 「离线可启动」用例因此十几轮一直走「跳过」，把真结论完全遮住。
   合法写法三种，本契约放行：
     ① 真实函数           page.evaluate(() => …)
     ② 表达式字符串       page.evaluate("document.title")
     ③ IIFE 字符串        page.evaluate(`(() => { … })()`) / `(async () => { … })()`
   只拦「单层括号参数表 + 箭头，且没有立即调用」这一种——它返回函数对象，必然失真。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 递归收集 .mjs 文件（跳过 node_modules 与仓库元数据） */
function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) collect(p, out);
    else if (name.endsWith(".mjs")) out.push(p);
  }
  return out;
}

/**
 * 判断一行里是否存在「字符串形式的箭头函数」写法。
 * 取每个 evaluate( 之后的字符串前缀（最多 80 字符），再按上面的三条规则筛。
 */
function findBad(line) {
  const re = /evaluate\(\s*(?:"|`)/g;
  let m;
  while ((m = re.exec(line))) {
    const start = m.index + m[0].length;
    const prefix = line.slice(start, start + 80)
      .replace(/\\\$/g, "$")
      .trimStart();
    // ② 表达式字符串 / ③ IIFE：以 (( 或 (async 开头，或压根不以 ( 开头
    if (!prefix.startsWith("(")) continue;
    if (/^\(\s*\(/.test(prefix) || /^\(\s*async\b/.test(prefix)) continue;
    // 走到这里说明是「单层括号参数表」开头：只有后面跟 => 才是函数定义
    if (/^(?:async\s+)?\([^)]*\)\s*=>/.test(prefix)) return true;
  }
  return false;
}

test("测试与工具脚本不得把箭头函数写成字符串传给 evaluate", () => {
  const files = [...collect(join(ROOT, "tests")), ...collect(join(ROOT, "tools"))];
  const hits = [];
  for (const f of files) {
    if (f.endsWith("no-string-arrow-evaluate.test.mjs")) continue; // 跳过自身
    const src = readFileSync(f, "utf8");
    src.split("\n").forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return; // 注释里举例不算
      if (findBad(line)) hits.push(`${relative(ROOT, f)}:${i + 1}  ${t.slice(0, 110)}`);
    });
  }
  assert.deepEqual(hits, [], `发现字符串箭头函数写法（改用真实函数或 IIFE 字符串）：\n${hits.join("\n")}`);
});
