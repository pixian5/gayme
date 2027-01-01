/* v3.5.463 契约：后日谈五层「结算结果面板」布局。
   缺陷：这五层层容器是 display:flex 横排居中，GameKit.showReading 把 .xxx-reading append 成第二个子项
   → 结果面板与卡片并排、卡片被挤窄：
     · 320×480：卡片 110px 宽（印章 40px 宽、说明文字竖排截断）
     · 390×844：卡片 144×949，重选/寄出按钮落到 y=813~940（超出 844 视口）
     · 844×390 / 1280×800 也被挤掉约三分之一宽
   修法：showReading 给层挂 gk-has-reading（关闭时摘掉）；CSS 对这五层的 .gk-has-reading 改竖排整层可滚。
   锁三件事：① JS 挂/摘类名；② CSS 五层都有竖排 + 整层可滚 + 卡片解除限高 + 结果面板同宽；
             ③ games.css 里这五层的基础规则不能偷偷改成 column（否则本契约的前提变了，要一起复核）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const gk = readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/games.css", import.meta.url), "utf8");
const PREFIX = ["postcard", "timeline", "triage", "wall", "proofread"];

test("① showReading 给层挂 gk-has-reading，点「继续」关闭时摘掉", () => {
  const i = gk.indexOf("function showReading(");
  assert.ok(i > 0, "找不到 showReading");
  const body = gk.slice(i, i + 1800);
  const add = body.indexOf('layer.classList.add("gk-has-reading")');
  const append = body.indexOf("layer.appendChild(reading)");
  assert.ok(add > 0 && append > add, "应先挂类名再 append 结果面板");
  const rm = body.indexOf('layer.classList.remove("gk-has-reading")');
  const onClose = body.indexOf("onClose();");
  assert.ok(rm > 0 && rm < onClose, "点继续：先摘类名再 onClose");
});

test("② CSS：五层 .gk-has-reading 竖排 + 整层可滚 + 卡片解除限高 + 结果面板同宽", () => {
  for (const p of PREFIX) {
    assert.ok(css.includes(`#game > .${p}-layer.gk-has-reading`), `缺 ${p} 层的 .gk-has-reading 规则`);
    assert.ok(css.includes(`#game > .${p}-layer.gk-has-reading > .${p}-card`), `缺 ${p} 卡片规则`);
    assert.ok(css.includes(`#game > .${p}-layer.gk-has-reading > .${p}-reading`), `缺 ${p} 结果面板规则`);
  }
  // 取五层合并规则体：flex-direction: column + overflow-y: auto
  const m = /#game > \.postcard-layer\.gk-has-reading,[\s\S]*?\{([^}]*)\}/.exec(css);
  assert.ok(m, "找不到五层合并规则");
  assert.match(m[1], /flex-direction:\s*column/);
  assert.match(m[1], /overflow-y:\s*auto/);
  assert.match(m[1], /justify-content:\s*flex-start/);
  // 卡片规则：max-height: none（解除窄屏限高）
  const cardM = /#game > \.postcard-layer\.gk-has-reading > \.postcard-card,[\s\S]*?\{([^}]*)\}/.exec(css);
  assert.ok(cardM && /max-height:\s*none/.test(cardM[1]), "卡片应解除窄屏 max-height 限高");
  // 结果面板：宽度与卡片一致
  const readM = /#game > \.postcard-layer\.gk-has-reading > \.postcard-reading,[\s\S]*?\{([^}]*)\}/.exec(css);
  assert.ok(readM && /width:\s*min\(680px,\s*100%\)/.test(readM[1]), "结果面板应 width: min(680px, 100%)");
});

test("③ 前提复核：五层基础规则仍是横排（若改成 column 本契约与注释需同步重写）", () => {
  for (const p of PREFIX) {
    // 只认顶格（顶层）规则，避开 media 块里缩进的 `.proofread-layer {` 等覆盖规则
    const m = new RegExp(`^\\.${p}-layer \\{`, "m").exec(css);
    assert.ok(m, `找不到顶层 .${p}-layer {`);
    const body = css.slice(m.index, css.indexOf("}", m.index));
    assert.match(body, /display:\s*flex/);
    assert.ok(!/flex-direction:\s*column/.test(body), `.${p}-layer 基础规则已改 column，请复核 gk-has-reading 是否还需要`);
  }
});
