// 本地镜像 3.5.41 冒烟：标题、开始游戏、教程、推进到第二句；只读验证，不改产品。
import pw from '/home/user/gayme-v3470/node_modules/playwright/index.js';
import { writeFile } from 'node:fs/promises';

const { chromium } = pw;
const BASE = process.env.FALLBACK_BASE || 'http://127.0.0.1:18777/';
const OUT = process.env.FALLBACK_OUT || '/home/user/gayme-v3470/qa-results/fallback-3.5.41-20261207';
const CH = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';

const browser = await chromium.launch({
  headless: true,
  executablePath: CH,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('requestfailed', (r) => failedRequests.push({ url: r.url(), error: r.failure()?.errorText || '' }));

try {
  await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => typeof window.__game !== 'undefined' && document.body.innerText.includes('开始新游戏'), null, { timeout: 30000 });
  const title = await page.locator('.title-version').innerText();
  const meta = await page.locator('meta[name="gayme-version"]').getAttribute('content');
  await page.screenshot({ path: `${OUT}/local-title.png`, fullPage: true });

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

  await page.waitForFunction(() => document.body?.innerText.includes('四月'), null, { timeout: 20000 });
  for (let i = 0; i < 12; i += 1) {
    if ((await page.locator('body').innerText()).includes('我，沈屿')) break;
    await page.mouse.click(195, 620);
    await page.waitForTimeout(250);
  }
  const body = await page.locator('body').innerText();
  const state = await page.evaluate(() => ({
    node: window.__game?.state?.currentNode || null,
    inGame: window.__game?.state?.inGame || false,
    hasSaves: typeof Saves !== 'undefined',
  }));
  await page.screenshot({ path: `${OUT}/local-play.png`, fullPage: true });

  const result = {
    base: BASE,
    title,
    meta,
    state,
    reachedSecondLine: body.includes('我，沈屿'),
    bodyExcerpt: body.replace(/\n+/g, ' | ').slice(0, 240),
    pageErrors,
    consoleErrors,
    failedRequests,
  };
  await writeFile(`${OUT}/smoke.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (!result.reachedSecondLine || pageErrors.length || !state.hasSaves) process.exitCode = 1;
} finally {
  await browser.close();
}
