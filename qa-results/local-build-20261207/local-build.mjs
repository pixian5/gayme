import pw from '/home/user/gayme-v3470/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.PLAY_BASE_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const OUT = process.env.OUT_DIR || '/tmp/gayme-normal-test';
const CH = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
await mkdir(OUT, { recursive: true });
const dir = await mkdtemp(join(tmpdir(), 'gayme-normal-'));
const context = await chromium.launchPersistentContext(dir, {
  headless: true, executablePath: CH, viewport: { width: 390, height: 844 },
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await context.newPage();
const errors = [];
const bad = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) bad.push({ status: r.status(), url: r.url() }); });

async function gotoAndWait() {
  await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== 'undefined' && !!window.__game, null, { timeout: 20000 });
}

await gotoAndWait();
const seeded = await page.evaluate(() => {
  const endings = ['shiyu_good', 'xiazhi_good', 'sunian_good'];
  const unlocked = endings.map((id) => ({ id, changed: Saves.unlockEnding(id), now: Saves.isEndingUnlocked(id) }));
  return {
    endings: unlocked,
    trueEnd: Saves.isEndingUnlocked('true_end'),
    composedSakura: Saves.isComposed('樱花信'),
    loopCount: Saves.getFlag('loopCount', 0),
  };
});
console.log('SEED', JSON.stringify(seeded));
await page.reload({ waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => typeof Saves !== 'undefined' && !!window.__game, null, { timeout: 20000 });
await page.waitForSelector('button[data-action="trueend"]', { state: 'visible', timeout: 15000 });
console.log('TITLE trueend visible');
await page.screenshot({ path: join(OUT, 'normal-title.png') });
await page.locator('button[data-action="trueend"]').click();

const snap = () => page.evaluate(() => {
  const g = window.__game;
  const vis = (e) => {
    if (!e) return false;
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
  };
  return {
    node: g.state.currentNode,
    endingId: SCRIPT[g.state.currentNode]?.ending?.id || null,
    endingShown: vis(document.getElementById('ending-screen')),
    typing: !!g.state.isTyping,
    dialog: vis(document.getElementById('dialog-box')),
    choices: vis(document.getElementById('choices')) ? [...document.querySelectorAll('#choices button')].map((b) => (b.textContent || '').trim()) : [],
    hasTextarea: !!document.querySelector('#choices textarea'),
    tutorial: vis(document.getElementById('tutorial-layer')),
    perspective: vis(document.getElementById('perspective-layer')),
    reading: [...document.querySelectorAll('#game [class*="-reading-close"]')].some(vis),
  };
});

const trail = [];
let last = null;
let ending = null;
let choiceSnapshot = null;
for (let i = 0; i < 300; i++) {
  const s = await snap();
  if (s.node !== last) {
    trail.push(s.node); last = s.node;
    console.log('NODE', s.node, s.choices.length ? `choices=${JSON.stringify(s.choices)}` : '');
  }
  if (s.node === 'true_choice' && s.choices.length && !choiceSnapshot) {
    choiceSnapshot = s.choices.slice();
    await page.screenshot({ path: join(OUT, 'normal-choice.png') });
  }
  if (s.endingShown || s.endingId) {
    await page.waitForFunction(() => {
      const el = document.getElementById('ending-screen');
      return !!el && !el.classList.contains('hidden');
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(350);
    ending = await page.evaluate(() => {
      const g = window.__game;
      const el = document.getElementById('ending-screen');
      return {
        node: g.state.currentNode,
        id: SCRIPT[g.state.currentNode]?.ending?.id || null,
        type: SCRIPT[g.state.currentNode]?.ending?.type || '',
        title: SCRIPT[g.state.currentNode]?.ending?.title || '',
        visible: !!el && !el.classList.contains('hidden'),
        text: el ? (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 700) : '',
      };
    });
    break;
  }
  if (s.hasTextarea) {
    await page.locator('#choices textarea').fill('这一次，我想先写下自己，也把那封信好好寄出去。');
    await page.locator('#choices button').last().click({ timeout: 5000 });
    console.log('LETTER sent', s.node);
    await page.waitForTimeout(300);
    continue;
  }
  if (s.choices.length) {
    console.log('CHOICE', s.choices[0]);
    await page.locator('#choices button').first().click({ timeout: 5000 });
    await page.waitForTimeout(220);
    continue;
  }
  if (s.tutorial) {
    await page.locator('#tutorial-layer .tutorial-ok').first().click({ timeout: 2000 }).catch(() => {});
    continue;
  }
  if (s.perspective) {
    await page.locator('#perspective-layer button').last().click({ timeout: 2000 }).catch(() => {});
    continue;
  }
  if (s.reading) {
    await page.locator('#game [class$="-reading-close"]').filter({ hasText: '继续' }).first().click({ timeout: 2000 }).catch(() => {});
    continue;
  }
  if (s.dialog) {
    await page.locator('#dialog-box').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(s.typing ? 80 : 55);
    continue;
  }
  await page.waitForTimeout(180);
}
const afterEndingState = await page.evaluate(() => ({
  trueUnbroken: Saves.isEndingUnlocked('true_unbroken'),
  trueEnd: Saves.isEndingUnlocked('true_end'),
  afterwordUnlocked: Saves.isEndingUnlocked('afterword'),
}));
await page.screenshot({ path: join(OUT, 'normal-end.png') });
await page.locator('#ending-screen button[data-action="title"]').click({ timeout: 5000 }).catch(() => {});
await page.waitForFunction(() => document.body.classList.contains('title-mode'), null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(400);
const titleButtons = await page.evaluate(() => {
  const vis = (sel) => { const e = document.querySelector(sel); if (!e) return false; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2; };
  return { trueend: vis('button[data-action="trueend"]'), afterword: vis('button[data-action="afterword"]'), title: vis('#title-screen') };
});
await page.screenshot({ path: join(OUT, 'normal-return-title.png') });
const hiddenSakuraOption = !!(choiceSnapshot || []).some((t) => t.includes('樱花信'));
const result = {
  base: BASE,
  seeded,
  choiceOptions: choiceSnapshot,
  hiddenSakuraOption,
  ending,
  afterEndingState,
  titleButtons,
  nodeSteps: trail.length,
  trail,
  errors,
  bad,
  screenshots: ['normal-title.png', 'normal-choice.png', 'normal-end.png', 'normal-return-title.png'],
};
await writeFile(join(OUT, 'result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await context.close();
await rm(dir, { recursive: true, force: true });
