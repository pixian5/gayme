/* 条件门运行时 e2e（v3.5.121）
   —— 背景：引擎的条件节点只读了 `node.else`，而 21 个条件门都把 `else` 写在 `node.if` 里面。
      结果是**所有 else 支静默失效**：玩家一旦走「另一条分支」，就卡死在门节点上——
      对话框是空的，点不动，也不会报错（gotoNode(undefined) 直接 return）。
      这个 bug 从 v3.5.78 引入条件门起就存在，静态可达性审计看不出来（图里两条边都在），
      夏织线 e2e 第一次点 GOOD 结局时才暴露（卡在 xz4_if）。

   本文件验两件事：
     1) 21 个条件门、42 条分支逐条真实走一遍：设变量 → gotoNode(门) → 落点必须等于
        「按剧本语义手算」的目标（then 支设成匹配值，else 支设成一个永不匹配的哨兵值）。
     2) 缺 else 的门会打 warning 而不是静默停住（防止以后新写的门又漏分支）。

   用法：npm run test:conditional            （chromium，约 10 秒）
        BROWSER=firefox npm run test:conditional
   不进 npm test 默认集（需要浏览器）；条件门/引擎 gotoNode 改动后必跑。 */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41796;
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

test(`条件门 42 条分支都能真实前进（${engineName}）`, { timeout: 120000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  try {
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
    await page.evaluate(() => { window.Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });

    // 剧本语义手算器：按 if 里的判定/分支键一路解析到底（含中途节点自带的 set）
    await page.evaluate(() => {
      window.__resolveGate = (id, vars) => {
        let cur = id;
        for (let guard = 0; guard < 30 && SCRIPT[cur]?.if; guard++) {
          const n = SCRIPT[cur];
          const c = n.if;
          if (n.set && typeof n.set === "object") Object.assign(vars, n.set);
          const v = vars[c.var];
          let matched = false;
          if (c.gte !== undefined) matched = v >= c.gte;
          else if (c.eq !== undefined) matched = v === c.eq;
          else if (c.gt !== undefined) matched = v > c.gt;
          cur = matched ? (c.then !== undefined ? c.then : n.then)
                        : (c.else !== undefined ? c.else : n.else);
        }
        return cur;
      };
    });

    const gates = await page.evaluate(() =>
      Object.entries(SCRIPT).filter(([, n]) => n.if).map(([id, n]) => ({
        id, varName: n.if.var, eq: n.if.eq, then: n.if.then !== undefined ? n.if.then : n.then,
        elseTo: n.if.else !== undefined ? n.if.else : n.else,
      })));

    assert.equal(gates.length, 21, "条件门数量变了：请同步更新本测试与文档里的 42 条分支");
    const missing = gates.filter((g) => !g.then || !g.elseTo).map((g) => g.id);
    assert.deepEqual(missing, [], "条件门必须同时写 then 与 else");

    const got = [];
    for (const g of gates) {
      for (const branch of ["then", "else"]) {
        const value = branch === "then" ? g.eq : "__v3121_no_match__";
        const landed = await page.evaluate(({ id, varName, value }) => {
          const state = window.__game.state;
          state.variables[varName] = value;
          window.GameLifecycle?.cancelAll();
          document.querySelectorAll("#game > div, #game > button").forEach((el) => {
            const lid = el.id || "";
            if (lid.endsWith("-layer") && !["bg-layer", "char-layer", "clue-layer"].includes(lid)) el.remove();
          });
          const ch = document.getElementById("choices");
          if (ch && !ch.classList.contains("hidden")) { ch.classList.add("hidden"); ch.innerHTML = ""; }
          window.__game.gotoNode(id);
          const expected = window.__resolveGate(id, state.variables);
          return { node: state.currentNode, expected };
        }, { id: g.id, varName: g.varName, value });
        assert.notEqual(landed.node, g.id, `${g.id} 的 ${branch} 支停在门节点上（回到 v3.5.121 前的卡死状态）`);
        assert.equal(landed.node, landed.expected,
          `${g.id} 的 ${branch} 支落点错：期望 ${landed.expected}，实际 ${landed.node}`);
        got.push(`${g.id}:${branch}->${landed.node}`);
      }
    }
    assert.equal(got.length, 42, "21 个条件门 × 2 条分支必须都走到");
    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
});

test(`缺少 else 的条件门要告警而不是静默停住（${engineName}）`, { timeout: 60000 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const warnings = [];
  page.on("console", (m) => { if (m.type() === "warning") warnings.push(m.text()); });
  try {
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
    await page.evaluate(() => { window.Saves.setFlag("tutorialSeen", true); window.__game.newGame(); });
    await page.evaluate(() => {
      window.GameLifecycle?.cancelAll();
      SCRIPT.__v3121_no_else = { if: { var: "xz_care", eq: "train", then: "xz2_1_train" } };
      window.__game.state.variables.xz_care = "__v3121_no_match__";
      window.__game.gotoNode("__v3121_no_else");
    });
    await page.waitForTimeout(300);
    assert.ok(warnings.some((w) => w.includes("条件节点缺少 else 分支")),
      `应打出「条件节点缺少 else 分支」告警，实际：${warnings.join(" | ") || "无"}`);
  } finally {
    await ctx.close();
    await browser.close();
  }
});
