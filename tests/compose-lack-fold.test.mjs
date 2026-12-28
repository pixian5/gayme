// v3.5.419 契约：关键词面板的「尚缺材料」默认折叠，点开才铺开。
// 起因：零关键词新玩家在 320×480@130% 下缺料 11 条铺成 2242px，「已发现关键词」被推到 7 屏之后。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

function renderKeywords() {
  const i = src.indexOf("function renderKeywords()");
  assert.ok(i >= 0);
  const j = src.indexOf("\n  function ", i + 10);
  return src.slice(i, j > i ? j : i + 30000);
}

test("缺料清单默认折叠，且折叠是「点开就有」而不是删掉信息（v3.5.419）", () => {
  const body = renderKeywords();
  assert.match(body, /class="compose-lack-toggle"/, "要有可点的折叠标题按钮");
  assert.match(body, /aria-expanded="\$\{composeLackOpen \? "true" : "false"\}"/, "aria-expanded 要跟状态");
  assert.match(body, /aria-controls="compose-lack-body"/, "要指明控制的是哪块");
  assert.match(body, /id="compose-lack-body"/, "缺料条目要包进容器");
  assert.match(body, /composeLackOpen \? "" : " hidden"/, "默认要 hidden");
  assert.match(body, /min-height:40px/, "折叠标题要够 40px 触控底线");
  // 信息不能丢：条数照写，樱花信要能在标题上看见（它是结局屏指过来的那一条）
  assert.match(body, /尚缺材料 \$\{lockedRecipes\.length\} 条/, "标题要写条数");
  assert.match(body, /含「樱花信」/, "樱花信缺料时标题要能点出它");
});

test("折叠状态在同一会话内保持，且重渲染后按钮与容器重新同步（v3.5.419）", () => {
  const body = renderKeywords();
  // 状态在模块级，不在函数内 —— 否则每次 renderKeywords 都被重置成折叠
  const declAt = src.indexOf("let composeLackOpen = false;");
  const fnAt = src.indexOf("function renderKeywords()");
  assert.ok(declAt > 0, "要声明 composeLackOpen");
  assert.ok(declAt < fnAt, "状态必须声明在 renderKeywords 之外（否则每次重渲染被重置成折叠）");
  assert.match(src.slice(declAt, declAt + 30), /^let composeLackOpen = false;/, "默认必须是折叠");
  assert.match(body, /const sync = \(\) => \{[\s\S]*?lackBody\.hidden = !composeLackOpen;[\s\S]*?aria-expanded[\s\S]*?\};/, "要有 sync() 统一同步三处");
  assert.match(body, /lackToggle\.onclick = \(\) => \{ composeLackOpen = !composeLackOpen; sync\(\); \}/, "点击要切换并同步");
  assert.match(body, /if \(arrow\) arrow\.textContent = composeLackOpen \? "▾" : "▸";/, "箭头要跟着变");
});
