/* v3.5.483 契约：收件箱列表「超时」条目不得用整行 opacity 压暗文字。
   缺陷：.inbox-msg.expired 原为 opacity:0.5，320×480@130% 实测整行的 5 条文字全部低于 4.5:1
   （头像暗字 1.95、时间 2.44、预览 2.47、「超时」标签 3.20、发信人 4.29；qa-results/inbox-expired-483-320.log）。
   修法：取消整行 opacity，改为灰底 rgba(140,140,165,0.07) + 灰边框 rgba(185,185,205,0.18) 弱化；
   文字保持正常不透明度，复测 5 条全部达标（最低时间 5.62，预览 5.79；qa-results/inbox-expired-483-320-after.log）。
   同轮已确认过期回复层（带草稿/复制按钮/悬停）四档全部达标，作 ③ 锁路径。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
const groupContrast = (color, bg, groupOpacity) => contrast(blend(color, color[3] * groupOpacity, bg), bg);

test("① .inbox-msg.expired 不得设 opacity，必须有灰底/灰边框弱化且 min.css 同步", () => {
  const m = /\.inbox-msg\.expired\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/style.css 缺少 .inbox-msg.expired 规则");
  assert.doesNotMatch(m[1], /opacity\s*:/, "超时条目不能再对整行设置 opacity（会压暗全部文字）");
  assert.match(m[1], /background:\s*rgba\(140,\s*140,\s*165,\s*0\.07\)/, "应有灰底弱化");
  assert.match(m[1], /border-color:\s*rgba\(185,\s*185,\s*205,\s*0\.18\)/, "应有灰边框弱化");
  assert.match(minCss, /\.inbox-msg\.expired\{[^}]*background:#8c8ca512[^}]*border-color:#b9b9cd2e[^}]*\}/,
    "style.min.css 应已同步压缩后的超时条目规则且无 opacity");
});

test("② 对比度复算：旧 opacity 0.5 重现 2.47/2.44 不达标，新样式 5.79/5.62 达标", () => {
  const oldPreview = groupContrast([255, 255, 255, 0.55], [26, 22, 35], 0.5);
  const oldMeta = groupContrast([255, 200, 220, 0.66], [27, 23, 36], 0.5);
  assert.ok(Math.abs(oldPreview - 2.47) < 0.02 && oldPreview < 4.5, `旧预览反例应复现 2.47（实际 ${oldPreview.toFixed(2)}）`);
  assert.ok(Math.abs(oldMeta - 2.44) < 0.02 && oldMeta < 4.5, `旧时间反例应复现 2.44（实际 ${oldMeta.toFixed(2)}）`);
  const newPreview = groupContrast([255, 255, 255, 0.55], [35, 31, 43], 1);
  const newMeta = groupContrast([255, 200, 220, 0.66], [36, 32, 44], 1);
  assert.ok(newPreview >= 4.5 && Math.abs(newPreview - 5.79) < 0.05, `新预览应约 5.79（实际 ${newPreview.toFixed(2)}）`);
  assert.ok(newMeta >= 4.5 && Math.abs(newMeta - 5.62) < 0.05, `新时间应约 5.62（实际 ${newMeta.toFixed(2)}）`);
  assert.ok(groupContrast([192, 192, 192, 1], [61, 59, 73], 1) >= 4.5, "「超时」标签应达标");
  assert.ok(groupContrast([255, 216, 228, 1], [37, 33, 45], 1) >= 4.5, "发信人应达标");
});

test("③ 触发路径仍在：仅未回复且已超时的消息挂 expired，标签与正文照常渲染", () => {
  assert.match(panels, /class="inbox-msg \$\{!m\.read \? 'unread' : ''\} \$\{m\.expired && m\.replied === null \? 'expired' : ''\}"/,
    "收件箱列表项应在「已超时且未回复」时挂 expired 类");
  assert.match(panels, /class="inbox-tag expired">超时<\/span>/, "超时标签应继续渲染");
  assert.match(panels, /未在限时内回复。这条这一轮错过了；下一轮循环里，它还会再来。/,
    "过期回复层提示文案仍在");
});
