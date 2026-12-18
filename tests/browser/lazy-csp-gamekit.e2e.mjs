/* lazy-csp 分区（v3.5.180）：结算清理 / 焦点交还 / 重复 createShell 去重（3 条）。
   共享 harness：lazy-csp-helpers.mjs；全套入口：lazy-csp.e2e.mjs。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { engineName, withApp } from "./lazy-csp-helpers.mjs";

// v3.5.172：玩法 finish() 之后结果面板出现，但说明栏（含「跳过这个玩法」）原样挂在 DOM 上，
// 60 秒停留提醒与 180 秒自动跳过计时器也没停——读结果时会被提示去跳过，3 分钟后更会被
// 「已自动跳过这个玩法」直接关掉结果面板跳走。现 finish() 立即停掉 nudge / autoSkip / 快通计时器、
// 收走说明栏，并把焦点移到「继续」。这里用 __GAME_KIT_TIMEOUTS__ 把 60s/180s 缩到 250ms/700ms：
// ① 未结算时计时器仍照常生效（先 nudge，再 autoSkip 到默认 next）；
// ② 结算后等过两个计时器，结果面板仍在、节点没动、说明栏与跳过按钮不在；
// ③ 点「继续」仍按本次匹配的分支 next 跳。
test(`玩法结算后要收走说明栏与跳过按钮，并停掉停留提醒和自动跳过计时器（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.addInitScript(() => { window.__GAME_KIT_TIMEOUTS__ = { nudge: 250, autoSkip: 700 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only").next = "d2_evening";
    const defaultNext = story.d1_night_stars.next;

    const enterStars = async () => {
      window.__game.newGame();
      await wait(250);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
      await wait(80);   // 等壳的入场 rAF 焦点落定，贴近真人操作节奏
      return document.getElementById("constellation-layer");
    };

    // ① 没结算：nudge 先亮，autoSkip 按时兜底退出，走默认 next
    const layer1 = await enterStars();
    const skipDuring = !!document.querySelector(".gh-skip");
    await wait(380);
    const nudged = !!document.querySelector(".game-help-bar.gh-nudge");
    let autoSkippedAt = 0;
    const t0 = Date.now();
    for (let i = 0; i < 60; i += 1) {
      if (window.__game.state.currentNode !== "d1_night_stars") { autoSkippedAt = Date.now() - t0 + 380; break; }
      await wait(50);
    }
    await wait(120);
    const auto = { nudged, autoSkippedAt, node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length, layerGone: !layer1.isConnected };

    // ② 结算：连「信·起笔 → 北辰 → 信·落笔」→ 解读星图；结果面板出现等过 250ms / 700ms 仍应留着
    const layer2 = await enterStars();
    const stars = [...layer2.querySelectorAll(".cs-star")];
    const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
    byName("信·起笔").click();
    byName("北辰").click();
    byName("信·落笔").click();
    layer2.querySelector(".cs-confirm").click();
    await wait(150);
    const readingEl = layer2.querySelector(".cs-reading");
    const readingTitle = readingEl?.querySelector(".cs-reading-title");
    const readingText = readingEl?.querySelector(".cs-reading-text");
    const readingClose = readingEl?.querySelector(".cs-reading-close");
    const justFinished = {
      reading: !!layer2.querySelector(".cs-reading"),
      helpBar: !!document.querySelector(".game-help-bar"),
      skip: !!document.querySelector(".gh-skip"),
      focusClose: !!document.activeElement && document.activeElement.classList.contains("cs-reading-close"),
      node: window.__game.state.currentNode,
      // v3.5.175：结果面板的无障碍语义（role=group + 标题/正文 id 关联 + 「继续」aria-describedby）
      a11y: {
        layerRole: layer2.getAttribute("role"),
        role: readingEl?.getAttribute("role") || "",
        labelledby: readingEl?.getAttribute("aria-labelledby") || "",
        describedby: readingEl?.getAttribute("aria-describedby") || "",
        titleId: readingTitle?.id || "",
        textId: readingText?.id || "",
        titleText: readingTitle?.textContent || "",
        textText: readingText?.textContent || "",
        closeDescribedby: readingClose?.getAttribute("aria-describedby") || "",
        idCount: readingEl ? readingEl.querySelectorAll("[id]").length : 0,
      },
    };
    await wait(1300);   // 远超 nudge=250 与 autoSkip=700
    const afterWait = {
      layerConnected: layer2.isConnected,
      reading: !!layer2.querySelector(".cs-reading"),
      helpBar: !!document.querySelector(".game-help-bar"),
      skip: !!document.querySelector(".gh-skip"),
      nudged: !!document.querySelector(".gh-nudge"),
      layers: document.querySelectorAll(".game-layer").length,
      node: window.__game.state.currentNode,
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
    layer2.querySelector(".cs-reading-close").click();
    await wait(250);
    const afterContinue = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };
    return { defaultNext, skipDuring, auto, justFinished, afterWait, afterContinue };
  });

  assert.equal(result.defaultNext, "d1_night_home", "对照：d1_night_stars 默认 next 应为 d1_night_home");
  assert.equal(result.skipDuring, true, "未结算时「跳过这个玩法」应仍在（计时器与说明栏只在结算后才收）");
  assert.equal(result.auto.nudged, true, "未结算时 60s 停留提醒（缩为 250ms）应照常亮起 gh-nudge");
  // 计时从 createShell 起算（300ms 轮询发现层 + 等 80ms rAF + 380ms 观察），从记时点算约 700ms − 这两段提前量
  assert.ok(result.auto.autoSkippedAt >= 450 && result.auto.autoSkippedAt < 1200, `未结算时自动跳过应在 700ms 档触发（记时点起算 450–1200ms），实际 ${result.auto.autoSkippedAt}ms`);
  assert.equal(result.auto.node, "d1_night_home", `未结算自动跳过应走默认 next（d1_night_home），实际 ${result.auto.node}`);
  assert.equal(result.auto.layers, 0, "未结算自动跳过应关掉玩法浮层");
  assert.equal(result.auto.layerGone, true, "未结算自动跳过后层应脱离 DOM");
  assert.equal(result.justFinished.reading, true, "结算后结果面板应出现");
  assert.equal(result.justFinished.helpBar, false, "结算后说明栏应立即收走");
  assert.equal(result.justFinished.skip, false, "结算后「跳过这个玩法」应立即收走");
  assert.equal(result.justFinished.focusClose, true, "结算后焦点应落在结果面板的「继续」按钮上");
  // v3.5.175：结果面板的读屏语义——外层玩法层仍是 dialog，结果面板本身用 role=group 不嵌套 dialog；
  // 标题/正文各带唯一 id，面板与「继续」按钮同时引用，焦点落上按钮时能把本次结算文案念出来。
  const a11y = result.justFinished.a11y;
  assert.equal(a11y.layerRole, "dialog", "外层玩法层应仍是 role=dialog");
  assert.equal(a11y.role, "group", "结果面板应为 role=group（不在 dialog 里再嵌套 dialog）");
  assert.ok(a11y.titleId && a11y.textId && a11y.titleId !== a11y.textId, `结果面板标题/正文要各有唯一 id，实际 ${JSON.stringify(a11y)}`);
  assert.equal(a11y.labelledby, a11y.titleId, "面板 aria-labelledby 要指向标题 id");
  assert.equal(a11y.describedby, a11y.textId, "面板 aria-describedby 要指向正文 id");
  assert.equal(a11y.closeDescribedby, `${a11y.titleId} ${a11y.textId}`, "「继续」按钮的 aria-describedby 要同时指向标题与正文 id");
  assert.ok(a11y.titleText.includes("只有信"), `标题应是本次结算出的「——只有信的形状」，实际「${a11y.titleText}」`);
  assert.ok(a11y.textText.includes("三颗星连成信") && a11y.textText.length > 10, `正文应是本次结算出的说明，实际「${a11y.textText}」`);
  assert.equal(a11y.idCount, 2, "结果面板内只应给标题与正文各挂一个 id");
  assert.equal(result.afterWait.layerConnected, true, "结果面板等过 60s/180s 计时器档后仍应留在页面上");
  assert.equal(result.afterWait.reading, true, "结果面板内容应仍可见");
  assert.equal(result.afterWait.helpBar, false, "等待期间说明栏不应回来");
  assert.equal(result.afterWait.skip, false, "等待期间跳过按钮不应回来");
  assert.equal(result.afterWait.nudged, false, "结算后不应再挂 60s 停留提醒 gh-nudge");
  assert.equal(result.afterWait.layers, 1, "结算后等过计时器档仍应只有结果那一个浮层（没被自动跳过关掉）");
  assert.equal(result.afterWait.node, "d1_night_stars", `结算后不应被自动跳过带离节点，实际 ${result.afterWait.node}`);
  assert.equal(result.afterContinue.node, "d2_evening", `点「继续」仍应按匹配分支跳（d2_evening），实际 ${result.afterContinue.node}`);
  assert.equal(result.afterContinue.layers, 0, "点「继续」后浮层应关闭");
  console.log(`[${engineName}] SETTLED_CLEANUP ok；未结算 ${result.auto.autoSkippedAt}ms 自动跳过 → ${result.auto.node}；结算后等 1.3s 结果面板仍在、无说明栏/跳过、焦点在继续（读屏 group+labelledby/describedby 已关联） → ${result.afterContinue.node}`);
}));

// v3.5.177：玩法浮层退出后焦点不能落回 body。结果面板点「继续」/未结算点「跳过这个玩法」时，
// 原焦点按钮随 cleanup 被移除，activeElement 变 body：读屏听不到下一节点正文，键盘焦点也丢了。
// 现 exitNode 跳完新节点后经宿主 focusNodeContent 补位：对白节点立即落到 #dialog-text（aria-live
// 随打字机朗读，空格照旧推进），选项节点等 showChoices 自己的 rAF 落到首个选项、不被抢走。
test(`玩法退出后焦点要交还给新节点（对白落 #dialog-text、选项落首个选项）（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const toDialog = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only").next = "d1_night_home";
    window.__game.newGame();
    await wait(250);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    await window.__game.gotoNode("d1_night_stars");
    for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
    await wait(80);
    const layer = document.getElementById("constellation-layer");
    const stars = [...layer.querySelectorAll(".cs-star")];
    const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
    byName("信·起笔").click();
    byName("北辰").click();
    byName("信·落笔").click();
    layer.querySelector(".cs-confirm").click();
    await wait(120);
    layer.querySelector(".cs-reading-close").click();
    await wait(220);
    const active = document.activeElement;
    return {
      node: window.__game.state.currentNode,
      focusId: active?.id || "",
      focusTag: active?.tagName || "",
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
      layers: document.querySelectorAll(".game-layer").length,
    };
  });

  // 焦点落在 #dialog-text 上时，等打字机播完按空格应照旧推进（不能被当输入控件拦截）
  await page.evaluate(async () => {
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 100));
  });
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__game.state.currentNode === "common_day2_morning", null, { timeout: 4000 }).catch(() => {});
  const afterSpace = await page.evaluate(() => ({
    node: window.__game.state.currentNode,
    focusId: document.activeElement?.id || "",
  }));

  const rest = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    const story = window.__SAKURA_STORY__;
    const letterBranch = story.d1_night_stars.constellation.constellations.find((c) => c.tag === "letter_only");
    const enterStars = async () => {
      window.__game.newGame();
      await wait(250);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(50);
      await wait(80);
      return document.getElementById("constellation-layer");
    };
    const settle = async (nextOverride) => {
      letterBranch.next = nextOverride;
      const layer = await enterStars();
      const stars = [...layer.querySelectorAll(".cs-star")];
      const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
      byName("信·起笔").click();
      byName("北辰").click();
      byName("信·落笔").click();
      layer.querySelector(".cs-confirm").click();
      await wait(120);
      layer.querySelector(".cs-reading-close").click();
      await wait(260);
    };

    await settle("day2_choice");
    const activeChoice = document.activeElement;
    const toChoice = {
      node: window.__game.state.currentNode,
      focusClass: typeof activeChoice?.className === "string" ? activeChoice.className : "",
      focusTag: activeChoice?.tagName || "",
      inChoices: !!(activeChoice && document.getElementById("choices").contains(activeChoice)),
      choicesHidden: document.getElementById("choices").classList.contains("hidden"),
      dialogHidden: document.getElementById("dialog-box").classList.contains("hidden"),
    };

    letterBranch.next = "d1_night_home";
    await enterStars();
    document.querySelector(".gh-skip").click();
    await wait(240);
    const activeSkip = document.activeElement;
    const afterSkip = {
      node: window.__game.state.currentNode,
      focusId: activeSkip?.id || "",
      layers: document.querySelectorAll(".game-layer").length,
      dialogVisible: !document.getElementById("dialog-box").classList.contains("hidden"),
    };
    return { toChoice, afterSkip };
  });

  assert.equal(toDialog.node, "d1_night_home", `点「继续」应跳到匹配分支 next，实际 ${toDialog.node}`);
  assert.equal(toDialog.focusId, "dialog-text", `结果面板「继续」跳回对白节点后焦点应落在 #dialog-text（不能落回 body），实际 <${toDialog.focusTag} id="${toDialog.focusId}">`);
  assert.equal(toDialog.dialogVisible, true, "对白节点应显示对话框");
  assert.equal(toDialog.layers, 0, "点「继续」后玩法浮层应关闭");
  assert.equal(afterSpace.node, "common_day2_morning", `焦点在 #dialog-text 时按空格应照旧推进到下一节点，实际 ${afterSpace.node}`);
  assert.equal(afterSpace.focusId, "dialog-text", `继续推进后焦点应仍停在 #dialog-text（焦点在玩家手里），实际 "${afterSpace.focusId}"`);
  assert.equal(rest.toChoice.node, "day2_choice", `应跳到选项节点 day2_choice，实际 ${rest.toChoice.node}`);
  assert.equal(rest.toChoice.dialogHidden, true, "选项节点应隐藏对话框");
  assert.equal(rest.toChoice.choicesHidden, false, "选项节点应显示选项区");
  assert.equal(rest.toChoice.inChoices, true, `选项节点的焦点应落在选项区内，实际 <${rest.toChoice.focusTag} class="${rest.toChoice.focusClass}">`);
  assert.ok(rest.toChoice.focusClass.includes("choice-btn"), `选项节点的焦点应落在首个选项按钮上（不被对白兜底抢走），实际 class="${rest.toChoice.focusClass}"`);
  assert.equal(rest.afterSkip.node, "d1_night_home", `未结算跳过应走默认 next（d1_night_home），实际 ${rest.afterSkip.node}`);
  assert.equal(rest.afterSkip.focusId, "dialog-text", `「跳过这个玩法」跳回对白节点后焦点也应落在 #dialog-text，实际 "${rest.afterSkip.focusId}"`);
  assert.equal(rest.afterSkip.layers, 0, "跳过后玩法浮层应关闭");
  assert.equal(rest.afterSkip.dialogVisible, true, "跳过后对白节点应显示对话框");
  console.log(`[${engineName}] FOCUS_RESTORE ok；继续→#dialog-text 空格推进 ${afterSpace.node}；继续→选项落 ${rest.toChoice.focusClass}；跳过→#dialog-text ${rest.afterSkip.node}`);
}));

test(`同一 kind 的玩法浮层还挂着时，重复 createShell 要先收掉旧层再建新层（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameKit && !!window.__game && !!window.GameLifecycle, null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__game.newGame();
    await wait(250);
    const nodeId = window.__game.state.currentNode || "d1_night_home";
    const opts = (helpText) => ({
      kind: "dupeprobe", nodeId,
      help: { how: helpText, goal: "验证重复 createShell 去重" },
    });

    const first = window.GameKit.createShell(opts("旧层说明"));
    first.layer.innerHTML = '<button id="dupe-old-btn">旧</button>';
    const before = {
      layers: document.querySelectorAll(".game-layer").length,
      ids: [...document.querySelectorAll(".game-layer")].map((l) => l.id),
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
    };

    const second = window.GameKit.createShell(opts("新层说明"));
    second.layer.innerHTML = '<button id="dupe-new-btn">新</button>';
    await wait(80);
    const after = {
      layers: document.querySelectorAll(".game-layer").length,
      ids: [...document.querySelectorAll(".game-layer")].map((l) => l.id),
      oldConnected: first.layer.isConnected,
      newConnected: second.layer.isConnected,
      oldBtn: !!document.getElementById("dupe-old-btn"),
      newBtn: !!document.getElementById("dupe-new-btn"),
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
      helpText: document.querySelector(".game-help-bar")?.textContent || "",
    };

    // 旧层被收掉后，它迟到的 finish() / cleanup() 必须全部无效（不能顶掉新层或跳节点）
    const nodeBefore = window.__game.state.currentNode;
    first.finish({ text: "旧层迟到的结算", next: "d2_evening" });
    first.cleanup();
    await wait(60);
    const staleCalls = {
      nodeSame: window.__game.state.currentNode === nodeBefore,
      layerId: document.getElementById("dupeprobe-layer")?.id || "",
      newStillConnected: second.layer.isConnected,
      active: window.GameLifecycle.activeCount(),
    };

    second.cleanup();
    await wait(40);
    const cleaned = {
      layers: document.querySelectorAll(".game-layer").length,
      active: window.GameLifecycle.activeCount(),
      help: document.querySelectorAll(".game-help-bar").length,
    };
    return { before, after, staleCalls, cleaned };
  });

  assert.equal(r.before.layers, 1, `首个 createShell 后应有 1 层，实际 ${r.before.layers}`);
  assert.deepEqual(r.before.ids, ["dupeprobe-layer"], `首层 id 应为 dupeprobe-layer，实际 [${r.before.ids.join(",")}]`);
  assert.equal(r.before.help, 1, `首层应带 1 个说明栏，实际 ${r.before.help}`);
  assert.equal(r.after.layers, 1, `重复 createShell 后只能留一层，实际 ${r.after.layers} 层 [${r.after.ids.join(",")}]`);
  assert.deepEqual(r.after.ids, ["dupeprobe-layer"], `重复 createShell 后只应剩 dupeprobe-layer，实际 [${r.after.ids.join(",")}]`);
  assert.equal(r.after.oldConnected, false, "旧层要被收掉（不能还挂在 DOM 上）");
  assert.equal(r.after.newConnected, true, "新层要保留");
  assert.equal(r.after.oldBtn, false, "旧层内容应随旧层移除");
  assert.equal(r.after.newBtn, true, "新层内容应存在");
  assert.equal(r.after.active, 1, `生命周期只应剩新层 1 个，实际 ${r.after.active}`);
  assert.equal(r.after.help, 1, `旧层说明栏要随旧层收走，只留新层 1 个，实际 ${r.after.help}`);
  assert.ok(r.after.helpText.includes("新层说明"), `留下的说明栏应属于新层，实际 "${r.after.helpText.slice(0, 40)}"`);
  assert.equal(r.staleCalls.nodeSame, true, "旧层迟到的 finish() 不应再跳节点");
  assert.equal(r.staleCalls.newStillConnected, true, "旧层迟到的 cleanup() 不应误删新层");
  assert.equal(r.staleCalls.active, 1, `旧层迟到的 cleanup() 不应注销新层生命周期，实际 ${r.staleCalls.active}`);
  assert.equal(r.cleaned.layers, 0, `新层 cleanup 后不应留浮层，实际 ${r.cleaned.layers}`);
  assert.equal(r.cleaned.active, 0, `新层 cleanup 后生命周期应清空，实际 ${r.cleaned.active}`);
  assert.equal(r.cleaned.help, 0, `新层 cleanup 后说明栏应收走，实际 ${r.cleaned.help}`);
  console.log(`[${engineName}] DUPLICATE_SHELL ok；重复 createShell → 只剩 1 层 ${r.after.ids[0]}，旧层已清理，active=${r.after.active}，help=${r.after.help}`);
}));
