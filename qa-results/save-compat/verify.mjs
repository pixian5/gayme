/* 存档兼容矩阵（内部技术测试）
 * 输入：qa-results/save-compat/fixtures/v3.4.70/73/76/78.json
 * 做法：把旧版真实 localStorage 注入当前版本，重载后走「继续游戏」和槽位 1 读档，
 *       核对 nodeId、变量、循环数、flags、缺失 settings 的默认值。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... BASE_URL=http://127.0.0.1:8100/ \
 *       node qa-results/save-compat/verify.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pw from "../../node_modules/playwright/index.js";

const { chromium } = pw;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const FIX_DIR = path.join(ROOT, "qa-results", "save-compat", "fixtures");
const BASE = process.env.BASE_URL || "http://127.0.0.1:8100/";
const files = fs.readdirSync(FIX_DIR).filter((f) => /^v3\.4\.(70|73|76|78)\.json$/.test(f)).sort();
const results = [];
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

for (const file of files) {
  const fixture = JSON.parse(fs.readFileSync(path.join(FIX_DIR, file), "utf8"));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const checks = [];
  const add = (id, pass, detail) => { checks.push({ id, pass: Boolean(pass), detail }); };
  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.evaluate((records) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(records)) localStorage.setItem(k, JSON.stringify(v));
    }, fixture.records);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => window.__game && typeof Saves !== 'undefined', null, { timeout: 30000 });

    const loaded = await page.evaluate(() => {
      const slot = Saves.load(1);
      const auto = Saves.getAutoSnapshot();
      return {
        slotNode: slot?.nodeId || null,
        slotShiyu: slot?.variables?.affection?.shiyu ?? null,
        slotLoop: slot?.loopCount ?? null,
        autoNode: auto?.snapshot?.nodeId || null,
        flags: Saves.getFlags(),
        settings: { blurAuto: Saves.settings?.blurAuto, textSpeed: Saves.settings?.textSpeed },
      };
    });
    add("slot", loaded.slotNode === fixture.expected.nodeId, `slot=${loaded.slotNode}`);
    add("auto", loaded.autoNode === fixture.expected.nodeId, `auto=${loaded.autoNode}`);
    add("vars", loaded.slotShiyu === fixture.expected.shiyu && loaded.slotLoop === fixture.expected.loopCount,
      `shiyu=${loaded.slotShiyu} loop=${loaded.slotLoop}`);
    add("flags", loaded.flags?.compatMarker === fixture.expected.flags.compatMarker && loaded.flags?.tutorialSeen === true,
      `marker=${loaded.flags?.compatMarker}`);
    add("settings-default", loaded.settings.blurAuto === true && loaded.settings.textSpeed === 30,
      `blurAuto=${loaded.settings.blurAuto} textSpeed=${loaded.settings.textSpeed}`);

    // 走「继续游戏」验证自动存档恢复
    await page.evaluate(() => window.__game.backToTitle());
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-action="continue"]')?.click());
    await page.waitForTimeout(600);
    const resumed = await page.evaluate(() => ({ node: window.__game.snapshot().nodeId, shiyu: window.__game.state.variables?.affection?.shiyu }));
    add("continue-resume", resumed.node === fixture.expected.nodeId && resumed.shiyu === fixture.expected.shiyu,
      `node=${resumed.node} shiyu=${resumed.shiyu}`);

    // 走槽位 1 读档
    await page.evaluate(() => window.__game.backToTitle());
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__game.loadFromSlot(1));
    await page.waitForTimeout(600);
    const slotResumed = await page.evaluate(() => ({ node: window.__game.snapshot().nodeId, shiyu: window.__game.state.variables?.affection?.shiyu, loop: window.__game.state.loopCount }));
    add("slot-resume", slotResumed.node === fixture.expected.nodeId && slotResumed.shiyu === fixture.expected.shiyu && slotResumed.loop === fixture.expected.loopCount,
      `node=${slotResumed.node} shiyu=${slotResumed.shiyu} loop=${slotResumed.loop}`);
  } catch (e) {
    add("exception", false, String(e).slice(0, 300));
  }
  const passed = checks.filter((c) => c.pass).length;
  results.push({ version: fixture.version, file, passed, total: checks.length, checks });
  console.log(`FIXTURE ${fixture.version} ${passed}/${checks.length} ${checks.filter((c) => !c.pass).map((c) => c.id + ':' + c.detail).join(' | ') || 'PASS'}`);
  await ctx.close();
}
await browser.close();
const allPassed = results.filter((r) => r.passed === r.total).length;
const summary = { base: BASE, versions: results.length, versionPassed: allPassed, checksPassed: results.reduce((s, r) => s + r.passed, 0), checksTotal: results.reduce((s, r) => s + r.total, 0), results };
fs.writeFileSync(path.join(ROOT, "qa-results", "save-compat", "latest.json"), JSON.stringify(summary, null, 2) + "\n");
console.log("SUMMARY " + JSON.stringify({ versions: summary.versions, versionPassed: allPassed, checksPassed: summary.checksPassed, checksTotal: summary.checksTotal }));
process.exit(allPassed === results.length ? 0 : 1);
