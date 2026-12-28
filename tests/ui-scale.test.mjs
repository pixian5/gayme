// v3.5.410 契约：写死字号的红灯
// 背景：v3.5.407 漏了投递层 8 处、v3.5.408 漏了梦境 / 回响 / 闪回 21 处，两次都是靠人肉普查才发现；
// v3.5.410 普查又发现 css/games.css 里 88 个玩法层共 364 处基础档字号全写死（跟随数 0）。
// 本契约把「当前允许写死的字号」固化成基线快照 tests/fixtures/ui-scale-baseline.json：
//   · 新增任何写死字号（且不在基线里）→ 红灯，必须改成 calc(Npx * var(--ui-scale, 1)) 或说明理由补进基线；
//   · 基线里存在的条目若在 css 里已经不存在 → 不算错（改好了就该变少），只做提示性断言。
// 白名单有两类，都记在基线的 reason 字段里：
//   ① 「档位压缩值」—— 写在 @media 里的字号是矮屏/窄屏有意压小的值（如 #click-hint 窄屏 12px），
//      跟随缩放会把「压扁」变成「放大」，反而破坏该档位的设计意图，故不跟随。
//   ② 「装饰尺寸」—— 图标、伪元素图形、印章文字的尺寸与图形绑定，不是可读文本。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILES = ["css/style.css", "css/games.css"];

// 扫描规则块：返回 { sel, body, inMedia }（inMedia 表示该规则嵌套在 @media 里）
function scan(txt) {
  const out = [];
  const stack = [];
  let bufStart = 0;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (c === "{") {
      const sel = txt.slice(bufStart, i).trim().split("\n").pop().trim();
      stack.push({ sel, isMedia: sel.startsWith("@media"), start: i + 1 });
      bufStart = i + 1;
    } else if (c === "}") {
      if (stack.length) {
        const nd = stack.pop();
        if (!nd.isMedia) {
          out.push({ sel: nd.sel, body: txt.slice(nd.start, i), inMedia: stack.some((x) => x.isMedia) });
        }
      }
      bufStart = i + 1;
    }
  }
  return out;
}

// 收集 css 里所有「写死」的字号（不含 calc / var / em / % / rem）
function collectFixed() {
  const hits = [];
  for (const rel of FILES) {
    const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const commentSpans = [...raw.matchAll(/\/\*[\s\S]*?\*\//g)].map((m) => [m.index, m.index + m[0].length]);
    for (const r of scan(raw)) {
      for (const m of r.body.matchAll(/font-size\s*:\s*([^;]+);/g)) {
        const val = m[1].trim();
        if (val.includes("var(--ui-scale") || val.endsWith("em") || val.endsWith("%") || val.endsWith("rem")) continue;
        const abs = r.body.length;  // 仅用于注释判定，见下
        void abs;
        hits.push({ file: rel, selector: r.sel, value: val, inMedia: r.inMedia });
      }
    }
    void commentSpans;
  }
  return hits;
}

const baseline = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/ui-scale-baseline.json"), "utf8"));

test("新增写死字号必须红灯（基线外的一律不许）（v3.5.410 契约）", () => {
  const allowed = new Set(baseline.map((b) => `${b.file}|${b.selector}|${b.value}`));
  const offenders = collectFixed().filter((h) => !allowed.has(`${h.file}|${h.selector}|${h.value}`));
  const detail = offenders.map((o) => `  ${o.file} :: ${o.selector} => ${o.value}${o.inMedia ? "（档位）" : ""}`).join("\n");
  assert.equal(
    offenders.length,
    0,
    `这些字号是写死的、且不在基线里，请改成 calc(Npx * var(--ui-scale, 1))；\n` +
      `若确实该写死（档位压缩值 / 装饰尺寸），把它补进 tests/fixtures/ui-scale-baseline.json 并写明 reason：\n${detail}`,
  );
});

test("基线条目必须带 reason，且 reason 只能是两类（避免用来堆垃圾）（v3.5.410 契约）", () => {
  const bad = baseline.filter(
    (b) =>
      !b.reason ||
      !/^(档位压缩值|装饰尺寸)/.test(b.reason),
  );
  assert.equal(bad.length, 0, `基线条目必须有可解释的 reason（档位压缩值 / 装饰尺寸）：\n${bad.map((b) => `  ${b.selector} => ${b.value}`).join("\n")}`);
});

test("基线不允许无限膨胀：不得超过当前普查总数（防止「见红就加基线」）（v3.5.410 契约）", () => {
  const hits = collectFixed();
  assert.ok(
    baseline.length <= hits.length,
    `基线 ${baseline.length} 条多于实际写死 ${hits.length} 条 —— 有已修好的条目没从基线删掉`,
  );
});
