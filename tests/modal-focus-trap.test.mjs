/* ========================================
   v3.5.359 契约：不在 #overlay 里的模态层统一困焦
   —— 背景：引擎只在 el.overlay 上挂了 Tab 陷阱；回信卡（#inbox-reply-layer）、
      回响（.echo-layer）、气味闪回（.scent-recall-layer）、时光胶囊投递
      （.timecapsule-deliver-layer）都是直接挂到 #game 上的独立层，此前没有任何困焦。
      实测（390×844）打开回信卡后焦点仍在 <body>，按一次 Tab 就落到背后顶栏按钮上。
      这组断言锁「做法」，真实焦点序列见 qa-results/modal-focus-359.json。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const engine = read("js/engine.js");
const panels = read("js/ui/panels.js");

test("引擎抽出 trapFocusIn：可见性判据 + Tab/Shift+Tab 循环 + 层移除自摘", () => {
  assert.match(engine, /function trapFocusIn\(layer, opts\)/, "应有统一困焦工具");
  const at = engine.indexOf("function trapFocusIn(layer, opts)");
  const block = engine.slice(at, at + 2200);
  assert.match(block, /getClientRects\(\)\.length/, "可聚焦判据必须排除 display:none 祖先（isConnected 判不出）");
  assert.match(block, /e\.shiftKey/, "Shift+Tab 要反向循环");
  /* v3.5.362：判据从「是否在 layer 内」升级为「是否在困焦组内」——组 = 层 + opts.extra
     （玩法说明栏挂在 #game 下、与玩法层同级，只困 layer 会让键盘用户按不到「跳过这个玩法」）。 */
  assert.match(block, /!inGroup\(act\)/, "焦点被送到组外时要拉回来");
  assert.match(block, /Array\.isArray\(opts\.extra\)/, "要支持把层外兄弟节点并进困焦组");
  assert.match(block, /!layer\.isConnected[\s\S]{0,80}removeEventListener\("keydown", onKey, true\)/, "层被移除后监听要自摘");
  assert.match(block, /document\.addEventListener\("keydown", onKey, true\)/, "捕获阶段挂监听，body 有焦点时也能拦住");
});

test("trapFocusIn 已导出给面板层使用", () => {
  assert.match(engine, /\n\s+trapFocusIn,\n/, "engine 依赖对象 C 要导出 trapFocusIn");
  assert.match(panels, /openCgViewer, trapFocusIn,/, "panels 解构要拿到 trapFocusIn");
});

test("四个 #overlay 外的模态层都接上困焦", () => {
  // 回响：已确认态（单个「继续」按钮）与选项态各一处
  assert.equal((engine.match(/trapFocusIn\(layer, \{ initialFocus: close \}\)/) || []).length, 1);
  assert.match(engine, /trapFocusIn\(layer\); {3}\/\/ v3\.5\.359：回响选项按钮成了层内 Tab 循环区/);
  assert.match(engine, /trapFocusIn\(layer\); {3}\/\/ v3\.5\.359：闪回选项成了层内 Tab 循环区/);
  assert.match(engine, /trapFocusIn\(layer, \{ initialFocus: layer\.querySelector\("\.tc-deliver-close"\) \}\)/);
});

test("回信卡：初始焦点落在按钮而不是 textarea，关闭后按可见性回退顶栏入口", () => {
  const i = panels.indexOf("function showInboxReply(");
  assert.notEqual(i, -1);
  const block = panels.slice(i, panels.indexOf("function renderMoments(", i));
  assert.match(block, /trapFocusIn\(layer, \{ initialFocus: layer\.querySelector\("\.choice-btn, \.inbox-later"\) \}\)/,
    "初始焦点取第一颗按钮：聚焦 textarea 会在手机上立刻弹软键盘");
  assert.match(block, /focusInboxOpener\(\)/, "关闭后要归还焦点");
  // 窄屏 #btn-inbox 是 display:none，直接 focus 静默失败 —— 必须按可见性回退
  const helperAt = panels.indexOf("function focusInboxOpener()");
  assert.notEqual(helperAt, -1);
  const helper = panels.slice(helperAt, helperAt + 700);
  assert.match(helper, /btn-inbox/);
  assert.match(helper, /btn-more/, "窄屏「消息」折叠进「更多」，要退到它");
  assert.match(helper, /getClientRects\(\)\.length/, "只能用可见元素");
});

/* ---- v3.5.360：教程层 / 梦境层 / 迷你玩法层补困焦 ---- */

test("困焦工具同时挂到 window，供独立脚本（minigames.js）取用", () => {
  assert.match(engine, /window\.__sakuraTrapFocus = trapFocusIn/);
});

test("教程层与梦境层接困焦", () => {
  const tutAt = engine.indexOf("function showTutorial()");
  assert.ok(tutAt > 0);
  // v3.5.447：取样窗口从「固定 3400 字符」改成函数边界 —— 上一版固定窗口下，
  // showTutorial() 里新增不到 10 行注释（教训卡下沿渐隐）就把既有断言挤出窗口，
  // 门禁误报成「困焦丢了」。按下一个顶层 function 收尾，长度变化不会误判。
  const tutEnd = engine.indexOf("\n  function ", tutAt + 1);
  assert.ok(tutEnd > tutAt, "找不到 showTutorial 的函数边界");
  const tut = engine.slice(tutAt, tutEnd);
  assert.match(tut, /trapFocusIn\(layer, \{ initialFocus: layer\.querySelector\("\.tutorial-ok"\) \}\)/,
    "新玩家第一屏：焦点必须落在「开始故事」上，实测此前 Tab 5/5 跑到背后顶栏");
  const dreamAt = engine.indexOf("function enterDream(");
  assert.ok(dreamAt > 0);
  const dream = engine.slice(dreamAt, engine.indexOf("function triggerEcho(", dreamAt));
  assert.match(dream, /trapFocusIn\(layer, \{ initialFocus: grid\.querySelector\("\.dream-scene"\) \}\)/,
    "梦境层：初始焦点给第一个场景卡");
});

test("迷你玩法层（aria-modal=true）也困焦", () => {
  const mg = read("js/minigames.js");
  assert.match(mg, /window\.__sakuraTrapFocus\?\.\(overlay, \{ initialFocus: skip \}\)/,
    "声明了 aria-modal 就要真的困住 Tab");
});

test("v3.5.362：所有 gamekit 玩法层接困焦，并把说明栏并进困焦组", () => {
  const kit = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  assert.match(kit, /window\.__sakuraTrapFocus\?\.\(layer, \{/, "createShell 要接困焦（涂鸦/拼贴/拍照等全部玩法走它）");
  assert.match(kit, /extra: helpBar \? \[helpBar\] : \[\]/, "说明栏是层外兄弟节点，必须并进困焦组，否则按不到「跳过这个玩法」");
  assert.match(kit, /initialFocus: ghOpen \? helpBar\.querySelector\("\.gh-toggle"\) : undefined/,
    "窄屏首次进入是显式模态，初始焦点给「知道了」");
  assert.match(kit, /!layer\.__gkFocusGiven/, "说明栏模态时 rAF 的容器聚焦不许抢焦点");
});
