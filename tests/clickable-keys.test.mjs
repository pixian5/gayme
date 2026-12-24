// v3.5.324 契约：点击型元素（div + onclick）必须能被键盘与读屏拿到
//   1) 已修的三处（线索热点 / 梦境场景 / 线索气泡「✕ 收起」）必须带 role="button" + tabIndex + 键盘触发
//   2) 全量扫描：源码里再出现「div + onclick 却没有任何按钮语义」的元素，这条契约就红
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");
const engine = read("js/engine.js");
const panels = read("js/ui/panels.js");

// 从 startMark 起截到下一个以 `\n  function ` / `\n  /* ` 开头的分隔（够用，都是短函数）
function sliceFrom(src, startMark) {
  const i = src.indexOf(startMark);
  assert.ok(i >= 0, `源码里找不到起点：${startMark}`);
  const rest = src.slice(i);
  const end = rest.slice(startMark.length).search(/\n  function |\n  \/\* ={3,}/);
  return end < 0 ? rest : rest.slice(0, startMark.length + end);
}

test("线索热点带按钮语义与键盘触发", () => {
  const body = sliceFrom(engine, "function renderClues(");
  assert.match(body, /spot\.setAttribute\("role",\s*"button"\)/, "线索热点缺 role=button");
  assert.match(body, /spot\.tabIndex\s*=\s*0/, "线索热点缺 tabIndex=0");
  assert.match(body, /spot\.addEventListener\("keydown"/, "线索热点缺键盘触发");
  assert.match(body, /aria-label/, "线索热点缺 aria-label（读屏听不到它是可点的）");
});

test("梦境场景带按钮语义与键盘触发", () => {
  const body = sliceFrom(engine, "function enterDream(");
  assert.match(body, /btn\.setAttribute\("role",\s*"button"\)/, "梦境场景缺 role=button");
  assert.match(body, /btn\.tabIndex\s*=\s*0/, "梦境场景缺 tabIndex=0");
  assert.match(body, /btn\.addEventListener\("keydown"/, "梦境场景缺键盘触发");
});

test("线索气泡的「✕ 收起」带按钮语义与键盘触发", () => {
  const i = panels.indexOf("function showClueTip(");
  assert.ok(i >= 0, "panels.js 里找不到 showClueTip");
  const body = panels.slice(i, i + 4000);
  assert.match(body, /close\.setAttribute\("role",\s*"button"\)/, "气泡收起缺 role=button");
  assert.match(body, /close\.tabIndex\s*=\s*0/, "气泡收起缺 tabIndex=0");
  assert.match(body, /close\.addEventListener\("keydown"/, "气泡收起缺键盘触发");
});

test("全量扫描：没有新的 div+onclick 伪按钮漏掉语义", () => {
  const files = ["js/engine.js", "js/ui/panels.js", "js/gamekit.js", "js/minigames.js"];
  // 遮罩层点空白关闭不算按钮（perspective-layer / scrim 之类）
  const allow = /perspective-layer|scrim|backdrop|mask/;
  const offenders = [];
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const src = read(f);
    const lines = src.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const m = /^\s*([A-Za-z_$][\w$]*)\.onclick\s*=/.exec(lines[i]);
      if (!m) continue;
      const v = m[1];
      for (let k = Math.max(0, i - 80); k < i; k++) {
        const c = new RegExp(`\\b${v}\\s*=\\s*document\\.createElement\\(["'](\\w+)["']\\)`).exec(lines[k]);
        if (!c) continue;
        const block = lines.slice(k, i + 1).join("\n");
        if (c[1] === "button") break;
        const ok = /role\s*[=:]|tabIndex|tabindex/.test(block);
        if (!ok && !allow.test(block)) offenders.push(`${f}:${i + 1} ${v}(${c[1]})`);
        break;
      }
    }
  }
  assert.deepEqual(offenders, [], `发现键盘/读屏不可达的点击元素：\n${offenders.join("\n")}`);
});

test("全局按键处理不会抢走伪按钮的 Enter / 空格", () => {
  // document 上的 capture 监听会先把 Enter/空格当成「推进对白」，伪按钮拿到焦点后
  // 必须在 isEditableTarget 里被认成「自带交互语义」，否则按一下剧情就翻页（v3.5.324 实测踩到）。
  const i = engine.indexOf("function isEditableTarget(");
  assert.ok(i >= 0, "找不到 isEditableTarget");
  const body = engine.slice(i, i + 700);
  assert.match(body, /\[role='button'\]|\[role="button"\]/, "isEditableTarget 没把 role=button 当可交互目标");
});
