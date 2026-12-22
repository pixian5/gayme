/**
 * 可见元素重叠普查（v3.5.282）
 *
 * 目的：标题页箭头压版本号、浮层角标压正文这类「定位元素撞内容」的缺陷，靠逐张截图看太慢，
 * 靠 scrollWidth 断言又抓不到。这里做几何普查：把「带文字的元素」与「可能有底色的元素」
 * 两两求交，按相交面积倒序列出，供人工确认。
 *
 * 用法：node tools/qa-overlap.mjs [--vp=320x480@1.3,1280x800@1] [--min=40]
 * 输出：stdout 为 JSON（每条含两段文字、两个盒子、面积、覆盖者定位方式）；stderr 为人读摘要。
 *
 * 口径（踩过的坑）：
 * - getBoundingClientRect 不受 overflow 裁剪，滚出视口的文字也返回原坐标 → 必须夹到滚动容器可见区（v3.5.281）。
 * - 父子不算重叠；覆盖者必须「有可见底色 / 背景图 / 本身有文字」，否则透明容器互相相交全是噪声。
 * - 只锚定「被压住的一方必须有文字」；覆盖者必须在后绘制（DOM 靠后或非 static 定位）。
 * - v3.5.283：迷你玩法层（.mg-overlay）盖住底下对白是设计，但**层内部**控件互压是真缺陷——
 *   普查时把 root 设为 .mg-overlay 并让 modal 排除只对层外生效。
 */
import { chromium } from 'playwright';

const EXE = process.env.GAYME_CHROMIUM || '/home/user/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.GAYME_BASE || 'http://127.0.0.1:41799/';
const args = process.argv.slice(2);
const arg = (k, d) => {
  const hit = args.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.slice(k.length + 3) : d;
};
const VPS = arg('vp', '320x480@1.3,1280x800@1').split(',').map((s) => {
  const [wh, scale] = s.split('@');
  const [w, h] = wh.split('x').map(Number);
  return { w, h, scale: Number(scale || 1), tag: `${w}x${h}@${scale || 1}` };
});
const MIN_AREA = Number(arg('min', 40));
// v3.5.284：gamekit 剧情玩法层（.game-layer，js/games/*.js）——每个玩法挑一个真实剧本节点进去普查。
// 加 --gk=1 才跑（15 个节点 × 视口，约多 1~2 分钟）。
const GK = arg('gk', '') === '1';
const GK_NODES = [
  'd3_tarot', 'd4_puzzle', 'd5_perfume', 'd4_tea', 'd4_astronomy', 'd5_piano',
  'd4_shadow', 'd4_dial', 'd6_origami', 'd2_library_doodle',
  'afterword_postcard', 'afterword_timeline', 'afterword_mailbox_triage', 'afterword_wall', 'afterword_proofread',
];
// 自检：注入一块压在标题上的色块，若普查抓不到就说明工具本身失效（避免「0 重叠」的假阴性）
const SELFTEST = args.includes('--selftest');
const PANELS = ['save', 'load', 'config', 'history', 'gallery', 'keywords', 'cg', 'flowchart', 'inbox', 'moments', 'stats', 'about'];

/** 在页面里跑一次普查；panel 为 null 时普查当前屏（标题页） */
async function runCensus({ panel, minArea, enter, node, rootSel, minigame }) {
  const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
  if (panel) {
    window.Engine.game.openOverlay(panel);
    await sleep(450);
  }
  // 迷你玩法（写作/跑步/涂色）：玩法层是 .mg-overlay 模态，盖住底下对白是设计；
  // 但**层内部**控件互相压字是真缺陷，所以这里把 root 设为 .mg-overlay，
  // 并让 modal 排除只对「层外」生效（见下方 rootIsModal）。
  if (minigame) {
    const ts = document.getElementById('title-screen');
    if (ts && !ts.classList.contains('hidden')) ts.querySelector('[data-action="new"]')?.click();
    for (let i = 0; i < 60 && ts && !ts.classList.contains('hidden'); i++) await sleep(100);
    await sleep(300);
    document.querySelector('.tutorial-ok')?.click();
    await sleep(300);
    const fn = { writing: 'writing', running: 'running', painting: 'painting' }[minigame];
    window.Minigames?.[fn]?.();     // 返回 Promise，故意不 await：普查期间玩法层要一直开着
    await sleep(700);
  }

  // enter=game：新开一局或直接跳到指定节点，再普查 #game（对白 + 顶栏 + 日期条 + 心条 + 选项）
  if (enter === 'game') {
    // v3.5.284：结局屏还开着时引擎不接受 gotoNode（停在 ended 态），后面所有节点都会「空转」。
    // ending:* 状态排在最前面，所以每轮进节点前先确认没有结局屏挡着。
    const es0 = document.getElementById('ending-screen');
    if (rootSel !== '#ending-screen' && es0 && !es0.classList.contains('hidden')) {
      window.Engine.game.backToTitle?.();
      await sleep(600);
    }
    // 必须走「点标题页的开始」这条真实路径：直接 gotoNode 会在标题页还可见时就把对白渲染出来，
    // 两边都可见 → 普查全是假阳性（第一版就是这么翻车的）。
    const ts = document.getElementById('title-screen');
    if (ts && !ts.classList.contains('hidden')) {
      ts.querySelector('[data-action="new"]')?.click();
    }
    for (let i = 0; i < 60 && ts && !ts.classList.contains('hidden'); i++) await sleep(100);
    await sleep(400);
    // 教程层是「故意盖住对白」的模态，先关掉再普查，否则整屏都是设计性遮挡
    document.querySelector('.tutorial-ok')?.click();
    await sleep(400);
    if (node) {
      window.Engine.game.gotoNode(node);
      // v3.5.284：后日谈玩法（postcard/timeline/triage/wall/proofread）的渲染器是懒加载
      // （js/games/lazy-loader.js → afterword.js），层要 2~4s 才建出来；固定 1s 会把它们
      // 全判成 __ROOT_MISSING__，看着像「没缺陷」，其实是「没测到」。
      const waitRoot = rootSel || (minigame ? '.mg-overlay' : null);
      if (waitRoot) for (let i = 0; i < 60 && !document.querySelector(waitRoot); i++) await sleep(200);
      await sleep(700);
      // 首次进入剧情玩法会弹「怎么玩」说明卡（.game-help-bar.gh-modal，关闭控件是 .gh-toggle），
      // 卡不关掉整层就被它盖住，普查得到的是噪声。
      document.querySelector('.game-help-bar.gh-modal .gh-toggle')?.click();
      await sleep(350);
    }
  }
  // v3.5.283：结局屏要等 showEnding() 真的把它显示出来（gotoNode 之后有 1s 延迟 + 打字），
  // 否则量到的是对局屏（v3.5.282 的 ending:* 状态就是这么「空转」的）。
  if (rootSel === '#ending-screen') {
    const es = document.getElementById('ending-screen');
    for (let i = 0; i < 60 && es && es.classList.contains('hidden'); i++) await sleep(250);
    await sleep(400);
  }

  // v3.5.284：吸底栏（sticky actions）本来就会盖住「滚动中的内容」，这是设计；
  // 真缺陷是「滚到底也看不到最后一行」。所以普查前把层内所有可滚容器滚到底，
  // 此时还压在吸底栏下面的才是真问题。
  const scrollToBottom = (root) => {
    const list = [root, ...root.querySelectorAll('*')];
    for (const el of list) {
      if (!el || el.nodeType !== 1) continue;
      if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight;
    }
  };
  if (rootSel || minigame) {
    const rt = rootSel ? document.querySelector(rootSel) : document.querySelector('.mg-overlay');
    if (rt) scrollToBottom(rt);
    await sleep(250);
  }

  const out = [];
  // box 用 l/t/r/b；滚动容器给的是 DOMRect（left/top/right/bottom），这里统一取
  const clip = (box, c) => ({
    l: Math.max(box.l, c.left), t: Math.max(box.t, c.top),
    r: Math.min(box.r, c.right), b: Math.min(box.b, c.bottom),
  });
  const visible = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.06) return false;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const hasBg = (e) => {
    const cs = getComputedStyle(e);
    const m = (cs.backgroundColor || '').match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(',').map((x) => parseFloat(x));
      const a = parts.length > 3 ? parts[3] : 1;
      if (a > 0.08) return true;
    }
    return !!cs.backgroundImage && cs.backgroundImage !== 'none';
  };

  // 打开浮层时只看浮层本身（浮层盖住标题页是设计，不是缺陷）；否则只看标题页
  const rootIsModal = !!(minigame || (rootSel && /\.mg-overlay|\.game-layer/.test(rootSel)));
  const pick = minigame
    ? [document.querySelector('.mg-overlay')].filter((e) => e && visible(e))
    : rootSel
    ? [document.querySelector(rootSel)].filter((e) => e && visible(e))
    : panel
      ? [document.getElementById('overlay')].filter((e) => e && visible(e))
      : enter === 'game'
        ? [document.getElementById('game')].filter((e) => e && visible(e))
        : [document.getElementById('title-screen')].filter((e) => e && visible(e));
  // v3.5.284：root 没出现（节点条件未满足 / 玩法没起来）时必须报「空转」，
  // 不能退回 document.body —— 那样会把整页（结局屏 + 各层）都当目标扫，得到一堆假阳性。
  if (!pick.length && (rootSel || minigame)) return [{ text: '__ROOT_MISSING__', area: 0, byTag: rootSel || minigame,
    dbg: { layers: [...document.querySelectorAll('#game > *')].map((e) => e.className).filter(Boolean).slice(0, 12), title: !document.getElementById('title-screen')?.classList.contains('hidden') }, byText: '', byBg: false, byPos: '', byZ: '', textTag: '', textBox: [], byBox: [] }];
  const roots = pick.length ? pick : [document.body];

  const nodes = [];
  for (const root of roots) {
    for (const e of root.querySelectorAll('*')) {
      if (!visible(e)) continue;
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      let box = { l: r.left, t: r.top, r: r.right, b: r.bottom };  // 统一成 l/t/r/b，别再和 left/top 混用
      let sc = e.parentElement;
      while (sc && sc !== document.body) {
        const scs = getComputedStyle(sc);
        if (/(auto|scroll)/.test(scs.overflowY + scs.overflowX)) {
          box = clip(box, sc.getBoundingClientRect());
          break;
        }
        sc = sc.parentElement;
      }
      if (box.b - box.t < 4 || box.r - box.l < 4) continue;
      // 只把「自己有直接文字」的元素当被压住的一方：否则 #game 这种整屏容器的 innerText
      // 会把所有后代文字拼起来，和任何浮层都能算出「重叠」（第一版 ending 态就是这么误报的）。
      const ownText = [...e.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join('')
        .trim();
      const text = ownText.replace(/\s+/g, ' ').slice(0, 24);
      // 模态层（教程 / 玩法 / 大图查看器）盖住底下内容是设计，不是缺陷
      const modalEl = e.closest('.tutorial-layer, .mg-overlay, .game-layer, .cg-viewer-layer, .dream-layer');
      // root 本身是模态层时，层内元素正常参与普查（层压底下才是设计）
      const modal = !!modalEl && !(rootIsModal && roots.includes(modalEl));
      nodes.push({
        el: e, box, text, bg: hasBg(e), pos: cs.position, z: cs.zIndex,
        modal,
        cand: !modal && (text.length >= 2 || (hasBg(e) && cs.position !== 'static')),
      });
    }
  }

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    if (!a.text) continue;
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const b = nodes[j];
      if (!b.cand) continue;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (!b.bg && !b.text) continue;
      const ox = Math.min(a.box.r, b.box.r) - Math.max(a.box.l, b.box.l);
      const oy = Math.min(a.box.b, b.box.b) - Math.max(a.box.t, b.box.t);
      if (ox <= 2 || oy <= 2) continue;
      const area = Math.round(ox * oy);
      if (area < minArea) continue;
      // 绘制顺序：DOM 靠后即在其上；DOM 靠前时只有 z-index 更高才算压在上面。
      // （背景层 bg-scene 是 absolute 但在 DOM 最前、z-index 为 auto，第一版只看 position
      //   就把它当成「压住对白的层」，整屏假阳性。）
      const rel = a.el.compareDocumentPosition(b.el);
      const later = !!(rel & Node.DOCUMENT_POSITION_FOLLOWING);
      const zNum = (v) => (v === 'auto' || v === '' ? 0 : parseInt(v, 10) || 0);
      // 同一 stacking context 里 DOM 靠后即在上；z-index 只有在够高（≥10，典型浮层/角标）时
      // 才允许「DOM 靠前也算压在上面」。背景层 bg-scene 是 z-index:1 且在最前，必须排除，
      // 否则整屏都是「背景压住对白」的假阳性。
      if (!later && zNum(b.z) < 10) continue;
      out.push({
        text: a.text, byText: b.text, area,
        textBox: [Math.round(a.box.l), Math.round(a.box.t), Math.round(a.box.r), Math.round(a.box.b)],
        byBox: [Math.round(b.box.l), Math.round(b.box.t), Math.round(b.box.r), Math.round(b.box.b)],
        byBg: b.bg, byPos: b.pos, byZ: b.z,
        byTag: b.el.tagName + (b.el.className ? '.' + String(b.el.className).split(' ')[0] : ''),
        textTag: a.el.tagName + (a.el.className ? '.' + String(a.el.className).split(' ')[0] : ''),
      });
    }
  }
  out.sort((x, y) => y.area - x.area);
  const top = out.slice(0, 20);

  if (panel) {
    window.Engine.game.closeOverlay();
    await sleep(150);
  }
  return top;
}

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const report = [];
for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  await ctx.addInitScript((s) => localStorage.setItem('sakura_ui_scale_v1', String(s)), vp.scale);
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Engine && window.Engine.ready && window.Engine.game, null, { timeout: 30000 });
  await page.waitForTimeout(600);

  if (SELFTEST) {
    await page.evaluate(() => {
      const t = document.querySelector('.title-cn') || document.querySelector('#title-screen h1');
      const r = t.getBoundingClientRect();
      const d = document.createElement('div');
      d.className = 'qa-overlap-probe';
      d.textContent = 'PROBE';
      d.style.cssText = `position:fixed;left:${r.left + 10}px;top:${r.top + 8}px;width:90px;height:36px;background:#e00;color:#fff;z-index:9999`;
      (document.getElementById('title-screen') || document.body).appendChild(d);
    });
  }
  const titleHits = await page.evaluate(runCensus, { panel: null, minArea: MIN_AREA });
  if (SELFTEST) {
    const caught = titleHits.some((h) => h.byTag.includes('qa-overlap-probe'));
    console.error(caught ? 'SELFTEST OK：注入色块被检出' : 'SELFTEST FAIL：注入色块没被检出，工具失效');
    await page.evaluate(() => document.querySelector('.qa-overlap-probe')?.remove());
    if (!caught) process.exitCode = 2;
  }
  report.push({ vp: vp.tag, screen: 'title', hits: titleHits });
  report.push({ vp: vp.tag, screen: 'game:dialogue', hits: await page.evaluate(runCensus, { enter: 'game', minArea: MIN_AREA }) });
  report.push({ vp: vp.tag, screen: 'game:choices', hits: await page.evaluate(runCensus, { enter: 'game', node: 'd3_noon_4', minArea: MIN_AREA }) });
  report.push({ vp: vp.tag, screen: 'ending:good', hits: await page.evaluate(runCensus, { enter: 'game', node: 'sy_ending_good', rootSel: '#ending-screen', minArea: MIN_AREA }) });
  report.push({ vp: vp.tag, screen: 'ending:true', hits: await page.evaluate(runCensus, { enter: 'game', node: 'true_end_entry', rootSel: '#ending-screen', minArea: MIN_AREA }) });
  if (GK) for (const gk of GK_NODES) {
    report.push({ vp: vp.tag, screen: `gamekit:${gk}`, hits: await page.evaluate(runCensus, { enter: 'game', node: gk, rootSel: '.game-layer', minArea: MIN_AREA }) });
  }
  for (const name of ['writing', 'running', 'painting']) {
    report.push({ vp: vp.tag, screen: `minigame:${name}`, hits: await page.evaluate(runCensus, { minigame: name, minArea: MIN_AREA }) });
    await page.evaluate(() => window.Minigames?.cancelAll?.());
    await page.waitForTimeout(250);
  }
  for (const name of PANELS) {
    report.push({ vp: vp.tag, screen: `overlay:${name}`, hits: await page.evaluate(runCensus, { panel: name, minArea: MIN_AREA }) });
  }
  await ctx.close();
}
await browser.close();

// __ROOT_MISSING__：该状态应起的层没起来（多为必须走真实剧情路径才建层），
// 这属于「没测到」，不能算成重叠，也不能算成通过——单独列成 skipped 让人看见覆盖缺口。
const all = report.flatMap((r) => r.hits.map((h) => ({ vp: r.vp, screen: r.screen, ...h })));
const flat = all.filter((h) => h.text !== '__ROOT_MISSING__');
const skipped = all.filter((h) => h.text === '__ROOT_MISSING__');
console.error(`# 状态 ${report.length}，重叠对 ${flat.length}（阈值 ${MIN_AREA}px²），未覆盖 ${skipped.length}`);
if (skipped.length) {
  const uniq = [...new Set(skipped.map((h) => h.screen))];
  console.error(`# 未覆盖（层未起，需真实剧情路径）：${uniq.map((u) => u.replace('gamekit:', '')).join('、')}`);
}
for (const r of report) {
  if (!r.hits.length) continue;
  console.error(`\n== ${r.vp} / ${r.screen} ==`);
  for (const h of r.hits) {
    console.error(`  ${h.area}px²  「${h.text}」 ← ${h.byTag}${h.byText ? `（「${h.byText}」）` : ''}  pos=${h.byPos}${h.dbg ? ` dbg=${JSON.stringify(h.dbg)}` : ''}`);
  }
}
console.log(JSON.stringify(flat, null, 1));
