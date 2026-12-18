/* lazy-csp 分区（v3.5.180）：结果面板分支 next / 挂死换 URL 重来 / 慢提示对冲（4 条）。
   共享 harness：lazy-csp-helpers.mjs；全套入口：lazy-csp.e2e.mjs。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { engineName, withApp } from "./lazy-csp-helpers.mjs";

// v3.5.168：结果面板还开着时的退出出口（Esc / 点「跳过这个玩法」/ 停留过久自动收尾）原来一律
// jumpNext(nodeId, undefined) → 节点默认 next，把 finish 匹配到的 matched.next 分支丢掉了。
// 剧本里有 18 处分支覆盖 next（d4_puzzle / d5_perfume / d7_echoloc / d15_flag / proofread 等）。
// 这里借 constellation（d1_night_stars）把「信·起笔→北辰→信·落笔」这条星图的 next 改成与
// 节点默认 next 不同的合法节点，验证三条出口都按本次匹配的分支跳。
test(`结果面板上的退出出口要按本次匹配的分支 next 跳，不能落回默认 next（${engineName}）`, () => withApp(async ({ site, page }) => {
  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const finishTyping = async () => { for (let i = 0; i < 80 && window.__game.state.isTyping; i += 1) await wait(100); await wait(100); };
    await window.__game.ensureStory();
    const story = window.__SAKURA_STORY__;
    const cs = story.d1_night_stars.constellation;
    const patched = cs.constellations.find((c) => c.tag === "letter_only");
    patched.next = "d2_evening";            // 该节点默认 next 是 d1_night_home
    const defaultNext = story.d1_night_stars.next;

    // 走一遍：newGame → d2_evening（过场对白，保证从游戏内正常进入）→ 进入玩法节点
    // 进入后连「信·起笔 → 北辰 → 信·落笔」三颗星 → 解读星图 → 结果面板出现，返回当前状态
    const runToReading = async () => {
      window.__game.newGame();
      await wait(300);
      await window.__game.gotoNode("d2_evening");
      await finishTyping();
      await window.__game.gotoNode("d1_night_stars");
      for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(100);
      const layer = document.getElementById("constellation-layer");
      for (let i = 0; i < 30 && !layer; i += 1) await wait(100);
      const stars = [...layer.querySelectorAll(".cs-star")];
      const byName = (n) => stars.find((s) => (s.querySelector(".cs-star-name")?.textContent || "") === n);
      byName("信·起笔").click();
      byName("北辰").click();
      byName("信·落笔").click();
      const confirm = layer.querySelector(".cs-confirm");
      const confirmEnabled = !confirm.disabled;
      confirm.click();
      await wait(150);
      return {
        layer,
        confirmEnabled,
        readingShown: !!layer.querySelector(".cs-reading"),
        readingText: layer.querySelector(".cs-reading-text")?.textContent || "",
        node: window.__game.state.currentNode,
      };
    };

    // ① 结果面板上按 Esc（浮层常驻 tabindex=-1，开局 rAF 会把焦点放上去，Esc 由浮层的 keydown 接住）
    const r1 = await runToReading();
    r1.layer.focus();
    r1.layer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(200);
    const esc = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ② 结果面板上点「继续」
    const r2 = await runToReading();
    r2.layer.querySelector(".cs-reading-close").click();
    await wait(200);
    const cont = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ③ v3.5.172：结算后说明栏（含「跳过这个玩法」）要收走，结果面板上不再出现跳过按钮
    const r3 = await runToReading();
    const skipVisible = !!document.querySelector(".gh-skip") && document.querySelector(".gh-skip").isConnected;
    const helpBarAfterFinish = !!document.querySelector(".game-help-bar");
    r3.layer.querySelector(".cs-reading-close").click();
    await wait(200);
    const afterFinishCont = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    // ④ 对照：没结算就按 Esc（中途放弃）仍走节点默认 next
    window.__game.newGame();
    await wait(300);
    await window.__game.gotoNode("d2_evening");
    await finishTyping();
    await window.__game.gotoNode("d1_night_stars");
    for (let i = 0; i < 100 && !document.getElementById("constellation-layer"); i += 1) await wait(100);
    const plainLayer = document.getElementById("constellation-layer");
    plainLayer.focus();
    plainLayer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(200);
    const skipEarly = { node: window.__game.state.currentNode, layers: document.querySelectorAll(".game-layer").length };

    return { defaultNext, patchedNext: patched.next, r1: { confirmEnabled: r1.confirmEnabled, readingShown: r1.readingShown }, esc, r2: { readingShown: r2.readingShown }, cont, skipVisible, helpBarAfterFinish, afterFinishCont, skipEarly };
  });

  assert.equal(result.defaultNext, "d1_night_home", "对照：d1_night_stars 默认 next 应为 d1_night_home");
  assert.equal(result.patchedNext, "d2_evening", "测试里应已把 letter_only 分支的 next 改到 d2_evening");
  assert.equal(result.r1.confirmEnabled, true, "连满 3 颗星后「解读星图」应可点");
  assert.equal(result.r1.readingShown, true, "结算后应出现结果面板");
  assert.equal(result.esc.layers, 0, "Esc 后玩法浮层应已关闭");
  assert.equal(result.esc.node, "d2_evening", `Esc 关结果面板应按本次匹配的分支 next 跳（d2_evening），实际 ${result.esc.node}（默认 next 是 ${result.defaultNext}）`);
  assert.equal(result.cont.node, "d2_evening", `点「继续」应按本次匹配的分支 next 跳（d2_evening），实际 ${result.cont.node}`);
  assert.equal(result.cont.layers, 0, "点「继续」后浮层应已关闭");
  assert.equal(result.skipVisible, false, "v3.5.172：结算后「跳过这个玩法」应从 DOM 上收走，结果面板上不再挂着跳过按钮");
  assert.equal(result.helpBarAfterFinish, false, "v3.5.172：结算后整条玩法说明栏应已收走");
  assert.equal(result.afterFinishCont.node, "d2_evening", `结果面板点「继续」应按本次匹配的分支 next 跳（d2_evening），实际 ${result.afterFinishCont.node}`);
  assert.equal(result.afterFinishCont.layers, 0, "点「继续」后浮层应已关闭");
  assert.equal(result.skipEarly.node, "d1_night_home", `没结算就按 Esc（放弃玩法）仍应走节点默认 next，实际 ${result.skipEarly.node}`);
  assert.equal(result.skipEarly.layers, 0, "中途 Esc 后浮层应已关闭");
  console.log(`[${engineName}] READING_EXIT_NEXT ok；Esc / 继续 都按匹配分支 → d2_evening；结算后说明栏与跳过按钮已收走；未结算 Esc → 默认 ${result.skipEarly.node}`);
}));

// v3.5.169：一个玩法包挂死一次，整个模块不能跟着报废一整局。
// 来历：v3.5.168 线上全量首次跑时 sunan_web 的 nature.js 挂住 >45s，看护链按设计跳过 constellation
// 让玩家继续；但那条 import 既不 resolve 也不 reject，loadPromises 里永远留着它——之后每次再进
// 同模块玩法节点拿到的还是这条永挂 Promise，只能再等一个 45 秒再被跳过。
// 本用例：direct.js 第一条请求永不返回 → 超时跳过；随后进同模块的另一个玩法节点 d4_shiyu_collage，
// 应换 retry=1 号 URL 重新发请求并正常开浮层（不再等第二个 giveUp）。
test(`玩法包挂死超时后，同模块的后续玩法节点要能换 URL 重新加载并照常开层（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const hedgeUrls = [];
  const retryUrls = [];
  // v3.5.170 起：挂住期间看护会在慢提示时刻发一条带 retry 的对冲请求——这里把对冲请求也挂住
  // （模拟两条连接都半死），只放行超时作废后重新载入的那条 retry=1，才能走到 v3.5.169 的作废路径。
  await page.route("**/js/games/direct.js*", (route) => {
    const url = route.request().url();
    if (/[?&]retry=1(&|$)/.test(url)) {
      retryUrls.push(url);
      return route.continue();
    }
    if (/[?&]retry=/.test(url)) {
      hedgeUrls.push(url);
      return; // 对冲请求也永不 fulfill
    }
    hungUrls.push(url);
    return; // 首条请求永不 fulfill：模拟连接半死 / 代理吞包
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 250, giveUp: 1500 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);

    // 第一次：d3_spectrum（direct 模块）挂住 → 250ms 提示 + 对冲（也被挂住）→ 1500ms 跳过到 common_day3_morning
    await window.__game.gotoNode("d3_spectrum");
    await wait(1900);
    const first = {
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      pending: window.__GAME_LAZY__.pending(),
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
    };

    // 第二次：同模块另一个玩法节点 d4_shiyu_collage —— 应立刻换 retry=1 号 URL 重新载入并开层
    await window.__game.gotoNode("d4_shiyu_collage");
    let layerSeen = false;
    for (let i = 0; i < 40; i += 1) {
      if (document.getElementById("collage-layer")) { layerSeen = true; break; }
      await wait(100);
    }
    await wait(200);
    const second = {
      node: window.__game.state.currentNode,
      layerSeen,
      loaded: [...window.__GAME_LAZY__.loaded],
      failures: window.__GAME_LAZY__.failures.length,
      pending: window.__GAME_LAZY__.pending(),
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
    };
    return { first, second };
  });

  assert.equal(hungUrls.length, 1, `首次载入应只发 1 条不带 retry 的请求，实际 ${JSON.stringify(hungUrls)}`);
  assert.equal(hedgeUrls.length, 1, `慢提示时刻应发出 1 条对冲请求（本用例里它也被挂住），实际 ${JSON.stringify(hedgeUrls)}`);
  assert.equal(retryUrls.length >= 1, true, `超时作废后的第二次载入应换 retry=1 的 URL 重新发请求，实际 ${JSON.stringify(retryUrls)}`);
  assert.ok(/[?&]retry=1(&|$)/.test(retryUrls[0]), `作废后重新载入的 retry 序号应从 1 起，实际 ${retryUrls[0]}`);
  assert.equal(result.first.node, "common_day3_morning", `超时后应先落到下一节点，实际 ${result.first.node}`);
  assert.equal(result.first.failures, 1, `第一次超时应只记 1 条失败，实际 ${result.first.failures}`);
  assert.deepEqual(result.first.hungRetries, { direct: 1 }, `超时后应记 direct 作废 1 次，实际 ${JSON.stringify(result.first.hungRetries)}`);
  assert.deepEqual(result.first.hedged, { total: 1, succeeded: 0, byModule: { direct: 1 } }, `对冲发出 1 次但未回来，应记 total=1/succeeded=0，实际 ${JSON.stringify(result.first.hedged)}`);
  assert.equal(result.second.layerSeen, true, "同模块的后续玩法节点应重新加载成功并开出浮层（不应再被永挂 Promise 拖住）");
  assert.equal(result.second.node, "d4_shiyu_collage", `开层后应停在本节点，不应再被超时跳过，实际 ${result.second.node}`);
  assert.equal(result.second.loaded.includes("direct"), true, `direct 模块应已标记为已加载，实际 ${JSON.stringify(result.second.loaded)}`);
  assert.equal(result.second.failures, 1, `第二次载入成功不应再新增失败记录，实际 ${result.second.failures}`);
  assert.deepEqual(result.second.pending, [], `重新加载成功后不应仍有挂起项，实际 ${JSON.stringify(result.second.pending)}`);
  console.log(`[${engineName}] LAZY_HUNG_RECOVER ok；d3_spectrum 挂住（含对冲共 2 条都挂）1500ms 跳过 → d4_shiyu_collage 换 ${retryUrls[0]} 重新加载并开层`);
}));

// v3.5.170：慢到「慢提示」那一拍（默认 8 秒）还没回来，别干等 45 秒再跳过整段玩法——
// 并行再发一条换 URL（retry=N）的对冲请求，哪条先回来算哪条。
// 本用例：direct.js 首条请求永不返回（挂住）；到 slow=300ms 慢提示时应发出带 retry 的对冲请求，
// 路由放行带 retry 的请求（延迟 300ms 回包）→ 浮层应在 1 秒多点内正常开出，节点不被跳过。
test(`玩法包挂住到慢提示时，要并行发换 URL 的对冲请求，先回来就照常开层（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const retryUrls = [];
  await page.route("**/js/games/direct.js*", async (route) => {
    const url = route.request().url();
    if (/[?&]retry=/.test(url)) {
      retryUrls.push(url);
      await new Promise((r) => setTimeout(r, 300));
      return route.continue();
    }
    hungUrls.push(url);
    return; // 首条请求永不 fulfill：模拟连接半死
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 300, giveUp: 5000 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  const result = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);
    const t0 = Date.now();
    await window.__game.gotoNode("d3_spectrum");
    let layerAt = 0;
    for (let i = 0; i < 60; i += 1) {
      if (document.getElementById("spectrum-layer")) { layerAt = Date.now() - t0; break; }
      await wait(50);
    }
    await wait(800); // 超过 giveUp=5000 的一圈外观察：对冲成功后看护链应已收手，不再记超时
    return {
      layerAt,
      layer: !!document.getElementById("spectrum-layer"),
      node: window.__game.state.currentNode,
      inGame: window.__game.state.inGame,
      failures: window.__GAME_LAZY__.failures.length,
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
      pending: window.__GAME_LAZY__.pending(),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
  });

  assert.equal(hungUrls.length, 1, `首条请求应只发 1 条不带 retry 的，实际 ${JSON.stringify(hungUrls)}`);
  assert.equal(retryUrls.length >= 1, true, `慢提示后应发出带 retry 的对冲请求，实际 ${JSON.stringify(retryUrls)}`);
  assert.ok(/[?&]retry=[0-9]+(&|$)/.test(retryUrls[0]), `对冲请求要带数字 retry 序号换 URL，实际 ${retryUrls[0]}`);
  assert.ok(!/[?&]retry=[12](&|$)/.test(retryUrls[0]), `对冲序号不能与正常重试的 retry=1/2 撞键（同 URL 会并回挂住的旧请求），实际 ${retryUrls[0]}`);
  assert.equal(result.layer, true, "对冲请求先回来后应照常开出玩法浮层（spectrum-layer）");
  assert.ok(result.layerAt > 0 && result.layerAt < 3000, `开层应发生在 3 秒内（对冲 300ms 发 + 300ms 回），实际 ${result.layerAt}ms`);
  assert.equal(result.node, "d3_spectrum", `开层后应停在玩法节点，实际 ${result.node}`);
  assert.equal(result.inGame, true, "应仍在游戏内");
  assert.equal(result.failures, 0, `对冲成功不应记任何超时/失败，实际 ${result.failures}`);
  assert.deepEqual(result.hedged, { total: 1, succeeded: 1, byModule: { direct: 1 } }, `对冲计数应为发出 1 / 成功 1，实际 ${JSON.stringify(result.hedged)}`);
  assert.equal(result.loaded.includes("direct"), true, `direct 模块应标为已加载，实际 ${JSON.stringify(result.loaded)}`);
  assert.deepEqual(result.pending, [], `对冲成功后不应仍有挂起项，实际 ${JSON.stringify(result.pending)}`);
  assert.equal(result.pendingInteraction, false, "开层后占位挂的 pendingInteraction 应已放开");
  assert.equal(result.dialogHidden, true, "真实玩法 createShell 应已接管（隐藏对话框）");
  console.log(`[${engineName}] LAZY_HEDGE ok；${result.layerAt}ms 开层（原请求挂住，对冲 ${retryUrls[0].replace(/^https?:\/\/[^/]+/, "")} 成功），failures 0`);
}));

// v3.5.170 修正（线上首跑暴露）：对冲成功必须兑现「当前这轮 loadModule 的闸门」，不能只喊自己那个占位。
// 线上复现路径：上一节点（如 d2_dreamweave）超时作废时发出的对冲请求在后台迟到地成功，此时玩家已到
// 下一节点（d3_tarot）的占位、正在等新一轮 loadModule（P2）——旧写法只把 loaded 标上并把 loadPromises
// 换成已兑现，却没人通知 P2，占位一直不 settle：界面被收住（对话框 hidden）、浮层不开、节点卡住。
// 本用例：让「旧占位发出的第一条对冲」挂住并保留路由，等新占位 d4_shiyu_collage 就位后再放行它 →
// 新占位应立刻被放行并开出 #collage-layer（不得再等自己的 giveUp）。
test(`过期的对冲请求迟到成功，也要放行当前占位立刻开层（不能卡在上一个占位的旧 Promise 上）（${engineName}）`, () => withApp(async ({ site, page }) => {
  const hungUrls = [];
  const freshUrls = [];
  const hedgeUrls = [];
  let firstHedgeResolve = null;
  let firstHedgeHeld = false;
  await page.route("**/js/games/direct.js*", async (route) => {
    const url = route.request().url();
    const m = /[?&]retry=(\d+)/.exec(url);
    if (!m) { hungUrls.push(url); return; }                    // 首次正常请求：永挂
    if (m[1] === "1") { freshUrls.push(url); return; }         // 作废后新一轮的首次请求：也永挂（让新占位一直等 P2）
    if (!firstHedgeHeld) {
      firstHedgeHeld = true;
      hedgeUrls.push(url);
      // 第一条对冲（来自上一节点占位）：先扣住，等新占位就位后由测试放行
      await new Promise((resolve) => { firstHedgeResolve = resolve; });
      return route.continue();
    }
    hedgeUrls.push(url);
    return;                                                    // 之后的其它对冲请求：永挂
  });
  await page.addInitScript(() => { window.__GAME_LAZY_TIMEOUTS__ = { slow: 250, giveUp: 1200 }; });

  await page.goto(site.base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__GAME_LAZY__ && !!window.GameKit && !!window.__game, null, { timeout: 30000 });

  // 第一段：进 d3_spectrum → 250ms 慢提示发第一条对冲（被扣住）→ 1200ms 超时作废并跳过到 common_day3_morning
  const first = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.ensureStory();
    window.__game.newGame();
    await wait(200);
    await window.__game.gotoNode("d3_spectrum");
    await wait(1800);
    return {
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      hungRetries: Object.assign({}, window.__GAME_LAZY__.hungRetries),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
    };
  });
  assert.equal(first.node, "common_day3_morning", `第一次超时应先跳到下一节点，实际 ${first.node}`);
  assert.equal(first.failures, 1, `第一次超时应记 1 条失败，实际 ${first.failures}`);
  assert.deepEqual(first.hungRetries, { direct: 1 }, `direct 应记作废 1 次，实际 ${JSON.stringify(first.hungRetries)}`);
  assert.deepEqual(first.hedged, { total: 1, succeeded: 0, byModule: { direct: 1 } }, `第一条对冲已发出未回来，实际 ${JSON.stringify(first.hedged)}`);
  assert.equal(first.loaded.includes("direct"), false, "此时 direct 还没加载成功");

  // 第二段：进同模块的 d4_shiyu_collage → 新占位等新一轮 loadModule（retry=1 也挂住）→ 300ms 后再发一条对冲（也挂住）
  const second = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await window.__game.gotoNode("d4_shiyu_collage");
    await wait(700); // 覆盖 slow=250 的第二次对冲发出
    return {
      node: window.__game.state.currentNode,
      layerBefore: !!document.getElementById("collage-layer"),
      pending: window.__GAME_LAZY__.pending(),
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
    };
  });
  assert.equal(second.node, "d4_shiyu_collage", "新占位进入后应停在 d4_shiyu_collage 等待");
  assert.equal(second.layerBefore, false, "两条请求都挂住时此刻还不该有浮层");
  assert.deepEqual(second.pending, ["direct"], `新占位应在等 direct（新一轮 P2），实际 ${JSON.stringify(second.pending)}`);
  assert.equal(second.dialogHidden, true, "占位期对话框应被收住");
  assert.equal(second.hedged.total, 2, `应已发出 2 条对冲（旧占位 1 + 新占位 1），实际 ${JSON.stringify(second.hedged)}`);
  assert.equal(firstHedgeHeld, true, "第一条对冲请求应被路由扣住，等待放行");

  // 放行那条「过期对冲」：它是上一节点占位发出的，但模块此刻真正加载成功，必须放行当前占位
  firstHedgeResolve();
  const third = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let layerAt = 0;
    const t0 = Date.now();
    for (let i = 0; i < 40; i += 1) {
      if (document.getElementById("collage-layer")) { layerAt = Date.now() - t0; break; }
      await wait(50);
    }
    await wait(900); // 超过 giveUp=1200 的观察窗：放行后看护应已收手，不再记超时/跳过
    return {
      layerAt,
      layer: !!document.getElementById("collage-layer"),
      node: window.__game.state.currentNode,
      failures: window.__GAME_LAZY__.failures.length,
      hedged: JSON.parse(JSON.stringify(window.__GAME_LAZY__.hedged)),
      loaded: [...window.__GAME_LAZY__.loaded],
      pending: window.__GAME_LAZY__.pending(),
      dialogHidden: document.getElementById("dialog-box")?.classList.contains("hidden"),
      pendingInteraction: !!window.__game.state.pendingInteraction,
    };
  });
  assert.equal(third.layer, true, "过期对冲迟到成功后，当前占位应被放行并开出 #collage-layer（不能一直等 P2 挂到自己的 giveUp）");
  assert.ok(third.layerAt > 0 && third.layerAt < 1500, `放行后开层应在 1.5 秒内发生，实际 ${third.layerAt}ms`);
  assert.equal(third.node, "d4_shiyu_collage", `开层后应停在 d4_shiyu_collage，实际 ${third.node}`);
  assert.equal(third.failures, 1, `应仍只有第一次超时那 1 条失败，实际 ${third.failures}`);
  assert.deepEqual(third.hedged, { total: 2, succeeded: 1, byModule: { direct: 2 } }, `对冲计数应为发出 2 / 成功 1，实际 ${JSON.stringify(third.hedged)}`);
  assert.equal(third.loaded.includes("direct"), true, `direct 应已标为已加载，实际 ${JSON.stringify(third.loaded)}`);
  assert.deepEqual(third.pending, [], `放行后不应仍有挂起项，实际 ${JSON.stringify(third.pending)}`);
  assert.equal(third.pendingInteraction, false, "开层后占位挂的 pendingInteraction 应已放开");
  console.log(`[${engineName}] LAZY_STALE_HEDGE_GATE ok；旧对冲迟到成功 → 当前占位 ${third.layerAt}ms 内开层，failures 仍 1`);
}));
