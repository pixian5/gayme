/* 剧情图孤儿审计（v3.5.120）
   用法：node tools/audit-story-graph.mjs [--strict]
   —— 打印节点总数、可达数、不可达清单（按字数），--strict 时若有「已知清单之外」的孤儿则 exit 1。
   口径见 tools/story-graph-lib.mjs：任意字符串值等于节点 id 即算边。 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENTRY_NODES, KNOWN_ORPHANS, danglingEdges, reachable, unreachableNodes, textChars } from "./story-graph-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(ROOT, "js/script.js"), "utf8").split("function isTrueEndUnlocked")[0];
const ctx = { console, Saves: { isEndingUnlocked: () => false }, document: {}, window: {} };
vm.createContext(ctx);
vm.runInContext(src + "\n;globalThis.__S__ = SCRIPT;", ctx);
const SCRIPT = ctx.__S__;

const seen = reachable(SCRIPT, ENTRY_NODES);
const orphans = unreachableNodes(SCRIPT);
const unexpected = orphans.filter((id) => !KNOWN_ORPHANS.includes(id));

console.log(`节点 ${Object.keys(SCRIPT).length} / 可达 ${seen.size} / 不可达 ${orphans.length}`);
for (const id of orphans) {
  const n = SCRIPT[id];
  console.log(`  ${KNOWN_ORPHANS.includes(id) ? "[已知]" : "[新断链]"} ${id} · 第 ${n.day} 日 ${n.time} · ${(n.text || "").length} 字`);
}
console.log(`孤儿字数合计 ${textChars(SCRIPT, orphans)}；已知清单 ${KNOWN_ORPHANS.length} 个`);

// 断链（v3.5.130 / v3.5.140）：next/then/else、scentRecall 两分支、timecapsule.deliverAt 指向不存在的节点，edgesOf 会静默丢掉
const dangling = danglingEdges(SCRIPT);
console.log(`断链 ${dangling.problems.length} 条（扫描 ${dangling.edges} 条 next/then/else、scentRecall 分支与延时投递）`);
for (const p of dangling.problems) console.log(`  [断链] ${p}`);

if (process.argv.includes("--strict") && dangling.problems.length) {
  console.error(`发现 ${dangling.problems.length} 条断链：${dangling.problems.slice(0, 8).join(" | ")}`);
  process.exit(1);
}
if (process.argv.includes("--strict") && unexpected.length) {
  console.error(`发现 ${unexpected.length} 个已知清单之外的孤儿：${unexpected.join(", ")}`);
  process.exit(1);
}
