/* 真结局隐藏选项 e2e（v3.5.111）
   —— 锁住一条很容易悄悄坏掉的链：三线 GOOD 全通后进真结局，玩家在 true_choice 现场
      打开关键词面板合成「樱花信」，关掉浮层那一刻隐藏选项必须立刻出现（不需要退出重进）。

   覆盖三件事：
     1) loopCount=0 且未合成 → 只有 3 个普通选项（隐藏项不出现）
     2) 在 true_choice 现场真实点击合成链 祭信 → 未寄信 → 樱花信，关闭浮层后 4 个选项，
        第 4 个带 composed-choice 类
     3) 点隐藏项 → currentNode === "true_break_loop"

   用法：npm run test:trueend        （chromium）
        BROWSER=firefox npm run test:trueend
   不进 pre-push 默认集；真结局/合成/选择器改动后必跑。 */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41795;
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

// 本机 Playwright revision 与预装 Chromium 不一致时允许显式指定（同 graph.e2e）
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

test(`真结局隐藏选项：现场合成樱花信后立即出现（${engineName}）`, { timeout: 120_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  try {
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });

    const before = await page.evaluate(async () => {
      const S = window.Saves;
      // 三线 GOOD 解锁但不走 showEnding，loopCount 保持 0——正是「通关后 loopCount 被清零」的现场
      ["shiyu_good", "xiazhi_good", "sunian_good"].forEach((id) => S.unlockEnding(id));
      S.unlockKeyword("匿名信");
      window.Engine.game.handleTitleAction("trueend");
      await window.__game.ensureStory();
      window.__game.gotoNode("true_choice");
      await new Promise((r) => setTimeout(r, 300));
      return {
        loop: window.__game.state.loopCount,
        composed: S.getComposed(),
        keywords: S.getKeywords(),
        options: Array.from(document.querySelectorAll("#choices .choice-btn")).map((b) => b.textContent),
      };
    });
    assert.equal(before.loop, 0, "现场应是 loopCount=0（真结局重置后）");
    assert.deepEqual(before.composed, [], "初始不应已合成任何概念");
    for (const kw of ["匿名信", "学姐", "樱花祭", "回信"]) {
      assert.ok(before.keywords.includes(kw), `缺少合成原料关键词：${kw}`);
    }
    assert.equal(before.options.length, 3, "未合成樱花信时只能看到 3 个普通选项");

    // 真实点击：打开关键词面板 → 合成链 → 关闭浮层
    await page.evaluate(() => window.__game.openOverlay("keywords"));
    await page.waitForSelector(".compose-btn", { timeout: 15000 });
    for (const result of ["祭信", "未寄信", "樱花信"]) {
      const btn = page.locator(`.compose-btn[data-result="${result}"]`);
      await btn.waitFor({ timeout: 10000 });
      await btn.click();
      await page.waitForTimeout(200);
    }
    const composed = await page.evaluate(() => window.Saves.getComposed());
    assert.deepEqual(composed, ["祭信", "未寄信", "樱花信"], "三条配方应依次合成成功");

    await page.click(".overlay-close");
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll("#choices .choice-btn"));
      return {
        texts: btns.map((b) => b.textContent),
        composedCount: btns.filter((b) => b.classList.contains("composed-choice")).length,
      };
    });
    assert.equal(after.texts.length, 4, "关闭浮层后隐藏选项必须立即出现（不需要退出重进）");
    assert.match(after.texts[3], /樱花信/);
    assert.equal(after.composedCount, 1, "隐藏项应带 composed-choice 样式");

    const node = await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll("#choices .choice-btn")).find((b) => b.textContent.includes("樱花信"));
      btn.click();
      return window.__game.state.currentNode;
    });
    assert.equal(node, "true_break_loop", "点隐藏项应进入破环路径");
    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await browser.close();
  }
});

/* ===== 真结局全程（v3.5.112）=====
   上面那条只验到 true_break_loop。这一条把 true_end_entry → true_break_ending 整段跑完，
   专门锁「自由回信」这件玩家自己打字的事：
     1) 空输入被挡（flashHint「信件不能为空」，仍停在 true_break_4）
     2) 文本域 maxlength=200 真生效（一次插入 250 字只剩 200，计数器同步）
     3) 四条分支各走一遍：三条 matchings（勇敢 / 放手 / 想念）+ defaultReply，
        分别落到 true_break_5a/5b/5c/5d，各自解锁对应记忆，最后都能抵达 true_end
     4) 回信按命中关键词个数分支：想念那条输入故意同时命中勇敢 1 个、想念 2 个，
        旧「谁先配到谁赢」会走 5a，现在应走 5c
     5) true_end 之后 loopCount 归零（真结局打破循环）
   用法：npm run test:trueend */

const BRANCHES = [
  { label: "勇敢", input: "我敢走完这条路，也会回头看看自己写下的字。", branch: "true_break_5a", memory: "写信-勇敢" },
  { label: "放手", input: "没关系。可以松手了，不用再替谁背着。", branch: "true_break_5b", memory: "写信-放手" },
  // 同时命中「写下」（勇敢 1）与「想」「春」（想念 2）：按命中数应走想念
  { label: "想念", input: "我想写下那年春天。", branch: "true_break_5c", memory: "写信-想念" },
  { label: "默认", input: "这些年，我一直在这条路上等你。", branch: "true_break_5d", memory: "写信-默认" },
];

// 只点对话框推进，停在指定节点；遇到结局（inGame=false）或选择节点也停
async function walkTo(page, stopNode) {
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => ({
      node: window.__game.state.currentNode,
      typing: window.__game.state.isTyping,
      inGame: window.__game.state.inGame,
    }));
    if (st.node === stopNode) return st.node;
    if (!st.inGame) return st.node;
    // 选择节点不该被「点对话框」穿过：卡住时立刻返回，让调用方处理（否则会空转到超时）
    const hasChoice = await page.evaluate(() => {
      const c = document.querySelector("#choices");
      return !!c && !c.classList.contains("hidden") && c.querySelectorAll(".choice-btn").length > 0;
    });
    if (hasChoice) return st.node;
    await page.click("#dialog-box", { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(45);
    if (await page.evaluate(() => window.__game.state.isTyping)) {
      await page.click("#dialog-box", { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(45);
    }
    await page.waitForFunction((prev) => {
      const s = window.__game.state;
      return s.currentNode !== prev || !s.inGame;
    }, st.node, { timeout: 6000 }).catch(() => {});
  }
  throw new Error(`推进超过 60 步仍未到 ${stopNode}`);
}

async function bootTrueRoute(page) {
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
  await page.evaluate(async () => {
    const S = window.Saves;
    ["shiyu_good", "xiazhi_good", "sunian_good"].forEach((id) => S.unlockEnding(id));
    S.unlockKeyword("匿名信");
    S.composeKeyword("祭信", "未寄信", "樱花信"); // 本用例只走「已合成」之后的路径；合成链本身由上面那条 e2e 覆盖
    S.updateSetting("textSpeed", 5); // 5ms/字，避免整段走查被打字机拖住
    window.Engine.game.handleTitleAction("trueend");
    await window.__game.ensureStory();
    window.__game.gotoNode("true_end_entry");
  });
  await page.waitForTimeout(200);
}

test(`真结局全程：自由回信四条分支都能抵达 true_end（${engineName}）`, { timeout: 180_000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  try {
    for (const [idx, c] of BRANCHES.entries()) {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      try {
        await bootTrueRoute(page);
        const atChoice = await walkTo(page, "true_choice");
        assert.equal(atChoice, "true_choice", `[${c.label}] 应走到真结局三选一`);
        const opt = page.locator("#choices .choice-btn", { hasText: "樱花信" });
        await opt.waitFor({ timeout: 10000 });
        await opt.click();
        const atLetter = await walkTo(page, "true_break_4");
        assert.equal(atLetter, "true_break_4", `[${c.label}] 应走到自由写信节点`);
        await page.waitForSelector("#choices textarea", { timeout: 10000 });

        // 只在该轮首条分支上验空输入与 200 字上限，省时间
        if (idx === 0) {
          const send = page.locator('#choices button', { hasText: "寄出" });
          await send.click();
          await page.waitForTimeout(150);
          assert.equal(await page.evaluate(() => window.__game.state.currentNode), "true_break_4", "空输入不应离开信件节点");
          assert.equal((await page.textContent("#flash-hint"))?.trim(), "信件不能为空");
          assert.equal(await page.locator("#choices textarea").isVisible(), true, "空输入后文本域应仍在");

          await page.locator("#choices textarea").fill("");
          await page.locator("#choices textarea").focus();
          await page.keyboard.insertText("想".repeat(250)); // 一次性插入，浏览器按 maxlength 截断
          const len = await page.evaluate(() => document.querySelector("#choices textarea").value.length);
          assert.equal(len, 200, "文本域应被 maxlength=200 截断");
          const counter = await page.evaluate(() => {
            const div = Array.from(document.querySelectorAll("#choices div")).find((d) => /^\d+ \/ 200$/.test(d.textContent.trim()));
            return div ? div.textContent.trim() : "";
          });
          assert.equal(counter, "200 / 200", "字数计数器应同步到 200 / 200");
        }

        await page.locator("#choices textarea").fill(c.input);
        await page.locator('#choices button', { hasText: "寄出" }).click();
        await page.waitForFunction((expected) => window.__game.state.currentNode === expected, c.branch, { timeout: 8000 });
        const mem = await page.evaluate(() => window.Saves.getMemories().map((m) => m.id));
        assert.ok(mem.includes(c.memory), `[${c.label}] 应解锁记忆「${c.memory}」，实际：${mem.join("、")}`);

        const endingNode = await walkTo(page, "__never__");
        assert.equal(endingNode, "true_break_ending", `[${c.label}] 应一路走到 true_break_ending`);
        await page.waitForSelector("#ending-screen:not(.hidden)", { timeout: 10000 });
        assert.match((await page.textContent("#ending-title"))?.trim() || "", /樱\s*花\s*信/);
        assert.equal(await page.evaluate(() => document.getElementById("ending-affection")?.hidden), true,
          "真结局不应显示三线的心动小结");
        assert.match((await page.textContent("#ending-type"))?.trim() || "", /TRUE/);
        const after = await page.evaluate(() => ({
          unlocked: window.Saves.isEndingUnlocked("true_end"),
          loop: window.__game.state.loopCount,
        }));
        assert.equal(after.unlocked, true, "true_end 应写入结局表");
        assert.equal(after.loop, 0, "真结局后 loopCount 应归零");
        assert.deepEqual(errors, [], `[${c.label}] 页面不应有 JS 报错：${errors.join(" | ")}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
});
