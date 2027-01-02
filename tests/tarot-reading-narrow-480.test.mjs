// v3.5.480 契约：塔罗结算卡 .tarot-reading 在窄屏/130% 字号下必须给出明确宽度并限制最大高度。
// 缺陷：.tarot-reading 只写 left:50% + width:auto，绝对定位 shrink-to-fit 的可用宽度只有视口一半；
// 320×480@130% 真实抽到「真相之牌」（46 字）时卡片仅 160px 宽（正文区 94px）、高 495.9 > 480，
// 上下各被裁 8px，圆角边框出屏。修法：width:min(520px, calc(100vw - 20px)) + box-sizing:border-box +
// max-height:calc(100vh - 16px) + overflow-y:auto。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const gamesCss = fs.readFileSync(path.join(ROOT, "css/games.css"), "utf8");
const perception = fs.readFileSync(path.join(ROOT, "js/games/perception.js"), "utf8");
const script = fs.readFileSync(path.join(ROOT, "js/script.js"), "utf8");

test("① .tarot-reading 必须有明确宽度、盒模型、最大高度与内部滚动", () => {
  // 去注释后再匹配，避免注释里复述旧写法导致负向断言误判
  const cssNoComment = gamesCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const m = /\.tarot-reading\s*\{([^}]*)\}/.exec(cssNoComment);
  assert.ok(m, "css/games.css 缺少 .tarot-reading 规则");
  const body = m[1];
  assert.match(body, /width:\s*min\(520px,\s*calc\(100vw - 20px\)\)/, ".tarot-reading 必须给出明确宽度（窄屏 100vw - 20px，宽屏 520px）");
  assert.match(body, /box-sizing:\s*border-box/, "必须 border-box 防止 padding 把宽度撑出视口");
  assert.match(body, /max-height:\s*calc\(100vh - 16px\)/, "必须限制最大高度，长文案不得超出视口");
  assert.match(body, /overflow-y:\s*auto/, "超过最大高度时必须可在卡片内滚动");
  assert.ok(!/left:\s*50%[^;]*;[^}]*width:\s*auto/.test(body), "不得退回 left:50% + width:auto 的半屏裁切写法");
});

test("② 塔罗真实结算路径与最长文案仍在（会走到 .tarot-reading）", () => {
  assert.match(perception, /createShell\(\{\s*kind:\s*["']tarot["'],\s*prefix:\s*["']tarot["']/, "塔罗壳应使用 kind/prefix=tarot");
  assert.match(perception, /shell\.finish\(\{[\s\S]*?label:\s*`\$\{combo\.label \|\| "解读"\}`[\s\S]*?text:\s*`\$\{combo\.text \|\| ""\}`/, "结算应把 combo.label / combo.text 交给共享结果面板");
  assert.ok(script.includes("过去盛开，现在空白，未来被遮蔽。学姐看了很久，说：「你最近在追一封信。追到了，反而最难回。」"),
    "剧本应保留 46 字的「真相之牌」结算文案（320×480@130% 的溢出复现依据）");
});
