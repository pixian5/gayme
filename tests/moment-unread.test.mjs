import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

/* v3.5.351：朋友圈「有新动态」必须让玩家知道。
 *
 * 起因（实测）：进入触发新动态的节点时，提示条上写着「🌸 新动态：m_d1_shiyu」——
 * 那是内部 id，玩家读不懂是谁；同时顶栏 🌸 没有任何未读标记（收件箱有红点），
 * 提示 1.2 秒后消失，玩家既不知道有更新，也不知道该看哪一条，只能反复打开面板往下翻。
 *
 * 本契约把三件事钉死：
 *  ① 提示条不得再把动态内部 id 直接插进去，且必须落到中文人名；
 *  ② 顶栏必须挂一个朋友圈红点，并且与收件箱共用同一套 CSS（避免改一边忘一边）；
 *  ③ 未读口径必须有持久标记（看过即清零、刷新不重弹），且键名登记进 GAME_STORAGE_KEYS。 */

const ENGINE = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const SAVES = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const HTML = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const CSS = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("朋友圈提示不再泄漏内部 id，并解析成中文人名", () => {
  assert.equal(
    ENGINE.includes("flashHint(`🌸 新动态：${mid}`)"),
    false,
    "提示条又直接念内部 id（玩家的提示条上会出现 m_d1_shiyu 这种英文串）",
  );
  const i = ENGINE.indexOf("Saves.addMoment(mid)");
  assert.notEqual(i, -1, "找不到 addMoment 调用点");
  const seg = ENGINE.slice(i, i + 600);
  assert.ok(seg.includes("CHARACTERS[mom.char]"), "提示没有按 char 查中文人名");
  assert.ok(seg.includes("momentUnreadCount") || seg.includes("updateMomentsBadge"), "新动态后没有刷新红点");
  /* 兜底文案也不得出现内部 id 占位 */
  assert.ok(seg.includes("朋友圈有新动态"), "缺少查不到人物时的中性兜底文案");
});

test("顶栏朋友圈有红点，且与收件箱共用样式", () => {
  assert.ok(HTML.includes('id="moments-badge"'), "index.html 缺 moments-badge 元素");
  assert.ok(HTML.includes("inbox-badge"), "收件箱红点被删了？");
  /* 样式必须合并选择器：只给 inbox-badge 写规则等于朋友圈没红点 */
  assert.match(CSS, /#inbox-badge,\s*#moments-badge\s*\{/, "红点样式没有合并到 #moments-badge");
  assert.ok(
    CSS.includes("#moments-badge.hidden") && CSS.includes("#moments-badge.pulse"),
    "红点的 hidden / pulse 规则没覆盖朋友圈",
  );
});

test("未读口径有持久标记、看过即清零、且登记进存储清单", () => {
  assert.ok(SAVES.includes('const MOMENT_SEEN_KEY'), "缺少「看过哪些动态」的存储键");
  assert.ok(SAVES.includes("momentUnreadCount()"), "缺少未读数方法");
  /* 键必须进 GAME_STORAGE_KEYS，否则「清空所有数据」后会残留、或整包导出漏掉 */
  const list = SAVES.slice(SAVES.indexOf("const GAME_STORAGE_KEYS = ["), SAVES.indexOf("];", SAVES.indexOf("const GAME_STORAGE_KEYS = [")));
  assert.ok(list.includes("MOMENT_SEEN_KEY"), "MOMENT_SEEN_KEY 未登记进 GAME_STORAGE_KEYS");
  /* v3.5.366：口径从「打开即清零」改成两段式 —— 打开只置 momentPending（红点继续亮、
     面板里给没看过的动态挂「新」），关闭面板才 markMomentsSeen。理由见 tests/moment-badge.test.mjs：
     朋友圈是长列表，一进面板就整类清零会让红点再也亮不起来。 */
  const i = ENGINE.indexOf('if (type === "moments")');
  assert.notEqual(i, -1, "openOverlay 里没有「进朋友圈」的分支");
  const openBlock = ENGINE.slice(i, i + 400);
  assert.ok(openBlock.includes("momentPending = true"), "打开应只置 pending");
  assert.ok(!openBlock.includes("markMomentsSeen"), "打开面板不许直接标记已看（v3.5.366）");
  const j = ENGINE.indexOf("if (momentPending) {");
  assert.notEqual(j, -1, "closeOverlay 里没有「关闭才标记已看」的分支");
  assert.ok(ENGINE.slice(j, j + 300).includes("markMomentsSeen"), "关闭面板时要标记已看");
});

test("清空 / 导入数据后两个角标都要同步（不能残留旧数字）", () => {
  const PANELS = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  /* 面板层必须拿到刷新入口 */
  assert.ok(PANELS.includes("updateInboxBadge, updateMomentsBadge"), "panels 没有接收 updateMomentsBadge");
  /* 清空分支：clearAll 之后、flashHint 之前，两个角标都要刷 */
  const ci = PANELS.indexOf("if (!Saves.clearAll())");
  assert.notEqual(ci, -1, "找不到清空分支");
  const clearSeg = PANELS.slice(ci, ci + 900);
  assert.ok(clearSeg.includes("updateInboxBadge()"), "清空后没有刷新收件箱角标");
  assert.ok(clearSeg.includes("updateMomentsBadge()"), "清空后没有刷新朋友圈角标");
  /* 导入分支 */
  const ii = PANELS.indexOf("Saves.importData(payload)");
  assert.notEqual(ii, -1, "找不到导入分支");
  const impSeg = PANELS.slice(ii, ii + 400);
  assert.ok(impSeg.includes("updateInboxBadge()"), "导入后没有刷新收件箱角标");
  assert.ok(impSeg.includes("updateMomentsBadge()"), "导入后没有刷新朋友圈角标");
  /* 引擎必须把这个入口交给面板层（否则传进来是 undefined，调用静默无效） */
  assert.match(ENGINE, /updateInboxBadge,\s*\n[^]*?updateMomentsBadge,/, "C 导出里缺 updateMomentsBadge");
});

test("未读数必须写在按钮自身的 aria-label 上（角标在按钮里，子节点不进可访问树）", () => {
  const i = ENGINE.indexOf("function updateMomentsBadge()");
  assert.notEqual(i, -1, "找不到 updateMomentsBadge");
  const seg = ENGINE.slice(i, i + 900);
  assert.ok(seg.includes("momentsBtn.setAttribute(\"aria-label\""), "朋友圈未读数没写到按钮 aria-label");
  assert.ok(seg.includes('aria-hidden'), "角标没有标 aria-hidden（会与按钮标签重复播报）");
  const j = ENGINE.indexOf("function updateInboxBadge()");
  const seg2 = ENGINE.slice(j, j + 900);
  assert.ok(seg2.includes("inboxBtn.setAttribute(\"aria-label\""), "收件箱未读数没写到按钮 aria-label");
  /* 元素引用必须真的取到按钮 */
  assert.match(ENGINE, /momentsBtn:\s*document\.getElementById\("btn-moments"\)/, "缺 btn-moments 元素引用");
});
