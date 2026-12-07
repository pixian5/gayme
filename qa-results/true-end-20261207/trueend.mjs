import pw from '/home/user/gayme-v3470/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.PLAY_BASE_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const OUT = process.env.OUT_DIR || '/home/user/gayme-v3470/qa-results/true-end-20261207';
const CH = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
await mkdir(OUT, { recursive: true });
const dir = await mkdtemp(join(tmpdir(), 'gayme-trueend-'));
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
  const unlocked = endings.map((id) => ({ id, ok: Saves.unlockEnding(id), now: Saves.isEndingUnlocked(id) }));
  const composed = [
    ['樱花祭', '回信', '祭信'],
    ['匿名信', '学姐', '未寄信'],
    ['祭信', '未寄信', '樱花信'],
  ].map(([a, b, r]) => ({ a, b, r, changed: Saves.composeKeyword(a, b, r), now: Saves.isComposed(r) }));
  Saves.setFlag('loopCount', 1);
  return { endings: unlocked, composed, loopCount: Saves.getFlag('loopCount', 0) };
});
console.log('SEED', JSON.stringify(seeded));
await page.reload({ waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => typeof Saves !== 'undefined' && !!window.__game, null, { timeout: 20000 });
await page.waitForSelector('button[data-action="trueend"]', { state: 'visible', timeout: 15000 });
console.log('TITLE trueend visible');
await page.screenshot({ path: join(OUT, 'true-end-title.png') });
await page.locator('button[data-action="trueend"]').click();

const snap = () => page.evaluate(() => {
  const g = window.__game;
  const vis = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
  const NOT = new Set(['bg-layer', 'char-layer', 'clue-layer', 'tutorial-layer', 'perspective-layer', 'cg-viewer-layer']);
  const layers = [...document.querySelectorAll('#game [id$="-layer"], #game [class$="-layer"], #game .mg-overlay')]
    .filter((e) => {
      if (!e || NOT.has(e.id || '')) return false;
      const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
    }).length;
  const node = SCRIPT[g.state.currentNode] || {};
  return {
    node: g.state.currentNode,
    endingId: node.ending ? node.ending.id : null,
    endingShown: vis('ending-screen'),
    typing: !!g.state.isTyping,
    dialog: vis('dialog-box'),
    choices: vis('choices') ? [...document.querySelectorAll('#choices button')].map((b) => (b.textContent || '').trim()) : [],
    hasTextarea: !!document.querySelector('#choices textarea'),
    layers,
    tutorial: vis('tutorial-layer'),
    perspective: vis('perspective-layer'),
    reading: [...document.querySelectorAll('#game [class*="-reading-close"]')].some((e) => {
      const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
    }),
  };
});

const trail = [];
let ending = null;
let last = null;
for (let i = 0; i < 500; i++) {
  const s = await snap();
  if (s.node !== last) { trail.push(s.node); last = s.node; console.log('NODE', s.node, s.choices.length ? `choices=${JSON.stringify(s.choices)}` : ''); }
  if (s.node === 'true_choice' && s.choices.length) {
    await page.screenshot({ path: join(OUT, 'true-choice.png') });
  }
  if (s.node === 'true_break_4' && s.hasTextarea) {
    await page.screenshot({ path: join(OUT, 'true-letter.png') });
  }
  if (s.endingShown || s.endingId) {
    await page.waitForFunction(() => {
      const el = document.getElementById('ending-screen');
      return !!el && !el.classList.contains('hidden');
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    ending = await page.evaluate(() => {
      const g = window.__game;
      const el = document.getElementById('ending-screen');
      return {
        node: g.state.currentNode,
        id: SCRIPT[g.state.currentNode]?.ending?.id || null,
        type: SCRIPT[g.state.currentNode]?.ending?.type || '',
        title: SCRIPT[g.state.currentNode]?.ending?.title || '',
        visible: !!el && !el.classList.contains('hidden'),
        text: el ? (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600) : '',
      };
    });
    break;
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
    await page.locator('#game [class*="-reading-close"]').first().click({ timeout: 2000 }).catch(() => {});
    continue;
  }
  if (s.hasTextarea) {
    await page.locator('#choices textarea').fill('谢谢你把信留给我。这一次，我替你把回信写完，也写下自己的第一行。');
    await page.locator('#choices button').last().click({ timeout: 8000 });
    console.log('LETTER sent');
    await page.waitForTimeout(250);
    continue;
  }
  if (s.choices.length) {
    const idx = s.choices.findIndex((t) => t.includes('樱花信'));
    await page.locator('#choices button').nth(idx >= 0 ? idx : 0).click({ timeout: 8000 });
    console.log('CHOICE', idx >= 0 ? s.choices[idx] : s.choices[0]);
    await page.waitForTimeout(180);
    continue;
  }
  if (s.layers) {
    const gh = page.locator('.gh-skip').first();
    if (await gh.count()) { await gh.click({ timeout: 2000 }).catch(() => {}); continue; }
    const skip = page.locator('#game [id$="-layer"] button, #game [class$="-layer"] button, #game .mg-overlay button').filter({ hasText: '跳过' }).first();
    if (await skip.count()) await skip.click({ timeout: 2000 }).catch(() => {});
    else await page.locator('#game [id$="-layer"] button:not([disabled]), #game [class$="-layer"] button:not([disabled]), #game .mg-overlay button:not([disabled])').first().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(120);
    continue;
  }
  if (s.dialog) {
    await page.locator('#dialog-box').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(s.typing ? 80 : 60);
    continue;
  }
  await page.waitForTimeout(200);
}
await page.screenshot({ path: join(OUT, 'true-end.png') });
const result = { base: BASE, seeded, ending, nodeSteps: trail.length, trail: trail.slice(-30), errors, bad, screenshots: ['true-end-title.png', 'true-choice.png', 'true-letter.png', 'true-end.png'] };
await writeFile(join(OUT, 'true-end.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await context.close();
await rm(dir, { recursive: true, force: true });
