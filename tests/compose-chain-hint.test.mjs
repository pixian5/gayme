// v3.5.416 契约：①缺料清单里「原料本身也是合成产物」要标出来（否则玩家去找一个不存在的词）；
// ②合成「樱花信」成功后要说明下一步，且必须按真实状态分两种说法（当场可刷新 / 要走到最后那屏）。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

test("缺料条目要标「部分需先合成」（v3.5.416）", () => {
  assert.match(src, /const resultSet = new Set\(allRecipes\.map\(r => r\.result\)\);/, "要能判断某名字是不是配方产物");
  assert.match(src, /部分需先合成/, "缺料行要带这句说明");
  assert.match(src, /还差 \$\{miss\} 个关键词\$\{/, "说明要跟在「还差 N 个关键词」后面（同一行）");
});

test("合成樱花信成功后必须给出下一步，且不写死单一说法（v3.5.416）", () => {
  assert.match(src, /if \(result === "樱花信"\)/, "必须单独处理樱花信");
  assert.match(src, /这一屏已多出一条选择/, "停在带 choice 的节点上的说法");
  assert.match(src, /走到最后那屏会多出一条选择/, "其它位置的说法（不能承诺「已经多了一条」）");
  // 必须与「合成成功」合并成同一条提示：分两条发会被排队吃掉（实测等 1.2s+320ms 才出现）
  assert.match(src, /let composeMsg = `✦ 合成成功：\$\{resultName\}`;/, "提示要从「合成成功」这一句起头");
  assert.doesNotMatch(src, /flashHint\(atChoice/, "不得再单独发一条非抢占提示");
});
