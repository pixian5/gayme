import pw from '/home/user/gayme-v3470/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.PLAY_BASE_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const OUT = process.env.OUT_DIR || '/tmp/gayme-afterword-test';
const CH = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
await mkdir(OUT, { recursive: true });
const dir = await mkdtemp(join(tmpdir(), 'gayme-afterword-'));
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
  const before = Saves.isEndingUnlocked('true_end');
  const changed = Saves.unlockEnding('true_end');
  return { before, changed, now: Saves.isEndingUnlocked('true_end'), loopCount: Saves.getFlag('loopCount', 0) };
});
console.log('SEED', JSON.stringify(seeded));
await page.reload({ waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => typeof Saves !== 'undefined' && !!window.__game, null, { timeout: 20000 });
await page.waitForSelector('button[data-action="afterword"]', { state: 'visible', timeout: 15000 });
console.log('TITLE afterword visible');
await page.screenshot({ path: join(OUT, 'afterword-title.png') });
await page.locator('button[data-action="afterword"]').click();

const snap = () => page.evaluate(() => {
  const g = window.__game;
  const vis = (e) => {
    if (!e) return false;
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
  };
  const activeLayers = [...document.querySelectorAll('#game .game-layer')].filter(vis);
  const layer = activeLayers[0] || null;
  return {
    node: g.state.currentNode,
    endingId: SCRIPT[g.state.currentNode]?.ending?.id || null,
    endingShown: vis(document.getElementById('ending-screen')),
    typing: !!g.state.isTyping,
    dialog: vis(document.getElementById('dialog-box')),
    choices: vis(document.getElementById('choices')) ? [...document.querySelectorAll('#choices button')].map((b) => (b.textContent || '').trim()) : [],
    hasTextarea: !!document.querySelector('#choices textarea'),
    layerType: layer ? layer.id : '',
    layerVisible: !!layer,
    readingClose: !!layer && [...layer.querySelectorAll('[class$="-reading-close"]')].some(vis),
    tutorial: vis(document.getElementById('tutorial-layer')),
    perspective: vis(document.getElementById('perspective-layer')),
    reading: [...document.querySelectorAll('#game [class*="-reading-close"]')].some(vis),
  };
});

async function clickText(selector, text) {
  const loc = page.locator(selector).filter({ hasText: text }).first();
  await loc.click({ timeout: 5000 });
  await page.waitForTimeout(50);
}
async function collapseHelp() {
  const toggle = page.locator('.gh-toggle').filter({ hasText: '收起' }).first();
  if (await toggle.count()) await toggle.click({ timeout: 2000 }).catch(() => {});
}
async function solveLayer(node) {
  console.log('SOLVE', node);
  if (node === 'afterword_postcard') {
    await page.locator('.postcard-stamp').nth(0).click({ timeout: 5000 });
    await page.waitForTimeout(80);
    await page.locator('.postcard-stamp').nth(1).click({ timeout: 5000 });
    await page.waitForTimeout(80);
    await page.locator('.postcard-confirm').click({ timeout: 5000 });
    return;
  }
  if (node === 'afterword_timeline') {
    for (const text of ['樱花祭之夜', '三天后', '一周后', '今天']) {
      await clickText('.timeline-pool button', text);
    }
    await page.locator('.timeline-confirm').click({ timeout: 5000 });
    return;
  }
  if (node === 'afterword_triage') {
    const pairs = [
      ['想留在美术室', '给她一点空间'],
      ['想先试一小步', '把路缩成一步'],
      ['想有人听完', '先问她愿不愿意被听'],
    ];
    for (const [note, reply] of pairs) {
      await clickText('.triage-note', note);
      await clickText('.triage-reply', reply);
    }
    await page.locator('.triage-confirm').click({ timeout: 5000 });
    return;
  }
  if (node === 'afterword_wall') {
    const pairs = [
      ['愿意署名的海报', '公开回应'],
      ['只想自己确认', '交还本人'],
      ['写到一半', '暂不张贴'],
      ['替朋友写的留言', '暂不张贴'],
    ];
    for (const [note, bin] of pairs) {
      await clickText('.wall-note', note);
      await clickText('.wall-bin', bin);
    }
    await page.locator('.wall-confirm').click({ timeout: 5000 });
    return;
  }
  if (node === 'afterword_proofread') {
    const pairs = [
      ['学姐的旧经历', '已有依据'],
      ['学姐的未来', '只能推测'],
      ['学姐的选择', '已有依据'],
      ['匿名信的含义', '只能推测'],
      ['苏念的画', '交还本人'],
      ['回信角的作用', '只能推测'],
    ];
    for (const [card, bin] of pairs) {
      await clickText('.proofread-quote', card);
      await clickText('.proofread-bin', bin);
    }
    await page.locator('.proofread-confirm').click({ timeout: 5000 });
    return;
  }
  // 未覆盖的层：先尝试说明栏跳过，避免卡死
  const gh = page.locator('.gh-skip').first();
  if (await gh.count()) await gh.click({ timeout: 2000 }).catch(() => {});
}

let trail = [];
let last = null;
let ending = null;
const solved = new Set();
const shotDone = new Set();
for (let i = 0; i < 900; i++) {
  const s = await snap();
  if (s.node !== last) {
    trail.push(s.node); last = s.node;
    console.log('NODE', s.node, s.choices.length ? `choices=${JSON.stringify(s.choices)}` : '');
  }
  if (s.layerVisible && !s.readingClose && !shotDone.has(s.node)) {
    shotDone.add(s.node);
    await collapseHelp();
    await page.waitForTimeout(900);
    const shotNames = { afterword_postcard: 'postcard', afterword_timeline: 'timeline', afterword_mailbox_triage: 'triage', afterword_wall: 'wall', afterword_proofread: 'proofread' };
    const shotName = shotNames[s.node] || s.node.replace('afterword_', '');
    await page.screenshot({ path: join(OUT, `afterword-${shotName}.png`) });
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
  if (s.layerVisible) {
    if (s.readingClose) {
      const close = page.locator('#game [class$="-reading-close"]').filter({ hasText: '继续' }).first();
      await close.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(250);
      continue;
    }
    if (!solved.has(s.node)) {
      solved.add(s.node);
      await solveLayer(s.node);
      await page.waitForTimeout(250);
    } else {
      await page.waitForTimeout(200);
    }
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
  if (s.hasTextarea) {
    const text = s.node === 'afterword_mailbox_reply'
      ? '你可以先留在这里，慢一点也没关系。今天不用急着证明自己。'
      : '下次见。等你回来，也等我们各自走到想去的地方。';
    await page.locator('#choices textarea').fill(text);
    await page.locator('#choices button').last().click({ timeout: 5000 });
    console.log('LETTER sent', s.node);
    await page.waitForTimeout(300);
    continue;
  }
  if (s.choices.length) {
    const idx = s.node === 'afterword_mailbox_rules' ? 1 : 0;
    console.log('CHOICE', s.choices[idx] || s.choices[0]);
    await page.locator('#choices button').nth(Math.min(idx, s.choices.length - 1)).click({ timeout: 5000 });
    await page.waitForTimeout(220);
    continue;
  }
  if (s.dialog) {
    await page.locator('#dialog-box').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(s.typing ? 80 : 55);
    continue;
  }
  await page.waitForTimeout(180);
}
await page.screenshot({ path: join(OUT, 'afterword-end.png') });
const result = {
  base: BASE,
  seeded,
  ending,
  nodeSteps: trail.length,
  trail,
  errors,
  bad,
  solved: [...solved],
  screenshots: ['afterword-title.png', 'afterword-postcard.png', 'afterword-timeline.png', 'afterword-triage.png', 'afterword-wall.png', 'afterword-proofread.png', 'afterword-end.png'],
};
await writeFile(join(OUT, 'result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await context.close();
await rm(dir, { recursive: true, force: true });
