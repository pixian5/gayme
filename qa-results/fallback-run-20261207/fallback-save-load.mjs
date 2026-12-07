// 线上 fallback 3.5.40：SW 接管、存档写入、刷新后读档往返。
// 只做测试，不改产品源码；证据落在当前目录。
import pw from '/home/user/gayme-v3470/node_modules/playwright/index.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = pw;
const BASE = 'https://pixian5.github.io/gayme/fallback/';
const OUT = '/home/user/gayme-v3470/qa-results/fallback-run-20261207';
const CH = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const profile = await mkdtemp(join(tmpdir(), 'gayme-fallback-save-'));
const context = await chromium.launchPersistentContext(profile, {
  headless: true,
  executablePath: CH,
  viewport: { width: 390, height: 844 },
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('requestfailed', (r) => failedRequests.push({ url: r.url(), error: r.failure()?.errorText || '' }));

async function waitGame() {
  await page.waitForFunction(() => typeof Saves !== 'undefined' && !!window.__game, null, { timeout: 30000 });
}

async function boot() {
  await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
  await waitGame();
}

try {
  await boot();
  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await waitGame();

  // GitHub Pages 首次注册 SW 后通常要再刷一次才接管；最多刷 4 次，记录每次状态。
  const swStates = [];
  for (let i = 0; i < 4; i += 1) {
    const state = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      return {
        load: 0,
        controller: navigator.serviceWorker.controller !== null,
        caches: await caches.keys(),
      };
    });
    state.load = i + 1;
    swStates.push(state);
    if (state.controller) break;
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    await waitGame();
    await page.waitForTimeout(900);
  }
  const sw = swStates[swStates.length - 1];
  await page.screenshot({ path: join(OUT, 'fallback-title.png'), fullPage: true });

  const start = page.getByText('开始新游戏', { exact: false }).first();
  const box = await start.boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else await start.click({ force: true });
  await page.waitForTimeout(600);
  const tutorial = page.locator('button.tutorial-ok').first();
  await tutorial.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  if (await tutorial.count()) {
    await tutorial.click({ force: true });
    await tutorial.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(() => document.body?.innerText.includes('四月'), { timeout: 20000 });
  for (let i = 0; i < 10; i += 1) {
    if ((await page.locator('body').innerText()).includes('我，沈屿')) break;
    await page.mouse.click(195, 620);
    await page.waitForTimeout(250);
  }
  const before = await page.evaluate(() => ({
    node: window.__game.state.currentNode,
    inGame: window.__game.state.inGame,
    body: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 300),
  }));
  // 直接写槽位，避免依赖未打开的存档面板 DOM；读档仍走游戏内 loadFromSlot。
  await page.evaluate(() => Saves.save(0, window.__game.snapshot()));
  await page.waitForTimeout(300);
  const slot = await page.evaluate(() => {
    const data = Saves.load(0);
    return data ? { nodeId: data.nodeId, sceneLabel: data.sceneLabel, playCount: data.playCount } : null;
  });
  await page.screenshot({ path: join(OUT, 'fallback-play.png'), fullPage: true });

  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await waitGame();
  const afterReload = await page.evaluate(() => ({
    inGame: window.__game.state.inGame,
    node: window.__game.state.currentNode,
    slot: Saves.load(0)?.nodeId || null,
  }));
  await page.evaluate(() => window.__game.loadFromSlot(0));
  await page.waitForTimeout(700);
  const afterLoad = await page.evaluate(() => ({
    inGame: window.__game.state.inGame,
    node: window.__game.state.currentNode,
    body: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 300),
  }));
  await page.screenshot({ path: join(OUT, 'fallback-loaded.png'), fullPage: true });

  const result = {
    base: BASE,
    sw,
    swStates,
    swControlPass: sw.controller === true && sw.caches.includes('sakura-v3.5.40'),
    before,
    slot,
    afterReload,
    afterLoad,
    saveLoadPass: !!slot && afterReload.slot === slot.nodeId && afterLoad.node === slot.nodeId && afterLoad.inGame,
    pageErrors,
    consoleErrors,
    failedRequests,
  };
  await writeFile(join(OUT, 'fallback-save-load.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(result, null, 2));
  if (!result.saveLoadPass || !result.swControlPass || pageErrors.length) process.exitCode = 1;
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
