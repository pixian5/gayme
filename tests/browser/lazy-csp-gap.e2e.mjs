/* lazy-csp 分区（v3.5.180）：玩法包未回来时的间隙点击 / 返回标题 / 读档 / 提示条（6 条）。
   共享 harness：lazy-csp-helpers.mjs；全套入口：lazy-csp.e2e.mjs。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { engineName, withApp } from "./lazy-csp-helpers.mjs";

// v3.5.162：玩法包没回来时，玩法节点「看起来像」普通对白节点——对话框还停在上一节点的文字上。
// 玩家习惯性再点一下就走 advance() → gotoNode(node.next)，整个玩法被静默跳过；
// 包回来后又照着旧 nodeId 开浮层，dreamweave-layer 叠在 tarot-layer 上（实测）。
test(`玩法包没回来时点对白不会把玩法节点点过去（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); // 等这一句打完
    await wait(100);
    const dialog = document.getElementById("dialog-box");
    const snap = () => ({
      node: window.__game.state.currentNode,
      dialogHidden: dialog.classList.contains("hidden"),
      pendingInteraction: window.__game.state.pendingInteraction,
      pending: window.__GAME_LAZY__.pending(),
      layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
    });
    dialog.click();                         // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = snap();
    dialog.click();                         // 玩家在空白期又点了一下
    await wait(150);
    const afterClick = snap();
    await wait(1500);                       // 等 perception 回来
    const afterLoad = snap();
    return { inGap, afterClick, afterLoad, stale: (window.__GAME_LAZY__.staleOpens || []).length };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.equal(result.inGap.dialogHidden, true, "加载间隙必须先把对话框藏起来，不能停在上一节点的文字上");
  assert.equal(result.inGap.pendingInteraction, true, "加载间隙必须挂起推进");
  assert.equal(result.afterClick.node, "d2_dreamweave", "间隙里点对白不能把玩法节点点过去");
  assert.equal(result.afterLoad.node, "d2_dreamweave", "包回来后应仍在这个玩法节点上");
  assert.deepEqual(result.afterLoad.layers, ["dreamweave-layer"], `只该开当前节点的浮层，实际 ${JSON.stringify(result.afterLoad.layers)}`);
  assert.equal(result.stale, 0, "不该出现「节点已换走」的迟到开层");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_GAP_CLICK ok；间隙点击后仍在 d2_dreamweave，包回来只开 dreamweave-layer`);
}));

// v3.5.163：3.5.162 的「节点已换走」判定漏了返回标题——backToTitle 把 currentNode 置 null，
// 旧写法 `!!current && current !== nodeId` 把 null 当成「没变」，包回来后照着旧 nodeId
// 在标题页上开出了 dreamweave-layer（实测）。
test(`玩法包没回来时返回标题，包回来不能在标题页开浮层（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    document.getElementById("dialog-box").click();    // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = { node: window.__game.state.currentNode, pending: window.__GAME_LAZY__.pending() };
    window.__game.backToTitle();                      // 等得不耐烦，返回标题
    await wait(100);
    const atTitle = { node: window.__game.state.currentNode, inGame: window.__game.state.inGame };
    await wait(1500);                                 // 包回来了
    return {
      inGap, atTitle,
      after: {
        layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
        stale: (window.__GAME_LAZY__.staleOpens || []).length,
        inGame: window.__game.state.inGame,
        titleHidden: document.getElementById("title-screen")?.classList.contains("hidden"),
      },
    };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.equal(result.atTitle.node, null, "返回标题后 currentNode 应为 null");
  assert.deepEqual(result.after.layers, [], `标题页上不能出现玩法浮层，实际 ${JSON.stringify(result.after.layers)}`);
  assert.equal(result.after.stale, 1, `迟到的包要记进 staleOpens，实际 ${result.after.stale}`);
  assert.equal(result.after.inGame, false, "应当仍在标题页（不在游戏内）");
  assert.equal(result.after.titleHidden, false, "标题页应当可见");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_TITLE_STALE ok；返回标题后包回来：0 浮层 / staleOpens=1`);
}));

// v3.5.165：3.5.162/163 的「节点已换走」只比 state.currentNode——
// 读档 restoring 回同一节点时 currentNode 当然还是它，上一次占位以为「没换走」照常开层，
// 新一次进入也开一次：实测 d2_dreamweave 上叠出两个 dreamweave-layer。
// 引擎现在每真进一次节点把 state.nodeEnterSeq +1，占位记下进入时的序号，对不上就算已换走。
test(`玩法包没回来时读档到同一节点不能叠出两个浮层（${engineName}）`, () => withApp(async ({ site, page }) => {
  let hits = 0;
  await page.route("**/js/games/perception.js*", async (route) => {
    hits += 1;
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    const dialog = document.getElementById("dialog-box");
    const snap = () => ({
      node: window.__game.state.currentNode,
      dialogHidden: dialog.classList.contains("hidden"),
      pendingInteraction: window.__game.state.pendingInteraction,
      pending: window.__GAME_LAZY__.pending(),
      layers: [...document.querySelectorAll(".game-layer")].map((e) => e.id),
      stale: (window.__GAME_LAZY__.staleOpens || []).length,
      seq: window.__game.state.nodeEnterSeq,
    });
    dialog.click();                                // → d2_dreamweave（perception 还在路上）
    await wait(150);
    const inGap = snap();
    window.__game.saveToSlot(0);                   // 在玩法节点上存一个档
    window.__game.loadFromSlot(0);                 // 马上读回来——读档到「同一节点」
    await wait(200);
    const afterLoad = snap();
    await wait(1500);                              // 包回来
    const afterPkg = snap();
    return { inGap, afterLoad, afterPkg };
  });

  assert.equal(result.inGap.node, "d2_dreamweave", `应当已进入玩法节点，实际 ${result.inGap.node}`);
  assert.deepEqual(result.inGap.pending, ["perception"], "此刻 perception 应当还在加载中");
  assert.deepEqual(result.inGap.layers, [], "间隙里不该有浮层");
  assert.equal(result.afterLoad.node, "d2_dreamweave", "读档后应仍在同一节点");
  assert.deepEqual(result.afterPkg.layers, ["dreamweave-layer"],
    `同一节点只该有一个浮层，实际 ${JSON.stringify(result.afterPkg.layers)}`);
  assert.ok(result.afterLoad.seq > result.inGap.seq, "读档回同一节点也要换新序号，占位才知道自己过期了");
  assert.equal(result.afterPkg.stale, 1, `被读档顶替的那次占位要记进 staleOpens，实际 ${result.afterPkg.stale}`);
  assert.equal(result.afterPkg.node, "d2_dreamweave", "包回来后应仍在这个玩法节点上");
  assert.equal(result.afterPkg.pendingInteraction, false, "界面应已交还真实玩法（推进锁要放开）");
  assert.ok(hits >= 1, "应当真的请求过 perception 包");
  console.log(`[${engineName}] PENDING_RELOAD_SAME_NODE ok；读档回同一节点只开 1 个 dreamweave-layer，staleOpens=1`);
}));

// v3.5.166：8 秒看护提示只该给「还在等这个节点」的人看。
// 返回标题后 currentNode=null、读档换节点后 currentNode 是别的节点——旧代码 slowTimer 只看 settled，
// 提示照样弹（探针实测：标题页上 inGame=false、node=null 时仍收到「玩法资源正在加载…」）。
test(`玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上（${engineName}）`, () => withApp(async ({ site, page }) => {
  // 永不 fulfill：模拟连接半死；看护压到毫秒级（slow=300ms）便于测试。
  await page.route("**/js/games/perception.js*", () => {});
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 300, giveUp: 5000 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const notes = [];
    const showHint = window.GameKit.host.flashHint;
    window.GameKit.host.flashHint = (text) => {
      notes.push({ text, inGame: !!window.__game.state.inGame, node: window.__game.state.currentNode });
      return showHint(text);
    };
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    const dialog = document.getElementById("dialog-box");

    // ① 进玩法节点（perception 永不回来）→ 立刻返回标题 → 等 slow=300ms 到点
    notes.length = 0;
    dialog.click();
    await wait(100);
    window.__game.backToTitle();
    await wait(600);
    const titleHints = notes.filter((n) => n.text.includes("正在加载"));

    // ② 再来一次：在 d2_evening 存档 → 进玩法节点 → 立刻读档回 d2_evening（换节点）→ 等 300ms 到点
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    window.__game.saveToSlot(0);
    notes.length = 0;
    dialog.click();
    await wait(100);
    window.__game.loadFromSlot(0);
    await wait(600);
    const plainNodeHints = notes.filter((n) => n.text.includes("正在加载"));

    return { titleHints, plainNodeHints, after: { node: window.__game.state.currentNode, inGame: window.__game.state.inGame } };
  });

  assert.deepEqual(result.titleHints, [], `标题页上不该弹玩法加载提示，实际 ${JSON.stringify(result.titleHints)}`);
  assert.deepEqual(result.plainNodeHints, [], `读档换到普通节点后不该再弹旧节点的加载提示，实际 ${JSON.stringify(result.plainNodeHints)}`);
  assert.equal(result.after.node, "d2_evening", `读档后应停在普通节点，实际 ${result.after.node}`);
  assert.equal(result.after.inGame, true, "读档后应在游戏内");
  console.log(`[${engineName}] PENDING_SLOW_HINT_STALE ok；返回标题 / 读档换节点后都不再弹迟到提示`);
}));

// v3.5.167：v3.5.162 把占位期的对话框藏了之后，玩法包慢时屏幕是一片空白（没有对白也没有浮层），
// 直到 8 秒慢提示才有一句话。现在占位超过 300ms 就挂一条「玩法准备中…」，包回来即收。
test(`玩法包慢回来时，加载间隙要有「玩法准备中…」提示条，包回来就收起（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.route("**/js/games/perception.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100);
    await wait(100);
    const tip = () => document.getElementById("lazy-wait-tip");
    const snap = () => ({
      node: window.__game.state.currentNode,
      tipText: tip()?.textContent || null,
      tipPointerEvents: tip() ? getComputedStyle(tip()).pointerEvents : null,
      role: tip()?.getAttribute("role") || null,
      // 试玩与引擎认互动层的口径：class 或 id 以 -layer 结尾 / .mg-overlay
      layerHits: [...document.querySelectorAll("#game [id$='-layer'], #game [class$='-layer'], #game .mg-overlay")]
        .map((e) => e.id || e.className)
        .filter((n) => !["bg-layer", "char-layer", "clue-layer"].includes(n)).length,   // 常驻背景/立绘/线索层不算互动层
      dialogHidden: document.getElementById("dialog-box").classList.contains("hidden"),
    });
    const before = snap();
    document.getElementById("dialog-box").click();   // → d2_dreamweave（perception 还要 1.2 秒才回来）
    await wait(150);
    const early = snap();                            // 还没到 300ms：不该闪出提示条
    await wait(400);
    const waiting = snap();                          // 过 300ms：提示条应当挂着
    let layer = null;
    for (let i = 0; i < 40; i += 1) {
      await wait(100);
      layer = document.querySelector(".game-layer")?.id || null;
      if (layer) break;
    }
    await wait(100);
    const loaded = snap();
    return { before, early, waiting, loaded, layer, waitTip: window.__GAME_LAZY__.waitTip };
  });

  assert.equal(result.waitTip.delay, 300, `默认提示延迟应为 300ms，实际 ${JSON.stringify(result.waitTip)}`);
  assert.equal(result.waitTip.text, "玩法准备中…", "提示文案应为「玩法准备中…」");
  assert.equal(result.before.tipText, null, "普通对白节点上不该有玩法加载提示条");
  assert.equal(result.early.tipText, null, "加载才 150ms 不该闪出提示条（避免快网用户看到一闪而过）");
  assert.equal(result.waiting.node, "d2_dreamweave", `过 300ms 时应仍在玩法节点上等包，实际 ${result.waiting.node}`);
  assert.equal(result.waiting.tipText, "玩法准备中…", `空白期应显示「玩法准备中…」，实际 ${JSON.stringify(result.waiting.tipText)}`);
  assert.equal(result.waiting.tipPointerEvents, "none", "提示条不能挡住点击");
  assert.equal(result.waiting.role, "status", "提示条应带 role=status，读屏能播报");
  assert.equal(result.waiting.dialogHidden, true, "提示条出现时对话框仍应藏着");
  assert.equal(result.waiting.layerHits, 0, "提示条不能被当成互动层（id/class 不能以 -layer 结尾）");
  assert.equal(result.layer, "dreamweave-layer", `包回来后应正常开出玩法浮层，实际 ${result.layer}`);
  assert.equal(result.loaded.tipText, null, "包回来、浮层开出后提示条必须收起");
  console.log(`[${engineName}] PENDING_WAIT_TIP ok；150ms 无提示 → 300ms 起显示「玩法准备中…」→ 包回来收起并开 dreamweave-layer`);
}));

// v3.5.167：占位一直不 settle（模块挂住）时，玩家返回标题 / 读档换节点后提示条也不能留在屏幕上。
test(`玩法包挂住时返回标题或读档换节点，提示条要跟着收走（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.route("**/js/games/perception.js*", () => {});
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 4000, giveUp: 8000, waitTip: 200 }; });
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    const tipText = () => document.getElementById("lazy-wait-tip")?.textContent || null;
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    const dialog = document.getElementById("dialog-box");

    // ① 进玩法节点 → 等提示条挂出来 → 返回标题 → 提示条必须消失，再等也不再冒出来
    dialog.click();
    await wait(450);
    const onGap = tipText();
    window.__game.backToTitle();
    await wait(450);
    const onTitle = tipText();
    await wait(400);
    const onTitleLater = tipText();

    // ② 在 d2_evening 存档 → 进玩法节点 → 提示条挂出 → 读档回 d2_evening：提示条同样要收起
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    window.__game.saveToSlot(0);
    dialog.click();
    await wait(450);
    const onGap2 = tipText();
    window.__game.loadFromSlot(0);
    await wait(450);
    const afterLoad = tipText();
    return { onGap, onTitle, onTitleLater, onGap2, afterLoad, node: window.__game.state.currentNode, inGame: window.__game.state.inGame };
  });

  assert.equal(result.onGap, "玩法准备中…", `加载间隙应能看到提示条，实际 ${JSON.stringify(result.onGap)}`);
  assert.equal(result.onTitle, null, `返回标题后提示条必须收走，实际 ${JSON.stringify(result.onTitle)}`);
  assert.equal(result.onTitleLater, null, "返回标题后再等一会儿也不能再冒出提示条");
  assert.equal(result.onGap2, "玩法准备中…", `第二次进间隙仍应显示提示条，实际 ${JSON.stringify(result.onGap2)}`);
  assert.equal(result.afterLoad, null, `读档换到普通节点后提示条必须收走，实际 ${JSON.stringify(result.afterLoad)}`);
  assert.equal(result.node, "d2_evening");
  assert.equal(result.inGame, true);
  console.log(`[${engineName}] PENDING_WAIT_TIP_STALE ok；挂住的提示条在返回标题 / 读档换节点后都会收走`);
}));
