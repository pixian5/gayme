import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

// 取 renderMoments 函数体（到下一个顶层 function 之前）
function momentsBody() {
  const i = panels.indexOf("function renderMoments(");
  assert.ok(i > 0, "应能找到 renderMoments");
  const j = panels.indexOf("function showClueTip(", i);
  assert.ok(j > i, "应能划出 renderMoments 的边界");
  return panels.slice(i, j);
}

test("朋友圈点赞/评论是键盘可达的按钮（v3.5.347）", () => {
  const body = momentsBody();
  // 必须是真 button：span 不可聚焦，Tab 永远进不去
  assert.ok(/<button type="button" class="moment-action like-btn[^"]*"[^>]*data-id="\$\{m\.id\}"/.test(body),
    "点赞必须是 <button type=\"button\">，否则键盘/读屏无法操作");
  assert.ok(/<button type="button" class="moment-action comment-opt"[^>]*data-id="\$\{m\.id\}"/.test(body),
    "评论选项必须是 <button type=\"button\">");
  // 状态要能被读屏读出
  assert.ok(/aria-pressed="\$\{isLiked \? 'true' : 'false'\}"/.test(body), "点赞要有 aria-pressed 表达已赞/未赞");
  assert.ok(/aria-label="\$\{isLiked \? '取消点赞' : '点赞'\} \$\{escapeHtml\(ch\.name\)\} 的动态"/.test(body),
    "点赞要有 aria-label（谁 + 什么动态）");
  assert.ok(/aria-label="评论：\$\{escapeHtml\(o\.text\)\}"/.test(body), "评论选项要有 aria-label");
  /* 「N 人赞」只是计数，不该伪装成可点 —— 但也不该被 aria-hidden 关掉（v3.5.355：那样读屏
     彻底听不到赞数，等于把可见信息删了）。判据改成「cursor:default 不伪装可点 + 有稳定类名
     供点赞时同步数字」。 */
  assert.ok(/<span class="moment-action moment-likes"[^>]*cursor:default;/.test(body),
    "纯计数不该是 pointer 光标，也不该被读屏当成操作");
  assert.ok(!/moment-likes" aria-hidden/.test(body), "赞数不能 aria-hidden，否则读屏听不到");
  assert.ok(/querySelector\("\.moment-likes"\)/.test(body),
    "点赞/取消后要同步赞数（此前只在渲染时算，点完数字不动）");
});

test("键盘修复不破坏点赞/评论的既有行为（v3.5.347）", () => {
  const body = momentsBody();
  // 点赞：仍走 toggleLikeMoment，好感与心条仍生效，且文字/读屏标签同步更新
  assert.ok(/Saves\.toggleLikeMoment\(id\)/.test(body), "点赞仍走 toggleLikeMoment");
  assert.ok(/applyAdd\(m\.likeAffection\)/.test(body) && /updateHeartBar\(\)/.test(body), "好感与心条仍要刷新");
  assert.ok(/btn\.setAttribute\("aria-pressed", nowLiked \? "true" : "false"\)/.test(body),
    "文字变了 aria-pressed 必须同步，否则读屏仍念旧状态");
  assert.ok(/btn\.setAttribute\("aria-label",/.test(body), "aria-label 也要同步");
  // 评论：仍走 addMomentComment，重渲染后要把焦点送回这条动态
  assert.ok(/Saves\.addMomentComment\(id, value\)/.test(body), "评论仍走 addMomentComment");
  assert.ok(/renderMoments\(id\);/.test(body), "评论后重渲染要带上动态 id");
  assert.ok(/const next = card && \(card\.querySelector\("\.comment-opt"\) \|\| card\.querySelector\("\.like-btn"\)\);/.test(body),
    "重渲染后要恢复焦点（优先下一条待评论，其次点赞）");
  // 焦点可见 + UA 样式重置（否则按钮长得像系统默认按钮）
  assert.ok(/button\.moment-action\s*\{[^}]*border: none;/.test(css), "要重置 UA 默认边框");
  assert.ok(/button\.moment-action\s*\{[^}]*display: inline-flex;[^}]*align-items: center;/.test(css),
    "40px 触控高度下文字必须垂直居中");
  assert.ok(/\.moment-action:focus-visible\s*\{[^}]*outline: 2px solid/.test(css), "要有可见焦点环");
  // 触控：这两个胶囊**豁免** v3.5.198 的 40px 底线 —— 真抬到 40px 会把卡片撑高，
  // 顶破「矮屏一屏可读 / 桌面不退化」门禁（实测 390 单卡 210→223、1280 260→275 两条缺陷用例转红）。
  // 改为视觉 27px + 透明伪元素扩展命中区（上 6 / 下 2），手指点得准且布局不变。
  assert.ok(/#overlay button\.moment-action\s*\{[^}]*min-height: 0;/.test(css),
    "要豁免 40px 触控底线，否则朋友圈卡片被撑高、顶破一屏可读门禁");
  assert.ok(/#overlay button\.moment-action::after\s*\{[^}]*position: absolute;[^}]*top: -6px;/.test(css),
    "要用透明伪元素把命中区向上扩，视觉高度不变");
  // v3.5.198 的 40px 底线本身仍要在（别的按钮还靠它）
  assert.ok(/#overlay button,\s*\n\s*#overlay \[role=button\],\s*\n\s*#overlay select \{ min-height: 40px; min-width: 40px; \}/.test(css),
    "移动端 40px 触控底线本身不能被删（其他按钮还靠它）");
});
