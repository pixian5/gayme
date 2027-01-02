// v3.5.505 契约：外部导入的超长/emoji 存档名必须按 20 码元上限归一化，重命名不能切开 emoji 代理对。
// 复现：真实本地服务 + 320×480@130% + 真实 filechooser 导入 name="a"×19 + "🌸" + "tail" 的备份，
// 槽位名原样 25 个码元进入存档（maxlength=20 的编辑框被程序化塞入 25 字）；点「命名」编辑后回车后
// renameSave 的 name.slice(0,20) 正好切在 🌸 高代理项 → 存档名与槽位标题 isWellFormed=false，
// 渲染成「a×19 + 残缺字符」。修：SAVE_NAME_MAX 与输入框 maxlength=20 对齐（UTF-16 码元上限），
// sliceSaveNameSafe 按字素簇边界截断（放不下整个字素就停止），renameSave 与 importSlot 统一使用。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const saves = fs.readFileSync(path.join(ROOT, "js/saves.js"), "utf8");

function loadHelper() {
  const m = /function sliceSaveNameSafe\(text, maxUnits\) \{[\s\S]*?\n\}/.exec(saves);
  assert.ok(m, "js/saves.js 应定义 sliceSaveNameSafe(text, maxUnits)");
  return new Function(`${m[0]}; return sliceSaveNameSafe;`)();
}

test("① 存档名上限 20 单一来源，renameSave 与 importSlot 都走字素簇安全截断", () => {
  assert.match(saves, /const SAVE_NAME_MAX = 20;/, "应定义 SAVE_NAME_MAX = 20");
  assert.ok(!/data\.name = typeof name === "string" \? name\.slice\(0, 20\)/.test(saves), "renameSave 不得再按 UTF-16 码元 slice(0,20)");
  assert.match(saves, /data\.name = typeof name === "string" \? sliceSaveNameSafe\(name, SAVE_NAME_MAX\)/, "renameSave 应使用 sliceSaveNameSafe");
  const importBody = saves.slice(saves.indexOf("importSlot(slot, data) {"), saves.indexOf("importSlot(slot, data) {") + 1400);
  assert.match(importBody, /imported\.name = typeof imported\.name === "string" \? sliceSaveNameSafe\(imported\.name, SAVE_NAME_MAX\) : ""/, "importSlot 应归一化外部备份的 name");
  assert.match(importBody, /this\.data\.slots\[slot\] = imported;/, "importSlot 应保存归一化后的对象");
});

test("② 「a×19 + 🌸 + tail」不能切出孤立代理项：🌸 放不进 20 码元则整段回退到 19 个 a", () => {
  const slice = loadHelper();
  const input = "a".repeat(19) + "🌸" + "tail";
  const out = slice(input, 20);
  assert.equal(out, "a".repeat(19), "放不下完整 🌸 时不能留下半个代理对，应回退到 19 个 a");
  assert.equal(out.length <= 20, true, "结果不超过 20 个 UTF-16 码元（与 maxlength=20 一致）");
  assert.equal(out.isWellFormed(), true, "截断结果不能含孤立代理项");

  const fit = slice("a".repeat(18) + "🌸" + "tail", 20);
  assert.equal(fit, "a".repeat(18) + "🌸", "🌸 完整放得进 20 码元时应保留完整 emoji");
  assert.equal(fit.length, 20, "18 个 ASCII + emoji 正好 20 个 UTF-16 码元");
  assert.equal(fit.isWellFormed(), true);
});

test("③ 字素簇边界：ZWJ 家庭 emoji 不被拆散；普通 20 字不变；空值安全", () => {
  const slice = loadHelper();
  const family = "👨‍👩‍👧‍👦";
  for (let n = 0; n <= 20; n++) {
    const zwj = slice("a".repeat(n) + family + "尾", 20);
    assert.equal(zwj.isWellFormed(), true, `n=${n} 的 ZWJ 截断结果必须 well-formed`);
    assert.ok(!zwj.includes("\u200d") || zwj.includes(family), `n=${n} 不能留下缺了一半的 ZWJ 序列`);
  }
  const zwj = slice("a".repeat(18) + family + "尾", 20);
  assert.equal(zwj, "a".repeat(18), "家庭 emoji 长 11 码元，20 码元上限放不下整个字素应停在 18 个 a");

  const exact = "樱".repeat(20);
  assert.equal(slice(exact, 20), exact, "恰好 20 码元不应被裁掉");
  assert.equal(slice(null, 20), "", "null 输入安全返回空串");
  assert.equal(slice("abc", 0), "", "maxUnits<=0 返回空串");
});
