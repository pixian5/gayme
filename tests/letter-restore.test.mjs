// v3.5.331 契约：回响页旧版本可以「改回这一版」——跳回那封信并把正文填回输入框
// 起因：v3.5.330 只能看不能改，玩家想「还是第一版写得好」时只能自己照着重打一遍。
// 这里锁三件事：按钮只在能跳到节点时出现；回填走引擎且不自动寄出；确认条必须先问一句。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("渲染层：回填按钮只在拿得到节点 key 时渲染，带节点/记录/序号三件套", () => {
  assert.match(panels, /let nodeKey = node \? l\.id : "";/, "按记录键查到节点时必须记住节点 key");
  assert.match(panels, /nodeKey = key; break;/, "反查节点时必须留下命中的节点 key");
  // 关键：没有节点 key 就不给按钮，否则点了会跳到空处
  assert.match(panels, /const restoreBtn = nodeKey && String\(oldWhat \|\| ""\)\.trim\(\)/, "节点缺失或正文为空时不得渲染回填按钮");
  assert.match(panels, /class="history-restore"[^>]*data-restore-node="\$\{escapeHtml\(nodeKey\)\}"/, "按钮必须带 data-restore-node");
  assert.match(panels, /data-restore-letter="\$\{escapeHtml\(l\.id\)\}"/, "按钮必须带记录键（取正文用）");
  assert.match(panels, /data-restore-idx="\$\{i\}"/, "按钮必须带历史序号");
});

test("交互层：先出就地确认条，确认后交给引擎回填，失败要说人话", () => {
  const at = panels.indexOf('button[data-restore-node]');
  assert.ok(at > 0, "必须绑定回填按钮");
  const block = panels.slice(at, at + 2200);
  assert.match(block, /h-restore-confirm/, "必须就地插入确认条（不用原生 confirm）");
  assert.match(block, /当前进度不会自动保存/, "确认文案必须提醒会离开当前进度");
  assert.match(block, /bar\.querySelector\("\.h-restore-no"\)\.onclick/, "必须能取消并恢复按钮");
  assert.match(block, /window\.__game && window\.__game\.restoreLetterDraft/, "确认后必须交给引擎（渲染层不直接跳节点）");
  assert.match(block, /这一版正文已不在存档里/, "存档里那条没了时必须给出明确提示，不能静默");

  // 引擎侧：回填只填输入框，绝不自动寄出
  assert.match(engine, /function restoreLetterDraft\(nodeId, text\) \{/, "引擎必须有 restoreLetterDraft(nodeId, text)");
  assert.match(engine, /if \(!target \|\| !target\.letter\) return false;/, "目标不是信件节点时必须拒绝");
  assert.match(engine, /pendingLetterDraft = \{ letterId: target\.letter\.id, text: body \};/, "待回填必须按 letter.id 记住，避免填错信");
  assert.match(engine, /const pendingDraft = takePendingLetterDraft\(letter\.id\);/, "信件界面渲染时必须消费待回填");
  assert.match(engine, /restoreLetterDraft,/, "必须暴露到 window.__game 供渲染层调用");
  const draftFn = engine.slice(engine.indexOf("function restoreLetterDraft("), engine.indexOf("function fillLetterDraft("));
  assert.ok(!/saveLetter\(/.test(draftFn), "回填不得自动寄出（寄出会改剧情走向，必须玩家自己按）");
  assert.ok(!/click\(\)/.test(draftFn), "回填不得替玩家点按钮");
  // 换档串味：新档/读档都要清 pending
  assert.match(engine, /pendingLetterDraft = null;/, "读档/新档时必须清掉待回填，避免串到别的存档信里");
});

test("样式层：回填按钮与确认条有样式，且确认条能换行不挤爆卡片", () => {
  for (const sel of [".history-restore", ".h-restore-confirm", ".h-restore-tip", ".h-restore-yes", ".h-restore-no"]) {
    assert.ok(css.includes(sel + " {") || css.includes(sel + "{"), `css 缺少 ${sel}`);
  }
  const block = css.slice(css.indexOf(".h-restore-confirm {"));
  assert.match(block.slice(0, 260), /flex-wrap: wrap;/, "确认条必须允许换行（320 宽 + 130% 放不下一行）");
});
