/* 旧档兼容矩阵核心（内部技术测试）
 * 供 qa-results/save-compat/verify.mjs 与 tests/save-compat.test.mjs 共用。
 * 输入是四个历史版本真实 localStorage 夹具；每个夹具注入当前版本后，
 * 核对槽位、自动存档、继续游戏、槽位读档、flags 与缺失 settings 的默认值。
 */
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const ROOT = path.resolve(HERE, "../..");
export const FIXTURE_DIR = path.join(HERE, "fixtures");

/** 读取 v3.4.70/73/76/78 四份夹具，按版本号排序。 */
export function loadFixtures() {
  return fs.readdirSync(FIXTURE_DIR)
    .filter((f) => /^v3\.4\.(70|73|76|78)\.json$/.test(f))
    .sort()
    .map((file) => {
      const fixture = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, file), "utf8"));
      return { ...fixture, file };
    });
}

/**
 * 在给定浏览器里跑一份夹具。
 * 返回 { version, file, passed, total, checks }，不抛异常；异常记成失败项。
 */
export async function runFixture({ browser, baseUrl, fixture }) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const checks = [];
  const add = (id, pass, detail) => {
    checks.push({ id, pass: Boolean(pass), detail: String(detail ?? "") });
  };

  try {
    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.evaluate((records) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(records)) localStorage.setItem(k, JSON.stringify(v));
    }, fixture.records);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(
      () => window.__game && typeof Saves !== "undefined",
      null,
      { timeout: 30000 },
    );
    // v3.4.97：SCRIPT 拆为 story 懒加载，旧档点击“继续/读档”会等待剧本 chunk；
    // 测试先等 story ready，避免把 CDN 网络耗时误判为存档丢失。
    await page.waitForFunction(
      () => window.__game?.isStoryReady?.(),
      null,
      { timeout: 30000 },
    );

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
    add(
      "vars",
      loaded.slotShiyu === fixture.expected.shiyu && loaded.slotLoop === fixture.expected.loopCount,
      `shiyu=${loaded.slotShiyu} loop=${loaded.slotLoop}`,
    );
    add(
      "flags",
      loaded.flags?.compatMarker === fixture.expected.flags.compatMarker && loaded.flags?.tutorialSeen === true,
      `marker=${loaded.flags?.compatMarker}`,
    );
    add(
      "settings-default",
      loaded.settings.blurAuto === true && loaded.settings.textSpeed === 30,
      `blurAuto=${loaded.settings.blurAuto} textSpeed=${loaded.settings.textSpeed}`,
    );

    // 走「继续游戏」验证自动存档恢复
    await page.evaluate(() => window.__game.backToTitle());
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-action="continue"]')?.click());
    await page.waitForTimeout(600);
    const resumed = await page.evaluate(() => ({
      node: window.__game.snapshot().nodeId,
      shiyu: window.__game.state.variables?.affection?.shiyu,
    }));
    add(
      "continue-resume",
      resumed.node === fixture.expected.nodeId && resumed.shiyu === fixture.expected.shiyu,
      `node=${resumed.node} shiyu=${resumed.shiyu}`,
    );

    // 走槽位 1 读档
    await page.evaluate(() => window.__game.backToTitle());
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__game.loadFromSlot(1));
    await page.waitForTimeout(600);
    const slotResumed = await page.evaluate(() => ({
      node: window.__game.snapshot().nodeId,
      shiyu: window.__game.state.variables?.affection?.shiyu,
      loop: window.__game.state.loopCount,
    }));
    add(
      "slot-resume",
      slotResumed.node === fixture.expected.nodeId
        && slotResumed.shiyu === fixture.expected.shiyu
        && slotResumed.loop === fixture.expected.loopCount,
      `node=${slotResumed.node} shiyu=${slotResumed.shiyu} loop=${slotResumed.loop}`,
    );
  } catch (e) {
    add("exception", false, String(e).slice(0, 300));
  } finally {
    await ctx.close();
  }

  const passed = checks.filter((c) => c.pass).length;
  return { version: fixture.version, file: fixture.file, passed, total: checks.length, checks };
}
