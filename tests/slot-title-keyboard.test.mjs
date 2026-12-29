import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

function saveSlotsBody() {
  const i = panels.indexOf("function renderSaveSlots(");
  assert.ok(i > 0, "应能找到 renderSaveSlots");
  const j = panels.indexOf("function renderHistory(", i);
  assert.ok(j > i, "应能划出 renderSaveSlots 的边界");
  return panels.slice(i, j);
}

test("存档槽的「看全名」键盘可达（v3.5.349）", () => {
  const body = saveSlotsBody();
  // 被截断的两行必须自己成为可聚焦按钮：它们是触屏看全名的唯一途径，div 永远进不了 Tab 循环
  assert.ok(/<div class="slot-title" role="button" tabindex="0" aria-label="查看完整存档名：\$\{escapeHtml\(fullName\)\}"/.test(body),
    "标题要 role=button + tabindex=0 + aria-label，否则键盘/读屏看不到被截断的全名");
  assert.ok(/<div class="slot-meta" role="button" tabindex="0" aria-label="查看完整存档信息：\$\{escapeHtml\(fullMeta\)\}"/.test(body),
    "副信息同理（两行 clamp 会纵向切掉后半截）");
  // 空槽只是提示文字，不该进焦点循环
  assert.ok(/<div class="slot-title">\$\{isQuick \? "快存槽" : "未存过档"\}<\/div>/.test(body),
    "空槽标题不能带 tabindex，否则键盘要多按两下才过得去");
  // 动作抽成函数，click 与键盘共用
  assert.ok(/const showSlotFull = \(el\) => \{/.test(body), "「看全名」要抽成一个函数");
  // v3.5.436：委托从「每次渲染都直接 addEventListener」改成 onOverlayDelegated（按 type+key 只绑一次），
  // 否则打开几次就叠几层 handler，第二次打开流程图连点都点不开。判据改为锁新的唯一入口。
  assert.ok(/onOverlayDelegated\("keydown", "save-fullname", \(e\) => \{/.test(body), "要有键盘委托（走不叠层的 onOverlayDelegated）");
  assert.ok(!/overlayBody\.addEventListener/.test(body), "不得再有直接绑定（会叠层）");
  assert.ok(/if \(e\.key !== "Enter" && e\.key !== " " && e\.key !== "Spacebar"\) return;/.test(body),
    "Enter 与空格都要能确认");
  assert.ok(/e\.preventDefault\(\);\s*\n\s*e\.stopPropagation\(\);\s*\n\s*showSlotFull\(cur\);/.test(body),
    "空格要拦默认滚动，且不要被全局快捷键接走");
});

test("不破坏既有存档槽交互与视觉约定（v3.5.349）", () => {
  const body = saveSlotsBody();
  // 「没被截断就不打扰」的老口径要保住
  assert.ok(/if \(el\.scrollWidth <= el\.clientWidth \+ 1\) return false;/.test(body), "标题横向没溢出就不弹");
  assert.ok(/if \(el\.scrollHeight <= el\.clientHeight \+ 1\) return false;/.test(body), "副信息纵向没截断就不弹");
  // 命名编辑态里 Enter 属于输入框（v3.5.313），不能被「看全名」抢走
  assert.ok(/if \(el\.querySelector\("\.slot-rename"\)\) return false;/.test(body), "命名编辑态要跳过");
  assert.ok(/if \(cur\.tagName === "BUTTON" \|\| cur\.querySelector\("input, textarea"\)\) return;/.test(body),
    "焦点在按钮或输入框上时不要接管 Enter");
  // 整块槽点哪儿都没行为，手型是误导（v3.5.349 改回 default）
  assert.ok(/\.save-slot \{[^}]*cursor: default;/.test(css), "整块存档槽不该是手型（点空白没有行为）");
  // 只有真的有完整内容可看的那两行才是手型 + 焦点环
  assert.ok(/\.save-slot \.slot-title\[data-full-name\],\s*\n\.save-slot \.slot-meta\[data-full-meta\] \{ cursor: pointer;/.test(css),
    "只有带 data-full-* 的行才是可点手型");
  // v3.5.394：焦点环从「粉色框 + 半透白底」改成行首 3px 竖条（外阴影）——
  // 原样式和下面的 .slot-rename 命名输入框几乎同款，Tab 走过去像激活了编辑态。
  const focusBlock = (css.match(/\.save-slot \.slot-title:focus-visible,\s*\n\.save-slot \.slot-meta:focus-visible \{([\s\S]*?)\n\}/) || [])[1] || "";
  assert.ok(/box-shadow:\s*-3px 0 0 0 #ffb8c8/.test(focusBlock),
    "要有可见焦点指示（行首 3px 竖条）");
  assert.ok(/outline:\s*none/.test(focusBlock), "竖条替代 outline，避免和输入框的方框混淆");
  assert.ok(/background:\s*none/.test(focusBlock),
    "不能带底色：带半透白底 + 方框会被误认成可编辑的命名输入框");
});
