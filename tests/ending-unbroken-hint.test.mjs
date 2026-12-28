// v3.5.414 契约：LOOP ENDING（未破环）结局屏必须指向「还差合成樱花信」。
// 起因：该结局正文与真结局几乎一模一样（只差最后一句），读完像已通关，而屏幕上只有
// 「⟲ 第 N 次循环 · 关键词与记忆将被保留」，玩家不知道要回去合成樱花信才能破环。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

function showEndingBody() {
  const i = engine.indexOf("function showEnding(ending) {");
  assert.ok(i >= 0, "要找得到 showEnding");
  const j = engine.indexOf("\n  function ", i + 20);
  return engine.slice(i, j > i ? j : i + 20000);
}

test("未破环结局有专属提示分支，且指向合成樱花信（v3.5.414）", () => {
  const body = showEndingBody();
  const i = body.indexOf('ending.id === "true_unbroken"');
  assert.ok(i > 0, "showEnding 必须有 true_unbroken 分支");
  const seg = body.slice(i, i + 900);
  assert.ok(/樱花信/.test(seg), "提示必须点名「樱花信」");
  assert.ok(/才能打破循环/.test(seg), "提示必须说明这是破环的前提");
  // 必须排在通用 else 之前（否则永远走不到）
  const elseAt = body.indexOf("loopHint.innerHTML = `<span>⟲ 第 ${state.loopCount} 次循环</span>`");
  assert.ok(elseAt > i, "专属分支必须在通用循环提示之前");
  // 不新增行：沿用 lh-sep 两段结构（窄屏隐藏分隔符后仍折两行，与通用分支同高）
  assert.ok(/class="lh-sep"/.test(seg), "要与通用分支同构（lh-sep 分隔），避免加高结局屏");
});
