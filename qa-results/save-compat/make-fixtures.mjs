/* 生成四个历史版本的真实存档夹具（内部技术测试）
 * 做法：用对应版本的代码打开页面，推进到共同节点 prologue_30，
 *       写入槽位 1 与自动存档，再导出 localStorage。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... node qa-results/save-compat/make-fixtures.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pw from "../../node_modules/playwright/index.js";

const { chromium } = pw;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const OUT = path.join(ROOT, "qa-results", "save-compat", "fixtures");
fs.mkdirSync(OUT, { recursive: true });
const VERSIONS = [
  { v: "3.4.70", port: 8111 },
  { v: "3.4.73", port: 8112 },
  { v: "3.4.76", port: 8113 },
  { v: "3.4.78", port: 8114 },
];

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
for (const { v, port } of VERSIONS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() => window.__game && typeof window.__game.newGame === "function", null, { timeout: 30000 });
  const meta = await page.evaluate((ver) => {
    Saves.setFlag("tutorialSeen", true);
    Saves.setFlag("compatMarker", `old-${ver}`);
    window.__game.newGame();
    window.__game.gotoNode("prologue_30");
    window.__game.state.variables.affection.shiyu = 3;
    window.__game.state.loopCount = 2;
    const snap = window.__game.snapshot();
    const slotOk = Saves.save(1, snap);
    const autoOk = Saves.autoSave(snap);
    const records = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("sakura_")) records[k] = JSON.parse(localStorage.getItem(k));
    }
    return {
      version: ver,
      slotOk,
      autoOk,
      expected: {
        nodeId: snap.nodeId,
        shiyu: snap.variables?.affection?.shiyu,
        loopCount: snap.loopCount,
        flags: { tutorialSeen: Saves.getFlag("tutorialSeen"), compatMarker: Saves.getFlag("compatMarker") },
      },
      records,
    };
  }, v);
  const fixture = {
    version: v,
    generatedAt: new Date().toISOString(),
    sourcePort: port,
    ...meta,
  };
  const file = path.join(OUT, `v${v}.json`);
  fs.writeFileSync(file, JSON.stringify(fixture, null, 2) + "\n");
  console.log(`FIXTURE ${v} node=${meta.expected.nodeId} shiyu=${meta.expected.shiyu} slot=${meta.slotOk} auto=${meta.autoOk} keys=${Object.keys(meta.records).length} ${file}`);
  await ctx.close();
}
await browser.close();
