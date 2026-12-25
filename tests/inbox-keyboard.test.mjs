import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("收件箱列表项可被键盘聚焦并打开（v3.5.346）", () => {
  const i = panels.indexOf("function renderInbox()");
  assert.ok(i > 0, "应能找到 renderInbox");
  const body = panels.slice(i, i + 3200);
  // 列表项必须是可聚焦的按钮语义
  assert.ok(/class="inbox-msg[^"]*" data-id="\$\{escapeHtml\(m\.id\)\}" role="button" tabindex="0"/.test(body),
    "列表项要带 role=button + tabindex=0，否则键盘 Tab 进不去");
  assert.ok(/aria-label="\$\{escapeHtml\(aria\)\}"/.test(body), "要有 aria-label，读屏才知道是谁的消息、什么状态");
  // 打开动作抽成函数，click 与键盘共用（两条路径不能各写一套，容易分叉）
  assert.ok(/const openMsg = \(\) => \{/.test(body), "打开消息要抽成一个函数");
  assert.ok(/node\.onclick = openMsg;/.test(body), "鼠标点击走 openMsg");
  assert.ok(/node\.onkeydown = \(ev\) => \{/.test(body), "键盘确认走同一函数");
  assert.ok(/ev\.key === "Enter" \|\| ev\.key === " " \|\| ev\.key === "Spacebar"/.test(body),
    "Enter 与空格都要能确认（空格要 preventDefault，否则整页跟着滚）");
  assert.ok(/ev\.preventDefault\(\);\s*\n\s*ev\.stopPropagation\(\);/.test(body), "空格要拦默认滚动");
});

test("键盘可用性不破坏既有交互（v3.5.333 草稿 / v3.5.338 焦点陷阱 / v3.5.346 焦点样式）", () => {
  // 焦点可见：加了 tabindex 必须有可见焦点环，否则玩家不知道当前停在哪一条
  assert.ok(/\.inbox-msg:focus-visible\s*\{[^}]*outline/.test(css), "要有 :focus-visible 轮廓");
  // 列表项点击仍要标记已读并刷新角标（老行为）
  const i = panels.indexOf("const openMsg = () => {");
  assert.ok(i > 0);
  const fn = panels.slice(i, i + 320);
  assert.ok(/Saves\.markInboxRead\(id\)/.test(fn), "打开即标记已读");
  assert.ok(/updateInboxBadge\(\)/.test(fn), "要刷新未读角标");
  assert.ok(/showInboxReply\(msg\)/.test(fn), "要真的打开回信卡");
  // 面板 Tab 陷阱的选择器要能看见 tabindex 项（v3.5.338 的焦点循环不该把这些项漏掉）
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.ok(/\[tabindex\]:not\(\[tabindex="-1"\]\)/.test(engine), "Tab 循环要包含 tabindex 项");
});
