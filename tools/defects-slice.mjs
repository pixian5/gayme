/* defects 用例清点器（v3.5.457）
   ------------------------------------------------------------------
   原本还想顺手做「只跑命中项」的切片执行器，实测**失败并且失败方式很危险**，已弃：
     · 按块起止正则解析：只解出 94/184 项，切片产物语法直接坏；
     · 改为「向上找最近 {、向下找最近 } + 括号平衡」：解出 87 项，--only 自检通过、产物只剩 1 项，
       但实际执行仍跑了 39+ 项 —— 文件里大量 record( 在内联/嵌套块（if 体内）里，删除只剪掉内层，
       外层用例体照旧执行、名字丢失。**静默漏删**，让你误以为验证过了，比慢更危险。
   所以本工具只保留只读的 --list：查用例名与行号，用于定位、统计、写文档。
   真要做单条执行，得走 maybe(name, fn) 机械改造（见 docs/20261231-1606-下一步待实现-豆包.md）。

   用法：node tools/defects-slice.mjs [--list]
*/
import { readFileSync } from "node:fs";

const file = new URL("../tests/browser/defects.e2e.mjs", import.meta.url);
const lines = readFileSync(file, "utf8").split("\n");

const items = [];
let total = 0;
lines.forEach((line, i) => {
  if (/\brecord\(/.test(line)) total += 1;
  // 名字可能以模板插值开头（`${id} ...`），所以只取到第一个引号/反引号的边界内可见文本
  const m = line.match(/record\(\s*[`"']([^`"']{2,120})[`"']/);
  if (m) items.push({ line: i + 1, name: m[1].trim() });
});

console.log(`[defects] record( 调用共 ${total} 处、${items.length} 处有可读名字（一项会被多档循环记录，故最终项数大于调用数）：`);
for (const it of items) console.log(`${String(it.line).padStart(5)}  ${it.name}`);
