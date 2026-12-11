/* 学姐线 e2e（v3.5.115 起，v3.5.116 / v3.5.118 扩充）
   —— 学姐线（senior_*）此前是最后一条只有 story-graph 静态可达断言、没有任何真实 DOM
      交互的内容链：入口隐藏项的解锁条件、三轮选择、自由信三分支、结局屏与 CG 都没被点过。

   覆盖五件事：
     1) 入口契约：d5_route_check 的隐藏项要求 loopCount≥1 且已解锁 true_unbroken；
        缺任一条不出现；「破环后」（true_end 清零 loopCount）即使解锁过 true_unbroken
        也不出现——这正是玩家打完真结局回到第 5 日看不到旧校舍灯的原因。
     2) 全链路：满足条件后真实点击隐藏项进入旧校舍 → 三轮选择（替她走完 / 留白 /
        去合成那封信）→ 给学姐写一封「看见」的信 → senior_shadow 结局屏，
        核对 cg_senior_shadow、结局表、记忆与信件记录。
     3) 不写信支：最后一夜选「陪你坐到天亮」→ senior_11c 跳过自由信直接进
        senior_14 → senior_ending；这条路径此前没被点过，若被误接进 senior_12
        就会凭空多出一封 senior_letter_free。
     4) 四个普通分支：senior_4b / senior_4c / senior_9a / senior_9b 各落一次并确认
        都汇回 senior_5 / senior_10，防止改文案时某支的 next 写断。
     5) 自由信十种写法各走一遍：三条 matchings + defaultReply + 「走廊」（avoid 屏蔽单字
        「走」后靠「你」落到看见）+「不是不想走」（双重否定落到自由）+ 四条 v3.5.118
        否定作用域用例（「不想现在就走」「并不是真的想离开」落默认、「我没说不想留下」
        「别走」落留下）。

   用法：npm run test:senior        （chromium）
        BROWSER=firefox npm run test:senior
   不进 pre-push 默认集；学姐线 / 选择器 / 结局屏改动后必跑。 */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41797;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json",
};

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(path)));
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));

const { chromium, firefox } = await import("playwright");
const engineName = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const engine = engineName === "firefox" ? firefox : chromium;

// 本机 Playwright revision 与预装 Chromium 不一致时允许显式指定（同 afterword / true-end）
const LOCAL_CHROMIUM = engineName === "chromium"
  ? (process.env.GAYME_CHROMIUM || process.env.CHROME_PATH || [
      "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
      "/opt/browser/chrome",
    ].find((p) => existsSync(p)))
  : "";
const LAUNCH_OPTS = {
  ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}),
  ...(engineName === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
};

test.after(() => { server.close(); server.closeAllConnections?.(); });

/* 只点对话框推进，停在指定节点；遇到选项 / 信件 / 玩法层也停，交给调用方处理。 */
async function advanceTo(page, stopNode) {
  for (let i = 0; i < 90; i++) {
    const st = await page.evaluate(() => ({
      node: window.__game.state.currentNode,
      typing: window.__game.state.isTyping,
      inGame: window.__game.state.inGame,
    }));
    if (st.node === stopNode) return st.node;
    if (!st.inGame) return st.node;
    const blocked = await page.evaluate(() => {
      const c = document.querySelector("#choices");
      const choiceOpen = !!c && !c.classList.contains("hidden")
        && c.querySelectorAll(".choice-btn, textarea").length > 0;
      return { choiceOpen, game: !!document.querySelector(".game-layer") };
    });
    if (blocked.choiceOpen || blocked.game) return st.node;
    await page.click("#dialog-box", { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(50);
    if (await page.evaluate(() => window.__game.state.isTyping)) {
      await page.click("#dialog-box", { timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(50);
    }
    await page.waitForFunction((prev) => window.__game.state.currentNode !== prev, st.node, { timeout: 6000 })
      .catch(() => {});
  }
  throw new Error(`推进超过 90 步仍未到 ${stopNode}`);
}

async function waitNode(page, id, timeout = 15000) {
  await page.waitForFunction((n) => window.__game.state.currentNode === n, id, { timeout });
}

async function bootReady(page) {
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
  await page.evaluate(() => window.Saves.updateSetting("textSpeed", 5)); // 5ms/字
}

/* 把玩家带到 d5_route_check 并等选项渲染。gotoNode 对同节点会防重入，
   所以先走 common_day5_morning 再进 d5_route_check，确保每次改动条件后都重新渲染。
   enter=true 时先按「新游戏」进入剧情（否则标题页盖在选项上，点击会被拦截）。 */
async function openRouteCheck(page, { enter = false } = {}) {
  await page.evaluate((enter) => {
    if (enter) {
      window.Saves.setFlag("tutorialSeen", true);
      window.__game.newGame();
    }
    window.__game.gotoNode("common_day5_morning");
    window.__game.gotoNode("d5_route_check");
  }, enter);
  await page.waitForSelector("#choices .choice-btn", { timeout: 10000 });
  return page.evaluate(() => Array.from(document.querySelectorAll("#choices .choice-btn")).map((b) => b.textContent));
}

test(`学姐线入口：loopCount 与 true_unbroken 缺一不可，破环后不出现（${engineName}）`, { timeout: 90_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  try {
    await bootReady(page);

    // 1) 循环次数够、但没有走过 true_unbroken → 没有隐藏项
    await page.evaluate(() => {
      window.Saves.setFlag("loopCount", 1);
      window.__game.state.loopCount = 1;
    });
    const optionsNoEnding = await openRouteCheck(page, { enter: true });
    assert.equal(optionsNoEnding.length, 3, "只满足 loopCount≥1 时不应出现隐藏项");
    assert.ok(optionsNoEnding.every((t) => !t.includes("旧校舍")), "隐藏项文案不应出现");

    // 2) 解锁 true_unbroken 后 → 第 4 项出现
    await page.evaluate(() => window.Saves.unlockEnding("true_unbroken"));
    const optionsUnlocked = await openRouteCheck(page);
    assert.equal(optionsUnlocked.length, 4, "loopCount≥1 且 true_unbroken 已解锁时应出现第 4 项");
    assert.match(optionsUnlocked[3], /旧校舍找学姐/, "隐藏项应指向旧校舍学姐线");

    // 3) 模拟破环：showEnding(true_end) 会把 loopCount 清零。
    //    此时 true_unbroken 仍在结局表里，但隐藏项必须消失（否则玩家打完真结局还能进学姐线）。
    await page.evaluate(() => {
      window.Saves.unlockEnding("true_end");
      window.Saves.setFlag("loopCount", 0);
      window.__game.state.loopCount = 0;
    });
    const optionsBroken = await openRouteCheck(page);
    assert.equal(optionsBroken.length, 3, "true_end 清零 loopCount 后隐藏项必须消失");
    assert.ok(optionsBroken.every((t) => !t.includes("旧校舍")), "破环后不应再看到旧校舍入口");

    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
});

test(`学姐线全链路：隐藏入口 → 三轮选择 → 自由信「看见」→ senior_shadow 结局（${engineName}）`, { timeout: 240_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  try {
    await bootReady(page);
    await page.evaluate(() => {
      window.Saves.setFlag("loopCount", 1);
      window.__game.state.loopCount = 1;
      window.Saves.unlockEnding("true_unbroken");
    });
    const options = await openRouteCheck(page, { enter: true });
    await page.locator("#choices .choice-btn", { hasText: "旧校舍找学姐" }).click();
    await waitNode(page, "route_senior_1");
    const keywords = await page.evaluate(() => window.Saves.getKeywords());
    assert.ok(keywords.includes("学姐"), "进入旧校舍应解锁关键词「学姐」");

    // 第一轮选择：我替你走完 → senior_4a
    assert.equal(await advanceTo(page, "senior_3"), "senior_3", "应走到第一轮选择");
    await page.locator("#choices .choice-btn", { hasText: "我替你走完" }).click();
    await waitNode(page, "senior_4a");
    await advanceTo(page, "senior_5");
    assert.equal(await page.evaluate(() => window.Saves.isMemoryUnlocked("学姐·抽屉里的信")), true,
      "senior_5 应解锁「抽屉最底下」记忆");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("压在抽屉最底下"),
      null, { timeout: 8000 });

    // 三件没做完的事：还书 → 跑圈 → 补画
    assert.equal(await advanceTo(page, "senior_8"), "senior_8", "应走到补画选择");
    await page.locator("#choices .choice-btn", { hasText: "留白" }).click();
    await waitNode(page, "senior_9c");
    assert.equal(await advanceTo(page, "senior_10"), "senior_10");
    assert.equal(await page.evaluate(() => window.Saves.isMemoryUnlocked("学姐·没问出口")), true,
      "senior_10 应解锁「没问出口」记忆");

    // 最后一夜：不去合成，留下写信
    assert.equal(await advanceTo(page, "senior_11"), "senior_11", "应走到最后一夜选择");
    await page.locator("#choices .choice-btn", { hasText: "去合成那封信" }).click();
    await waitNode(page, "senior_11b");
    assert.equal(await advanceTo(page, "senior_12"), "senior_12", "应走到给学姐的自由信");

    await page.waitForSelector("#choices textarea", { timeout: 15000 });
    const input = "我看见你的影子，也记住你的名字。";
    await page.fill("#choices textarea", input);
    await page.locator("#choices button", { hasText: "寄出" }).click();
    await waitNode(page, "senior_13_see");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("你写的不是信"),
      null, { timeout: 8000 });

    const letter = await page.evaluate(() => window.Saves.getLetter("senior_letter_free")?.answers);
    assert.equal(letter?.content, input, "自由信内容应原样保存");
    assert.equal(letter?.matched?.[0], "看见", "命中「看见」分支应写入 matched");
    assert.equal(await page.evaluate(() => window.Saves.isMemoryUnlocked("学姐·看见")), true,
      "「看见」分支应解锁回信记忆");

    // 樱花祭 → 结局屏
    assert.equal(await advanceTo(page, "senior_14"), "senior_14");
    assert.equal(await page.evaluate(() => window.Saves.isCGUnlocked("cg_senior_shadow")), true,
      "senior_14 应解锁「看 见」CG");
    assert.equal(await advanceTo(page, "senior_ending"), "senior_ending");

    await page.waitForSelector("#ending-screen:not(.hidden)", { timeout: 15000 });
    assert.match((await page.textContent("#ending-title"))?.trim() || "", /看\s*见/);
    assert.match((await page.textContent("#ending-type"))?.trim() || "", /SIDE ENDING/);
    assert.equal(await page.evaluate(() => window.Saves.isEndingUnlocked("senior_shadow")), true,
      "senior_shadow 应写入结局表");

    // 这一步是「没有破环」的结局：loopCount 不应被清零，也不应解锁 true_end
    const after = await page.evaluate(() => ({
      loop: window.__game.state.loopCount,
      trueEnd: window.Saves.isEndingUnlocked("true_end"),
    }));
    assert.equal(after.loop, 2, "学姐线是 SIDE ENDING，收尾时循环数应 +1（沿用普通结局规则）");
    assert.equal(after.trueEnd, false, "学姐线结局不应解锁 true_end");

    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
});

/* 最后一夜的第三项「什么都不做，陪你坐到天亮」→ senior_11c，跳过 senior_12 自由信。
   这条路径此前完全没被点过：若 senior_11c 的 next 被误写成 senior_12，玩家会凭空
   多出一封没写过的信；若把 senior_14 漏掉，CG 与结局就都不落地。 */
test(`学姐线不写信支：senior_11c 跳过自由信，结局与 CG 照常（${engineName}）`, { timeout: 120_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  try {
    await bootReady(page);
    await page.evaluate(() => {
      window.Saves.setFlag("loopCount", 1);
      window.__game.state.loopCount = 1;
      window.Saves.unlockEnding("true_unbroken");
      window.Saves.setFlag("tutorialSeen", true);
      window.__game.newGame();
      window.__game.gotoNode("senior_11");
    });
    await page.waitForSelector("#choices .choice-btn", { timeout: 10000 });
    await page.locator("#choices .choice-btn", { hasText: "陪你坐到天亮" }).click();
    await waitNode(page, "senior_11c");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("今晚我在这儿"),
      null, { timeout: 8000 });

    // 关键断言：这一支不经过 senior_12，信件记录必须为空
    const letter = await page.evaluate(() => window.Saves.getLetter("senior_letter_free") || null);
    assert.equal(letter, null, "不写信支不应产生 senior_letter_free 记录");

    assert.equal(await advanceTo(page, "senior_14"), "senior_14", "senior_11c 应直接走到樱花祭");
    assert.equal(await page.evaluate(() => window.Saves.isCGUnlocked("cg_senior_shadow")), true,
      "不写信支同样应解锁「看 见」CG");
    assert.equal(await advanceTo(page, "senior_ending"), "senior_ending");

    await page.waitForSelector("#ending-screen:not(.hidden)", { timeout: 15000 });
    assert.match((await page.textContent("#ending-title"))?.trim() || "", /看\s*见/);
    assert.match((await page.textContent("#ending-type"))?.trim() || "", /SIDE ENDING/);
    assert.equal(await page.evaluate(() => window.Saves.isEndingUnlocked("senior_shadow")), true,
      "不写信支同样应写入 senior_shadow 结局表");

    const after = await page.evaluate(() => ({
      loop: window.__game.state.loopCount,
      trueEnd: window.Saves.isEndingUnlocked("true_end"),
    }));
    assert.equal(after.loop, 2, "不写信支仍是 SIDE ENDING，循环数应 +1");
    assert.equal(after.trueEnd, false, "不写信支不应解锁 true_end");

    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
});

/* 四个普通分支各落一次。它们没有独立结局，价值全在「汇回主线」：
   senior_4b/4c 必须回 senior_5（抽屉里的信），senior_9a/9b 必须回 senior_10（没问出口）。
   直接 gotoNode 每条只走一步 next，改文案时 next 写断会立刻在这里失败。 */
const SIDE_BRANCHES = [
  { node: "senior_4b", snippet: "那就坐一会儿", next: "senior_5", label: "陪她坐一会儿" },
  { node: "senior_4c", snippet: "半路也是路", next: "senior_5", label: "来看看你" },
  { node: "senior_9a", snippet: "原来我当年想画的是窗", next: "senior_10", label: "画一扇窗" },
  { node: "senior_9b", snippet: "走下去本身，也算数", next: "senior_10", label: "画一条路" },
];

test(`学姐线四个普通分支：senior_4b/4c/9a/9b 都能汇回主线（${engineName}）`, { timeout: 150_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  try {
    for (const c of SIDE_BRANCHES) {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      try {
        await bootReady(page);
        await page.evaluate((node) => {
          window.Saves.setFlag("loopCount", 1);
          window.__game.state.loopCount = 1;
          window.Saves.setFlag("tutorialSeen", true);
          window.__game.newGame();
          window.__game.gotoNode(node);
        }, c.node);
        await waitNode(page, c.node);
        await page.waitForFunction((snippet) => {
          const box = document.querySelector("#dialog-box");
          const text = document.getElementById("dialog-text")?.textContent || "";
          return !!box && !box.classList.contains("hidden") && text.includes(snippet);
        }, c.snippet, { timeout: 8000 }).catch(async () => {
          const st = await page.evaluate(() => ({
            node: window.__game.state.currentNode,
            text: (document.getElementById("dialog-text")?.textContent || "").slice(0, 60),
          }));
          throw new Error(`[${c.label}] ${c.node} 应显示「${c.snippet}」，实际 ${JSON.stringify(st)}`);
        });

        assert.equal(await advanceTo(page, c.next), c.next,
          `[${c.label}] ${c.node} 的 next 应回到 ${c.next}`);
        assert.deepEqual(errors, [], `[${c.label}] 页面不应有 JS 报错：${errors.join(" | ")}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
});

/* 三条 matchings + defaultReply 逐条走。输入刻意只命中所属支的关键词，不靠配置顺序兜底：
   - 留下：「留」「陪」「一起」「你」
   - 自由：「走」「春天」
   - 看见：「看见」「你」「影子」
   - 走廊：「走廊」里的「走」被 avoid 屏蔽，只靠「你」落到「看见」（v3.5.117）
   - 双重否定：「不想走」被「不是」翻回肯定，落到「自由」（v3.5.117）
   - 默认：一个关键词都不命中 */
const LETTER_CASES = [
  { label: "留下", input: "我想留下，陪你一起。", branch: "senior_13_stay", matched: "留下", memory: "学姐·留下" },
  { label: "自由", input: "往前走，去看春天。", branch: "senior_13_go", matched: "自由", memory: "学姐·自由" },
  { label: "看见", input: "我看见你的影子。", branch: "senior_13_see", matched: "看见", memory: "学姐·看见" },
  { label: "走廊", input: "这些年，我一直站在这条走廊上等你。", branch: "senior_13_see", matched: "看见", memory: "学姐·看见" },
  { label: "双重否定", input: "我不是不想走，只是还没准备好。", branch: "senior_13_go", matched: "自由", memory: "学姐·自由" },
  { label: "远处否定", input: "不想现在就走。", branch: "senior_13_default", matched: "", memory: "学姐·回信" },
  { label: "并非远离", input: "并不是真的想离开。", branch: "senior_13_default", matched: "", memory: "学姐·回信" },
  { label: "双否挽留", input: "我没说不想留下。", branch: "senior_13_stay", matched: "留下", memory: "学姐·留下" },
  { label: "挽留", input: "别走。", branch: "senior_13_stay", matched: "留下", memory: "学姐·留下" },
  { label: "默认", input: "海边的风很凉。", branch: "senior_13_default", matched: "", memory: "学姐·回信" },
];

test(`学姐线自由信：十种写法各落对分支（三条 + 走廊 + 双重否定 + 远处否定 + 并非 + 双否挽留 + 挽留 + 默认）（${engineName}）`, { timeout: 240_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  try {
    for (const [idx, c] of LETTER_CASES.entries()) {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      try {
        await bootReady(page);
        await page.evaluate(() => {
          window.Saves.setFlag("loopCount", 1);
          window.__game.state.loopCount = 1;
          window.Saves.unlockEnding("true_unbroken");
          window.Saves.setFlag("tutorialSeen", true);
          window.__game.newGame();
          window.__game.gotoNode("senior_12");
        });
        await page.waitForSelector("#choices textarea", { timeout: 12000 });

        if (idx === 0) {
          // 首条顺带验一次空输入，避免「寄出空信」被当成默认支放行
          await page.locator("#choices button", { hasText: "寄出" }).click();
          await page.waitForTimeout(150);
          assert.equal(await page.evaluate(() => window.__game.state.currentNode), "senior_12",
            "空输入不应离开信件节点");
          assert.equal((await page.textContent("#flash-hint"))?.trim(), "信件不能为空");
        }

        await page.locator("#choices textarea").fill(c.input);
        await page.locator("#choices button", { hasText: "寄出" }).click();
        await waitNode(page, c.branch, 8000).catch(async () => {
          const cur = await page.evaluate(() => ({
            node: window.__game.state.currentNode,
            typing: window.__game.state.isTyping,
            text: document.getElementById("dialog-text")?.textContent?.slice(0, 40),
          }));
          throw new Error(`[${c.label}] 期望 ${c.branch}，实际 ${JSON.stringify(cur)}`);
        });

        const rec = await page.evaluate(() => window.Saves.getLetter("senior_letter_free")?.answers);
        assert.equal(rec?.content, c.input, `[${c.label}] 信件内容应原样保存`);
        if (c.matched) assert.equal(rec?.matched?.[0], c.matched, `[${c.label}] 应落到 ${c.matched}`);
        else assert.deepEqual(rec?.matched, [], `[${c.label}] 不命中任何关键词时应记空数组`);
        assert.equal(await page.evaluate((id) => window.Saves.isMemoryUnlocked(id), c.memory), true,
          `[${c.label}] 应解锁记忆 ${c.memory}`);
        assert.deepEqual(errors, [], `[${c.label}] 页面不应有 JS 报错：${errors.join(" | ")}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
});
