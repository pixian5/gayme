/* v3.5.484 契约：标题页两处可见文字对比度。
   ① 无存档「继续游戏」：原 .title-menu button.is-empty { opacity:0.5 } 把整颗可点击按钮的白字压暗，
      真实标题页实测 320×480@130% 常态 3.00 / 悬停 3.19，1280×800 常态 2.55 / 悬停 2.89（均 <4.5）。
      修法：取消 opacity，改深色内凹底 rgba(18,10,30,0.5) + 虚线边 + 略降白字 rgba(255,244,248,0.92)，
      悬停加深到 0.66；复测四档常态/悬停 9.08~11.92（最低 1280 常态 9.08）。
   ② 副标题 .title-sub：844×390 矮屏 13px 实测旧色 rgba(255,235,245,0.8) 在底 118,85,114 上仅 4.24 < 4.5；
      alpha 提到 0.88 后复测 4.75（320 5.35 / 390 6.07 / 1280 5.21）；index.html 内联关键样式同步。
   证据：qa-results/title-empty-484-*.log（修前）与 *-after.log（修后）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cssRaw = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const engine = fs.readFileSync(path.join(ROOT, "js/engine.js"), "utf8");

const toLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const relLum = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const contrast = (a, b) => { const hi = Math.max(relLum(a), relLum(b)), lo = Math.min(relLum(a), relLum(b)); return (hi + 0.05) / (lo + 0.05); };
const blend = (fg, a, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
const onBg = (color, bg, opacity = 1) => contrast(blend(color, color[3] * opacity, bg), bg);

test("① .is-empty 不再用 opacity 压文字，改深色内凹底/虚线边且 min.css 同步", () => {
  const m = /\.title-menu button\.is-empty\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, "css/style.css 缺少 .title-menu button.is-empty 规则");
  assert.doesNotMatch(m[1], /opacity\s*:/, "空存档按钮不能再压整颗 opacity");
  assert.match(m[1], /background:\s*rgba\(18,\s*10,\s*30,\s*0\.5\)/, "应有深色内凹底");
  assert.match(m[1], /border-style:\s*dashed/, "虚线边语义保留");
  assert.match(m[1], /color:\s*rgba\(255,\s*244,\s*248,\s*0\.92\)/, "略降白字 alpha 0.92");
  const h = /\.title-menu button\.is-empty:hover\s*\{([^}]*)\}/.exec(css);
  assert.ok(h && /background:\s*rgba\(18,\s*10,\s*30,\s*0\.66\)/.test(h[1]), "空存档悬停态应加深内凹底而非变亮");
  assert.match(minCss, /\.title-menu button\.is-empty\{[^}]*background:#120a1e80[^}]*border-style:dashed[^}]*color:#fff4f8eb/,
    "style.min.css 应同步 is-empty 新样式且无 opacity");
  assert.match(minCss, /\.title-menu button\.is-empty:hover\{[^}]*background:#120a1ea8/, "style.min.css 应同步悬停深底");
});

test("② 对比度复算：旧 0.5 重现 3.00/2.55 与悬停 3.19/2.89 不达标，新色 9.08~11.92 达标", () => {
  const checks = [
    [[255, 255, 255, 1], [113, 81, 110], 0.5, 3.00],
    [[255, 255, 255, 1], [119, 65, 109], 0.5, 3.19],
    [[255, 255, 255, 1], [133, 98, 127], 0.5, 2.55],
    [[255, 255, 255, 1], [136, 74, 111], 0.5, 2.89],
  ];
  for (const [c, bg, op, expect] of checks) {
    const r = onBg(c, bg, op);
    assert.ok(Math.abs(r - expect) < 0.03 && r < 4.5, `旧空存档反例应复现 ${expect}（实际 ${r.toFixed(2)}）`);
  }
  const news = [
    [[255, 244, 248, 0.92], [65, 44, 69], 10.17],
    [[255, 244, 248, 0.92], [50, 33, 57], 11.92],
    [[255, 244, 248, 0.92], [74, 52, 76], 9.08],
  ];
  for (const [c, bg, expect] of news) {
    const r = onBg(c, bg);
    assert.ok(r >= 4.5 && Math.abs(r - expect) < 0.05, `新空存档应约 ${expect} 且 ≥4.5（实际 ${r.toFixed(2)}）`);
  }
});

test("③ .title-sub alpha 0.88：旧 0.8 在 844×390 底上复现 4.24 不达标，新值 4.75；内联与 min.css 同步", () => {
  const sub = /\.title-sub\s*\{([^}]*)\}/.exec(css);
  assert.ok(sub, "css/style.css 缺少 .title-sub 规则");
  const c = /color:\s*rgba\(255,\s*235,\s*245,\s*([0-9.]+)\)/.exec(sub[1]);
  assert.ok(c, ".title-sub 应为 rgba(255,235,245,alpha)");
  const alpha = Number(c[1]);
  assert.ok(alpha >= 0.88, `.title-sub alpha 必须 ≥0.88（实际 ${alpha}）`);
  const bg = [118, 85, 114];
  const old = onBg([255, 235, 245, 0.8], bg);
  assert.ok(Math.abs(old - 4.24) < 0.02 && old < 4.5, `旧副标题反例应复现 4.24（实际 ${old.toFixed(2)}）`);
  const now = onBg([255, 235, 245, 0.88], bg);
  assert.ok(now >= 4.5 && Math.abs(now - 4.75) < 0.03, `新副标题应约 4.75（实际 ${now.toFixed(2)}）`);
  assert.ok(html.includes(".title-sub{font-size:16px;letter-spacing:4px;color:rgba(255,235,245,0.88)}"),
    "index.html 内联关键样式必须同步 .title-sub alpha 0.88");
  assert.match(minCss, /\.title-sub\{[^}]*color:#ffebf5e0/, "style.min.css 的 .title-sub 应压缩为 #ffebf5e0");
});

test("④ 触发路径仍在：无存档时给 continue 按钮挂 is-empty + title，按钮保持可点击（非 disabled）", () => {
  assert.match(html, /<button data-action="continue">继续游戏<\/button>/, "标题页「继续游戏」按钮仍在且未加 disabled");
  assert.match(engine, /btn\.classList\.toggle\("is-empty", !hasSave\)/, "应仍按无存档切换 is-empty");
  assert.match(engine, /btn\.title = "还没有存档——先「开始新游戏」，之后可从自动存档接着玩"/, "无存档提示文案仍在");
});
