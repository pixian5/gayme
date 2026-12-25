// v3.5.326 契约：自由写信要有回执，玩家写的信要能在「回响」里找回来
//   1) free 信件寄出分支必须给玩家浮字反馈，且文案不得裸出内部 id（沿用 325 的口径）
//   2) 「回响」页必须同时渲染 echo: 前缀的回声选择与非 echo: 的玩家信件，空态判据两者都算
//   3) 旧存档里节点已不在剧本时，信件的场景摘要不得退化成一个内部 id
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync("js/engine.js", "utf8");
const panels = fs.readFileSync("js/ui/panels.js", "utf8");

// 取 engine 里 free 写信的寄出回调（从 saveLetter 到 gotoNode 之间）
function freeLetterBlock() {
  const i = engine.indexOf('if (letter.type === "free")');
  assert.ok(i >= 0, "找不到自由写信分支");
  const j = engine.indexOf("gotoNode(reply.next)", i);
  assert.ok(j > i, "找不到 free 分支的 gotoNode");
  return engine.slice(i, j);
}

test("自由写信寄出后有浮字回执，且文案不含内部 id", () => {
  const body = freeLetterBlock();
  assert.match(body, /flashAction\(/, "寄出后没有回执（v3.5.356 起走 flashAction 抢占）—— 玩家不知道信寄没寄出");
  assert.match(body, /matched\.length > 0/, "回执没有区分命中 / 未命中两种结果");
  assert.match(body, /memoryTitle \|\| matched\[0\]\.title/, "命中时没有念记忆标题（可能又直出内部 id）");
  const hints = [...body.matchAll(/flash(?:Action|Hint)\(([\s\S]*?)\);/g)].map((m) => m[1]);
  const bad = hints.filter((t) => /\$\{[^}]*\.id\}/.test(t) && !/title/.test(t));
  assert.deepEqual(bad, [], `寄出回执里裸出了内部 id：${bad.join(" | ")}`);
});

test("「回响」页同时列出回声选择与玩家写的信", () => {
  const i = panels.indexOf("function renderHistory(");
  assert.ok(i >= 0, "找不到 renderHistory");
  const body = panels.slice(i, i + 6000);
  assert.match(body, /startsWith\("echo:"\)/, "回响页丢了 echo: 前缀的过滤（回声选择要保留）");
  assert.match(body, /!\s*String\(id\)\.startsWith\("echo:"\)/, "回响页没有把非 echo 的玩家信件列出来");
  assert.match(body, /你写下的信/, "回响页缺少「你写下的信」分组标题");
  // 空态：两者都为空才显示空态
  assert.match(body, /if \(!echoCount\)/, "空态仍只看回声数（只有信没有回声时会误判成空）");
});

test("旧存档里信件节点缺失时不暴露内部 id", () => {
  const i = panels.indexOf("你写下的信");
  assert.ok(i >= 0, "找不到「你写下的信」渲染段");
  const body = panels.slice(i, i + 1200);
  assert.match(body, /"一封信"/, "节点缺失时应显示「一封信」，而不是节点 id");
  assert.doesNotMatch(body, /fallback\s*\?\s*nodeId|:\s*l\.id\b/, "节点缺失时不得把 id 当文案");
});
