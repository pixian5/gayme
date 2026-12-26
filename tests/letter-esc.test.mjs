// v3.5.337 契约：写信框里的键盘不能被当成游戏快捷键
// 背景：v3.4.75 为了让选项按钮收键盘，把守卫写成「焦点在 #choices 内就整体放行」；
//   #choices 里除了选项按钮还有自由写信的 textarea，于是写信时按 ESC 直接回标题（进度丢失）。
//   现在把放行范围收窄回按钮类控件，并给「写信中按 ESC」一句明确反馈。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const at = engine.indexOf('// 快捷键\n  document.addEventListener("keydown", (e) => {');
/* v3.5.361：同 inbox-esc，改成结构性切片（到「回标题」分支之后 600 字符），不再吃字符预算。 */
const handler = engine.slice(at, engine.indexOf("backToTitle();", at) + 600);

test("文本输入控件无论在不在 #choices 内都先拦住（写信框里的 ESC 不再触发游戏快捷键）", () => {
  assert.ok(at > 0, "必须能定位全局快捷键处理");
  const entryGuardAt = handler.indexOf("const inTextEntry");
  const stateGuardAt = handler.indexOf("if (!state.inGame || e.repeat || inTextEntry");
  const escAt = handler.indexOf("backToTitle();");
  assert.ok(entryGuardAt > 0, "必须有 inTextEntry 守卫");
  assert.ok(stateGuardAt > entryGuardAt, "守卫要在当轮生效");
  assert.match(handler.slice(entryGuardAt, entryGuardAt + 320),
    /input, textarea, select, \[contenteditable='true'\], \[role='textbox'\]/,
    "必须覆盖 input/textarea/select/contenteditable/role=textbox");
  assert.ok(escAt > stateGuardAt, "回标题必须排在守卫之后，否则守卫等于没有");
});

test("v3.4.75 的意图保留：选项按钮仍要能收方向键与数字键快选", () => {
  assert.match(handler, /const focusInChoices = /, "focusInChoices 放行逻辑必须保留");
  assert.match(handler, /\(!focusInChoices && isEditableTarget\(e\.target\)\)/,
    "非 #choices 内的按钮仍按 isEditableTarget 交还给原生激活");
  assert.match(handler, /if \(!el\.choices\.classList\.contains\("hidden"\)\) \{/, "选项键盘导航段必须还在");
});

test("写信框还在前台时 ESC 有明确反馈，而不是静默或回标题", () => {
  const i = handler.indexOf("正在写信：草稿已自动保存");
  assert.ok(i > 0, "必须有写信中的提示文案");
  const guard = handler.slice(i - 320, i + 120);
  assert.match(guard, /querySelector\("textarea"\)/, "只在写着信（有 textarea）时生效");
  assert.match(guard, /preventDefault\(\)/, "要吃掉这次 ESC，否则后面还会走到回标题");
  assert.match(guard, /return;/, "处理后必须 return");
});
