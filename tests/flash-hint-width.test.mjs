import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

// v3.5.344：提示条宽度契约。
// 事故背景：#flash-hint 是 fixed + left:50% + translateX(-50%)，若不设 width，shrink-to-fit 的
// 可用宽度只剩「视口宽 - left」，320 宽屏上被锁死在 160px，三十来字的提示渲染成六行竖柱。
function hintCss() {
  // 注意：engine 里另有几处 hint.style.cssText（写信框字数计数等），必须锚在 flashHint 函数内
  const i = engine.indexOf("function showHintNow(");
  assert.ok(i > 0, "应能找到 showHintNow（v3.5.354 起渲染在这里）");
  return engine.slice(i, i + 1400);
}

test("提示条按内容宽度伸展，窄屏不再被锁成半屏（v3.5.344）", () => {
  // 必须只看 cssText 赋值串：同函数上方的手写注释里也写着 width:max-content，
  // 用全文关键字匹配会被注释骗过（反向验证已证实），锁定不了回归。
  const m = hintCss().match(/hint\.style\.cssText = "([^"]+)"/);
  assert.ok(m, "应能找到 flashHint 的 cssText 赋值");
  const decl = m[1];
  assert.ok(/;width:max-content;/.test(decl), "必须给 width:max-content，否则左 50% 的 shrink-to-fit 只有半屏");
  assert.ok(/max-width:min\(760px,calc\(100vw - 48px\)\)/.test(decl), "max-width 上限要保留（宽屏不拉成整行）");
  assert.ok(/left:50%/.test(decl) && /translateX\(-50%\)/.test(decl), "水平居中方式不变");
});

test("提示条既有行为未被破坏（top 动态下移 / 自动隐藏 / 无障碍语义）", () => {
  assert.ok(/setAttribute\("role", "status"\)/.test(engine), "role=status 要在");
  assert.ok(/setAttribute\("aria-live", "polite"\)/.test(engine), "aria-live 要在");
  // v3.5.282 的动态 top（躲心条、夹在对话框上沿之上）不能因为改宽度被删掉
  const i = engine.indexOf("const hb = document.getElementById(\"heart-bar\");");
  assert.ok(i > 0, "v3.5.282 的心条避让还在");
  const body = engine.slice(i, i + 1800);
  assert.ok(/hint\.style\.top/.test(body), "top 仍由 JS 计算");
  assert.ok(/dialog-box/.test(body), "仍要参考对话框位置");
  // 自动淡出（hintTimer 到点把 opacity 置 0）—— v3.5.354 起定时器回调里多了「换下一条」的分支，
  // 断言不再钉死单行写法，改成「flashHint 函数体内确实存在到点置 0」+「回调仍用 duration 计时」。
  // v3.5.354 起真正的渲染在 showHintNow 里（flashHint 只做排队判断）
  // v3.5.395：showHintNow 里多了浮层分支（紧凑尺寸 + 面板下沿定位），固定 2200 字符窗口会把
  // 后面的淡出代码切掉 —— 改成按「下一个函数定义」为界取整段，避免以后再加分支又踩同一个坑。
  const hintStart = engine.indexOf("function showHintNow(");
  const afterHint = engine.slice(hintStart + 1);
  const hintEnd = afterHint.indexOf("\n  function ");
  const hintBody = hintEnd > 0 ? afterHint.slice(0, hintEnd) : afterHint;
  assert.ok(/hint\.style\.opacity = "0";/.test(hintBody), "提示要能自动淡出");
  assert.ok(/\}, duration\);/.test(engine.slice(engine.indexOf("function showHintNow(")), 0), "淡出仍按 duration 计时");
});

// v3.5.354：提示条单例 + textContent 直接赋值，同一 tick 的两条提示后者会瞬间吃掉前者
// （关键词合成时「✦ 合成成功：X」永远看不到）。改成排队，且队列要有上限。
test("同一 tick 的多条提示改为排队显示（v3.5.354）", () => {
  assert.ok(/const hintQueue = \[\];/.test(engine), "要有提示队列");
  assert.ok(/if \(hintBusy && !preempt\) \{/.test(engine), "正在显示时新提示要入队而不是覆盖（preempt 除外）");
  assert.ok(/hintQueue\.length < 4/.test(engine), "队列要有上限，避免一次涌进十几条刷个没完");
  assert.ok(/const next = hintQueue\.shift\(\);/.test(engine), "淡出后要取下一条继续显示");
  // 单次提示不能被延迟：队列空时第一步必须直接显示
  const fn = engine.slice(engine.indexOf("function flashHint("), engine.indexOf("function showHintNow("));
  assert.ok(/showHintNow\(text, duration\);/.test(fn), "队列空时直接显示，单次提示行为不变");
  // v3.5.355：直接回应用户点按的提示要能抢占（否则「点了没反应」）
  assert.ok(/function flashHint\(text, duration = 1200, preempt = false\)/.test(engine), "flashHint 要有 preempt 参数");
  assert.ok(/if \(preempt\) hintQueue\.length = 0;/.test(engine), "抢占时要清空队列");
});

// v3.5.395：浮层打开时提示条压在面板内容上（320×480 压住第一槽、命名输入框上半截）。
// 契约：必须检测可见浮层、必须把提示条定位到面板下沿之外并夹在视口内、必须能回到默认尺寸。
test("浮层打开时提示条让位到面板之外（v3.5.395）", () => {
  const i = engine.indexOf("function showHintNow(");
  const body = engine.slice(i, i + 3400);
  assert.ok(/#overlay:not\(\.hidden\) \.overlay-panel/.test(body), "要能识别打开的浮层面板");
  assert.ok(/const compact = !!openPanel;/.test(body), "浮层可见时进入紧凑模式");
  // 定位公式：面板下沿 + 6，再用视口高度 - 提示高度 - 4 兜底夹住
  assert.ok(/Math\.min\(Math\.round\(pr\.bottom \+ 6\), limit\)/.test(body),
    "提示条要放在面板下沿之外，并被视口下限夹住");
  assert.ok(/window\.innerHeight - hint\.offsetHeight - 4/.test(body), "下限取视口高度减提示自身高度");
  // 紧凑 / 默认两套尺寸必须成对，否则关掉浮层后提示条会一直是 12px
  assert.ok(/hint\.style\.padding = compact \?/.test(body), "内边距要随浮层状态切换");
  assert.ok(/hint\.style\.fontSize = compact \?/.test(body), "字号要随浮层状态切换");
  assert.ok(/hint\.style\.lineHeight = compact \?/.test(body), "行高要随浮层状态切换");
  assert.ok(/hint\.style\.maxWidth = compact \?/.test(body), "最大宽度要随浮层状态切换");
});
