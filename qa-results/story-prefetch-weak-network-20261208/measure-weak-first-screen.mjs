// 弱网首屏 A/B：默认 titleReady 剧情预取 vs ?storyprefetch=off。
// 口径：390×844、移动视口、cold context、禁 SW、禁 HTTP 缓存、CDP 网络限速、CPU 不额外降频。
// 运行：node qa-results/story-prefetch-weak-network-20261208/measure-weak-first-screen.mjs
// 可选：RUNS=6 PROFILES=4g,fast3g OUT=.../raw/xxx.json
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/';
const RUNS = Number(process.env.RUNS || 6);
const PROFILES = (process.env.PROFILES || '4g,fast3g').split(',').map((s) => s.trim()).filter(Boolean);
const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = process.env.OUT || path.join(HERE, 'raw', 'weak-first-screen.json');

const NETWORKS = {
  '4g': { label: '4G', downMbps: 4, upKbps: 3000, rttMs: 20, connectionType: 'cellular4g' },
  fast3g: { label: 'Fast 3G', downMbps: 1.6, upKbps: 750, rttMs: 150, connectionType: 'cellular3g' },
};

const INIT = () => {
  window.__weak = { titleReadyAt: null, lcp: [], errors: [] };
  try { performance.setResourceTimingBufferSize(500); } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__weak.lcp.push({ startTime: e.startTime, size: e.size, element: e.element ? e.element.tagName : null, url: e.url || '' });
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) { window.__weak.errors.push('lcp-observer:' + e); }
  const tick = () => {
    if (window.__weak.titleReadyAt == null && window.Engine && window.Engine._titleReady) {
      window.__weak.titleReadyAt = performance.now();
    }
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
const round = (v, n = 1) => v == null ? null : Math.round(v * 10 ** n) / 10 ** n;

const browser = await chromium.launch({ headless: true, executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox'] });
const all = { measuredAt: new Date().toISOString(), base: BASE, runsPerArm: RUNS, profiles: {}, runs: [] };

for (const profileName of PROFILES) {
  const net = NETWORKS[profileName];
  if (!net) throw new Error('未知网络档位: ' + profileName);
  const records = [];
  // 交替 on/off，避免前后半段网络漂移只落在某一臂。
  for (let i = 0; i < RUNS * 2; i++) {
    const arm = i % 2 === 0 ? 'off' : 'on';
    const url = BASE + (arm === 'off' ? '?storyprefetch=off' : '');
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      serviceWorkers: 'block',
    });
    const page = await ctx.newPage();
    await page.addInitScript(INIT);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: net.rttMs,
      downloadThroughput: net.downMbps * 1024 * 1024 / 8,
      uploadThroughput: net.upKbps * 1024 / 8,
      connectionType: net.connectionType,
    });
    const requests = [];
    page.on('request', (r) => { if (r.url().includes('story.bundle.js')) requests.push({ url: r.url(), at: Date.now() }); });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
    const startedAt = Date.now();
    let error = null;
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__weak && window.__weak.titleReadyAt != null, null, { timeout: 60000 });
      // titleReady 后至少观察 3s；load 若更晚则等 load，最多 20s。
      await page.waitForFunction(() => {
        const t = window.__weak.titleReadyAt;
        return performance.now() >= t + 3000;
      }, null, { timeout: 30000 });
      await page.waitForLoadState('load', { timeout: 20000 }).catch(() => {});
      // 再给 story 请求最多 15s 收尾，只影响总字节统计，不回写首屏时间。
      await page.waitForFunction(() => performance.getEntriesByType('resource').some((e) => e.name.includes('story.bundle.js') && e.responseEnd > 0), null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(250);
    } catch (e) {
      error = String(e).slice(0, 500);
    }
    let metrics = null;
    try {
      metrics = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const paint = Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, p.startTime]));
        const res = performance.getEntriesByType('resource').map((e) => ({
          name: e.name, startTime: e.startTime, responseStart: e.responseStart, responseEnd: e.responseEnd,
          transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize,
          initiatorType: e.initiatorType,
        }));
        const lcp = window.__weak.lcp || [];
        const lastLcp = lcp.length ? lcp[lcp.length - 1] : null;
        const marks = window.__gaymePerfMarks ? window.__gaymePerfMarks() : null;
        const story = res.filter((e) => e.name.includes('story.bundle.js'));
        const post = res.filter((e) => e.name.includes('post.bundle.js'));
        const engine = res.filter((e) => e.name.includes('engine.bundle.js'));
        const sum = (arr, key) => arr.reduce((n, e) => n + (Number(e[key]) || 0), 0);
        const loadAt = nav ? nav.loadEventEnd : null;
        const titleAt = window.__weak.titleReadyAt;
        const beforeLoad = loadAt ? res.filter((e) => e.startTime < loadAt) : [];
        const storyBeforeLoad = story.filter((e) => loadAt && e.startTime < loadAt);
        const beforeTitle = titleAt != null ? res.filter((e) => e.startTime < titleAt) : [];
        const storyBeforeTitle = story.filter((e) => titleAt != null && e.startTime < titleAt);
        return {
          now: performance.now(),
          titleReadyAt: window.__weak.titleReadyAt,
          dcl: nav ? nav.domContentLoadedEventEnd : null,
          load: nav ? nav.loadEventEnd : null,
          fcp: paint['first-contentful-paint'] ?? null,
          lcp: lastLcp,
          marks,
          resources: res,
          story, post, engine,
          totals: {
            transferSize: sum(res, 'transferSize'),
            encodedBodySize: sum(res, 'encodedBodySize'),
            decodedBodySize: sum(res, 'decodedBodySize'),
            resourceCount: res.length,
            storyCount: story.length,
            storyTransferSize: sum(story, 'transferSize'),
            storyEncodedBodySize: sum(story, 'encodedBodySize'),
            totalTransferSizeBeforeLoad: sum(beforeLoad, 'transferSize'),
            storyTransferSizeBeforeLoad: sum(storyBeforeLoad, 'transferSize'),
            storyStartedBeforeLoad: storyBeforeLoad.length > 0,
            resourcesStartedBeforeLoad: beforeLoad.length,
            totalTransferSizeBeforeTitle: sum(beforeTitle, 'transferSize'),
            storyTransferSizeBeforeTitle: sum(storyBeforeTitle, 'transferSize'),
            storyStartedBeforeTitle: storyBeforeTitle.length > 0,
            resourcesStartedBeforeTitle: beforeTitle.length,
          },
          state: {
            engineReady: !!(window.Engine && window.Engine.ready),
            storyLoaded: !!window.__SAKURA_STORY__,
            storyUrl: window.__SAKURA_STORY_URL || null,
            build: window.__SAKURA_BUILD_VERSION || null,
            preloadLink: !!document.querySelector('link[data-sakura-story-prefetch]'),
          },
        };
      });
    } catch (e) { error = error || String(e).slice(0, 500); }

    const story = metrics?.story?.[0] || null;
    const rec = {
      profile: profileName, network: net, arm, run: Math.floor(i / 2) + 1,
      wallMs: Date.now() - startedAt, error,
      titleReadyAt: metrics?.titleReadyAt ?? null,
      fcp: metrics?.fcp ?? null,
      lcp: metrics?.lcp ?? null,
      dcl: metrics?.dcl ?? null,
      load: metrics?.load ?? null,
      interactive: metrics?.marks?.interactive ?? null,
      storyMark: metrics?.marks?.['story-prefetch'] ?? null,
      storyRequestCount: requests.length,
      story: story ? {
        name: story.name, startTime: story.startTime, responseStart: story.responseStart, responseEnd: story.responseEnd,
        transferSize: story.transferSize, encodedBodySize: story.encodedBodySize, decodedBodySize: story.decodedBodySize,
        initiatorType: story.initiatorType,
        startAfterTitleReady: story.startTime - (metrics?.titleReadyAt ?? 0),
        startAfterLcp: story.startTime - (metrics?.lcp?.startTime ?? 0),
        startAfterLoad: story.startTime - (metrics?.load ?? 0),
      } : null,
      post: metrics?.post?.[0] ? { startTime: metrics.post[0].startTime, responseStart: metrics.post[0].responseStart, responseEnd: metrics.post[0].responseEnd, transferSize: metrics.post[0].transferSize, initiatorType: metrics.post[0].initiatorType } : null,
      engine: metrics?.engine?.[0] ? { startTime: metrics.engine[0].startTime, responseStart: metrics.engine[0].responseStart, responseEnd: metrics.engine[0].responseEnd, transferSize: metrics.engine[0].transferSize, initiatorType: metrics.engine[0].initiatorType } : null,
      totals: metrics?.totals ?? null,
      titleReadyBeforeLoad: metrics?.titleReadyAt != null && metrics?.load != null ? metrics.titleReadyAt < metrics.load : null,
      storyStartedBeforeLoad: metrics?.totals?.storyStartedBeforeLoad ?? null,
      state: metrics?.state ?? null,
      pageErrors, consoleErrors,
    };
    records.push(rec);
    all.runs.push(rec);
    console.log('RUN ' + JSON.stringify({ profile: rec.profile, arm: rec.arm, run: rec.run, titleReadyAt: round(rec.titleReadyAt), lcp: round(rec.lcp?.startTime), load: round(rec.load), storyStart: round(rec.story?.startTime), storyBytes: rec.story?.transferSize, storyReq: rec.storyRequestCount, err: rec.error }));
    await ctx.close();
  }

  const byArm = {};
  for (const arm of ['off', 'on']) {
    const a = records.filter((r) => r.arm === arm && !r.error);
    byArm[arm] = {
      n: a.length,
      titleReadyMs: a.map((r) => r.titleReadyAt),
      lcpMs: a.map((r) => r.lcp?.startTime),
      loadMs: a.map((r) => r.load),
      interactiveMs: a.map((r) => r.interactive),
      totalTransferBytes: a.map((r) => r.totals?.transferSize),
      totalTransferBytesBeforeLoad: a.map((r) => r.totals?.totalTransferSizeBeforeLoad),
      totalTransferBytesBeforeTitle: a.map((r) => r.totals?.totalTransferSizeBeforeTitle),
      storyTransferBytes: a.map((r) => r.totals?.storyTransferSize),
      storyTransferBytesBeforeLoad: a.map((r) => r.totals?.storyTransferSizeBeforeLoad),
      storyTransferBytesBeforeTitle: a.map((r) => r.totals?.storyTransferSizeBeforeTitle),
      storyRequestCount: a.map((r) => r.storyRequestCount),
      storyStartAfterTitleReadyMs: a.map((r) => r.story?.startAfterTitleReady),
      storyStartAfterLcpMs: a.map((r) => r.story?.startAfterLcp),
      storyStartAfterLoadMs: a.map((r) => r.story?.startAfterLoad),
      medians: {
        titleReady: round(median(a.map((r) => r.titleReadyAt))),
        lcp: round(median(a.map((r) => r.lcp?.startTime))),
        load: round(median(a.map((r) => r.load))),
        interactive: round(median(a.map((r) => r.interactive))),
        totalTransfer: Math.round(median(a.map((r) => r.totals?.transferSize)) || 0),
        totalTransferBeforeLoad: Math.round(median(a.map((r) => r.totals?.totalTransferSizeBeforeLoad)) || 0),
        totalTransferBeforeTitle: Math.round(median(a.map((r) => r.totals?.totalTransferSizeBeforeTitle)) || 0),
        storyTransfer: Math.round(median(a.map((r) => r.totals?.storyTransferSize)) || 0),
        storyTransferBeforeLoad: Math.round(median(a.map((r) => r.totals?.storyTransferSizeBeforeLoad)) || 0),
        storyTransferBeforeTitle: Math.round(median(a.map((r) => r.totals?.storyTransferSizeBeforeTitle)) || 0),
        storyStartAfterTitleReady: round(median(a.map((r) => r.story?.startAfterTitleReady))),
        storyStartAfterLcp: round(median(a.map((r) => r.story?.startAfterLcp))),
        storyStartAfterLoad: round(median(a.map((r) => r.story?.startAfterLoad))),
      },
      storyBeforeLcp: a.filter((r) => r.story && r.lcp && r.story.startTime < r.lcp.startTime).length,
      lcpAfterStoryStart: a.filter((r) => r.story && r.lcp && r.lcp.startTime > r.story.startTime).length,
      storyStartedBeforeLoad: a.filter((r) => r.storyStartedBeforeLoad).length,
      storyStartedBeforeTitle: a.filter((r) => r.totals?.storyStartedBeforeTitle).length,
      titleReadyBeforeLoad: a.filter((r) => r.titleReadyBeforeLoad).length,
    };
  }
  const d = (key) => byArm.on.medians[key] != null && byArm.off.medians[key] != null ? round(byArm.on.medians[key] - byArm.off.medians[key]) : null;
  all.profiles[profileName] = {
    network: net,
    medians: {
      off: byArm.off.medians, on: byArm.on.medians,
      delta: { titleReady: d('titleReady'), lcp: d('lcp'), load: d('load'), interactive: d('interactive'), totalTransfer: d('totalTransfer'), totalTransferBeforeLoad: d('totalTransferBeforeLoad'), totalTransferBeforeTitle: d('totalTransferBeforeTitle'), storyTransfer: d('storyTransfer'), storyTransferBeforeLoad: d('storyTransferBeforeLoad'), storyTransferBeforeTitle: d('storyTransferBeforeTitle') },
    },
    arms: byArm,
  };
}

fs.writeFileSync(OUT, JSON.stringify(all, null, 2) + '\n');
console.log('SUMMARY ' + JSON.stringify({ profiles: Object.fromEntries(Object.entries(all.profiles).map(([k, v]) => [k, v.medians])), out: OUT }, null, 2));
await browser.close();
