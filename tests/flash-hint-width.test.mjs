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

// v3.5.398：所有关于 showHintNow 的断言都改成「按结构取整段函数」——
// 之前用固定字符窗口（2200 / 3400 / 4200 / 5200），函数每加一档尺寸就把后半段挤出窗口，
// 于是断言明明没变却打红（v3.5.395 那条本次就这么红的）。
function showHintNowBody() {
  /* v3.5.433：定位（尺寸三档 + top 计算）从 showHintNow 抽成了可重入的 layoutFlashHint()——
     提示条弹出后玩家再开面板，需要重新定位一次，只在 showHintNow 里算一次就会压在面板上。
     契约把两段拼起来判：断言本身不用改，也避免以后再加分支又踩「固定窗口把后半段切掉」的老坑。 */
  const grab = (name) => {
    const i = engine.indexOf(`function ${name}(`);
    assert.ok(i >= 0, `要找得到 ${name}`);
    const j = engine.indexOf("\n  function ", i + 20);
    return engine.slice(i, j > i ? j : i + 20000);
  };
  return grab("layoutFlashHint") + "\n" + grab("showHintNow");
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
  const body = showHintNowBody();
  assert.ok(/#overlay:not\(\.hidden\) \.overlay-panel/.test(body), "要能识别打开的浮层面板");
  assert.ok(/const compact = !!openPanel;/.test(body), "浮层可见时进入紧凑模式");
  // 定位公式：面板下沿 + 6，再用视口高度 - 提示高度 - 4 兜底夹住
  assert.ok(/Math\.min\(Math\.round\(pr\.bottom \+ 6\), limit\)/.test(body),
    "提示条要放在面板下沿之外，并被视口下限夹住");
  assert.ok(/window\.innerHeight - hint\.offsetHeight - 4/.test(body), "下限取视口高度减提示自身高度");
  // 紧凑 / 默认两套尺寸必须成对，否则关掉浮层后提示条会一直是 12px。
  // v3.5.396 起多了 slim 一档（全屏层贴顶细条），所以判据改成「同一行里 slim 与 compact 都出现」，
  // 这样三档成对才过，只写紧凑分支仍会打红。
  for (const prop of ["padding", "fontSize", "lineHeight", "letterSpacing", "borderRadius", "maxWidth"]) {
    // v3.5.398 起 slim 前面可能还有一档 tightSlim（梦境层），所以从 `=` 之后整行找，不要求 slim 紧跟等号
    assert.ok(new RegExp(`hint\\.style\\.${prop} = [^;\\n]*slim \\?[^;\\n]*compact \\?`).test(body),
      `${prop} 要随浮层 / 全屏层状态成对切换`);
  }
});

// v3.5.396：全屏层（收件箱回复层）整块占满视口，面板下沿之外无处可放；
// 实测原来的 127~184 正压私信正文。契约：必须有 slim 模式、贴视口顶部、尺寸成对。
// v3.5.397：玩法层也是全屏层（gamekit 的 .game-layer、旧迷你玩法的 .mg-overlay），
// 320×480@130% 实测提示条把 tn-canvas 与 .mg-stage 各压 10388px²。名单里少一类就会复发，
// 所以这里把三类层都钉进契约 —— 以后加新的全屏层也必须进这个名单。
// v3.5.398：梦境层不挂 body.game-layer-open（顶栏在层内可见可点），玩家存档时提示条仍会出现；
// 它的标题行盒与「✕ 醒来」都从 20px 起，20px 高的贴顶条放在 2px 会咬住 2px，
// 所以梦境层多一档 tightSlim：贴 0、1px 内边距、1.25 行高，整条约 17px。
test("梦境层提示条再收一档贴 0（v3.5.398）", () => {
  const body = showHintNowBody();
  assert.ok(/\.dream-layer/.test(body), "要能识别梦境层");
  assert.ok(/const tightSlim = !!\(slim && document\.querySelector\("\.dream-layer, \.scent-recall-layer"\)\)/.test(body),
    "tightSlim 必须是 slim 且当前是层顶带标题的层（梦境 / 气味闪回）");
  assert.ok(/if \(tightSlim\) \{\s*\n\s*hint\.style\.top = "0px";/.test(body), "tightSlim 贴视口顶部 0px");
  for (const prop of ["padding", "fontSize", "lineHeight", "letterSpacing", "borderRadius", "maxWidth"]) {
    assert.ok(new RegExp(`hint\\.style\\.${prop} = tightSlim \\?`).test(body), `${prop} 必须有 tightSlim 分支`);
  }
});

test("玩法层同样走贴顶细条（v3.5.397）", () => {
  const body = showHintNowBody();
  const sel = body.match(/querySelector\("([^"]*layer[^"]*)"\)/);
  assert.ok(sel, "要有一处按 class 找全屏层的选择器");
  for (const cls of [".inbox-reply-layer", ".game-layer", ".mg-overlay", ".dream-layer", ".echo-layer", ".scent-recall-layer"]) {
    assert.ok(sel[1].includes(cls), `全屏层名单要包含 ${cls}（漏一类就会有层被提示条压住）`);
  }
});

test("全屏层里提示条收成贴顶细条（v3.5.396）", () => {
  const body = showHintNowBody();
  assert.ok(/\.inbox-reply-layer/.test(body), "要能识别收件箱回复层");
  assert.ok(/const slim = !!/.test(body), "要有 slim 模式");
  assert.ok(/if \(slim\) \{\s*\n\s*hint\.style\.top = "2px";/.test(body), "slim 模式贴视口顶部 2px");
  // 三套尺寸都要成对，否则切回普通提示时残留 11px 小字
  for (const prop of ["padding", "fontSize", "lineHeight", "letterSpacing", "borderRadius", "maxWidth"]) {
    assert.ok(new RegExp(`hint\\.style\\.${prop} = [^;\\n]*slim \\?`).test(body), `${prop} 必须有 slim 分支`);
  }
});

// v3.5.399：回声层与气味闪回层同样不挂 game-layer-open（顶栏在层内可点），
// 320×480@130% 实测提示条压回声大字 4033px²、气味正文 5745px²；横屏 844×390@130% 更重。
// 另一处更硬的缺陷：气味闪回层在矮屏整块溢出（正文顶 -33、第二个选项 462~513 超出 480 点不到），
// 所以同时钉住矮屏档的 flex-start + 可滚 + 收紧字号。
test("回声层与气味闪回层进全屏层名单，且气味层矮屏不溢出（v3.5.399）", () => {
  const body = showHintNowBody();
  for (const cls of [".echo-layer", ".scent-recall-layer"]) {
    assert.ok(body.includes(cls), `${cls} 要在全屏层名单里`);
  }
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const i = css.indexOf(".scent-recall-layer {");
  assert.ok(i >= 0, "要有 .scent-recall-layer 规则");
  // 矮屏档：从 max-height:560 的媒体查询里取到 .scent-recall-layer 那一段
  const mq = css.slice(css.indexOf("@media (max-height: 560px)", i));
  const block = mq.slice(mq.indexOf(".scent-recall-layer {"), mq.indexOf(".scent-recall-layer {") + 400);
  assert.ok(/justify-content:\s*flex-start/.test(block), "矮屏档要顶部对齐（居中会把上下一起挤出视口）");
  assert.ok(/overflow-y:\s*auto/.test(block), "矮屏档要允许层内滚动");
  assert.ok(/padding:\s*20px/.test(block), "矮屏档顶部留 20px，给贴顶提示条让位");
});
