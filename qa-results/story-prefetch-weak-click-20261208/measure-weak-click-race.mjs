#!/usr/bin/env node
// v3.5.69 弱网点击竞争测量：
// - 两档网络：4G / Fast 3G；两臂：默认 titleReady 剧情预取 / ?storyprefetch=off。
// - 两种点击时机：titleReady+200ms（早点击，Engine 尚未 ready）、interactive+800ms（晚点击）。
// - 默认压制 load+900ms 的 ensureGame 自动预热，确保 post/engine 由点击触发；
//   否则 off 臂的 engine 自动预热会先加载 engine，无法隔离“点击与 Engine.ready 竞争”。
// - 每次新 context、禁 SW、禁 HTTP 缓存、冷启动，记录点击前后 story/post/engine 时序。
// 运行：node qa-results/story-prefetch-weak-click-20261208/measure-weak-click-race.mjs
// 可选：RUNS=6 PROFILES=4g,fast3g OUT=.../raw/weak-click-race.json SUPPRESS_WARM=0
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 6);
const PROFILES = (process.env.PROFILES || '4g,fast3g').split(',').map((s) => s.trim()).filter(Boolean);
const SUPPRESS_WARM = process.env.SUPPRESS_WARM !== '0';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = process.env.OUT || path.join(HERE, 'raw', 'weak-click-race.json');

const NETWORKS = {
  '4g': { label: '4G', downMbps: 4, upKbps: 3000, rttMs: 20, connectionType: 'cellular4g' },
  fast3g: { label: 'Fast 3G', downMbps: 1.6, upKbps: 750, rttMs: 150, connectionType: 'cellular3g' },
};

// 页面内探针：按 rAF 采样 titleReady / interactive / Engine.ready / story-start；
// 用捕获阶段监听记录真实 click 发生时的 performance.now()。
const INIT = (opts) => {
  const state = {
    titleReadyAt: null, interactiveAt: null, clickAt: null, clickTarget: null,
    engineReadyAt: null, postReadyAt: null, storyStartedAt: null,
    warmSuppressed: 0, clickCount: 0, lcp: [], errors: [],
    clickMode: opts && opts.clickMode || null, clickScheduled: false,
    clickScheduledFor: null, beforeClick: null,
  };
  window.__race = state;
  try { performance.setResourceTimingBufferSize(1000); } catch (e) { /* 忽略 */ }
  if (opts && opts.suppressWarm) {
    const orig = window.setTimeout;
    window.setTimeout = function (fn, delay, ...args) {
      try {
        if (delay === 900 && typeof fn === 'function' && /ensureGame/.test(String(fn))) {
          state.warmSuppressed += 1;
          return 0;
        }
      } catch (e) { /* 忽略 */ }
      return orig.call(this, fn, delay, ...args);
    };
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        state.lcp.push({ startTime: e.startTime, size: e.size, element: e.element ? e.element.tagName : null });
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) { state.errors.push('lcp-observer:' + e); }

  window.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest && e.target.closest('#title-screen button[data-action="new"]');
    if (!btn) return;
    state.clickCount += 1;
    if (state.clickAt == null) {
      state.clickAt = performance.now();
      state.clickTarget = { action: btn.dataset.action || '', text: (btn.textContent || '').trim().slice(0, 40) };
    }
  }, true);

  const snap = () => {
    const rs = performance.getEntriesByType('resource').map((e) => ({
      name: e.name, startTime: e.startTime, responseStart: e.responseStart, responseEnd: e.responseEnd,
      transferSize: e.transferSize, initiatorType: e.initiatorType,
    }));
    const find = (needle) => rs.find((e) => e.name.includes(needle)) || null;
    return {
      now: performance.now(),
      titleReadyAt: state.titleReadyAt,
      interactiveAt: state.interactiveAt,
      clickAt: state.clickAt,
      engineReady: !!(window.Engine && window.Engine.ready),
      postReady: !!window.__SAKURA_POST_READY__,
      storyStarted: window.__gaymeStoryStarted === true,
      preloadLink: !!document.querySelector('link[data-sakura-story-prefetch]'),
      preloadHref: document.querySelector('link[data-sakura-story-prefetch]')?.href || null,
      storyEntry: find('/js/story.bundle.js'),
      postEntry: find('/js/post.bundle.js'),
      engineEntry: find('/js/engine.bundle.js'),
      build: window.__SAKURA_BUILD_VERSION || null,
      css: document.querySelector('link[data-async-css]')?.media || '',
      warmSuppressed: state.warmSuppressed,
    };
  };

  const scheduleClick = (target) => {
    if (state.clickScheduled) return;
    state.clickScheduled = true;
    state.clickScheduledFor = target;
    const fire = () => {
      const now = performance.now();
      if (now < target) { setTimeout(fire, Math.max(0, Math.min(50, target - now))); return; }
      const btn = document.querySelector('#title-screen button[data-action="new"]');
      if (!btn || btn.disabled || btn.classList.contains('hidden')) { setTimeout(fire, 20); return; }
      state.beforeClick = snap();
      btn.click();
    };
    setTimeout(fire, Math.max(0, target - performance.now()));
  };

  const tick = () => {
    const now = performance.now();
    if (state.titleReadyAt == null && window.Engine && window.Engine._titleReady) {
      state.titleReadyAt = now;
      if (state.clickMode === 'title200') scheduleClick(now + 200);
    }
    if (state.titleReadyAt != null && !state.clickScheduled && state.clickMode === 'interactive800') {
      const mark = performance.getEntriesByName('gayme:interactive')[0]?.startTime ?? state.interactiveAt;
      if (mark != null) scheduleClick(mark + 800);
      else if (now - state.titleReadyAt > 700) scheduleClick(state.titleReadyAt + 800);
    }
    if (state.interactiveAt == null) {
      const mark = performance.getEntriesByName('gayme:interactive')[0];
      if (mark) state.interactiveAt = mark.startTime;
      else {
        const title = document.getElementById('title-screen');
        const start = document.querySelector('#title-screen button[data-action="new"]');
        if (title && getComputedStyle(title).display !== 'none' && start && start.getBoundingClientRect().width > 0) {
          state.interactiveAt = now;
        }
      }
    }
    if (state.engineReadyAt == null && window.Engine && window.Engine.ready) state.engineReadyAt = now;
    if (state.postReadyAt == null && window.__SAKURA_POST_READY__) state.postReadyAt = now;
    if (state.storyStartedAt == null && window.__gaymeStoryStarted === true) state.storyStartedAt = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const median = (values) => {
  const a = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
const q = (values, p) => {
  const a = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const i = Math.min(a.length - 1, Math.max(0, Math.floor((a.length - 1) * p)));
  return a[i];
};
const round = (v, n = 1) => v == null ? null : Math.round(v * 10 ** n) / 10 ** n;
const r1 = (values) => values.map((v) => round(v));
const avg = (values) => {
  const a = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
};

// 固定 seed 的独立重采样，只用于看中位差是否跨 0；样本小时区间会很宽。
const mulberry32 = (seed) => () => {
  let t = seed += 0x6D2B79F5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const bootstrapMedianDiff = (a, b, seed = 20261208, n = 10000) => {
  const aa = a.filter((v) => Number.isFinite(v));
  const bb = b.filter((v) => Number.isFinite(v));
  if (!aa.length || !bb.length) return null;
  const rand = mulberry32(seed);
  const diffs = [];
  for (let i = 0; i < n; i++) {
    const ra = Array.from({ length: aa.length }, () => aa[Math.floor(rand() * aa.length)]);
    const rb = Array.from({ length: bb.length }, () => bb[Math.floor(rand() * bb.length)]);
    diffs.push(median(rb) - median(ra));
  }
  diffs.sort((x, y) => x - y);
  return [round(q(diffs, 0.025)), round(q(diffs, 0.975))];
};

const browser = await chromium.launch({ headless: true, executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox'] });
const all = {
  measuredAt: new Date().toISOString(),
  base: BASE,
  runsPerCell: RUNS,
  suppressWarm: SUPPRESS_WARM,
  method: '390x844 DPR2; fresh context; CDP cache disabled; SW blocked; CPU unthrottled; on/off alternate; click at titleReady+200ms or interactive+800ms',
  profiles: {},
  runs: [],
};

const cells = [
  { arm: 'off', mode: 'title200' },
  { arm: 'on', mode: 'title200' },
  { arm: 'off', mode: 'interactive800' },
  { arm: 'on', mode: 'interactive800' },
];
const cellKey = (c) => `${c.arm}-${c.mode}`;

async function runOne(net, profileName, cell, attempt) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  await page.addInitScript(INIT, { suppressWarm: SUPPRESS_WARM, clickMode: cell.mode });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: net.rttMs,
    downloadThroughput: net.downMbps * 1024 * 1024 / 8,
    uploadThroughput: net.upKbps * 1024 / 8,
    connectionType: net.connectionType,
  });

  const storyRequests = [];
  page.on('request', (r) => {
    if (/\/js\/story\.bundle\.js/.test(new URL(r.url()).pathname)) storyRequests.push({ url: r.url(), wall: Date.now() });
  });
  const pageErrors = [];
  const consoleErrors = [];
  const requestFailures = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
  page.on('requestfailed', (r) => requestFailures.push({ url: r.url(), error: r.failure()?.errorText || '' }));

  let error = null;
  let before = null;
  let after = null;
  const startedAt = Date.now();
  try {
    const url = BASE + (cell.arm === 'off' ? '?storyprefetch=off' : '');
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__race && window.__race.titleReadyAt != null, null, { timeout: 60000 });
    await page.locator('#title-screen button[data-action="new"]').waitFor({ state: 'visible', timeout: 10000 });

    await page.waitForFunction(() => window.__race.clickAt != null, null, { timeout: 5000 });
    await page.waitForFunction(() => window.__gaymeStoryStarted === true, null, { timeout: 50000 });
    await page.waitForTimeout(700);

    after = await page.evaluate(() => {
      const rs = performance.getEntriesByType('resource').map((e) => ({
        name: e.name, startTime: e.startTime, responseStart: e.responseStart, responseEnd: e.responseEnd,
        transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize,
        initiatorType: e.initiatorType,
      }));
      const find = (needle) => rs.filter((e) => e.name.includes(needle));
      const marks = window.__gaymePerfMarks ? window.__gaymePerfMarks() : {};
      return {
        race: window.__race,
        marks,
        story: find('/js/story.bundle.js'),
        post: find('/js/post.bundle.js'),
        engine: find('/js/engine.bundle.js'),
        state: {
          engineReady: !!(window.Engine && window.Engine.ready),
          storyLoaded: !!window.__SAKURA_STORY__,
          build: window.__SAKURA_BUILD_VERSION || null,
          preloadLink: !!document.querySelector('link[data-sakura-story-prefetch]'),
        },
      };
    });
  } catch (e) {
    error = String(e).slice(0, 600);
  }

  let rec = null;
  if (after && after.race && after.race.beforeClick) {
    before = after.race.beforeClick;
    const race = after.race || {};
    const story = after.story?.[0] || null;
    const post = after.post?.[0] || null;
    const engine = after.engine?.[0] || null;
    const clickAt = race.clickAt ?? before.clickAt ?? null;
    const storyStart = after.marks?.['story-start'] ?? race.storyStartedAt ?? null;
    const engineReadyAt = race.engineReadyAt ?? null;
    const storyReqBeforeClick = story && clickAt != null && story.startTime < clickAt ? 1 : 0;
    rec = {
      profile: profileName, network: net, arm: cell.arm, mode: cell.mode, attempt,
      valid: clickAt != null && storyStart != null && !error,
      wallMs: Date.now() - startedAt,
      error,
      before,
      race: {
        titleReadyAt: race.titleReadyAt ?? before.titleReadyAt ?? null,
        interactiveAt: race.interactiveAt ?? before.interactiveAt ?? null,
        clickAt,
        engineReadyAt,
        postReadyAt: race.postReadyAt ?? null,
        storyStartedAt: race.storyStartedAt ?? null,
        warmSuppressed: race.warmSuppressed ?? before.warmSuppressed ?? 0,
        clickCount: race.clickCount ?? null,
        clickTarget: race.clickTarget ?? null,
      },
      story,
      post,
      engine,
      marks: after.marks || {},
      state: after.state || null,
      storyRequests: storyRequests.length,
      storyReqBeforeClick,
      timings: {
        clickFromTitle: clickAt != null && (race.titleReadyAt ?? before.titleReadyAt) != null ? +(clickAt - (race.titleReadyAt ?? before.titleReadyAt)).toFixed(1) : null,
        clickFromInteractive: clickAt != null && (race.interactiveAt ?? before.interactiveAt) != null ? +(clickAt - (race.interactiveAt ?? before.interactiveAt)).toFixed(1) : null,
        clickToEngineReady: clickAt != null && engineReadyAt != null ? +(engineReadyAt - clickAt).toFixed(1) : null,
        clickToStory: clickAt != null && storyStart != null ? +(storyStart - clickAt).toFixed(1) : null,
        clickToStoryRequest: clickAt != null && story ? +(story.startTime - clickAt).toFixed(1) : null,
        storyRequestToStory: storyStart != null && story ? +(storyStart - story.startTime).toFixed(1) : null,
        engineReadyToStory: engineReadyAt != null && storyStart != null ? +(storyStart - engineReadyAt).toFixed(1) : null,
        clickToPostRequest: clickAt != null && post ? +(post.startTime - clickAt).toFixed(1) : null,
        clickToEngineRequest: clickAt != null && engine ? +(engine.startTime - clickAt).toFixed(1) : null,
        storyStartAbsolute: storyStart,
      },
      atClick: {
        engineReady: !!before.engineReady,
        postReady: !!before.postReady,
        storyStarted: !!before.storyStarted,
        preloadLink: !!before.preloadLink,
        storyStartBeforeClick: !!(story && clickAt != null && story.startTime < clickAt),
        storyDoneBeforeClick: !!(story && clickAt != null && story.responseEnd <= clickAt),
        storyInFlightAtClick: !!(story && clickAt != null && story.startTime < clickAt && story.responseEnd > clickAt),
        postStartBeforeClick: !!(post && clickAt != null && post.startTime < clickAt),
        engineStartBeforeClick: !!(engine && clickAt != null && engine.startTime < clickAt),
      },
      errors: { page: pageErrors, console: consoleErrors, requestFailed: requestFailures },
    };
    all.runs.push(rec);
    console.log('RUN ' + JSON.stringify({
      profile: profileName, arm: cell.arm, mode: cell.mode, attempt,
      title: round(rec.timings.clickFromTitle), interactive: round(rec.timings.clickFromInteractive),
      engineBefore: rec.atClick.engineReady, clickToEngine: round(rec.timings.clickToEngineReady),
      clickToStory: round(rec.timings.clickToStory), storyReqBefore: rec.storyReqBeforeClick,
      storyInFlight: rec.atClick.storyInFlightAtClick, storyDone: rec.atClick.storyDoneBeforeClick,
      storyStarts: rec.storyRequests, err: rec.error,
    }));
  } else {
    rec = {
      profile: profileName, arm: cell.arm, mode: cell.mode, attempt, valid: false, wallMs: Date.now() - startedAt,
      error, before, after,
      errors: { page: pageErrors, console: consoleErrors, requestFailed: requestFailures },
    };
    all.runs.push(rec);
    console.log('FAIL ' + JSON.stringify({ profile: profileName, arm: cell.arm, mode: cell.mode, attempt, err: error }));
  }
  await ctx.close();
  return rec;
}

for (let pi = 0; pi < PROFILES.length; pi++) {
  const profileName = PROFILES[pi];
  const net = NETWORKS[profileName];
  if (!net) throw new Error('未知网络档位: ' + profileName);
  const cellsByKey = Object.fromEntries(cells.map((c) => [cellKey(c), { ...c, rows: [] }]));
  for (let round = 0; round < RUNS; round++) {
    // 每轮旋转顺序，避免固定先后只落在某一臂/某一时机。
    const rotated = cells.map((_, i) => cells[(i + round + pi) % cells.length]);
    for (const cell of rotated) {
      const bucket = cellsByKey[cellKey(cell)];
      if (bucket.rows.length >= RUNS) continue;
      let rec = await runOne(net, profileName, cell, bucket.rows.length + 1);
      if (!rec.valid && bucket.rows.length < RUNS) {
        rec = await runOne(net, profileName, cell, bucket.rows.length + 1);
      }
      if (rec.valid) bucket.rows.push(rec);
    }
  }

  const summarize = (rows) => {
    const valid = rows.filter((r) => r.valid);
    const pick = (fn) => valid.map(fn).filter((v) => typeof v === 'number' && Number.isFinite(v));
    const clickToStory = pick((r) => r.timings.clickToStory);
    const clickToEngine = pick((r) => r.timings.clickToEngineReady);
    return {
      n: valid.length,
      titleReadyMs: r1(pick((r) => r.race.titleReadyAt)),
      interactiveMs: r1(pick((r) => r.race.interactiveAt)),
      clickFromTitleMs: r1(pick((r) => r.timings.clickFromTitle)),
      clickFromInteractiveMs: r1(pick((r) => r.timings.clickFromInteractive)),
      clickToStoryMs: r1(clickToStory),
      clickToEngineMs: r1(clickToEngine),
      clickToStoryRequestMs: r1(pick((r) => r.timings.clickToStoryRequest)),
      storyRequestToStoryMs: r1(pick((r) => r.timings.storyRequestToStory)),
      engineReadyToStoryMs: r1(pick((r) => r.timings.engineReadyToStory)),
      storyStartAbsoluteMs: r1(pick((r) => r.timings.storyStartAbsolute)),
      medians: {
        titleReady: round(median(pick((r) => r.race.titleReadyAt))),
        interactive: round(median(pick((r) => r.race.interactiveAt))),
        clickFromTitle: round(median(pick((r) => r.timings.clickFromTitle))),
        clickFromInteractive: round(median(pick((r) => r.timings.clickFromInteractive))),
        clickToStory: round(median(clickToStory)),
        clickToEngine: round(median(clickToEngine)),
        clickToStoryRequest: round(median(pick((r) => r.timings.clickToStoryRequest))),
        storyRequestToStory: round(median(pick((r) => r.timings.storyRequestToStory))),
        engineReadyToStory: round(median(pick((r) => r.timings.engineReadyToStory))),
        storyStartAbsolute: round(median(pick((r) => r.timings.storyStartAbsolute))),
      },
      counts: {
        engineReadyBeforeClick: valid.filter((r) => r.atClick.engineReady).length,
        postReadyBeforeClick: valid.filter((r) => r.atClick.postReady).length,
        storyStartedBeforeClick: valid.filter((r) => r.atClick.storyStarted).length,
        preloadLinkBeforeClick: valid.filter((r) => r.atClick.preloadLink).length,
        storyReqBeforeClick: valid.reduce((n, r) => n + (r.storyReqBeforeClick > 0 ? 1 : 0), 0),
        storyStartBeforeClick: valid.filter((r) => r.atClick.storyStartBeforeClick).length,
        storyInFlightAtClick: valid.filter((r) => r.atClick.storyInFlightAtClick).length,
        storyDoneBeforeClick: valid.filter((r) => r.atClick.storyDoneBeforeClick).length,
        postStartBeforeClick: valid.filter((r) => r.atClick.postStartBeforeClick).length,
        engineStartBeforeClick: valid.filter((r) => r.atClick.engineStartBeforeClick).length,
        singleStoryRequest: valid.filter((r) => r.storyRequests === 1).length,
      },
      initiatorTypes: valid.map((r) => r.story?.initiatorType || null),
      transferBytes: valid.map((r) => r.story?.transferSize ?? null),
      errors: valid.flatMap((r) => [...r.errors.page, ...r.errors.console]),
    };
  };

  const byKey = {};
  for (const c of cells) {
    const s = summarize(cellsByKey[cellKey(c)].rows);
    byKey[cellKey(c)] = s;
  }
  const comparisons = {};
  for (const mode of ['title200', 'interactive800']) {
    const off = byKey[`off-${mode}`];
    const on = byKey[`on-${mode}`];
    const delta = off.medians.clickToStory != null && on.medians.clickToStory != null
      ? round(on.medians.clickToStory - off.medians.clickToStory) : null;
    const ci = bootstrapMedianDiff(off.clickToStoryMs, on.clickToStoryMs, 20261208 + (mode === 'interactive800' ? 1 : 0));
    comparisons[mode] = { onMinusOffClickToStory: delta, bootstrap95: ci };
  }
  all.profiles[profileName] = { network: net, cells: byKey, comparisons };
}

fs.writeFileSync(OUT, JSON.stringify(all, null, 2) + '\n');
const compact = Object.fromEntries(Object.entries(all.profiles).map(([p, v]) => [p, {
  comparisons: v.comparisons,
  cells: Object.fromEntries(Object.entries(v.cells).map(([k, c]) => [k, c.medians])),
}]));
console.log('SUMMARY ' + JSON.stringify({ out: OUT, suppressWarm: SUPPRESS_WARM, profiles: compact }, null, 2));
await browser.close();
