/* 夏织线结局 e2e（v3.5.121）
   —— 背景：夏织线是三条个人线里最长的一条（91 节点 / 7,989 字），此前只有 story-graph
      静态可达断言与 graph.e2e 的 gotoNode 遍历，结局链从没被真实点过：
        · v3.5.119 修过一次断链（xz_13_bad 的 next 直接写成 xz_ending_bad，139 字没人看得到），
          那次是用一次性脚本验证的，没进回归；
        · BAD 链现在跨第 28 日 → 第 31 日，时间标签与结局屏没人核对过。

   覆盖三件事：
     1) 最终三选一：xz_choice_1 的三个选项分别落到 xz_10_good / xz_10_normal / xz_10_bad，
        且选项集合正好三个（多一个少一个都算改坏）。
     2) GOOD / NORMAL 链：点到底进结局屏，标题「终 点 线」「第三名」，类型 GOOD/NORMAL ENDING，
        Saves 里登记 xiazhi_good / xiazhi_normal。
     3) BAD 链：必须经过 xz_13_bad_b（两天两访），正文含「转院了，签字的是她爸」、日期条为第 31 日；
        结局屏「一 个 人」/ BAD ENDING，Saves 登记 xiazhi_bad。

   用法：npm run test:xiazhi            （chromium）
        BROWSER=firefox npm run test:xiazhi
   不进 pre-push 默认集；夏织线节点、结局表、结局屏改动后必跑。 */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41798;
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

/* 点对话框推进，遇到选项 / 信件 / 玩法层就停下交回调用方 */
async function advanceTo(page, stopNode) {
  for (let i = 0; i < 120; i++) {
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
  throw new Error(`推进超过 120 步仍未到 ${stopNode}`);
}

async function waitNode(page, id, timeout = 15000) {
  await page.waitForFunction((n) => window.__game.state.currentNode === n, id, { timeout });
}

async function bootReady(page) {
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
  await page.evaluate(() => window.Saves.updateSetting("textSpeed", 5)); // 5ms/字
}

/* 新游戏后直接落到最终三选一：前面第 5–20 日的选择只影响中段文本，
   不影响这三条结局链本身；这里要验的是结局链，不是中段。 */
async function openFinalChoice(page) {
  await page.evaluate(() => {
    window.Saves.setFlag("tutorialSeen", true);
    window.__game.newGame();
    window.__game.gotoNode("xz_choice_1");
  });
  await page.waitForSelector("#choices .choice-btn", { timeout: 15000 });
  return page.locator("#choices .choice-btn").allTextContents();
}

async function expectEnding(page, { id, title, type }) {
  await page.waitForSelector("#ending-screen:not(.hidden)", { timeout: 15000 });
  assert.match((await page.textContent("#ending-title"))?.trim() || "", title);
  assert.match((await page.textContent("#ending-type"))?.trim() || "", type);
  assert.equal(await page.evaluate((eid) => window.Saves.isEndingUnlocked(eid), id), true,
    `Saves 里应登记 ${id}`);
  // v3.5.132：夏织三个结局都应带心动小结（只显示夏织那条，不显示另外两条线的数值）
  const aff = (await page.textContent("#ending-affection"))?.trim() || "";
  assert.match(aff, /♥ 夏织 · 心动 \d+ \/ 10/, "结局屏应显示夏织的心动小结");
}

const withPage = () => {
  const browser = engine.launch(LAUNCH_OPTS);
  return browser;
};

async function run(fn) {
  const browser = await withPage();
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  try {
    await bootReady(page);
    await fn(page);
    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
}

test(`夏织线 GOOD：最终三选一 → 终点线 → 终 点 线（${engineName}）`, { timeout: 120000 }, async () => {
  await run(async (page) => {
    const options = await openFinalChoice(page);
    assert.equal(options.length, 3, "最终三选一必须正好三个选项");
    assert.ok(options.some((t) => t.includes("一直陪你到终点线")), "GOOD 选项文案应保留");

    await page.locator("#choices .choice-btn", { hasText: "一直陪你到终点线" }).click();
    await waitNode(page, "xz_10_good");
    assert.equal(await advanceTo(page, "xz_ending_good"), "xz_ending_good", "GOOD 链应走到 xz_ending_good");
    await expectEnding(page, { id: "xiazhi_good", title: /终\s*点\s*线/, type: /GOOD ENDING/ });
    assert.equal(await page.evaluate(() => window.Saves.isCGUnlocked("cg_xiazhi_good")), true,
      "GOOD 应解锁 cg_xiazhi_good");
  });
});

test(`夏织线 NORMAL：先让老陈点头 → 第三名（${engineName}）`, { timeout: 120000 }, async () => {
  await run(async (page) => {
    await openFinalChoice(page);
    await page.locator("#choices .choice-btn", { hasText: "但先让老陈点头" }).click();
    await waitNode(page, "xz_10_normal");
    assert.equal(await advanceTo(page, "xz_ending_normal"), "xz_ending_normal", "NORMAL 链应走到 xz_ending_normal");
    await expectEnding(page, { id: "xiazhi_normal", title: /第\s*三\s*名/, type: /NORMAL ENDING/ });
  });
});

test(`夏织线 BAD：两访接回 → 第 31 日 → 一 个 人（${engineName}）`, { timeout: 120000 }, async () => {
  await run(async (page) => {
    await openFinalChoice(page);
    await page.locator("#choices .choice-btn", { hasText: "你自己就够了" }).click();
    await waitNode(page, "xz_10_bad");

    // 第 28 日消息 → 第 31 日两访（v3.5.119 接回的那段，必须真的看到）
    assert.equal(await advanceTo(page, "xz_13_bad_b"), "xz_13_bad_b", "BAD 链必须经过 xz_13_bad_b");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("转院了，签字的是她爸"),
      null, { timeout: 8000 });
    assert.match((await page.textContent("#day-bar"))?.trim() || "", /第\s*31\s*日/,
      "两访应落在第 31 日，不是第 28 日当天跑两趟医院");

    assert.equal(await advanceTo(page, "xz_ending_bad"), "xz_ending_bad");
    await expectEnding(page, { id: "xiazhi_bad", title: /一\s*个\s*人/, type: /BAD ENDING/ });
  });
});
