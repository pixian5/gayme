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
