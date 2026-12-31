/* 缺陷回归 e2e（v3.4.40）：把深度审查确认过的问题固化为浏览器契约。
   用法：npm run test:defects
   串行执行，避免多个 test 并发共享同一浏览器导致上下文竞争。
   覆盖：线索挂载 / 线索收起触点 / 矮屏选项不裁 / 自动播放停留 / 合成词 XSS / 收件箱注入 / 导出会话 / 导入切换 /
        非法备份拒绝 / 音量滑杆 / 温度跳过 / 多标签 / 离线 / 收件箱校验。 */
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41791;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(path)));
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));
const URL = `http://127.0.0.1:${PORT}`;

const { chromium } = await import("playwright");
// 本机 Playwright 包与预装浏览器 revision 不一致时允许显式指定；CI 不传走默认。
const LOCAL_CHROMIUM = findChromiumPath();
let browser = null;

test.after(async () => {
  try { await browser?.close(); } catch { /* 已关闭则忽略 */ }
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
});

test.before(async () => {
  browser = await chromium.launch({ ...chromiumLaunchOptions(), args: [
    "--no-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ] });
});

/* v3.5.453：给每个页面的 page.evaluate 套一层超时，防「静默挂死」。
   背景：v3.5.452 那一轮全量 defects（约 47 分钟）在云电脑上被连续回收两次，而且**两轮卡点不同**
   （一次在第 30 项「正文滚动提示同步」之后、一次在第 90 项「选项与名牌字号」之后）——
   说明不是某个用例固定挂死，而是随机有某个 `page.evaluate(new Promise(...))` 里的 Promise 在某些
   时序下永远不 resolve（历史上最多的一项要 114s，所以超时给 150s 才不误伤）。
   挂住时整个串行 test 无声无息地等下去，日志停在「最后跑完的那项」，等于永远不知道下一项是什么。
   这里统一包一层：任何 evaluate 超过 150s 直接抛错，test runner 会打印出错位置（用例行号），
   从「等 40 分钟无信息」变成「3 分钟拿到卡点」。 */
const EVAL_TIMEOUT_MS = Number(process.env.GAYME_EVAL_TIMEOUT_MS || 150000);
function guardPage(page) {
  page.setDefaultTimeout(90000);
  const orig = page.evaluate.bind(page);
  page.evaluate = (...args) => {
    let timer = null;
    return Promise.race([
      orig(...args),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`[defects] page.evaluate 超过 ${EVAL_TIMEOUT_MS}ms 未返回（用例静默挂死）`)), EVAL_TIMEOUT_MS);
      }),
    ]).finally(() => { if (timer) clearTimeout(timer); });
  };
  return page;
}

async function openPage({ blockSW = true, initScript = null, ...extra } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    ...(blockSW ? { serviceWorkers: "block" } : {}),
    ...extra,
  });
  const page = await ctx.newPage();
  if (initScript) await page.addInitScript(initScript);
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof SCRIPT !== 'undefined' && typeof Saves !== 'undefined' && !!window.__game && window.__game.isStoryReady());
  await page.waitForTimeout(250);
  return { ctx, page: guardPage(page) };
}

test("缺陷回归（串行）", async () => {
  const results = [];
  const failures = [];
  const skipped = [];
  /* v3.5.425：这个门是串行单 test、161 项跑满 42 分钟，中途卡住时 TAP 一个字节都不吐 ——
     只能干等，等完了才知道哪项红。改成一跑完就打印一行 `[defects] N 名称 (耗时 ms)`：
     卡住时最后一行就是「刚跑完的那项」，下一项即卡点，定位成本从「等 40 分钟」降到「看最后一行」。 */
  const T0 = Date.now();
  let lastAt = T0;
  const record = (name, ok, detail) => {
    results.push({ name, ok, detail });
    if (!ok) failures.push({ name, detail });
    const now = Date.now();
    const idx = results.length;
    const mark = ok ? "ok  " : "FAIL";
    console.log(`[defects] ${String(idx).padStart(3, " ")} ${mark} ${name} (${now - lastAt}ms / 累计 ${Math.round((now - T0) / 1000)}s)`);
    if (!ok) console.log(`[defects]       ↳ ${JSON.stringify(detail).slice(0, 300)}`);
    lastAt = now;
  };
  // v3.4.40：跳过单列计数——跳过≠通过，避免「绿但被跳过」的断言静默失效（复核遗留项 1）
  const recordSkip = (name, detail) => {
    results.push({ name, ok: true, skipped: true, detail });
    skipped.push(name);
    console.log(`[defects] ${String(results.length).padStart(3, " ")} skip ${name}`);
  };

  // 1 线索挂载
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`(() => {
      window.__game.newGame(); const __tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (__tb) __tb.click();
      window.__game.gotoNode('prologue_8');
      return { data: (SCRIPT['prologue_8'].clues || []).length, dom: document.getElementById('clue-layer').children.length };
    })()`);
    record("线索热点挂载", r.dom === r.data && r.data > 0, r);
    await ctx.close();
  }

  // 1b 线索气泡「✕ 收起」触点（v3.5.206：原来只有 22px 高，手机上难点）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      const a = document.createElement('i');
      a.style.cssText = 'position:fixed;right:12px;top:24px;width:20px;height:20px';
      document.body.appendChild(a);
      // 等开场渲染、教程层关掉、打字机停稳再弹气泡，否则节点渲染会清 clue 层 / 教程层会盖住触点
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 900);
      setTimeout(() => window.__game.showClueTip({ title: '线索', text: '用来量收起按钮的触点。' }, a), 1200);
      setTimeout(() => {
        const el = document.querySelector('.clue-tip .clue-close');
        if (!el) return resolve({ ok: false, why: 'no-close' });
        const b = el.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        const tip = document.querySelector('.clue-tip').getBoundingClientRect();
        resolve({
          ok: b.height >= 40 && (hit === el || el.contains(hit)) &&
              tip.left >= 0 && tip.right <= innerWidth && tip.top >= 0 && tip.bottom <= innerHeight,
          h: Math.round(b.height), hit: hit === el || el.contains(hit),
          top: document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2).slice(0, 3).map(x => x.tagName + '#' + (x.id || '') + '.' + ((x.className || '').toString().split(' ')[0])),
          tip: [Math.round(tip.left), Math.round(tip.right), Math.round(tip.top), Math.round(tip.bottom)],
          vw: innerWidth, vh: innerHeight,
        });
      }, 1900);
    })`);
    record(`线索收起触点 ${vp.width}`, r.ok === true, r);
    await ctx.close();
  }

  // 1c 矮屏选项不裁（v3.5.207：844×390 的 day2_choice 第 4 项「天台透气」原 bottom=425 被切）
  // v3.5.448：补 130% 字号档 —— v3.5.207 的收紧只按 100% 算过，130% 下按钮 66px 高、
  // 4 项内容 415px > 视口 390，第 4 项下半 15px 又落到屏外（而且当时 #choices 没有任何滚动提示）。
  for (const vp of [{ width: 844, height: 390 }, { width: 320, height: 480 }]) {
    for (const fs of [1, 1.3]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    if (fs > 1) {
      await page.evaluate((v) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: v })), fs);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => typeof SCRIPT !== 'undefined' && typeof Saves !== 'undefined' && !!window.__game && window.__game.isStoryReady());
      await page.waitForTimeout(250);
    }
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      setTimeout(() => {
        window.__game.gotoNode('day2_choice');
        setTimeout(() => {
          const box = document.getElementById('choices');
          const btns = [...box.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0);
          const bad = btns.map((b) => {
            const q = b.getBoundingClientRect();
            const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
            return {
              t: (b.innerText || '').trim().slice(0, 8),
              top: Math.round(q.top), bottom: Math.round(q.bottom), h: Math.round(q.height),
              inside: q.top >= 0 && q.bottom <= innerHeight + 1 && q.left >= 0 && q.right <= innerWidth + 1,
              hit: hit === b || b.contains(hit),
            };
          });
          resolve({ ok: bad.length >= 4 && bad.every((x) => x.inside && x.hit && x.h >= 40), n: bad.length, bad, vh: innerHeight });
        }, 700);
      }, 900);
    })`);
    record(`矮屏选项不裁 ${vp.width}x${vp.height}@${fs}`, r.ok === true, r);
    await ctx.close();
    }
  }

  /* v3.5.448：多周目 day2_choice 最多 7 项（5 基础 + 2 loopChoice），844×390@130% 必然溢出。
     这类节点靠 #choices 自己滚，但溢出时没有任何「还能往下」的提示、玩家看到半截按钮。
     断言：①溢出时必须挂 fade-end（底部渐隐）；②滚到底只剩 fade-start（顶部渐隐）且
     最后一项能点中；③一屏放得下（390×844@130%）时一律不挂类、mask 为 none（不做假承诺）。 */
  for (const c of [
    { vp: { width: 844, height: 390 }, fs: 1.3, expectScroll: true },
    { vp: { width: 390, height: 844 }, fs: 1.3, expectScroll: false },
  ]) {
    const { ctx, page } = await openPage({ viewport: c.vp, hasTouch: true, isMobile: true });
    await page.evaluate((v) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: v })), c.fs);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof SCRIPT !== 'undefined' && typeof Saves !== 'undefined' && !!window.__game && window.__game.isStoryReady());
    await page.waitForTimeout(250);
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      window.__game.state.playCount = 1;
      window.__game.state.loopCount = 5;
      try { window.Saves.saveMemory('序章·诗雨', 'x', '序章'); window.Saves.saveMemory('诗雨·走廊', 'y', '走廊'); } catch (e) {}
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      setTimeout(() => {
        window.__game.gotoNode('day2_choice');
        setTimeout(() => {
          const box = document.getElementById('choices');
          const mask = () => (getComputedStyle(box).maskImage || 'none');
          const top = { n: box.querySelectorAll('button').length, over: box.scrollHeight - box.clientHeight,
                        cls: box.className, mask: mask() };
          box.scrollTop = box.scrollHeight;
          setTimeout(() => {
            const last = [...box.querySelectorAll('button')].pop();
            const q = last.getBoundingClientRect();
            const hit = document.elementFromPoint(q.left + q.width / 2, Math.min(q.top + q.height / 2, innerHeight - 1));
            resolve({ top, bottom: { cls: box.className, mask: mask(), lastBottom: Math.round(q.bottom) },
                      lastHit: hit === last || last.contains(hit), vh: innerHeight });
          }, 220);
        }, 900);
      }, 900);
    })`);
    const ok = c.expectScroll
      ? r.top.over > 4 && /fade-end/.test(r.top.cls) && !/fade-start/.test(r.top.cls)
        && /fade-start/.test(r.bottom.cls) && r.lastHit === true && r.bottom.lastBottom <= r.vh + 1
      : r.top.over <= 4 && r.top.cls.trim() === '' && r.top.mask === 'none';
    record(`多周目选项层滚动提示 ${c.vp.width}x${c.vp.height}@${c.fs}`, ok, r);
    await ctx.close();
  }

  /* v3.5.449：后日谈三层（回信分拣 / 纸条墙 / 校刊校对）是同构卡（prompt / hint / progress /
     columns / info / actions），v3.5.402 把滚动交给 columns、确认按钮常驻卡底。columns 是唯一的
     flex:1 收缩项 —— 字号放大后 header 与按钮变高，收缩全压在它身上：320×480@130% 校对层
     columns 只剩 49px（内容 1432px、单张稿卡 146px），一张卡都看不全。本用例锁三件事：
     ① 滚动区高度至少放得下一张稿卡（130% 档 ≥140px，修复前只有 49px）；② 确能滚且滚到底
     出现顶部渐隐（fade-start）；③ 确认按钮始终在视口内、能点中（不被滚动区盖住）。
     注：「最后一张卡是否完整在区内」依赖取卡口径（844×390 两列时最后一个元素在右列上方），
     该判据放在 tools 探针里人工看，不进 e2e，避免假红。 */
  for (const c of [
    { vp: { width: 320, height: 480 }, fs: 1.3, minCols: 140 },
    { vp: { width: 320, height: 480 }, fs: 1, minCols: 118 },
    { vp: { width: 844, height: 390 }, fs: 1.3, minCols: 140 },
    { vp: { width: 390, height: 844 }, fs: 1.3, minCols: 300 },
  ]) {
    const { ctx, page } = await openPage({ viewport: c.vp, hasTouch: true, isMobile: true });
    await page.evaluate((v) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: v })), c.fs);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof SCRIPT !== 'undefined' && typeof Saves !== 'undefined' && !!window.__game && window.__game.isStoryReady());
    await page.waitForTimeout(250);
    const r = await page.evaluate(`new Promise((resolve) => {
      const wait = (ms) => new Promise((x) => setTimeout(x, ms));
      (async () => {
        window.__game.newGame(); await wait(400);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click(); await wait(250);
        window.__game.gotoNode('afterword_proofread'); await wait(400);
        document.getElementById('dialog-box')?.click(); await wait(2800);
        // 首次进入矮屏/窄屏是显式模态说明，点遮罩等同「知道了」
        document.querySelector('.gh-scrim')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await wait(400);
        document.querySelector('.game-help-bar')?.classList.add('collapsed');
        await wait(300);
        const cols = document.querySelector('.proofread-columns');
        const confirm = document.querySelector('.proofread-confirm');
        const ch = cols.clientHeight, sh = cols.scrollHeight;
        const cls0 = cols.className;
        // 首屏：有几张稿件卡完整落在滚动区内（这是「能不能看清一张卡」的直接证据）
        const cq0 = cols.getBoundingClientRect();
        const fullFirst = [...cols.querySelectorAll('.proofread-quote')].filter((c) => {
          const b = c.getBoundingClientRect();
          return b.top >= cq0.top - 1 && b.bottom <= cq0.bottom + 1;
        }).length;
        cols.scrollTop = cols.scrollHeight; await wait(300);
        cols.scrollTop = cols.scrollHeight; await wait(300);
        const q = confirm.getBoundingClientRect();
        const cEl = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
        resolve({ ch, sh, cls0, clsEnd: cols.className, vh: innerHeight, fullFirst,
                  confirmTop: Math.round(q.top), confirmBottom: Math.round(q.bottom),
                  confirmHit: cEl === confirm || confirm.contains(cEl) });
      })();
    })`);
    // 判据：滚动区高度够一张稿卡（核心）+ 确能滚 + 滚到底必须出现顶部渐隐（"还能往回看"）+ 确认按钮恒可点。
    const ok = r.ch >= c.minCols && r.sh > r.ch + 4 && /fade-start/.test(r.clsEnd)
      && r.confirmBottom <= r.vh + 1 && r.confirmTop >= 0 && r.confirmHit === true;
    record(`后日谈校对层滚动区可用 ${c.vp.width}x${c.vp.height}@${c.fs}`, ok, r);
    await ctx.close();
  }

  // 1f 长对白先翻页再推进（v3.5.210：320×480 长节点正文溢出 767px，原来点一下就跳到下一句）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        const node = 'sy_13_good_2';
        window.__game.gotoNode(node);
        setTimeout(() => {
          const t = document.getElementById('dialog-text');
          const box = document.getElementById('dialog-box');
          box.click(); // 打完字
          const overflow = t.scrollHeight > t.clientHeight + 2;
          const anchorAfterType = Math.round(t.scrollTop);
          const pages = [];
          const hint = document.getElementById('click-hint');
          const hintAtStart = hint.textContent.trim();
          for (let i = 0; i < 12 && window.__game.state.currentNode === node; i += 1) {
            const before = Math.round(t.scrollTop);
            box.click();
            pages.push({ before, after: Math.round(t.scrollTop), cur: window.__game.state.currentNode });
          }
          const advanced = window.__game.state.currentNode === SCRIPT[node].next;
          const monotonic = pages.filter((p) => p.cur === node).every((p, i, arr) => i === 0 || p.after >= arr[i - 1].after);
          resolve({
            ok: overflow && anchorAfterType === 0 && pages.length >= 2 && advanced && monotonic
              // v3.5.213：溢出提示升级为「▼ 下翻 p/total」，改判前缀
              && hintAtStart.startsWith('▼ 下翻') && hint.textContent.trim() === '▼',
            overflow, anchorAfterType, taps: pages.length, advanced, monotonic, hintAtStart, hintNow: hint.textContent.trim(),
            sh: t.scrollHeight, ch: t.clientHeight,
          });
        }, 700);
      }, 900);
    })`);
    record(`长对白先翻页再推进 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1h 三人同框不互相盖脸（v3.5.212：320×480 中间角色只剩一条头发，右角色 176px 盖住她）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        window.__game.gotoNode('d4_noon_2');
        setTimeout(() => {
          const sps = [...document.querySelectorAll('.char-sprite')]
            .map((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), r: Math.round(b.right), w: Math.round(b.width) }; })
            .sort((a, b) => a.x - b.x);
          const faces = sps.map((s) => s.x + s.w / 2);
          const gaps = faces.slice(1).map((f, i) => Math.round(f - faces[i]));
          const inside = sps.every((s) => s.x >= -2 && s.r <= innerWidth + 2);
          resolve({
            ok: sps.length === 3 && inside && gaps.every((g) => g >= innerWidth * 0.18),
            n: sps.length, gaps, minNeed: Math.round(innerWidth * 0.18), sps, inside,
          });
        }, 700);
      }, 900);
    })`);
    record(`三人同框脸不互压 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1i 翻页提示带页码、且不压正文末行（v3.5.213：320×480 上 7 个节点末行被「▼ 下翻」压住 18×5px，
  //    而且提示只说「下翻」，玩家不知道 6 页要翻几次、自己在第几页）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      // 取正文「可见」最后一行（滚动容器外的行玩家看不见，不算压字）
      function lastVisibleLine(t) {
        const tn = [...t.childNodes].filter((x) => x.nodeType === 3).pop();
        if (!tn) return null;
        const rng = document.createRange();
        let last = null;
        for (let i = tn.length - 1; i >= 0; i--) {
          rng.setStart(tn, i); rng.setEnd(tn, i + 1);
          const q = rng.getBoundingClientRect();
          if (q.width > 0 && q.height > 0) { last = q; break; }
        }
        if (!last) return null;
        const tb = t.getBoundingClientRect();
        const top = Math.max(last.top, tb.top), bot = Math.min(last.bottom, tb.bottom);
        const l = Math.max(last.left, tb.left), rr = Math.min(last.right, tb.right);
        if (bot <= top || rr <= l) return null;
        return new DOMRect(l, top, rr - l, bot - top);
      }
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        const node = 'sy_13_good_2';
        const t = document.getElementById('dialog-text');
        const hint = document.getElementById('click-hint');
        window.__game.gotoNode(node);
        setTimeout(() => {
          document.getElementById('dialog-box').click();
          setTimeout(() => {
            const first = hint.textContent.trim();
            const line = lastVisibleLine(t);
            const hb = hint.getBoundingClientRect();
            let overlap = 0;
            if (line) {
              const ox = Math.min(line.right, hb.right) - Math.max(line.x, hb.x);
              const oy = Math.min(line.bottom, hb.bottom) - Math.max(line.y, hb.y);
              overlap = Math.round(Math.max(0, ox) * Math.max(0, oy));
            }
            const pages = (first.match(/^▼ 下翻 (\\d+)\\/(\\d+)$/) || []).slice(1).map(Number);
            // 翻一页：页码应递增
            document.getElementById('dialog-box').click();
            setTimeout(() => {
              const second = hint.textContent.trim();
              const p2 = (second.match(/^▼ 下翻 (\\d+)\\/(\\d+)$/) || []).slice(1).map(Number);
              // 继续翻到底：应恢复「▼」且节点不推进
              // 翻到底就停手：底后再点一下就会推进节点，那属于另一条断言
              let guard = 0;
              const pump = () => {
                if (guard++ < 12 && hint.textContent.trim().startsWith('▼ 下翻')) {
                  document.getElementById('dialog-box').click();
                  setTimeout(pump, 90);
                } else {
                  resolve({
                    ok: pages.length === 2 && pages[0] === 1 && pages[1] >= 2
                      && p2.length === 2 && p2[0] === 2 && p2[1] === pages[1]
                      && overlap === 0 && hint.textContent.trim() === '▼'
                      && window.__game.state.currentNode === node,
                    first, second, pages, p2, overlap, guard, atEnd: hint.textContent.trim(), cur: window.__game.state.currentNode,
                  });
                }
              };
              setTimeout(pump, 90);
            }, 150);
          }, 700);
        }, 900);
      }, 900);
    })`);
    record(`下翻提示带页码且不压末行 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1j 迷你玩法手机可操作 + 三种玩法在三视口都不溢出（v3.5.214）
  //    原缺陷：running 只监听 keydown，手机玩家点箭头恒 combo 0，只能跳过或等 10s；
  //    连带发现 painting 在 844x390 底部溢出 29px、「隐藏目标 2」撑出 62px 框、错按后连击不即时清零。
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      // 三种玩法各进一次：跳过键可见、整块不越界、内部不重叠、触摸目标 >= 40
      const nodes = [['d3_xiazhi_minigame', 'running'], ['d4_shiyu_minigame', 'writing'], ['d4_sunian_minigame', 'painting']];
      const audit = () => {
        const st = document.querySelector('.mg-stage');
        const skip = document.querySelector('.mg-skip');
        if (!st || !skip) return { err: 'no stage/skip' };
        const sb = st.getBoundingClientRect(), kb = skip.getBoundingClientRect();
        const items = [...st.querySelectorAll(':scope > *')].filter((e) => {
          const r = e.getBoundingClientRect();
          return getComputedStyle(e).display !== 'none' && r.height > 1;
        });
        const ov = [];
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            const A = items[i].getBoundingClientRect(), B = items[j].getBoundingClientRect();
            const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left);
            const oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
            if (ox > 1 && oy > 1) ov.push((items[i].className || '?') + '∩' + (items[j].className || '?'));
          }
        }
        const small = [...st.querySelectorAll('button')].filter((e) => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && Math.min(b.width, b.height) < 39.5;
        }).map((e) => e.className);
        return {
          skipInView: kb.x >= -1 && kb.y >= -1 && kb.right <= innerWidth + 1 && kb.bottom <= innerHeight + 1,
          inside: sb.y >= -1 && sb.bottom <= innerHeight + 1,
          overlaps: ov, small,
          top: Math.round(sb.y), bottom: Math.round(sb.bottom),
        };
      };
      const run = (i, acc) => {
        if (i >= nodes.length) return resolve(acc);
        const [node, label] = nodes[i];
        window.__game.gotoNode(node);
        setTimeout(() => {
          const a = audit();
          acc[label] = a;
          document.querySelector('.mg-skip')?.click();
          setTimeout(() => run(i + 1, acc), 450);
        }, 800);
      };
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => run(0, {}), 900);
    })`);
    // 竖屏再验一次三条交互路径：点高亮得分 / 点另一侧清零并高亮 / 键盘照旧
    let inter = { skipped: true };
    if (vp.width !== 844) {
      inter = await page.evaluate(`new Promise((resolve) => {
        const btns = () => [...document.querySelectorAll('.mg-run-btn')];
        const combo = () => document.querySelector('.mg-combo')?.textContent || '';
        const onBtn = () => btns().find((b) => b.classList.contains('on'));
        window.__game.gotoNode('d3_xiazhi_minigame');
        setTimeout(() => {
          if (btns().length !== 2) return resolve({ ok: false, why: 'no buttons' });
          const t0 = combo();
          onBtn().click();
          setTimeout(() => {
            const t1 = combo();
            const wrongBtn = btns().find((b) => !b.classList.contains('on'));
            wrongBtn.click();
            setTimeout(() => {
              const t2 = combo();
              const wrongLit = wrongBtn.classList.contains('wrong');
              setTimeout(() => {
                const cur = onBtn();
                document.dispatchEvent(new KeyboardEvent('keydown', { key: cur.dataset.dir, bubbles: true }));
                setTimeout(() => resolve({
                  // 文本是 textContent（不含 <b> 标签），按「combo N」前缀判断
                  ok: t1.includes('combo 1') && t2.includes('combo 0') && wrongLit
                    && combo().includes('累计 2') && t0.includes('combo 0'),
                  t0, t1, t2, wrongLit, t3: combo(),
                }), 120);
              }, 240);
            }, 120);
          }, 120);
        }, 900);
      })`);
    }
    const allInside = ['running', 'writing', 'painting'].every((k) => r[k] && r[k].skipInView && r[k].inside);
    const noOv = ['running', 'writing', 'painting'].every((k) => r[k] && r[k].overlaps.length === 0);
    const noSmall = ['running', 'writing', 'painting'].every((k) => r[k] && r[k].small.length === 0);
    const interOk = inter.skipped || inter.ok === true;
    record(`迷你玩法手机可玩且不溢出 ${vp.width}x${vp.height}`, allInside && noOv && noSmall && interOk,
      { allInside, noOv, noSmall, inter, detail: r });
    await ctx.close();
  }

  // 1k 写作玩法打错要有反馈（v3.5.215：.mg-poem .err 样式写了从未使用，打错一个字界面毫无变化）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      const type = (input, v) => {
        // 走 IME 组合路径（手机中文输入就是这样进来的）
        input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        input.value = v;
        input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: v }));
      };
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        window.__game.gotoNode('d4_shiyu_minigame');
        setTimeout(() => {
          const poem = [...document.querySelectorAll('.mg-poem span')].map((s) => s.textContent).join('');
          const input = document.querySelector('.mg-input');
          if (!input) return resolve({ ok: false, why: 'no input' });
          const score = () => document.querySelector('.mg-score')?.textContent || '';
          type(input, poem.slice(0, 3));
          setTimeout(() => {
            const s3 = score();
            type(input, poem.slice(0, 3) + '错');
            setTimeout(() => {
              const sBad = score();
              const errSpans = [...document.querySelectorAll('.mg-poem .err')];
              const errText = errSpans.map((e) => e.textContent).join('');
              type(input, poem);
              setTimeout(() => resolve({
                ok: s3.includes('已正确 3') && sBad.includes('第 4 字打错了')
                  && errSpans.length === 1 && errText === poem[3]
                  && !document.querySelector('.mg-stage')
                  && window.__game.state.currentNode === 'd4_shiyu_collage',
                poet: poem, s3, sBad, errText, cur: window.__game.state.currentNode,
              }), 500);
            }, 180);
          }, 180);
        }, 900);
      }, 900);
    })`);
    record(`写作玩法打错有反馈 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1l 自由写信时软键盘不能盖住输入框与「✉ 寄出」（v3.5.218）
  // 手机键盘弹出后 #choices 必须按键盘高度留出底部空间，寄出键要留在可见区，离场必须清掉避让。
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        // 可控假 visualViewport：模拟键盘吃掉 40% 屏高（真实键盘弹出时 iOS 不缩 layout viewport）
        const kb = Math.round(innerHeight * 0.4);
        const handlers = { resize: [], scroll: [] };
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: {
          height: innerHeight - kb, offsetTop: 0,
          addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f); },
          removeEventListener: (t, f) => { handlers[t] = (handlers[t] || []).filter((x) => x !== f); },
        }});
        window.__game.gotoNode('senior_12');
        // 信件浮层要等打字机结束才弹：轮询等 textarea，等到之前先点正文补全打字（点多了会推进节点）
        const waitLetter = (tries) => {
          if (document.querySelector('#choices textarea')) return check();
          if (tries <= 0) return resolve({ ok: false, why: 'no free letter UI' });
          document.querySelector('#dialog-box')?.click();
          setTimeout(() => waitLetter(tries - 1), 180);
        };
        const check = () => {
          setTimeout(() => {
            const ta = document.querySelector('#choices textarea');
            const btn = [...document.querySelectorAll('#choices button')].find((b) => b.textContent.includes('寄出'));
            if (!ta || !btn) return resolve({ ok: false, why: 'no free letter UI' });
            (handlers.resize || []).forEach((f) => f());      // 键盘弹出
            setTimeout(() => {
              const pad = parseInt(getComputedStyle(document.querySelector('#choices')).paddingBottom, 10) || 0;
              const rb = btn.getBoundingClientRect();
              const inView = rb.top >= 0 && rb.bottom <= innerHeight - kb + 1;   // 必须落在键盘上方的可见区
              ta.value = '我会留下来，陪你一起走完这一段路。';
              ta.dispatchEvent(new Event('input'));
              btn.click();
              setTimeout(() => resolve({
                ok: pad >= kb - 4 && inView && document.querySelector('#choices').style.paddingBottom === ''
                  && (handlers.resize || []).length === 0,
                kb, pad, btnTop: Math.round(rb.top), btnBottom: Math.round(rb.bottom), inView,
                left: (handlers.resize || []).length, next: window.__game.state.currentNode,
              }), 500);
            }, 260);
          }, 200);
        };
        setTimeout(() => waitLetter(10), 500);
      }, 300);
    })`);
    record(`自由写信键盘不挡寄出 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1g 手动滚动正文时「▼ 下翻」提示要跟着变，PageDown/↑ 可翻页（v3.5.211）
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        const node = 'sy_13_good_2';
        const t = document.getElementById('dialog-text');
        const hint = document.getElementById('click-hint');
        window.__game.gotoNode(node);
        setTimeout(() => {
          document.getElementById('dialog-box').click();
          setTimeout(() => {
            const s0 = hint.textContent.trim();
            t.scrollTop = t.scrollHeight;
            setTimeout(() => {
              const s1 = { hint: hint.textContent.trim(), remain: Math.round(t.scrollHeight - t.clientHeight - t.scrollTop) };
              t.scrollTop = 0;
              setTimeout(() => {
                const s2 = hint.textContent.trim();
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
                setTimeout(() => {
                  const afterDown = { top: Math.round(t.scrollTop), cur: window.__game.state.currentNode };
                  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
                  setTimeout(() => {
                    const afterUp = Math.round(t.scrollTop);
                    // v3.5.213：溢出提示从「▼ 下翻」升级为「▼ 下翻 p/total」，改判前缀
                    resolve({
                      ok: s0.startsWith('▼ 下翻') && s1.hint === '▼' && s1.remain === 0 && s2.startsWith('▼ 下翻')
                        && afterDown.top > 0 && afterDown.cur === node && afterUp < afterDown.top,
                      s0, s1, s2, afterDown, afterUp,
                    });
                  }, 150);
                }, 150);
              }, 150);
            }, 150);
          }, 150);
        }, 700);
      }, 900);
    })`);
    record('正文滚动提示同步 + 键盘翻页 320x480', r.ok === true, r);
    await ctx.close();
  }

  // 1e 心条不压立绘头部（v3.5.209：320×480 心条 160×80 竖卡整块盖住右侧立绘脸）
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        const multi = Object.keys(SCRIPT).find((k) => {
          const n = SCRIPT[k];
          return n && Array.isArray(n.chars) && n.chars.length >= 2;
        });
        window.__game.gotoNode(multi);
        setTimeout(() => {
          const hb = document.querySelector('#heart-bar').getBoundingClientRect();
          const heads = [...document.querySelectorAll('.char-sprite')].map((e) => {
            const b = e.getBoundingClientRect();
            return { x: b.x + b.width * 0.2, y: b.y, w: b.width * 0.6, h: b.height * 0.3 };
          });
          const areas = heads.map((h) => {
            const ix = Math.max(0, Math.min(hb.right, h.x + h.w) - Math.max(hb.left, h.x));
            const iy = Math.max(0, Math.min(hb.bottom, h.y + h.h) - Math.max(hb.top, h.y));
            return Math.round(ix * iy);
          });
          resolve({
            ok: heads.length >= 2 && areas.every((a) => a === 0),
            n: heads.length, areas,
            hb: [Math.round(hb.left), Math.round(hb.top), Math.round(hb.width), Math.round(hb.height)],
          });
        }, 700);
      }, 900);
    })`);
    record(`心条不压立绘头部 ${vp.width}x${vp.height}`, r.ok === true, r);
    await ctx.close();
  }

  // 1d 自动播放按字数折算停留（v3.5.208：原固定 1200ms，417 字长段落只停 1.2s 就跳）
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`new Promise((resolve) => {
      const g = window.__game;
      const f = { delay100: g.autoAdvanceDelay(100, 1200), delay0: g.autoAdvanceDelay(0, 1200) };
      g.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 700);
      setTimeout(() => {
        const keys = Object.keys(SCRIPT).filter((k) => {
          const n = SCRIPT[k];
          return k !== g.state.currentNode && n && n.text && n.next && n.text.length >= 40 && n.text.length <= 90
            && !n.choice && !n.letter && !n.minigame && !n.echo && !n.dream && !n.ending && !n.phone
            && !(n.clues && n.clues.length);
        });
        const node = keys[0];
        if (!node) return resolve({ ok: false, why: 'no-node' });
        const len = SCRIPT[node].text.length;
        const expectPause = 1200 + Math.round(len * 55);
        g.gotoNode(node);
        g.state.autoMode = false;
        setTimeout(() => {
          // 用真实按钮开启（按钮会处理「文字已打完」的情况并排程）
          document.getElementById('btn-auto').click();
          const t0 = performance.now();
          let typingEnd = null, changeT = null;
          const iv = setInterval(() => {
            if (!g.state.isTyping && typingEnd === null) typingEnd = performance.now();
            if (g.state.currentNode !== node && changeT === null) {
              changeT = performance.now();
              clearInterval(iv);
              resolve({
                ok: f.delay100 === 6700 && f.delay0 === 1200
                  && typingEnd !== null && changeT - typingEnd >= expectPause * 0.85,
                node, len, expectPause,
                pause: typingEnd ? Math.round(changeT - typingEnd) : null,
                f,
              });
            }
            if (performance.now() - t0 > 30000) { clearInterval(iv); document.getElementById('btn-auto').click(); resolve({ ok: false, why: 'timeout', node, len, typing: g.state.isTyping }); }
          }, 40);
        }, 600);
      }, 1400);
    })`);
    record("自动播放按字数停留", r.ok === true, r);
    await ctx.close();
  }

  // 2 合成词 XSS
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__xss1 = 0;
      Saves.importData({ schemaVersion: 3, records: { sakura_letters_composed_v2: ['<img src=x onerror="window.__xss1=1">'] } });
      window.__game.newGame();
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      try { document.querySelector('[data-menu="keywords"]').click(); } catch (e) {}
      setTimeout(() => resolve({ marker: window.__xss1, imgs: document.querySelectorAll('#overlay-body img').length }), 800);
    })`);
    record("合成词 XSS 转义", r.marker === 0 && r.imgs === 0, r);
    await ctx.close();
  }

  // 3 收件箱 XSS
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`new Promise((resolve) => {
      window.__xss2 = 0;
      Saves.importData({ schemaVersion: 3, records: { sakura_letters_inbox_v2: [{
        id: 'x"><img src=x onerror="window.__xss2=1">', char: '', from: '', body: 'x', title: '', ts: Date.now(), read: false, replied: null, expired: false
      }] } });
      window.__game.newGame();
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      try { document.querySelector('[data-menu="inbox"]').click(); } catch (e) {}
      setTimeout(() => resolve({ marker: window.__xss2, imgs: document.querySelectorAll('#overlay-body img').length }), 800);
    })`);
    record("收件箱注入转义", r.marker === 0 && r.imgs === 0, r);
    await ctx.close();
  }

  // 4 导出携带 currentSession
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`(() => {
      window.__game.newGame(); const __tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (__tb) __tb.click();
      window.__game.gotoNode('prologue_10');
      const exp = Saves.exportData();
      return { mem: window.__game.state.currentNode, session: exp.currentSession && exp.currentSession.nodeId };
    })()`);
    record("导出携带当前会话", r.session === r.mem && !!r.mem, r);
    await ctx.close();
  }

  // 5 导入后切回标题且不覆盖
  {
    const { ctx, page } = await openPage();
    const before = await page.evaluate(`(() => {
      window.__game.newGame(); const __tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (__tb) __tb.click();
      window.__game.gotoNode('prologue_20');
      Saves.save(0, { nodeId: 'prologue_20', variables: {}, history: [], visitedNodes: {} });
      const payload = Saves.exportData();
      window.__game.gotoNode('prologue_35');
      Saves.importData(payload);
      let auto = null;
      try { auto = JSON.parse(localStorage.getItem('sakura_letters_autosave_v2')).snapshot.nodeId; } catch (e) {}
      return { inGame: window.__game.state.inGame, slot0: (Saves.load(0) || {}).nodeId, auto };
    })()`);
    record("导入后切回标题", before.inGame === false, before);
    record("导入后不被旧会话覆盖", before.auto === "prologue_20", before);
    await ctx.close();
  }

  // 6 非法备份拒绝
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`(() => {
      window.__game.newGame(); const __tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (__tb) __tb.click();
      window.__game.gotoNode('prologue_20');
      Saves.save(0, { nodeId: 'prologue_20', variables: {}, history: [], visitedNodes: {} });
      const accepted = Saves.importData({ schemaVersion: 3, records: { sakura_letters_saves_v2: 'not-a-save-object' } });
      return { accepted, slot0: (Saves.load(0) || {}).nodeId };
    })()`);
    record("非法备份被拒绝", r.accepted === false && r.slot0 === "prologue_20", r);
    await ctx.close();
  }

  // 7 音量滑杆
  {
    const { ctx, page } = await openPage({
      initScript: `(() => {
        window.__audios = [];
        const OA = window.Audio;
        function W(src) { const a = new OA(); if (src !== undefined) a.src = src; window.__audios.push(a); return a; }
        W.prototype = OA.prototype;
        window.Audio = W;
      })()`,
    });
    await page.evaluate(`(() => {
      Saves.updateSetting('bgm', true); Saves.updateSetting('bgmVolume', 0.4);
      // v3.5.1：新游戏会异步弹教程层；慢 runner 上它晚于 newGame 出现，
      // 会挡住后面的设置按钮。测试先标记教程已看，不依赖竞态点击。
      Saves.setFlag('tutorialSeen', true);
      window.__game.newGame();
    })()`);
    await page.mouse.click(20, 20);
    await page.waitForTimeout(2200);
    await page.click('[data-menu="config"]');
    await page.waitForSelector('#cfg-bgmvolume', { timeout: 5000 });
    await page.evaluate(`(() => {
      const s = document.getElementById('cfg-bgmvolume');
      s.value = '0.1';
      s.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await page.waitForTimeout(500);
    const volInfo = await page.evaluate(`(() => {
      try {
        const list = (window.__audios || []).filter(a => a.loop && !a.paused);
        return { count: list.length, vols: list.map(a => Math.round(a.volume * 100) / 100), hasAudios: Array.isArray(window.__audios) };
      } catch (e) { return { error: String(e) }; }
    })()`);
    record("音量滑杆即时生效", volInfo.count > 0 && volInfo.vols.every((v) => Math.abs(v - 0.1) < 0.02), volInfo);
    await ctx.close();
  }

  // 8 温度跳过
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(`(async () => {
      window.__game.newGame(); const __tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (__tb) __tb.click();
      window.__game.gotoNode('d4_temperature');
      await new Promise((r) => setTimeout(r, 600));
      const s = document.getElementById('temp-slider');
      if (s) { s.value = '100'; s.dispatchEvent(new Event('input', { bubbles: true })); }
      await new Promise((r) => setTimeout(r, 250));
      const skip = document.querySelector('.gh-skip');
      if (skip) skip.click();
      await new Promise((r) => setTimeout(r, 700));
      return { bg: document.getElementById('bg-overlay').style.background };
    })()`);
    record("温度跳过清除背景", !r.bg || r.bg === "transparent", r);
    await ctx.close();
  }

  // 9 多标签
  {
    // v3.4.49 重写：原实现用 iframe.contentWindow.eval() 模拟第二标签——被 CSP
    // script-src 'self' 正确拦截（eval 需 unsafe-eval，我们不给）。且 Saves 是
    // const 词法全局、不挂 window，contentWindow.Saves 也取不到。
    // 正确姿势：iframe 只当"第二标签"壳，写入由 Playwright 的帧上下文函数形
    // evaluate 驱动（CDP 通道，CSP 干净）——语义与原用例完全一致。
    const { ctx, page } = await openPage();
    await page.evaluate(() => {
      const f = document.createElement("iframe");
      f.id = "second-tab-frame";
      f.style.display = "none";
      f.src = "/?second-tab=1";
      document.body.appendChild(f);
    });
    await page.waitForFunction(() => {
      const f = document.getElementById("second-tab-frame");
      return !!(f && f.contentWindow && f.contentWindow.__game);
    }, null, { timeout: 10000 });
    // 主页面写槽 0
    const a = await page.evaluate(() => Saves.save(0, { nodeId: "prologue_1", variables: {}, history: [], visitedNodes: {} }));
    // 第二"标签"（iframe）用它的旧内存 Saves 实例写槽 1——v3.4.39 写前重读应保住槽 0
    const frame = page.frames().find((fr) => fr.url().includes("second-tab=1"));
    const b = frame ? await frame.evaluate(() => Saves.save(1, { nodeId: "prologue_2", variables: {}, history: [], visitedNodes: {} })) : false;
    const slots = await page.evaluate(() => {
      try { return JSON.parse(localStorage.getItem("sakura_letters_saves_v2")).slots.map((s) => (s && s.nodeId) || null); }
      catch (e) { return null; }
    });
    record("多标签存档不覆盖", a === true && b === true && !!slots && slots[0] === "prologue_1" && slots[1] === "prologue_2", { a, b, slots });
    await ctx.close();
  }

  // 10 离线
  {
    const { ctx, page } = await openPage({ blockSW: false });
    const diag = await page.evaluate(`new Promise((resolve) => {
      const done = (reg) => resolve({ hasSW: !!navigator.serviceWorker, registered: !!reg, scope: reg ? reg.scope : null, controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller) });
      if (!navigator.serviceWorker) return done(null);
      Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 3000))]).then(done).catch(() => done(null));
    })`);
    if (!diag.hasSW) {
      recordSkip("离线可启动（环境不支持 SW，跳过）", diag);
    } else {
      // v3.5.374：这条用例此前长期走「跳过」，根因是判定写法失真，不是环境不支持——
      //   ① page.evaluate("() => …") 传的是**字符串形式的箭头函数**，Playwright 把它当表达式求值，
      //      得到的是函数对象本身、序列化成 undefined，于是 controlled 恒为假 → 永远跳过；
      //   ② 即使写法对，离线取样固定 800ms 也太早：实测等待 __game 只需 ~300ms，但 800ms 时
      //      engine bundle 可能还没执行完，typeof SCRIPT 是 "undefined"，判据本身不成立。
      // 现在改为：真实函数 + 等待 engine 就绪（带超时）取真结论；只有 SW 真的始终未接管才跳过。
      let controlled = false;
      await page.waitForTimeout(4000);
      for (let i = 0; i < 5 && !controlled; i++) {
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1200);
        controlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
      }
      let playable = false;
      await ctx.setOffline(true);
      try {
        await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
        // 离线时资源全部来自 Cache Storage，用「等 engine 暴露 __game 且故事就绪」做判据，
        // 而不是某个固定时刻的 typeof SCRIPT 快照。
        await page.waitForFunction(
          () => !!window.__game && (typeof window.__game.isStoryReady !== "function" || window.__game.isStoryReady()),
          { timeout: 25000 },
        );
        playable = true;
      } catch {
        playable = false;
      } finally {
        await ctx.setOffline(false);
      }
      if (!controlled) {
        recordSkip("离线可启动（SW 始终未接管，跳过）", { ...diag, controlled, playable });
      } else {
        record("离线可启动", playable, { ...diag, controlled, playable });
      }
    }
    await ctx.close();
  }

  // 12 限时消息：切回前台时墙钟已过 deadline，必须当场结算（v3.5.376）
  {
    /* 原缺陷：onVisible 里只写 `if (remaining > 0) updateCountdown()` —— 墙钟早已越过 deadline
       时这一支什么都不做，只能干等 setInterval。移动端切后台定时器被冻结/延后时，卡片就停在
       切走时的秒数上，玩家还能回复一条早已过期的消息。
       这里把 interval 清掉模拟「冻结」，再前移墙钟、派发 visibilitychange，只留这一条路径。 */
    const { ctx, page } = await openPage();
    const r = await page.evaluate(async () => {
      const g = window.__game, S = window.Saves;
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      g.newGame(); await wait(600);
      S.saveInbox({
        id: "qa_timed", from: "苏念", subject: "现在能回我一句吗",
        body: "在美术室门口等你，三十分钟内。", deadline: 30000,   // deadline 单位是毫秒
      });
      g.openOverlay("inbox"); await wait(500);
      const pick = () => document.querySelector('.inbox-msg[data-id="qa_timed"]');
      if (!pick()) return { err: "no item" };
      pick().click(); await wait(900);
      const card = document.querySelector(".inbox-reply-card");
      if (!card) return { err: "no card" };
      const countdown = card.querySelector(".inbox-countdown")?.textContent || "";
      if (card._countdownTimer) clearInterval(card._countdownTimer);   // 模拟定时器被冻结
      const realNow = Date.now;
      Date.now = () => realNow.call(Date) + 35000;                     // 墙钟越过 30s deadline
      document.dispatchEvent(new Event("visibilitychange"));           // 玩家切回前台
      await wait(400);
      Date.now = realNow;
      const stillThere = !!document.querySelector(".inbox-reply-card");
      const msg = (S.getInbox() || []).find((m) => m.id === "qa_timed") || {};
      const hint = (document.querySelector("#flash-hint")?.textContent || "").trim();
      return { countdown, stillThere, expired: !!msg.expired, hint };
    });
    record("限时消息切回前台当场结算",
      !r.err && r.stillThere === false && r.expired === true && /超时未回复/.test(r.hint || ""), r);
    await ctx.close();
  }

  // 13 限时迷你玩法：切回前台时墙钟已过时限，倒计时按真实时间推进并当场结算（v3.5.377）
  {
    /* 原缺陷：minigames.startTimer 按 `remain--` 数拍子，浏览器对后台标签的 setInterval 会节流，
       手机切走一分钟回来，15 秒限时还剩十几秒。这里把墙钟前拨 8 秒并派发 visibilitychange，
       倒计时要立刻跳到 7s 左右；再拨到越过 15 秒，玩法要当场收尾（浮层消失、Promise 结算）。 */
    const { ctx, page } = await openPage();
    const r = await page.evaluate(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const realNow = Date.now;
      let skew = 0;
      Date.now = () => realNow.call(Date) + skew;
      window.__mgP = window.Minigames.writing();
      for (let i = 0; i < 50 && !document.querySelector(".mg-overlay .mg-timer"); i++) await wait(100);
      const read = () => (document.querySelector(".mg-overlay .mg-timer")?.textContent || "").trim();
      const t0 = read();
      skew = 8000;                                                    // 相当于切后台 8 秒
      document.dispatchEvent(new Event("visibilitychange"));
      await wait(300);
      const t1 = read();
      skew = 17000;                                                   // 越过 15 秒时限
      document.dispatchEvent(new Event("visibilitychange"));
      await wait(600);
      const ended = !document.querySelector(".mg-overlay");
      Date.now = realNow;
      const score = await window.__mgP;
      return { t0, t1, ended, score };
    });
    const sec = (s) => { const m = /(\d+)/.exec(s || ""); return m ? Number(m[1]) : -1; };
    record("限时玩法切回前台当场结算",
      sec(r.t0) === 15 && sec(r.t0) - sec(r.t1) >= 6 && r.ended === true, r);
    await ctx.close();
  }

  // 11 收件箱结构校验
  {
    const { ctx, page } = await openPage();
    const accepted = await page.evaluate(`(() => Saves.importData({ schemaVersion: 3, records: { sakura_letters_inbox_v2: [{ id: 123, body: 'x' }] } }))()`);
    record("收件箱结构校验", accepted === false, { accepted });
    await ctx.close();
  }

  // 12 媒体离线缓存（v3.5.66）：put 入仓 → cachedUrl 出 blob → data-mc 坏图兜底；
  //    BGM 带 ?v= 时缓存键必须保留版本串，避免升级后命中旧的大音轨。
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(async () => {
      if (!window.MediaCache || !MediaCache.SUPPORTED) return { supported: false };
      await MediaCache.put("assets/cg/cg_meet_shiyu.webp");
      const bgmPath = "audio/bgm/calm.ogg?v=" + document.querySelector('meta[name="gayme-version"]').content;
      await MediaCache.put(bgmPath);
      const cgUrl = await MediaCache.cachedUrl("assets/cg/cg_meet_shiyu.webp");
      const bgmUrl = await MediaCache.cachedUrl(bgmPath);
      const cache = await caches.open(MediaCache.CACHE_NAME);
      const bgmKeys = (await cache.keys())
        .map((req) => { const u = new URL(req.url); return u.pathname + u.search; })
        .filter((path) => path.includes("/audio/bgm/"));
      let blobOk = false, blobSize = 0;
      if (cgUrl) {
        const b = await (await fetch(cgUrl)).blob();
        blobOk = b.size > 1000; blobSize = b.size;
      }
      // 坏 src + data-mc → error 委托应把 src 换成 blob:
      let rescueOk = false;
      await new Promise((resolve) => {
        const img = document.createElement("img");
        img.setAttribute("data-mc", "assets/cg/cg_meet_shiyu.webp");
        img.style.display = "none";
        document.body.appendChild(img);   // 必须在 DOM 里：detached 元素的事件路径不含 document，捕获委托收不到
        img.src = "assets/cg/__not_exist__.webp?" + Date.now();
        img.onload = () => { rescueOk = img.src.startsWith("blob:"); img.remove(); resolve(); };
        setTimeout(() => { img.remove(); resolve(); }, 4000);
      });
      return { supported: true, cgCached: !!cgUrl, bgmCached: !!bgmUrl, blobOk, blobSize, rescueOk,
        bgmKeys, bgmKeyVersioned: bgmKeys.some((path) => /\?v=\d+\.\d+\.\d+$/.test(path)),
        size: await MediaCache.size() };
    });
    record("媒体离线缓存（put/blob/data-mc 兜底 + BGM 版本键）",
      !!(r.supported && r.cgCached && r.bgmCached && r.blobOk && r.rescueOk && r.bgmKeyVersioned), r);
    await ctx.close();
  }

  // 13 手势玩法首次演示（v3.4.42）：拓印首次进入出「手指划过」，动手即消
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(async () => {
      localStorage.removeItem("sakura_gesture_demo_v1");
      window.__game.newGame();
      const tb = document.querySelector('#tutorial-layer .tutorial-ok'); if (tb) tb.click();
      window.__game.gotoNode("d3_rubbing");
      await new Promise((res) => setTimeout(res, 900));
      const appeared = !!document.querySelector(".gesture-demo");
      const again = !!document.querySelector(".gesture-demo-finger");
      const remembered = JSON.parse(localStorage.getItem("sakura_gesture_demo_v1") || "[]").includes("rubbing");
      // 动手即消
      const cv = document.querySelector(".rubbing-layer canvas");
      if (cv) cv.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      await new Promise((res) => setTimeout(res, 150));
      const goneAfterTouch = !document.querySelector(".gesture-demo");
      return { appeared, again, remembered, goneAfterTouch };
    });
    record("手势首次演示（出现/记忆/动手即消）", !!(r.appeared && r.again && r.remembered && r.goneAfterTouch), r);
    await ctx.close();
  }

  // 14 收件箱自由回复按命中数分支 + 否定词护栏（v3.5.113）
  {
    const { ctx, page } = await openPage();
    const r = await page.evaluate(async () => {
      window.__game.newGame();
      document.querySelector("#tutorial-layer .tutorial-ok")?.click();
      await new Promise((res) => setTimeout(res, 300));

      const S = window.Saves;
      const seed = (msg) => S.saveInbox(Object.assign({}, msg, {
        deadline: 600000, read: false, replied: null, expired: false, openedAt: null,
      }));
      seed(SCRIPT.d2_noon.inbox);
      seed(SCRIPT.xz_6.inbox);

      const reply = async (id, text) => {
        window.__game.openOverlay("inbox");
        await new Promise((res) => setTimeout(res, 250));
        const item = document.querySelector(`.inbox-msg[data-id="${id}"]`);
        if (!item) return { error: "找不到消息 " + id };
        item.click();
        await new Promise((res) => setTimeout(res, 250));
        const ta = document.querySelector("#inbox-reply-layer textarea");
        if (!ta) return { error: "找不到回复框 " + id };
        ta.value = text;
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        const send = Array.from(document.querySelectorAll("#inbox-reply-layer button"))
          .find((b) => b.textContent.includes("寄出"));
        if (!send) return { error: "找不到寄出按钮 " + id };
        send.click();
        await new Promise((res) => setTimeout(res, 300));
        return { replied: S.getInbox().find((m) => m.id === id)?.replied };
      };

      const d2 = await reply("msg_shiyu_d2", "别急着走，等一等");
      const xz = await reply("msg_xiazhi_coach", "不能跑了，先治伤");
      return { d2, xz, memories: S.getMemories().map((m) => m.id) };
    });
    const ok = !r.d2?.error && !r.xz?.error
      && r.d2.replied === "别急着走，等一等"
      && r.xz.replied === "不能跑了，先治伤"
      && r.memories.includes("诗雨·停")
      && !r.memories.includes("诗雨·敢")
      && r.memories.includes("夏织·教练·歇养")
      && !r.memories.includes("夏织·教练·陪练");
    record("收件箱自由回复按命中数分支（否定词不误判）", ok, r);
    await ctx.close();
  }

  // 1n 无存档时标题页「继续游戏」弱化（v3.5.220）
  // 背景：空档时按钮与「开始新游戏」同样亮，新玩家先点它只得到「没有可继续的存档」。
  for (const [tag, vp] of [["320", { width: 320, height: 480 }], ["390", { width: 390, height: 844 }]]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    // 清空存档后必须整页重载（在 evaluate 内 reload 会销毁并发的执行上下文，直接抛错）
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof SCRIPT !== 'undefined' && !!window.__game && window.__game.isStoryReady(), null, { timeout: 20000 });
    await page.waitForTimeout(300);
    const r = await page.evaluate(async () => {
      const q = () => document.querySelector('#title-screen button[data-action="continue"]');
      const empty = q() ? { cls: q().className, title: q().title, opacity: getComputedStyle(q()).opacity } : null;
      // 造一个快存，再看按钮状态是否恢复
      window.__game.newGame();
      await new Promise((res) => setTimeout(res, 400));
      document.querySelector("#tutorial-layer .tutorial-ok")?.click();
      await new Promise((res) => setTimeout(res, 200));
      window.__game.quickSave();
      window.__game.backToTitle();
      await new Promise((res) => setTimeout(res, 500));
      const filled = q() ? { cls: q().className, title: q().title, opacity: getComputedStyle(q()).opacity } : null;
      return { empty, filled };
    });
    const ok = !!r.empty && r.empty.cls.includes("is-empty") && Number(r.empty.opacity) < 0.7 && (r.empty.title || "").includes("存档")
      && !!r.filled && !r.filled.cls.includes("is-empty") && Number(r.filled.opacity) > 0.9;
    record(`无存档时继续游戏弱化（${tag}）`, ok, r);
    await ctx.close();
  }

  // 1o 转屏后下翻提示必须重算（v3.5.221）
  // 背景：hint 只在正文 scroll 事件更新，旋转只改布局不触发 scroll ——
  // 竖屏 4/6 页 → 横屏「▼」→ 转回竖屏，正文又变 6 页却仍显示裸「▼」，玩家以为读完了。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.evaluate(async () => {
      window.__game.newGame();
      await new Promise((res) => setTimeout(res, 400));
      document.querySelector("#tutorial-layer .tutorial-ok")?.click();
      await new Promise((res) => setTimeout(res, 250));
      window.__game.gotoNode("sy_13_good_2");
      await new Promise((res) => setTimeout(res, 120));
      document.getElementById("dialog-box").click();     // 补全打字
      await new Promise((res) => setTimeout(res, 200));
      const t = document.getElementById("dialog-text");
      t.scrollTop = Math.round(t.scrollHeight * 0.5);
    });
    await page.waitForTimeout(200);
    const portrait = await page.evaluate(() => ({
      hint: document.getElementById("click-hint").textContent,
      sh: document.getElementById("dialog-text").scrollHeight,
      ch: document.getElementById("dialog-text").clientHeight,
    }));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    const landscape = await page.evaluate(() => {
      const t = document.getElementById("dialog-text");
      return { hint: document.getElementById("click-hint").textContent, over: t.scrollHeight - t.clientHeight - t.scrollTop };
    });
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(600);
    const back = await page.evaluate(() => ({
      hint: document.getElementById("click-hint").textContent,
      sh: document.getElementById("dialog-text").scrollHeight,
      ch: document.getElementById("dialog-text").clientHeight,
    }));
    const overflow = back.sh > back.ch + 2;
    // v3.5.222 起横屏会按比例保留阅读位置，因此横屏通常仍有剩余 → 也显示「下翻」；
    // 只有真正读到末尾（剩余 ≤4px）才应恢复裸「▼」。
    const ok = portrait.hint.includes("下翻") && (landscape.over > 4 ? landscape.hint.includes("下翻") : landscape.hint === "▼")
      && (!overflow || back.hint.includes("下翻"));
    record("转屏后下翻提示重算（竖屏→横屏→竖屏）", ok, { portrait, landscape, back });
    await ctx.close();
  }

  // 1p 转屏后阅读位置按比例保持（v3.5.222）
  // 背景：hint 修好了，但正文仍按像素停在原处 —— 竖屏读到 63% → 横屏内容变短被夹到底
  // → 转回竖屏只剩 32%，玩家被往回甩半屏。现在按 scrollTop / 可滚动高度 记比例还原。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const read = () => page.evaluate(() => {
      const t = document.getElementById("dialog-text");
      const max = t.scrollHeight - t.clientHeight;
      return { top: Math.round(t.scrollTop), max, ratio: max <= 0 ? 1 : +(t.scrollTop / max).toFixed(3), hint: document.getElementById("click-hint").textContent };
    });
    await page.evaluate(async () => {
      window.__game.newGame();
      await new Promise((res) => setTimeout(res, 400));
      document.querySelector("#tutorial-layer .tutorial-ok")?.click();
      await new Promise((res) => setTimeout(res, 250));
      window.__game.gotoNode("sy_13_good_2");
      await new Promise((res) => setTimeout(res, 120));
      document.getElementById("dialog-box").click();     // 补全打字
      await new Promise((res) => setTimeout(res, 200));
      const t = document.getElementById("dialog-text");
      t.scrollTop = Math.round((t.scrollHeight - t.clientHeight) * 0.63);
      t.dispatchEvent(new Event("scroll"));
    });
    await page.waitForTimeout(200);
    const p1 = await read();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    const l1 = await read();
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(700);
    const p2 = await read();

    // 贴底场景：竖屏读到底 → 转横屏 → 转回竖屏应仍贴底
    await page.evaluate(() => {
      const t = document.getElementById("dialog-text");
      t.scrollTop = t.scrollHeight;
      t.dispatchEvent(new Event("scroll"));
    });
    await page.waitForTimeout(200);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(700);
    const bottom = await read();

    const near = (a, b, tol) => Math.abs(a - b) <= tol;
    const ok = p1.ratio > 0.55 && p1.ratio < 0.7
      && near(l1.ratio, p1.ratio, 0.12)
      && near(p2.ratio, p1.ratio, 0.06)
      && bottom.ratio >= 0.97 && bottom.hint === "▼";
    record("转屏后阅读位置按比例保持（竖屏→横屏→竖屏）", ok, { portrait: p1, landscape: l1, back: p2, bottom });
    await ctx.close();
  }

  // 1q 窄屏展开顶栏不挤压按钮（v3.5.223）
  // 背景：max-width:480px 下 #top-bar 是 flex-wrap:nowrap，点「⋯」展开 14 个按钮后要塞进 320px：
  // 实测每颗被压到 21×21（CSS 要求 44×44），最左「收件箱」整颗跑到屏幕外（left -42，看不见也点不到）。
  for (const [tag, vp] of [["320x480", { width: 320, height: 480 }], ["390x844", { width: 390, height: 844 }]]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    await page.evaluate(async () => {
      window.__game.newGame();
      await new Promise((res) => setTimeout(res, 400));
      document.querySelector("#tutorial-layer .tutorial-ok")?.click();
      await new Promise((res) => setTimeout(res, 250));
    });
    await page.waitForTimeout(300);
    await page.click("#btn-more");
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const bar = document.querySelector("#top-bar");
      const btns = [...bar.querySelectorAll("button")].filter((b) => b.offsetParent !== null);
      const items = btns.map((b) => {
        const rc = b.getBoundingClientRect();
        const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
        const hit = document.elementFromPoint(cx, cy);
        return {
          m: b.dataset.menu || b.id,
          l: Math.round(rc.left), t: Math.round(rc.top), r: Math.round(rc.right), b: Math.round(rc.bottom),
          w: Math.round(rc.width), h: Math.round(rc.height),
          hitSelf: !!(hit && (hit === b || b.contains(hit))),
        };
      });
      const vw = window.innerWidth, vh = window.innerHeight;
      const offscreen = items.filter((i) => i.l < -1 || i.t < -1 || i.r > vw + 1 || i.b > vh + 1).map((i) => i.m);
      const tiny = items.filter((i) => i.w < 40 || i.h < 40).map((i) => `${i.m}:${i.w}x${i.h}`);
      const unhittable = items.filter((i) => !i.hitSelf).map((i) => i.m);
      let overlap = 0;
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) overlap++;
      }
      return { count: items.length, offscreen, tiny, unhittable, overlap, vw };
    });
    const ok = r.count >= 12 && r.offscreen.length === 0 && r.tiny.length === 0 && r.unhittable.length === 0 && r.overlap === 0;
    record(`展开顶栏按钮不挤压不出屏（${tag}）`, ok, r);
    await ctx.close();
  }

  // 1s 展开顶栏不把日期条「透」出来，且展开态不会残留到下一局（v3.5.225）
  // 背景：320×480 点「⋯」后抽屉占三行（160px），半透明面板底下压着「第 N 日 · 上午」——
  // 心条早已由 `#top-bar.expanded ~ #heart-bar` 收掉，日期条没管，透出一块糊字。
  // 另外返回标题/开新局时没清 `expanded`，下一局一进入顶栏就是展开态。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const bar = document.getElementById("top-bar");
      const day = document.getElementById("day-bar");
      const heart = document.getElementById("heart-bar");
      const op = (e) => getComputedStyle(e).opacity;
      window.__game.newGame(); await wait(500);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(350);
      const foldedH = Math.round(bar.getBoundingClientRect().height);
      const dayBefore = op(day);
      document.getElementById("btn-more").click(); await wait(400);
      const opened = { exp: bar.classList.contains("expanded"), h: Math.round(bar.getBoundingClientRect().height), day: op(day), heart: op(heart) };
      // 返回标题 → 新局：展开态必须被清掉
      window.confirm = () => true;
      document.querySelector('#top-bar button[data-menu="title"]').click(); await wait(700);
      window.__game.newGame(); await wait(700);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(350);
      const afterNew = { exp: bar.classList.contains("expanded"), h: Math.round(bar.getBoundingClientRect().height), day: op(day) };
      return { foldedH, dayBefore, opened, afterNew };
    })()`);
    const ok = r.dayBefore === "1" && r.opened.exp === true && r.opened.h > r.foldedH
      && Number(r.opened.day) < 0.02 && Number(r.opened.heart) < 0.02
      && r.afterNew.exp === false && r.afterNew.h === r.foldedH && Number(r.afterNew.day) > 0.9;
    record("展开顶栏收起日期条且展开态不带进下一局", ok, r);
    await ctx.close();
  }

  // 1w 玩法说明模态卡片转屏后仍居中（v3.5.229）
  // 背景：.gh-modal 定位原先写在 @media(max-width:480px) 里。320 首次弹出后转屏到 844×390，
  // 媒体查询失效、卡片掉回左上角（322px 宽），而 .gh-scrim 仍盖满全屏——灰幕上浮着一小框。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      localStorage.removeItem("sakura_help_seen_v1");
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d3_spectrum"); await wait(1000);
    })()`);
    const probe = () => page.evaluate(`(() => {
      const bar = document.querySelector(".game-help-bar");
      const scrim = document.querySelector(".gh-scrim");
      if (!bar) return { missing: true };
      const b = bar.getBoundingClientRect();
      const sk = bar.querySelector(".gh-skip").getBoundingClientRect();
      const sr = scrim ? scrim.getBoundingClientRect() : null;
      return {
        vp: [innerWidth, innerHeight],
        centered: Math.abs((b.top + b.bottom) / 2 - innerHeight / 2) < 26,
        inView: b.top >= -1 && b.bottom <= innerHeight + 1 && b.left >= -1 && b.right <= innerWidth + 1,
        wideEnough: b.width >= Math.min(304, innerWidth - 24),
        scrim: !!scrim && !!sr && Math.abs(sr.width - innerWidth) < 2 && Math.abs(sr.height - innerHeight) < 2,
        skipInView: sk.top >= -1 && sk.bottom <= innerHeight + 1,
      };
    })()`);
    const portrait = await probe();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(650);
    const landscape = await probe();
    await page.setViewportSize({ width: 320, height: 480 }); await page.waitForTimeout(650);
    const back = await probe();
    const ok = [portrait, landscape, back].every((r) => !r.missing && r.centered && r.inView && r.scrim && r.skipInView)
      && landscape.wideEnough === true && back.wideEnough === true;
    record("玩法说明模态卡片转屏后仍居中", ok, { portrait, landscape, back });
    await ctx.close();
  }

  // 1x 沉默玩法（「你为什么不回信？」）选项可点（v3.5.230）
  // 背景：.silenceChoice-layer 一直没有自己的层规则（static、无 z-index），而背景 .bg-scene 是
  // absolute + z-index:1，两个选项整块被背景压住——任何分辨率都点不动，只能等 8 秒倒计时走默认「沉默」。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const boot = `(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d4_silence"); await wait(900);
      const s = document.querySelector(".gh-scrim"); if (s) s.click();
      const bar = document.querySelector(".game-help-bar");
      if (bar && !bar.classList.contains("collapsed")) bar.querySelector(".gh-toggle")?.click();
      await wait(250);
    })()`;
    await page.evaluate(boot);
    const before = await page.evaluate(`(() => {
      const btn = document.querySelector(".silence-btn");
      const b = btn.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return { hit: top ? top.tagName + "." + String(top.className).slice(0, 20) : null,
               inView: b.top >= 0 && b.bottom <= innerHeight, h: Math.round(b.height), w: Math.round(b.width) };
    })()`);
    const box = await page.locator(".silence-btn").first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => window.__game.state.currentNode);
    const ok = before.hit === "BUTTON.silence-btn" && before.inView && before.h >= 40 && after !== "d4_silence";
    record("沉默玩法两个选项能点（320×480）", ok, { before, after });
    await ctx.close();
  }

  // 1y 触觉玩法热区与「（你收回手。）」可达可点（v3.5.230）
  // 背景：立绘是整身竖图（99px 宽时约 321px 高），.touch-stage 写死 60vh 且给 max-height，
  // 图片比框高就上下溢出框外：热区百分比跟着框漂到屏外，退出键被图片盖住/挤出视口（实测按钮中心命中 IMG）。
  // 现在框随图走、退出键吸底、层可滚；热区点过之后退出才启用（原有设计）。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const boot = `(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d4_touch"); await wait(1000);
      const s = document.querySelector(".gh-scrim"); if (s) s.click();
      const bar = document.querySelector(".game-help-bar");
      if (bar && !bar.classList.contains("collapsed")) bar.querySelector(".gh-toggle")?.click();
      await wait(300);
    })()`;
    await page.evaluate(boot);
    const geo = await page.evaluate(`(() => {
      const stage = document.querySelector(".touch-stage").getBoundingClientRect();
      const img = document.querySelector(".touch-portrait img").getBoundingClientRect();
      const hots = [...document.querySelectorAll(".touch-hotspot")].map((h) => {
        const b = h.getBoundingClientRect();
        const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return { id: h.dataset.id, hitSelf: t === h || h.contains(t), inView: b.top >= 0 && b.bottom <= innerHeight };
      });
      return { stage: [Math.round(stage.width), Math.round(stage.height)], img: [Math.round(img.width), Math.round(img.height)],
               aligned: Math.abs(stage.top - img.top) < 2 && Math.abs(stage.height - img.height) < 2,
               hots };
    })()`);
    const hb = await page.locator(".touch-hotspot").nth(1).boundingBox();
    await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.waitForTimeout(500);
    const mid = await page.evaluate(`(() => {
      const btn = document.querySelector(".touch-exit");
      const b = btn.getBoundingClientRect();
      return { touched: document.querySelectorAll(".touch-hotspot.touched").length, disabled: btn.disabled,
               inView: b.top >= 0 && b.bottom <= innerHeight };
    })()`);
    const eb = await page.locator(".touch-exit").boundingBox();
    await page.mouse.click(eb.x + eb.width / 2, eb.y + eb.height / 2);
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => window.__game.state.currentNode);
    const ok = geo.aligned && geo.hots.length >= 2 && geo.hots.filter((h) => h.inView && h.hitSelf).length >= 2
      && mid.touched >= 1 && mid.disabled === false && mid.inView && after !== "d4_touch";
    record("触觉玩法热区可点、收回手可达（320×480）", ok, { geo, mid, after });
    await ctx.close();
  }

  // 1z 回声只在「玩家真的说过」时弹（v3.5.231）
  // 背景：d3_evening 声明 echo: echo_brave（引用「敢」），产出点只有 d2_library_encourage（图书馆涂鸦「用力」分支）。
  // 旧代码只判 node.echo 就无条件弹，没走过那条分支的玩家也会看到「你曾经说过：敢」，被迫作答并写进回响记录。
  // 现在：没产出 → 无 .echo-layer，点对白正常推进到 letter_1；产出后 → 仍弹层、选项可点。
  {
    const { ctx, page } = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const boot = `(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d3_evening"); await wait(1600);
    })()`;
    await page.evaluate(boot);
    const noEcho = await page.evaluate(`(() => {
      const layer = document.getElementById("echo-layer");
      const visible = !!layer && getComputedStyle(layer).display !== "none";
      return { hasLayer: !!layer, visible, node: window.__game.state.currentNode,
               saved: window.Saves ? window.Saves.isEchoSaved("echo_brave") : null };
    })()`);
    await page.evaluate(`document.getElementById("dialog-box").click()`);
    await page.waitForTimeout(300);
    await page.evaluate(`document.getElementById("dialog-box").click()`);
    await page.waitForTimeout(600);
    const advanced = await page.evaluate(() => window.__game.state.currentNode);
    // 产出后仍要弹：直接落一条 echo 记录再进同一节点
    await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.Saves.saveEcho("echo_brave", "敢", "图书馆·帮林诗雨画开场");
      // 同一个节点不会重复渲染，先离开再回来
      window.__game.gotoNode("letter_1"); await wait(400);
      window.__game.gotoNode("d3_evening"); await wait(3200);
    })()`);
    const withEcho = await page.evaluate(`(() => {
      const layer = document.getElementById("echo-layer");
      if (!layer) return { hasLayer: false };
      const btns = [...layer.querySelectorAll(".echo-choice")];
      const b = btns[0]?.getBoundingClientRect();
      const t = b ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
      const ls = getComputedStyle(layer);
      // v3.5.231：层样式必须在首屏样式表里——否则 static + 被 .bg-scene 压住，选项点不动
      return { hasLayer: true, choices: btns.length, topHit: !!t && btns[0].contains(t) || t === btns[0],
               inView: b ? b.top >= 0 && b.bottom <= innerHeight : false,
               pos: ls.position, z: ls.zIndex, btnH: b ? Math.round(b.height) : 0 };
    })()`);
    if (withEcho.hasLayer && withEcho.choices) {
      const bb = await page.locator(".echo-choice").first().boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await page.waitForTimeout(500);
    }
    const afterEcho = await page.evaluate(() => window.__game.state.currentNode);
    const ok = noEcho.hasLayer === false && noEcho.saved === false
      && advanced !== "d3_evening"
      && withEcho.hasLayer === true && withEcho.choices >= 2 && withEcho.inView && withEcho.topHit
      && withEcho.pos === "absolute" && withEcho.btnH >= 40 && afterEcho !== "d3_evening";
    record("没说过的话不弹回声；产出后弹层且选项可点（390×844，未进玩法）", ok, { noEcho, advanced, withEcho, afterEcho });
    await ctx.close();
  }

  // 1ac 历史 / 设置 / 面板默认正文跟随「界面字号」（v3.5.234）
  // 背景：--ui-scale 补到 v3.5.233 后，高频的「历史」「设置」面板仍一动不动：历史说话人 13px、正文 15px、
  // 设置行标签 16px、下拉 14px、音效试听 13px；#overlay-body 里「本应继承」的正文（关键词条目、CG/统计说明）也是死的。
  // 另：面板内 button 不继承父级字号，走浏览器 UA 默认 13.33px——必须显式声明才能跟随（.config-data-actions button）。
  // 本用例同时锁住 130% 下面板不横向溢出。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const res = await page.evaluate(`(async () => {
      const w = (ms) => new Promise((res) => setTimeout(res, ms));
      const rows = [];
      const m = async (sel, label) => {
        const el = document.querySelector(sel);
        if (!el) return rows.push({ label, missing: true });
        const at = async (sc) => { document.documentElement.style.setProperty("--ui-scale", String(sc)); await w(340);
          return Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10; };
        const a = await at(1), c = await at(1.3);
        document.documentElement.style.setProperty("--ui-scale", "1");
        rows.push({ label, s100: a, s130: c, follows: Math.abs(c - a * 1.3) < 1.3 });
      };
      const overflow = [];
      document.documentElement.style.setProperty("--ui-scale", "1");
      window.__game.newGame(); await w(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(300);
      for (let i = 0; i < 3; i++) { document.getElementById("dialog-box")?.click(); await w(600); }
      document.querySelector('#top-bar button[data-menu="history"]')?.click(); await w(800);
      await m(".history-entry .h-speaker", "历史说话人"); await m(".history-entry .h-text", "历史正文");
      document.querySelector(".overlay-close")?.click(); await w(300);
      document.querySelector('#top-bar button[data-menu="config"]')?.click(); await w(800);
      await m(".config-row label", "设置行标签"); await m(".config-row select", "设置下拉");
      await m(".config-sfx-test", "设置试听"); await m(".config-data-actions button", "设置数据按钮");
      document.querySelector(".overlay-close")?.click(); await w(300);
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      for (const menu of ["history", "config", "keywords", "cg", "stats", "flowchart", "save"]) {
        document.querySelector('#top-bar button[data-menu="' + menu + '"]')?.click(); await w(600);
        const body = document.getElementById("overlay-body");
        const panel = document.querySelector(".overlay-panel");
        const r = panel ? panel.getBoundingClientRect() : null;
        overflow.push({ menu, hOver: body ? Math.max(0, body.scrollWidth - body.clientWidth) : -1,
                        panelOut: r ? Math.max(0, Math.round(-r.left), Math.round(r.right - innerWidth)) : -1 });
        document.querySelector(".overlay-close")?.click(); await w(250);
      }
      document.documentElement.style.setProperty("--ui-scale", "1");
      return { rows, overflow };
    })()`);
    const badRows = res.rows.filter((r) => r.missing || !r.follows);
    const badOv = res.overflow.filter((o) => o.hOver !== 0 || o.panelOut !== 0);
    record("历史/设置/面板正文跟随界面字号（320×480，6 处 + 7 面板不溢出）", badRows.length === 0 && badOv.length === 0,
      { rows: res.rows, badRows, overflow: res.overflow, badOv });
    await ctx.close();
  }

  // 1ae CG 图鉴 / 数据统计 / 流程图 / 结局图鉴内部字号跟随「界面字号」（v3.5.237）
  // 背景：130% 下这些面板标题已跟随，但玩家真正要读的内容仍是写死 px——CG 卡标题 14 / 女角名 11 / 锁定占位 28、
  // 流程图组标题 15 / 节点 12，以及 panels.js 里 34 处内联 font-size（统计八行标签与数值、图鉴进度条、收集率）。
  // 本用例锁住三个代表面板的字号确实放大，且 130% 下不横向溢出。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const res = await page.evaluate(`(async () => {
      const w = (ms) => new Promise((res) => setTimeout(res, ms));
      document.documentElement.style.setProperty("--ui-scale", "1");
      window.__game.newGame(); await w(700);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      window.__game.gotoNode("letter_1"); await w(400);
      const rows = [], overflow = [];
      const probe = async (menu, sels) => {
        document.querySelector(".overlay-close")?.click(); await w(200);
        document.querySelector('#top-bar button[data-menu="' + menu + '"]')?.click(); await w(800);
        for (const sel of sels) {
          const el = document.querySelector(".overlay-body " + sel) || document.querySelector(sel);
          if (!el) { rows.push({ menu, sel, missing: true }); continue; }
          const at = async (sc) => { document.documentElement.style.setProperty("--ui-scale", String(sc)); await w(340);
            return Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10; };
          const a = await at(1), b = await at(1.3);
          rows.push({ menu, sel, s100: a, s130: b, follows: Math.abs(b - a * 1.3) < 1.3 });
        }
        document.documentElement.style.setProperty("--ui-scale", "1.3"); await w(340);
        const body = document.getElementById("overlay-body");
        const panel = document.querySelector(".overlay-panel");
        const pr = panel.getBoundingClientRect();
        const over = [...body.querySelectorAll("div,span")].filter((e) => e.getBoundingClientRect().width > 0)
          .map((e) => Math.round(Math.max(0, e.getBoundingClientRect().right - pr.right - 1)))
          .filter((x) => x > 1).length;
        overflow.push({ menu, h: Math.max(0, body.scrollWidth - body.clientWidth), over });
        document.documentElement.style.setProperty("--ui-scale", "1");
      };
      await probe("cg", [".cg-title", ".cg-heroine"]);
      await probe("stats", ["span"]);
      await probe("flowchart", [".flow-group-title", ".flow-node"]);
      // v3.5.237 缺陷②：panels.js 闭包里的 SCRIPT 曾是 main bundle 的空占位，
      // 统计分母恒 0（显示「2 / 0」）、流程图 8 组节点列表全空。现改 getScript() 重取 window.SCRIPT。
      document.querySelector(".overlay-close")?.click(); await w(200);
      document.querySelector('#top-bar button[data-menu="stats"]')?.click(); await w(700);
      const statsTxt = document.getElementById("overlay-body").textContent.replace(/\s+/g, " ");
      // 不用正则字面量（模板串里 \d 会被当无效转义），直接切串：'剧情进度 2 / 637 结局收集 …'
      const afterProgress = (statsTxt.split("剧情进度")[1] || "").trim();
      const statsTotal = Number((afterProgress.split("/")[1] || "").trim().split(" ")[0] || 0);
      document.querySelector(".overlay-close")?.click(); await w(200);
      document.querySelector('#top-bar button[data-menu="flowchart"]')?.click(); await w(700);
      const nodeCount = document.querySelectorAll("#overlay-body .flow-node").length;
      document.querySelector(".overlay-close")?.click(); await w(200);
      return { rows, overflow, statsTotal, nodeCount };
    })()`);
    const badRows = res.rows.filter((r) => r.missing || !r.follows);
    const badOv = res.overflow.filter((o) => o.h !== 0 || o.over !== 0);
    const scriptOk = res.statsTotal > 100 && res.nodeCount > 10;
    record("CG/统计/流程图/图鉴字号跟随界面字号 + 统计分母与流程图节点非空（320×480，6 处 + 3 面板 + 脚本注入）",
      badRows.length === 0 && badOv.length === 0 && scriptOk,
      { rows: res.rows, badRows, overflow: res.overflow, badOv, statsTotal: res.statsTotal, nodeCount: res.nodeCount });
    await ctx.close();
  }

  // 1ah 玩法层内容溢出时就地获得滚动（v3.5.240）
  // 背景：「浮层可滚」只写在 @media (max-height:600px) 里（v3.5.193/194/196 的窄高屏遗产）。
  // 1366×768 笔记本去掉浏览器 UI 后视口约 620、Windows 125% 缩放同理：jigsaw 内容 651px 溢出 31px，
  // flag 638、weave/mirror 630，而 overflow 仍是 visible——底部「确认」整块在屏外，滚轮也滚不动，
  // 玩家只能「跳过这个玩法」。现在 createShell 实测内容高度，溢出 >2px 且 overflow-y 仍 visible 时补
  // 内联滚动与顶对齐，溢出消失即撤掉。
  // 三条断言：①620 高的桌面窗口下四个玩法都启用滚动，滚到底「确认」进视口且中心点命中自己；
  //           ②1440×900 的充裕窗口一个都不该触发（否则等于把居中布局改坏）；
  //           ③320×480 仍走 CSS 矮屏分支，不该被 JS 重复接管（无 gkFit 标记）。
  {
    /* 用 weave / mirror / flag 当样本：这三层内容高度与局内状态无关（1366×620 稳定溢出 67/67/84px）。
       jigsaw 的棋盘尺寸随碎片配置变化，同一视口有时溢 31px、有时一屏装得下，不适合当固定断言。 */
    const probeKinds = [
      ["weave", "d12_weave"], ["mirror", "d13_mirror"], ["flag", "d15_flag"],
    ];
    const runAt = async (vw, vh) => {
      const { ctx, page } = await openPage({ viewport: { width: vw, height: vh } });
      const out = await page.evaluate(`(async () => {
        const w = (ms) => new Promise((res) => setTimeout(res, ms));
        window.__game.newGame(); await w(700);
        document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
        const rows = [];
        for (const kind of ${JSON.stringify(probeKinds.map((k) => k[1]))}) {
          document.querySelectorAll("#game > .game-layer, #game > .game-help-bar").forEach((e) => e.remove());
          window.__game.gotoNode(kind);
          /* 玩法包是懒加载 chunk：jigsaw 首次进入 1200ms 时层里还只有一个空壳（over=0、无按钮），
             直接测会误判「不溢出、不需要滚动」。这里等到层内真的出现按钮再量（最多 5 秒）。 */
          let layer = null;
          for (let i = 0; i < 25; i++) {
            await w(200);
            const cur = document.querySelector("#game > .game-layer");
            if (cur && cur.querySelector("button")) { layer = cur; break; }
          }
          if (!layer) { rows.push({ kind, noLayer: true }); continue; }
          await w(900);   // 拼图/编织这类玩法拿到按钮后还会继续画格子，等布局稳定再量
          const over = layer.scrollHeight - layer.clientHeight;
          const fit = layer.dataset.gkFit || "";
          const ovY = getComputedStyle(layer).overflowY;
          let clickable = null, inView = null;
          if (over > 2) {
            layer.scrollTop = layer.scrollHeight; await w(240);
            const btn = [...layer.querySelectorAll("button")].filter((x) => x.offsetParent !== null)
              .find((x) => /确认|完成/.test((x.textContent || "").trim()));
            if (btn) {
              const r = btn.getBoundingClientRect();
              const hit = document.elementFromPoint(
                Math.min(innerWidth - 2, Math.max(1, (r.left + r.right) / 2)),
                Math.min(innerHeight - 2, Math.max(1, (r.top + r.bottom) / 2)));
              inView = r.top >= 0 && r.bottom <= innerHeight;
              clickable = !!hit && (btn === hit || btn.contains(hit));
            }
          }
          rows.push({ kind: layer.id, over, fit, ovY, inView, clickable });
        }
        return rows;
      })()`);
      await ctx.close();
      return out;
    };
    const tiny = await runAt(1366, 620);
    const big = await runAt(1440, 900);
    const phone = await runAt(320, 480);
    const tinyOk = tiny.length === 3 && tiny.every((r) => r.fit === "1" && r.ovY === "auto" && r.inView === true && r.clickable === true);
    const bigOk = big.length === 3 && big.every((r) => !r.fit && r.over <= 2);
    const phoneOk = phone.length === 3 && phone.every((r) => !r.fit && r.ovY === "auto");
    record("玩法层内容溢出时就地获得滚动（1366×620 三种玩法「确认」滚进视口且可点、1440×900 不触发）", tinyOk && bigOk && phoneOk,
      { tiny, big, phone });
  }

  // 1ai 日期条与心跳条跟随「界面字号」（v3.5.242）
  // 背景：v3.5.209 把 heartbeat 压成一排徽章时把女主名写死 10px、心形 9px；#day-bar 在 ≤480px 分支写死 11px。
  // 界面字号调到 130%（正文 22px）时这三处一动不动，等于「第几日·早中晚」和「谁的好感」是屏上最小、最该读的字。
  // 现在全部 calc(Npx * var(--ui-scale,1))，历史/回响筛选按钮也补了字号（原来是 UA 默认 13.3px）。
  // 三条断言：①320×480@130% 三处字号放大且日期条与心跳条不重叠、不横向溢出；
  //           ②同视口 @100% 数值与旧版一致（11/10/9），确认放大只发生在高 DPI 缩放档；
  //           ③1366×620@130% 桌面排布同样跟随（心跳条改竖排三行时不能挤爆右侧栏）。
  {
    const pick = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__game.newGame(); await w(700);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const day = document.getElementById("day-bar"), hb = document.getElementById("heart-bar");
      const name = hb.querySelector(".heart-name"), hearts = hb.querySelector(".heart-hearts");
      const R = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width }; };
      const dR = R(day), hR = R(hb);
      document.querySelector('#top-bar button[data-menu="history"]')?.click(); await w(600);
      const tab = document.querySelector('#overlay button[data-tab="dialog"]');
      const tabFs = tab ? parseFloat(getComputedStyle(tab).fontSize) : null;
      document.querySelector("#overlay .overlay-close, #overlay button[data-close]")?.click(); await w(200);
      const hit = (a, b2) => !(a.r <= b2.l || a.l >= b2.r || a.b <= b2.t || a.t >= b2.b);
      return { day: parseFloat(getComputedStyle(day).fontSize), name: parseFloat(getComputedStyle(name).fontSize),
        hearts: parseFloat(getComputedStyle(hearts).fontSize), tabFs,
        overlap: hit(dR, hR), dayFit: dR.l >= 0 && dR.r <= innerWidth,
        heartFit: hR.l >= 0 && hR.r <= innerWidth, heartOverflow: hb.scrollWidth - hb.clientWidth };
    })()`;
    const near = (a, b2) => Math.abs(a - b2) <= 0.35;

    const ctx1 = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const big = await ctx1.page.evaluate(`(async () => {
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      return ${pick};
    })()`);
    await ctx1.ctx.close();

    const ctx2 = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const base = await ctx2.page.evaluate(pick);
    await ctx2.ctx.close();

    const ctx3 = await openPage({ viewport: { width: 1366, height: 620 } });
    const desk = await ctx3.page.evaluate(`(async () => {
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      return ${pick};
    })()`);
    await ctx3.ctx.close();

    const bigOk = near(big.day, 14.3) && near(big.name, 13) && near(big.hearts, 11.7)
      && big.tabFs !== null && near(big.tabFs, 16.9)
      && !big.overlap && big.dayFit && big.heartFit && big.heartOverflow <= 0;
    const baseOk = near(base.day, 11) && near(base.name, 10) && near(base.hearts, 9) && !base.overlap;
    // v3.5.410：宽屏基础档 #day-bar 的 14px 已改成 calc(14px * var(--ui-scale, 1))，
    // 1366×620@130% 实测 18.2（原断言写 14 = 当时宽屏档写死不跟随）。实测无重叠、两端在视口内。
    const deskOk = near(desk.day, 18.2) && near(desk.name, 16.9) && near(desk.hearts, 14.3)
      && !desk.overlap && desk.dayFit && desk.heartFit && desk.heartOverflow <= 0;
    record("日期条与心跳条跟随界面字号（130% 下 14.3/13/11.7px 且 320×480 不重叠、100% 仍为旧值）", bigOk && baseOk && deskOk,
      { big, base, desk });
  }

  // 1aj 关键词卡片与关于页跟随「界面字号」（v3.5.243）
  // 背景：v3.5.242 只扫了标题页/对白屏/六个面板，漏掉两处玩家真的要读的字——
  // 关键词面板每张卡的「关键词 · 诗雨」12px 与描述「尚未发现」12px、卡名 16px；
  // 关于页「版本更新」折叠标题 12px、反馈说明 12px、「✉ 反馈建议 · 邮件直达」13px。
  // 130% 下列表正文已是 20.8px，这些仍原值，等于关键词图鉴读不清「这是什么卡」。
  // 断言：①390×844@130% 两处按比例放大（15.6 / 20.8 / 15.6、15.6 / 16.9），面板零横向溢出；
  //       ②同视口@100% 仍是旧值（12 / 16 / 12、12 / 13），确认默认观感未变。
  {
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const fs = (sel) => { const e = document.querySelector(sel); return e ? +parseFloat(getComputedStyle(e).fontSize).toFixed(1) : null; };
      const out = {};
      // 关于页（标题页入口，懒加载 js/ui/about-route.js，给足预取时间）
      document.querySelector('#title-screen button[data-action="about"]')?.click();
      await w(2600);
      out.about = { sum: fs("#overlay summary"), feed: fs("#overlay a") };
      const ob = document.getElementById("overlay-body");
      out.about.ovX = ob ? ob.scrollWidth - ob.clientWidth : null;
      window.__game.closeOverlay?.(); await w(300);
      // 关键词面板
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      document.querySelector("#top-bar")?.classList.add("expanded"); await w(200);
      // v3.5.429：未解锁关键词已压成「一行锁位 chip」（没有 .g-desc），
      // 这张卡的字号三件套必须从**解锁卡**上量，否则 desc 取到 null、用例假红。
      Object.keys(window.KEYWORDS || {}).slice(0, 1).forEach((k) => window.Saves.unlockKeyword(k));
      document.querySelector('#top-bar button[data-menu="keywords"]')?.click(); await w(900);
      out.kw = { type: fs(".gallery-card.unlocked .g-type"), title: fs(".gallery-card.unlocked .g-title"), desc: fs(".gallery-card.unlocked .g-desc") };
      const kb = document.getElementById("overlay-body");
      out.kw.ovX = kb ? kb.scrollWidth - kb.clientWidth : null;
      window.__game.closeOverlay?.(); await w(200);
      return out;
    })()`;
    const near = (a, b2) => a !== null && Math.abs(a - b2) <= 0.4;

    const c1 = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const big = await c1.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","1.3"); return ${probe}; })()`);
    await c1.ctx.close();

    const c2 = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const base = await c2.page.evaluate(probe);
    await c2.ctx.close();

    const bigOk = near(big.about.sum, 15.6) && near(big.about.feed, 16.9)
      && near(big.kw.type, 15.6) && near(big.kw.title, 20.8) && near(big.kw.desc, 15.6)
      && big.about.ovX <= 0 && big.kw.ovX <= 0;
    const baseOk = near(base.about.sum, 12) && near(base.about.feed, 13)
      && near(base.kw.type, 12) && near(base.kw.title, 16) && near(base.kw.desc, 12);
    record("关键词卡片与关于页跟随界面字号（130% 下 15.6/20.8/15.6 与 15.6/16.9px、零横向溢出）", bigOk && baseOk,
      { big, base });
  }

  // 1ak 收件箱与朋友圈跟随「界面字号」（v3.5.244）
  // 背景：这两块是剧情文本的直接载体——信件的发件人/预览/时限与「未读·已回·超时」标签、
  // 朋友圈昵称/时间/正文/点赞评论条，130% 下全部保持原值（14/12/11/10px 与 14/11/14/13px）。
  // 断言：①390×844 与 320×480 @130% 两组值按比例放大且面板零横向溢出；
  //       ②同视口@100% 回到旧值，确认默认观感未变。
  // 注意：收件箱/朋友圈内容来自 Saves.getInbox()/getMoments()，新开局是空的，
  // 必须先注入一条信件与一条动态，否则面板只有「收件箱是空的」占位、选择器全 null。
  {
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const fs = (sel) => { const e = document.querySelector(sel); return e ? +parseFloat(getComputedStyle(e).fontSize).toFixed(1) : null; };
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      document.querySelector("#top-bar")?.classList.add("expanded"); await w(200);
      window.Saves.saveInbox({ id: "t_inbox_1", char: "shiyu", from: "诗雨", body: "今天下雨了，图书馆的窗一直响。你说明天会来看我，我记着了。", type: "free", deadline: 600000, hint: "写一句话" });
      const m = (window.MOMENTS || [])[0];
      if (m) window.Saves.addMoment(m.id);
      await w(300);
      const out = {};
      document.querySelector('#top-bar button[data-menu="inbox"]')?.click(); await w(1000);
      out.inbox = { from: fs(".inbox-from"), preview: fs(".inbox-preview"), meta: fs(".inbox-meta"), tag: fs(".inbox-tag") };
      const ib = document.getElementById("overlay-body");
      out.inbox.ovX = ib ? ib.scrollWidth - ib.clientWidth : null;
      window.__game.closeOverlay?.(); await w(400);
      document.querySelector('#top-bar button[data-menu="moments"]')?.click(); await w(1000);
      out.moments = { name: fs(".moment-name"), time: fs(".moment-time"), text: fs(".moment-text"), act: fs(".moment-actions") };
      const mb = document.getElementById("overlay-body");
      out.moments.ovX = mb ? mb.scrollWidth - mb.clientWidth : null;
      window.__game.closeOverlay?.(); await w(200);
      return out;
    })()`;
    const near = (a, b2) => a !== null && Math.abs(a - b2) <= 0.4;

    const results = [];
    for (const [VW, VH] of [[390, 844], [320, 480]]) {
      const c1 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const big = await c1.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","1.3"); return ${probe}; })()`);
      await c1.ctx.close();
      const c2 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const base = await c2.page.evaluate(probe);
      await c2.ctx.close();
      results.push({ VW, VH, big, base });
    }
    /* v3.5.309 起矮屏档（max-height:560px，320×480 命中）把收件箱字号压到 12/11/10 —— 单条高度
       106 → 56 的主要来源之一，所以两档的期望值必须分开写：390×844 仍是 14/12/11，320×480 是 12/11/10。
       朋友圈字号两档一致（只压了头像与行距），期望不变。 */
    const EXP = {
      844: { base: { from: 14, preview: 12, meta: 11, tag: 10, name: 14, time: 11, text: 14, act: 13 },
             big:  { from: 18.2, preview: 15.6, meta: 14.3, tag: 13, name: 18.2, time: 14.3, text: 18.2, act: 16.9 } },
      480: { base: { from: 12, preview: 11, meta: 10, tag: 10, name: 14, time: 11, text: 14, act: 13 },
             big:  { from: 15.6, preview: 14.3, meta: 13, tag: 13, name: 18.2, time: 14.3, text: 18.2, act: 16.9 } },
    };
    const matchSet = (got, exp) => near(got.inbox.from, exp.from) && near(got.inbox.preview, exp.preview)
      && near(got.inbox.meta, exp.meta) && near(got.inbox.tag, exp.tag)
      && near(got.moments.name, exp.name) && near(got.moments.time, exp.time)
      && near(got.moments.text, exp.text) && near(got.moments.act, exp.act);
    const bigOk = results.every(({ VH, big }) => matchSet(big, EXP[VH].big) && big.inbox.ovX <= 0 && big.moments.ovX <= 0);
    const baseOk = results.every(({ VH, base }) => matchSet(base, EXP[VH].base));
    record("收件箱与朋友圈跟随界面字号（390 档 130% 18.2/15.6/14.3/13、320 矮屏档 15.6/14.3/13；零横向溢出）", bigOk && baseOk,
      { results });
  }

  // 1al 结局屏小字与顶栏未读角标跟随「界面字号」（v3.5.245）
  // 背景：结局屏上「⟲ 第 N 次循环 · 关键词与记忆将被保留」13px 与心动小结 14px 是内联写死；
  // 前者是玩家判断「重开会保留什么」的唯一提示，后者是本局好感小结，130% 下仍小于正文。
  // 顶栏未读角标 #inbox-badge 更极端：16px 高容器 + 10px 字号 + 16px 行高 + 8px 圆角全写死。
  // 断言：①循环提示与心动小结按比例放大（16.9/18.2px），100% 回到 13/14px；
  //       ②角标字号、高、圆角一起放大（13/20.8/10.4px），宽度足以容「9+」，且不越出顶栏上沿；
  //       ③390×844 结局屏零横向溢出。
  // 注意：角标平时是 hidden（display:none，rect 全 0），必须先 newGame 关掉教程让顶栏可见，
  // 再手动去掉 hidden 才能量到真实尺寸；直接量会得到 0 而看不出问题。
  {
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const fs = (sel) => { const e = document.querySelector(sel); return e ? +parseFloat(getComputedStyle(e).fontSize).toFixed(1) : null; };
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      document.querySelector("#top-bar")?.classList.add("expanded"); await w(150);
      const out = {};
      const badge = document.getElementById("inbox-badge");
      const btn = document.getElementById("btn-inbox");
      if (badge && btn) {
        badge.textContent = "9+";
        badge.classList.remove("hidden");
        await w(120);
        const cs = getComputedStyle(badge);
        const rb = badge.getBoundingClientRect();
        const rt = (btn.parentElement || btn).getBoundingClientRect();
        out.badge = { fs: +parseFloat(cs.fontSize).toFixed(1), w: +rb.width.toFixed(1), h: +rb.height.toFixed(1),
          rad: cs.borderRadius, lh: cs.lineHeight, clippedTop: rb.top < rt.top - 0.5 };
      }
      // 顶栏保持展开会挡住转屏，量完角标先收起
      document.getElementById("top-bar")?.classList.remove("expanded"); await w(200);
      window.__game.gotoNode("sy_ending_good");
      // 结局屏与两行小结都是 showEnding() 里动态创建的，必须等它们出现再量（定长 sleep 不可靠）
      const waitFor = async (sel, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (document.querySelector(sel)) return true; await w(120); } return false; };
      const shown = await waitFor("#ending-screen:not(.hidden)", 8000);
      if (!shown) { out.endMissing = true; return out; }
      await waitFor("#ending-loop-hint", 2000);
      out.loop = fs("#ending-loop-hint");
      out.aff = fs("#ending-affection");
      const scr = document.getElementById("ending-screen");
      out.ovX = scr ? scr.scrollWidth - scr.clientWidth : null;
      return out;
    })()`;
    const near = (a, b2) => a !== null && a !== undefined && Math.abs(a - b2) <= 0.4;
    const results = [];
    for (const [VW, VH] of [[390, 844], [320, 480]]) {
      const c1 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const big = await c1.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","1.3"); return ${probe}; })()`);
      await c1.ctx.close();
      const c2 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const base = await c2.page.evaluate(probe);
      await c2.ctx.close();
      results.push({ VW, VH, big, base });
    }
    const bigOk = results.every(({ big }) => near(big.loop, 16.9) && near(big.aff, 18.2)
      && near(big.badge?.fs, 13) && near(big.badge?.h, 20.8) && big.badge?.rad === "10.4px"
      && big.badge?.w >= 20 && big.badge?.clippedTop === false && big.ovX <= 0);
    const baseOk = results.every(({ base }) => near(base.loop, 13) && near(base.aff, 14)
      && near(base.badge?.fs, 10) && near(base.badge?.h, 16) && base.badge?.rad === "8px");
    record("结局屏循环提示/心动小结与未读角标跟随界面字号（130% 下 16.9/18.2px、角标 13px 20.8 高）", bigOk && baseOk, { results });
  }

  // 1am 玩法层状态信息行跟随「界面字号」（v3.5.246）
  // 背景：浮在玩法画布上的胶囊标签（`.bt-info`「剩余 3 次」、`.ln-info`「焦距 42」等）是 13px 写死，
  // 而同一浮层里说明栏已 16.9px、对白 22.1px；玩家读不出「还差几步」就不知道要不要继续。
  // 断言：①两个代表玩法 @130% 的 .xx-info 为 16.9px 且 right 不越出视口；②@100% 回到 13px。
  // 注意：玩法层是懒加载的，进节点后要等 .gh-modal 出现再关说明栏，随即等 250ms 让布局稳定；
  //      说明栏没关会盖住信息行，`getComputedStyle` 仍能读到字号但 rect 会失真。
  {
    const CASES = [["d7_bottle", ".bt-info"], ["d9_lens", ".ln-info"]];
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const out = {};
      for (const [node, sel] of ${JSON.stringify(CASES)}) {
        window.__game.gotoNode(node); await w(2600);
        document.querySelector(".gh-modal button")?.click(); await w(280);
        const e = document.querySelector(sel);
        if (!e) { out[node] = null; continue; }
        const r = e.getBoundingClientRect();
        out[node] = { fs: +parseFloat(getComputedStyle(e).fontSize).toFixed(1),
          w: Math.round(r.width), rightInView: r.right <= innerWidth + 0.5, leftInView: r.left >= -0.5 };
      }
      return out;
    })()`;
    const near = (a, b2) => a !== null && a !== undefined && Math.abs(a - b2) <= 0.4;
    const results = [];
    for (const [VW, VH] of [[390, 844], [320, 480]]) {
      const c1 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const big = await c1.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","1.3"); return ${probe}; })()`);
      await c1.ctx.close();
      const c2 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const base = await c2.page.evaluate(probe);
      await c2.ctx.close();
      results.push({ VW, VH, big, base });
    }
    const bigOk = results.every(({ big }) => CASES.every(([node]) =>
      near(big[node]?.fs, 16.9) && big[node]?.rightInView === true && big[node]?.leftInView === true));
    const baseOk = results.every(({ base }) => CASES.every(([node]) => near(base[node]?.fs, 13)));
    record("玩法层状态信息行跟随界面字号（130% 下 16.9px 且在视口内）", bigOk && baseOk, { results });
  }

  // 1an 玩法层按钮与解读文本跟随「界面字号」（v3.5.247）
  // 背景：每个玩法都有自己的操作按钮（确认/重置/就这色/收光）与玩完后的解读文本，
  // games.css 里桌面写 14~15px、@media(max-width:768px) 再降到 13px，130% 下按钮文字仍是 13px。
  // 断言：①两个玩法 @130% 的 .xx-confirm 放大到 16.9px、文字未被裁（scrollWidth<=clientWidth+1）；
  //       ②@100% 回到 13px 且无裁切。
  // 注意：d9_lens 在 320×480 下按钮本就在视口外（@100% 同样），属既有问题，因此不放进 320 的 inView 断言。
  {
    const CASES = [["d7_bottle", ".bt-confirm"], ["d13_lantern", ".la-confirm"]];
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const out = {};
      for (const [node, sel] of ${JSON.stringify(CASES)}) {
        window.__game.gotoNode(node); await w(2600);
        document.querySelector(".gh-modal button")?.click(); await w(280);
        const e = document.querySelector(sel);
        if (!e) { out[node] = null; continue; }
        const r = e.getBoundingClientRect();
        out[node] = { fs: +parseFloat(getComputedStyle(e).fontSize).toFixed(1),
          cut: e.scrollWidth > e.clientWidth + 1, w: Math.round(r.width), h: Math.round(r.height) };
      }
      return out;
    })()`;
    const near = (a, b2) => a !== null && a !== undefined && Math.abs(a - b2) <= 0.4;
    const results = [];
    for (const [VW, VH] of [[390, 844], [320, 480]]) {
      const c1 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const big = await c1.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","1.3"); return ${probe}; })()`);
      await c1.ctx.close();
      const c2 = await openPage({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
      const base = await c2.page.evaluate(probe);
      await c2.ctx.close();
      results.push({ VW, VH, big, base });
    }
    const bigOk = results.every(({ big }) => CASES.every(([node]) =>
      near(big[node]?.fs, 16.9) && big[node]?.cut === false));
    const baseOk = results.every(({ base }) => CASES.every(([node]) => near(base[node]?.fs, 13) && base[node]?.cut === false));
    record("玩法层按钮跟随界面字号（130% 下 16.9px、文字未被裁）", bigOk && baseOk, { results });
  }

  // 1ap 回信输入框字号 ≥16px（防 iOS Safari 聚焦自动放大整页）（v3.5.250）
  // 背景：iOS 规定「聚焦的输入控件字号 <16px → 自动放大视口」，且不自动缩回。
  // 引擎自由书写信件 15px、收件箱自由回复 14px*scale（@100% 即 14px），玩家一点输入框整页就跳大。
  // 断言：@100% 与 @130% 下，自由书写信件与收件箱回复两处 textarea 的计算字号都 ≥16px。
  {
    const r = [];
    for (const SC of ["1", "1.3"]) {
      const c = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const out = await c.page.evaluate(`(async () => {
        const w = (ms) => new Promise((r) => setTimeout(r, ms));
        document.documentElement.style.setProperty("--ui-scale", "${SC}");
        localStorage.setItem("sakura_help_seen_v1", "[]");
        window.__game.newGame(); await w(800);
        document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
        const free = Object.keys(window.SCRIPT).find((k) => window.SCRIPT[k]?.letter?.type === "free");
        if (!free) return { err: "no free letter node" };
        window.__game.gotoNode(free); await w(2000);
        const ta = document.querySelector("#choices textarea");
        const fs = ta ? parseFloat(getComputedStyle(ta).fontSize) : 0;
        return { node: free, fs: +fs.toFixed(1) };
      })()`);
      await c.ctx.close();
      r.push({ SC, ...out });
    }
    record("回信输入框字号 ≥16px（iOS 聚焦不放大整页）", r.every((x) => !x.err && x.fs >= 16), r);
  }

  // 1aq 矮屏「画布即操作区」的玩法画布封顶（320×480 首屏内可交互）（v3.5.250）
  // 背景：指南针/摆锤/星盘/天平/星象一类玩法把 canvas 写死 280~460 高，@130% 下 320×480 首屏放不下，
  // 画布底部与滑杆/筹码被挤出视口——而画布本身就是要拖/要点的操作区，滚到一半反而看不到全貌。
  // 断言：五个玩法在 320×480 @130% 下，所有 canvas 与按钮、滑杆、筹码的 rect 都在首屏内。
  {
    const CASES = ["d8_compass", "d8_balance", "d8_pendulum", "d10_astrolabe", "d10_eclipse"];
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      localStorage.setItem("sakura_help_seen_v1", "[]");
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const out = {};
      for (const node of ${JSON.stringify(CASES)}) {
        window.__game.gotoNode(node); await w(2400);
        document.querySelector(".gh-modal button")?.click(); await w(200);
        const layer = [...document.querySelectorAll("#game > *")].filter((e) => /-layer$/.test(e.id || "") && !/bg-layer|char-layer|clue-layer/.test(e.id)).pop();
        if (!layer) { out[node] = null; continue; }
        layer.scrollTop = 0;
        const els = [...layer.querySelectorAll("canvas,button,input,[class*='item'],[class*='chip']")].filter((x) => x.offsetParent !== null);
        out[node] = { n: els.length, out: els.map((x) => {
          const q = x.getBoundingClientRect();
          const ok = q.top >= -0.5 && q.bottom <= innerHeight + 0.5;
          return ok ? null : (x.className || x.tagName) + "@" + Math.round(q.top) + "~" + Math.round(q.bottom);
        }).filter(Boolean) };
      }
      return out;
    })()`);
    await c.ctx.close();
    const ok = CASES.every((n) => r[n] && r[n].n > 0 && r[n].out.length === 0);
    record("矮屏画布即操作区的玩法首屏完整（画布/滑杆/筹码都在视口内）", ok, r);
  }

  // 1ar 横屏矮屏（844×390 @130%）玩法操作元素首屏完整（v3.5.251）
  // 背景：横屏 390 高时画布普遍 360~440 高（雨声/风筝/齿轮滑杆等），滑杆与画布底部全在视口外；
  // 触碰玩法立绘按原比例撑到 1000px 高，热区「手」掉到 527~618；涂鸦「完成」落 434~474。
  // 断言：六个代表玩法在 844×390 @130% 下，canvas / input / button / hotspot 的 rect 都在首屏内。
  {
    const CASES = ["d4_rain", "d11_gear", "d6_kite", "d2_library_doodle", "d4_touch", "d4_astronomy"];
    const c = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      localStorage.setItem("sakura_help_seen_v1", "[]");
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const out = {};
      for (const node of ${JSON.stringify(CASES)}) {
        window.__game.gotoNode(node); await w(2400);
        document.querySelector(".gh-modal button")?.click(); await w(200);
        const layer = [...document.querySelectorAll("#game > *")].filter((e) => /-layer$/.test(e.id || "") && !/bg-layer|char-layer|clue-layer/.test(e.id)).pop();
        if (!layer) { out[node] = null; continue; }
        const scrollHost = [...layer.querySelectorAll("*")].find((e) => e.scrollHeight > e.clientHeight + 2) || layer;
        scrollHost.scrollTop = 0;
        const els = [...layer.querySelectorAll("canvas,input,button,[class*='hotspot']")].filter((x) => x.offsetParent !== null);
        out[node] = { n: els.length, out: els.map((x) => {
          const q = x.getBoundingClientRect();
          const ok = q.top >= -0.5 && q.bottom <= innerHeight + 0.5;
          return ok ? null : (x.className || x.tagName) + "@" + Math.round(q.top) + "~" + Math.round(q.bottom);
        }).filter(Boolean) };
      }
      return out;
    })()`);
    await c.ctx.close();
    const ok = CASES.every((n) => r[n] && r[n].n > 0 && r[n].out.length === 0);
    record("横屏矮屏（844×390）玩法操作元素首屏完整", ok, r);
  }

  // 1bb 新手教程「开始故事」按钮不再盖住教程正文（v3.5.262）
  // 背景：v3.5.236 为兜住超高卡片把按钮做成 position:sticky;bottom:0 吸底，320×480 @130% 实测按钮
  //       浮在列表上，第 3 条（S 快存 / A 自动播放）与第 4 条（顶栏回看）被整块盖住，滚到底也读不全。
  // 断言：① 卡片底边在视口内；② 列表滚到底后最后一条完全落在按钮上方；
  //       ③ 按钮中心命中按钮本身；④ 列表可视区内的条目中心都命中条目自身（不被按钮压住）。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1000);
      const card = document.querySelector("#tutorial-layer .tutorial-card");
      if (!card) return { err: "no tutorial card" };
      const list = card.querySelector(".tutorial-list");
      const btn = card.querySelector(".tutorial-ok");
      const lis = [...list.querySelectorAll("li")];
      list.scrollTop = list.scrollHeight; await w(160);
      const q = (x) => { const b = x.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; };
      const lr = list.getBoundingClientRect();
      const covered = lis.filter((li) => {
        const rr = li.getBoundingClientRect();
        if (rr.top < lr.top - 1 || rr.bottom > lr.bottom + 1) return false;
        const el = document.elementFromPoint(rr.left + 6, rr.top + rr.height / 2);
        return !(el && li.contains(el));
      }).length;
      const br = btn.getBoundingClientRect();
      const hitBtn = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2) === btn;
      return { card: q(card), btn: q(btn), lastLi: q(lis[lis.length - 1]), vh: innerHeight, covered, hitBtn,
        scrollable: list.scrollHeight > list.clientHeight + 2 };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.card.b <= r.vh && r.hitBtn && r.covered === 0
      && r.lastLi.b <= r.btn.t + 1;
    record("教程层「开始故事」按钮不压正文、四条读得到", ok, r);
  }

  // 1ba 矮屏横屏说明栏改模态 + 收起后单行胶囊，不再整片盖住玩法（v3.5.261）
  // 背景：844×390 宽 >480 时不走模态，说明栏是左上 340px 浮卡、高 208~228px，
  //       实测 d3_scentmem 有 9 个卡片/可点元素被它拦住点击（elementFromPoint 命中说明栏），
  //       letter_2_pre 两张笔迹卡点不到；收起后还是 132×106 两行卡，压住提示句左半与首张卡。
  // 断言：① 首次进入存在遮罩 .gh-scrim 且说明栏是 gh-modal；
  //       ② 点「知道了」后说明栏高度 ≤ 48（单行胶囊）、提示句顶边 ≥ 胶囊底边、首张卡中心命中卡片本身。
  {
    const c = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(300);
      window.__game.gotoNode?.("d3_scentmem"); await w(1800);
      const bar0 = document.querySelector(".game-help-bar");
      const modal = { hasScrim: !!document.querySelector(".gh-scrim"), cls: bar0 ? bar0.className : "" };
      const known = [...document.querySelectorAll(".gh-modal button")].find((b) => b.textContent.trim() === "知道了");
      if (known) known.click(); else return { err: "no 知道了", modal };
      await w(600);
      const bar = document.querySelector(".game-help-bar");
      const prompt = document.querySelector(".sm-prompt");
      const card = document.querySelector(".sm-card");
      const q = (x) => { const b = x.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      let hit = null;
      if (card) {
        const k = card.getBoundingClientRect();
        const el = document.elementFromPoint(Math.min(k.left + k.width / 2, innerWidth - 1), Math.min(k.top + k.height / 2, innerHeight - 1));
        hit = el ? (el.className || "").toString() : null;
      }
      return { modal, bar: bar ? q(bar) : null, barCls: bar ? bar.className : "",
        prompt: prompt ? q(prompt) : null, hit, scrimGone: !document.querySelector(".gh-scrim") };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.modal.hasScrim && /gh-modal/.test(r.modal.cls) && r.scrimGone
      && r.bar && r.bar.h <= 48 && r.prompt && r.bar.b <= r.prompt.t
      && typeof r.hit === "string" && /sm-card/.test(r.hit);
    record("矮屏横屏说明栏走模态、收起后单行胶囊不压玩法", ok, r);
  }

  // 1az 矮屏玩法层给说明栏让出顶部、笔迹帮助不再提不存在的「确定」（v3.5.260）
  // 背景：@media (max-height:600px) 里玩法层 padding-top 只有 14px，而收起胶囊占 10~54px，
  //       320×480 下时光胶囊的提示句「给明天的自己写一句话——」被整条盖住、输入框上边框被切。
  //       另一处：handwriting 的帮助最后一步写着「选好点「确定」」，但这个玩法点卡片就直接跳，没有确定键。
  // 断言：① 320×480 @130% 进 d4_timecapsule，提示句顶边 ≥ 胶囊底边、按钮底边在视口内；
  //       ② GAME_HELP.handwriting.last 不再出现「确定」。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      window.__game.gotoNode?.("d4_timecapsule"); await w(1800);
      document.querySelectorAll("button").forEach((b) => { if (b.textContent.trim() === "知道了") b.click(); });
      await w(700);
      const bar = document.querySelector(".game-help-bar");
      const prompt = document.querySelector(".tc-prompt");
      const actions = document.querySelector(".tc-actions");
      const layer = document.querySelector(".timecapsule-layer");
      if (!bar || !prompt || !actions) return { err: "missing node" };
      const q = (x) => { const b = x.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      return {
        bar: q(bar), prompt: q(prompt), actions: q(actions), vh: innerHeight,
        padTop: layer ? getComputedStyle(layer).paddingTop : "",
        helpLast: (window.GAME_HELP && window.GAME_HELP.handwriting || {}).last || "",
      };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.bar.b <= r.prompt.t && r.actions.b <= r.vh + 1
      && r.padTop !== "14px" && !/确定/.test(r.helpLast);
    record("矮屏玩法顶部给说明栏让位、笔迹帮助不提不存在的「确定」", ok, r);
  }

  // 1ay 「怎么玩」收起胶囊在 320 宽下并成一行，热区不互相压住（v3.5.259）
  // 背景：.collapsed 的 head 是 flex:1 1 auto，会把整行吃满（320 下 232px），跳过键被挤到第二行，
  //       胶囊高 84px 压住玩法首行卡片；展开键用负 margin 撑 40px 热区，6px 列间距下与跳过键重叠 4px。
  // 断言：bar 高 ≤ 48；head 与 skip 顶端对齐（同一行）；toggle 右边缘 ≤ skip 左边缘。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      window.__game.gotoNode?.("d3_scentmem"); await w(1800);
      document.querySelectorAll("button").forEach((b) => { if (b.textContent.trim() === "知道了") b.click(); });
      await w(700);
      const bar = document.querySelector(".game-help-bar");
      if (!bar) return { err: "no bar" };
      const head = bar.querySelector(".gh-head"), skip = bar.querySelector(".gh-skip"), tog = bar.querySelector(".gh-toggle");
      const q = (x) => { const b = x.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height) }; };
      return { bar: q(bar), head: q(head), skip: q(skip), toggle: q(tog), icon: bar.querySelector(".gh-icon") ? getComputedStyle(bar.querySelector(".gh-icon")).display : "none" };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.bar.h <= 48 && r.head.t === r.skip.t && r.toggle.r <= r.skip.l - 1 && r.icon === "none";
    record("「怎么玩」收起胶囊 320 宽单行、展开键热区不压跳过键", ok, r);
  }

  // 1ax 笔迹选择卡在 320 宽下排成两列，第三张不被切、触屏不显示空预览框（v3.5.258）
  // 背景：三张 .hw-style 写死 200px，320 宽容器净宽 272px 只能一列到底，第三张「迟疑」落到视口下沿；
  //       .hw-preview 只在桌面 hover 才有内容，触屏上是一个 50×70 的空框。
  // 断言：首行两张卡顶端对齐；第三张卡底边在视口内；触屏下 .hw-preview 不可见（display:none）。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      window.__game.gotoNode?.("letter_2_pre"); await w(1800);
      document.querySelectorAll("button").forEach((b) => { if (b.textContent.trim() === "知道了") b.click(); });
      await w(600);
      const cards = [...document.querySelectorAll(".hw-style")];
      if (cards.length < 3) return { err: "no cards", n: cards.length };
      const rects = cards.map((x) => x.getBoundingClientRect());
      const tops = rects.map((q) => Math.round(q.top));
      const firstRow = tops.filter((t) => t === tops[0]).length;
      const lastBottom = Math.round(Math.max(...rects.map((q) => q.bottom)));
      const prev = document.querySelector(".hw-preview");
      const layer = cards[0].closest('[class$="-layer"]');
      return {
        n: cards.length, firstRow, lastBottom, vh: innerHeight,
        prevDisplay: prev ? getComputedStyle(prev).display : "none",
        layerH: layer ? layer.scrollHeight : 0,
      };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.n >= 3 && r.firstRow >= 2 && r.lastBottom <= r.vh + 1 && r.prevDisplay === "none" && r.layerH > 0 && r.layerH < 560;
    record("笔迹选择卡 320 宽下两列、三张全见、触屏无空预览框", ok, r);
  }

  // 1aw 气味记忆卡在 320 宽下排成两列，而不是单列拉长（v3.5.257）
  // 背景：玩法层左右各 24px 内边距，320 宽时 .sm-stage 只有 258px，两张 130px 卡 + 14px gap = 274 放不下，
  // 六张卡退化成单列：层高 1040px（视口 3.2 倍），每张只剩 130px 宽、右侧大片空白，吸底「确认」压住末张卡文字。
  // 断言：320×480 @130% 下首行至少两张卡顶端对齐（真的两列）、卡片横向不越出 stage、层高 < 700。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      window.__game.gotoNode?.("d3_scentmem"); await w(1800);
      document.querySelectorAll("button").forEach((b) => { if (b.textContent.trim() === "知道了") b.click(); });
      await w(600);
      const stage = document.querySelector(".sm-stage");
      const cards = [...document.querySelectorAll(".sm-card")];
      if (!stage || cards.length < 4) return { err: "no cards", n: cards.length };
      const sr = stage.getBoundingClientRect();
      const tops = cards.map((x) => Math.round(x.getBoundingClientRect().top));
      const firstRow = tops.filter((t) => t === tops[0]).length;
      const over = cards.filter((x) => x.getBoundingClientRect().right > sr.right + 1).length;
      const layer = stage.closest('[class$="-layer"]');
      return { n: cards.length, firstRow, over, layerH: layer ? layer.scrollHeight : 0, stageW: Math.round(sr.width) };
    })()`);
    await c.ctx.close();
    const ok = !r.err && r.n >= 4 && r.firstRow >= 2 && r.over === 0 && r.layerH > 0 && r.layerH < 700;
    record("气味记忆卡 320 宽下两列排布、不越出容器、层高不失控", ok, r);
  }

  // 1av 关键词面板「✦ 收集进度」不被挤断（v3.5.256）
  // 背景：汇总条是 space-between 的两个可收缩 span，320×480 @130% 下左侧标题被压成一两个字宽，
  // 断成「✦ 收」/「集进度」，右侧计数还从「记」和「忆」中间断开。
  // 断言：左标题单行且 nowrap；右侧计数不允许在 CJK 词内断行（word-break 必须是 keep-all）。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      document.querySelector("#top-bar")?.classList.add("show");
      document.querySelector('[data-menu="keywords"]')?.click(); await w(1600);
      const title = [...document.querySelectorAll("#overlay span")].find((x) => x.textContent.includes("✦ 收集进度"));
      if (!title) return { err: "no title" };
      const head = title.parentElement;
      const counter = [...head.querySelectorAll("span")].find((x) => x.textContent.includes("关键词"));
      const cs = getComputedStyle(title), cc = counter ? getComputedStyle(counter) : null;
      const lh = parseFloat(cs.lineHeight) || 24;
      /* v3.5.422：v3.5.421 把计数改成了「三段各自 nowrap」的实现（容器本身不再 keep-all），
         这条 v3.5.256 的判据只认容器 word-break，于是对着正确实现报红。判据改为行为层：
         有分段结构时分段必须各自单行且三段 top 相同；无分段结构时才退回 word-break 判定。 */
      const segs = counter ? [...counter.querySelectorAll("span")] : [];
      const segInfo = segs.map((el) => {
        const b = el.getBoundingClientRect();
        const l2 = parseFloat(getComputedStyle(el).lineHeight) || 24;
        return { t: Math.round(b.top), h: Math.round(b.height), lines: Math.max(1, Math.round(b.height / l2)) };
      });
      const segSingleLine = segInfo.length === 3 && segInfo.every((x) => x.lines <= 1)
        && new Set(segInfo.map((x) => x.t)).size === 1;
      /* v3.5.424：segSingleLine（三段同一行）不是可靠判据 —— 三段 nowrap 且彼此紧邻、没有断行机会时，
         「同一行」恰恰是溢出状态：320×480@130% 实测整串 253px 塞进 229px，右端压到卡片边（溢出 24px）。
         改成行为层：每段各自单行且完整（含数字），且所有段右端都不超出容器内容框、容器自身无横向滚动。 */
      const segRectB = segs.map((el) => el.getBoundingClientRect());
      const ccs = counter ? getComputedStyle(counter) : null;
      const cr = counter ? counter.getBoundingClientRect() : null;
      const padR = ccs ? parseFloat(ccs.paddingRight) : 0;
      const contentRight = cr ? cr.right - padR : 0;
      const maxRight = segRectB.length ? Math.max(...segRectB.map((b) => b.right)) : 0;
      const segOverflowRight = Math.round(maxRight - contentRight);
      /* 注意：这段 evaluate 是**字符串**传进浏览器的，正则里写 \d 会在模板字符串里退化成 d，
         判据就变成「文本含小写 d」永远为假（v3.5.424 首次跑就撞上了）。用 [0-9] 避开转义坑。 */
      const segComplete = segs.length > 0 && segs.every((el) => /[0-9]/.test(el.textContent || ""));
      return {
        titleLines: Math.round(title.getBoundingClientRect().height / lh),
        titleWhiteSpace: cs.whiteSpace,
        titleW: Math.round(title.getBoundingClientRect().width),
        counterWordBreak: cc ? cc.wordBreak : "?",
        counterText: (counter?.textContent || "").trim().slice(0, 40),
        segCount: segInfo.length,
        segInfo,
        segSingleLine,
        segComplete,
        segOverflowRight,
        counterScrollW: counter ? counter.scrollWidth : -1,
        counterClientW: counter ? counter.clientWidth : -1,
      };
    })()`);
    await c.ctx.close();
    const segOk = r.segCount === 3 && r.segInfo.every((x) => x.lines <= 1) && r.segComplete
      && r.segOverflowRight <= 1 && r.counterScrollW <= r.counterClientW + 1;
    const ok = !r.err && r.titleLines <= 1 && r.titleWhiteSpace === "nowrap"
      && (segOk || r.counterWordBreak === "keep-all");
    record("关键词面板「✦ 收集进度」单行不被挤断，计数分段完整且不溢出卡片", ok, r);
  }

  // 1au 存档槽窄屏不把标题挤成竖排（v3.5.255）
  // 背景：320 宽 @130% 时「28px 槽号 + 两个按钮」把 .slot-info 压到 ~50px，中文标题一字一行。
  // 断言：每个存档槽的标题最多两行、信息区宽 ≥100px，且操作按钮不与信息区水平重叠。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      document.querySelector("#top-bar")?.classList.add("show");
      document.querySelector('[data-menu="save"]')?.click(); await w(1600);
      const slots = [...document.querySelectorAll("#overlay .save-slot")];
      const bad = [];
      for (const sl of slots) {
        const info = sl.querySelector(".slot-info");
        const title = sl.querySelector(".slot-title");
        const acts = sl.querySelector(".slot-actions");
        if (!info || !title) continue;
        const ir = info.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(title).lineHeight) || 20;
        const lines = Math.round(title.getBoundingClientRect().height / lh);
        const ar = acts ? acts.getBoundingClientRect() : null;
        const overlap = ar ? !(ar.right <= ir.left + 1 || ar.left >= ir.right - 1) && !(ar.top >= ir.bottom - 1) : false;
        if (lines > 2 || ir.width < 100 || overlap) bad.push({ n: sl.dataset.slot, w: Math.round(ir.width), lines, overlap });
      }
      return { total: slots.length, bad };
    })()`);
    await c.ctx.close();
    record("存档槽在 320×480 @130% 下标题最多两行、信息区不被按钮挤窄", r.bad.length === 0 && r.total >= 3, r);
  }

  // 1at 矮屏标题页：标题完整可见 + 首屏至少 7 个菜单按钮（v3.5.254）
  // 背景：320×480 / 844×390 @130% 下大标题 84px + 50px 外边距把 9 个按钮挤到折叠外，首屏只露 4 个。
  for (const vp of [{ width: 320, height: 480 }, { width: 844, height: 390 }]) {
    const c = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      await w(600);
      const cn = document.querySelector(".title-cn")?.getBoundingClientRect();
      const btns = [...document.querySelectorAll(".title-menu button")];
      const vis = btns.filter((x) => { const b = x.getBoundingClientRect(); return b.top >= -1 && b.bottom <= innerHeight + 1; });
      const scr = document.querySelector("#title-screen");
      return { vh: innerHeight, cnTop: cn ? Math.round(cn.top) : null, cnH: cn ? Math.round(cn.height) : 0, total: btns.length, visible: vis.length, scrollable: scr ? scr.scrollHeight > scr.clientHeight + 1 : false };
    })()`);
    await c.ctx.close();
    record(`矮屏标题页 ${vp.width}×${vp.height}：标题完整可见且首屏 ≥7 个按钮`, r.cnTop >= 0 && r.cnH > 40 && r.visible >= 7 && r.total >= 9, r);
  }

  // 1as 非玩法面板文字不被裁切（流程图节点、账号副标题）（v3.5.252）
  // 背景：流程图 `.flow-node` 原 nowrap+ellipsis，130% 下每个节点只剩十几个字加「…」，认不出是哪一幕；
  // 设置页账号副标题「账号只在需要跨设备同步时使用，本地存档不受影响」在 320 宽整行省略。
  // 断言：320×480 @130% 打开「流程图」与「设置」，面板内不出现「内容比容器宽且不横向滚动」的元素。
  {
    const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await c.page.evaluate(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(1200);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(400);
      document.querySelector("#top-bar")?.classList.add("show");
      const out = {};
      for (const m of ["flowchart", "config"]) {
        document.querySelector('[data-menu="' + m + '"]')?.click(); await w(1600);
        const ov = document.querySelector("#overlay:not(.hidden)");
        if (!ov) { out[m] = null; continue; }
        const bad = [];
        for (const el of ov.querySelectorAll("*")) {
          if (el.offsetParent === null) continue;
          const cs = getComputedStyle(el);
          if (el.scrollWidth <= el.clientWidth + 2) continue;
          if (cs.overflowX === "auto" || cs.overflowX === "scroll") continue;
          const t = (el.innerText || "").trim().replace(/\\s+/g, " ");
          // 只关心「玩家要读的成句文字」：性能计时标签（如 30ms / 100%）、极窄装饰不进断言
          if (t.length < 8 || el.clientWidth < 60) continue;
          bad.push((el.className || "").toString().split(" ")[0] + ":" + t.slice(0, 24));
        }
        out[m] = bad.slice(0, 6);
        ov.querySelector(".overlay-close")?.click(); await w(400);
      }
      return out;
    })()`);
    await c.ctx.close();
    const ok = r.flowchart && r.config && r.flowchart.length === 0 && r.config.length === 0;
    record("非玩法面板文字不被裁切（流程图节点两行折行、账号副标题窄屏折行）", ok, r);
  }

  // 1ao 矮屏（320×480）玩法主操作吸附底部（v3.5.248，v3.5.249 扩到 tuning/lens）
  // 背景：玩法层 overflow-y:auto，但 320×480 上多数玩法内容比视口高 90~470px，
  // 确认/重置落在首屏之外；玩家在拖画布/滑滑杆，不会想到滚，于是找不到「怎么结束这关」。
  // 断言：①320×480 @100% 与 @130%，三个代表玩法的按钮全部首屏可见（rect 在视口内）且点得到
  //       （elementFromPoint 命中按钮自身）；②390×844 不触发吸底（actions 仍是 static，避免桌面被改）。
  {
    // v3.5.249：把 tuning（滑块 320 画布压矮）与 lens（单确认键）也纳入——前者曾整块滑块落在首屏外
    const CASES = ["d8_compass", "d13_mosaic", "d3_scentmem", "d9_tuning", "d9_lens"];
    const probe = `(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__game.newGame(); await w(800);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      const out = {};
      for (const node of ${JSON.stringify(CASES)}) {
        window.__game.gotoNode(node); await w(2500);
        document.querySelector(".gh-modal button")?.click(); await w(300);
        const layer = [...document.querySelectorAll("#game > *")].filter((e) => /-layer$/.test(e.id || "") && !/bg-layer|char-layer|clue-layer/.test(e.id)).pop();
        if (!layer) { out[node] = null; continue; }
        const acts = [...layer.children].find((e) => (e.className || "").toString().trim().endsWith("-actions"));
        const btns = [...layer.querySelectorAll("button")].filter((x) => x.offsetParent !== null);
        const items = btns.map((x) => {
          const q = x.getBoundingClientRect();
          const cx = Math.min(innerWidth - 2, Math.max(1, q.left + q.width / 2));
          const cy = Math.min(innerHeight - 2, Math.max(1, q.top + q.height / 2));
          const hit = document.elementFromPoint(cx, cy);
          return { t: (x.textContent || "").trim().slice(0, 5),
            inView: q.top >= -0.5 && q.bottom <= innerHeight + 0.5, clicked: !!hit && (x === hit || x.contains(hit)) };
        });
        out[node] = { sticky: acts ? getComputedStyle(acts).position : null,
          btnN: items.length, out: items.filter((x) => !x.inView).map((x) => x.t),
          unclickable: items.filter((x) => !x.clicked).map((x) => x.t) };
      }
      return out;
    })()`;
    const small = [];
    for (const SC of ["1", "1.3"]) {
      const c = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
      const r = await c.page.evaluate(`(async () => { document.documentElement.style.setProperty("--ui-scale","${SC}"); return ${probe}; })()`);
      await c.ctx.close();
      small.push({ SC, r });
    }
    const c2 = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const tall = await c2.page.evaluate(probe);
    await c2.ctx.close();
    const smallOk = small.every(({ r }) => CASES.every((n) => r[n] && r[n].btnN > 0
      && r[n].out.length === 0 && r[n].unclickable.length === 0 && r[n].sticky === "sticky"));
    const tallOk = CASES.every((n) => tall[n] && tall[n].sticky === "static");
    record("矮屏玩法主操作吸附底部（320×480 下按钮首屏可见可点、桌面不触发）", smallOk && tallOk, { small, tall });
  }

  // 1ag 玩法说明栏接中文避头尾禁则（v3.5.239）
  // 背景：v3.5.219 的 kinsokuText 只用在对白（打字机 / 历史），玩法说明栏仍走 escapeHtml 原样输出。
  // 320×480 @130% 实测 180 条说明里有 1 条破折号落行首——doodle 目标「随便画，画完点「完成」——它会读你的情绪。」。
  // 现在 engine 导出 window.__sakuraKinsokuText，gamekit 渲染 gh-row 时取用；本用例锁「真实渲染路径」：
  // 直接拼 innerHTML 的探针测不出这个修复，必须进玩法让 gamekit 自己渲染。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const res = await page.evaluate(`(async () => {
      const w = (ms) => new Promise((res) => setTimeout(res, ms));
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1.3");
      window.__game.newGame(); await w(700);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      window.__game.gotoNode("d2_library_doodle"); await w(3200);
      const bar = document.querySelector(".game-help-bar");
      if (!bar) return { noBar: true };
      bar.classList.remove("collapsed", "gh-modal");
      bar.querySelector(".gh-body").style.display = "";
      await w(220);
      const goalRow = [...bar.querySelectorAll(".gh-row")].find((x) => x.textContent.includes("随便画"));
      if (!goalRow) return { noGoalRow: true };
      const tn = goalRow.lastChild;
      const kin = "—…，。、；：）」』】》";
      const bad = [];
      const rng = document.createRange();
      for (let i = 0; i < tn.data.length; i++) {
        rng.setStart(tn, i); rng.setEnd(tn, i + 1);
        const rect = rng.getBoundingClientRect();
        if (!rect.height) continue;
        const prevTop = i > 0 ? (() => { const rr = document.createRange(); rr.setStart(tn, i - 1); rr.setEnd(tn, i); return Math.round(rr.getBoundingClientRect().top); })() : null;
        if (prevTop !== null && Math.round(rect.top) !== prevTop && kin.includes(tn.data[i])) bad.push(tn.data[i]);
      }
      return { hasWJ: tn.data.includes("\\u2060"), hasExport: typeof window.__sakuraKinsokuText === "function", bad };
    })()`);
    const ok = res && !res.noBar && !res.noGoalRow && res.hasExport === true && res.hasWJ === true && (res.bad || []).length === 0;
    record("玩法说明栏走中文避头尾禁则（doodle 目标行，320×480 @130% 真实渲染路径）", ok, res);
    await ctx.close();
  }

  // 1af 玩法浮层转屏后保留阅读位置（v3.5.238）
  // 背景：320×480 把 wall 卡滚到 50%（389 / 可滚 778），切横屏 844×390 后可滚高度只剩 354，
  // 浏览器先把 scrollTop 夹到 354 = 100%：玩家看到的是卡片底部「确认张贴」，一停手就可能误提交；
  // 转回竖屏又停在 100%。createShell 现在捕获阶段记录 scrollTop 与当次可滚高度，尺寸变化后按比例还原。
  // 坑：夹紧时会补发一次 scroll，若不屏蔽这条记录会把比例覆盖成 100%（wall 必坏、proofread 因横屏仍装得下
  // 所以看起来正常，只测 proofread 会漏）。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.evaluate(`(async () => {
      const w = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.newGame(); await w(700);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(250);
      window.__game.gotoNode("afterword_wall"); await w(4500);
      document.querySelectorAll(".gh-modal .gh-toggle").forEach((b) => b.click()); await w(250);
      // v3.5.297：墙层的滚动体从 .wall-card 下移到 .wall-columns（卡片改「标题固定 / 中间滚动 / 按钮常驻」），
      // 这里改成「取层内真正能滚的那个元素」，不再写死卡片。
      const card = document.querySelector(".wall-card");
      const findScroller = () => [...card.querySelectorAll("*"), card]
        .find((e) => e.scrollHeight - e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || card;
      window.__wallScroller = findScroller();
      window.__wallScroller.scrollTop = Math.round((window.__wallScroller.scrollHeight - window.__wallScroller.clientHeight) * 0.5);
      await w(350);
    })()`);
    const readPct = () => page.evaluate(() => {
      const card = document.querySelector(".wall-card");
      // 读取时重新找一次（转屏后可能换元素）
      const c = window.__wallScroller && window.__wallScroller.isConnected
        ? window.__wallScroller
        : ([...card.querySelectorAll("*"), card].find((e) => e.scrollHeight - e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || card);
      const max = c.scrollHeight - c.clientHeight;
      return { pct: max > 0 ? Math.round((c.scrollTop / max) * 100) : -1, max, el: c.className };
    });
    const p1 = await readPct();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(900);
    const p2 = await readPct();
    await page.setViewportSize({ width: 320, height: 480 });
    await page.waitForTimeout(900);
    const p3 = await readPct();
    const ok = Math.abs(p1.pct - 50) <= 3 && Math.abs(p2.pct - p1.pct) <= 5 && Math.abs(p3.pct - p1.pct) <= 5;
    record("玩法浮层转屏后保留阅读位置（wall 卡 50% → 844×390 → 回 320×480）", ok, { p1, p2, p3 });
    await ctx.close();
  }

  // 1ab 结局屏 / 教程层 / 存档槽跟随「界面字号」（v3.5.233）
  // 背景：--ui-scale 此前只到对白/选项/名牌/说明栏/玩法卡面。结局屏（#ending-type 14 / #ending-title 42 / #ending-text 17）、
  // 首次教程层（22 / 15 / kbd 13 / 确定 16）、存档槽（标题 16 / 副信息 12 / 槽内按钮 12）全部写死——
  // 130% 下对白 22.1px 而结局正文仍 17px。结局屏是每次通关都要读的长文，教程是新玩家第一屏。
  // 注意：带 transition:all 的按钮要等过渡走完再读（否则读到起始值，会误判为没跟随）。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const rows = await page.evaluate(`(async () => {
      const w = (ms) => new Promise((res) => setTimeout(res, ms));
      const out = [];
      const m = async (sel, label) => {
        const el = document.querySelector(sel);
        if (!el) return out.push({ label, missing: true });
        const at = async (sc) => {
          document.documentElement.style.setProperty("--ui-scale", String(sc));
          await w(360);
          const r = el.getBoundingClientRect();
          return { fs: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10,
                   outX: Math.max(0, Math.round(-r.left), Math.round(r.right - innerWidth)) };
        };
        const a = await at(1), b = await at(1.3);
        document.documentElement.style.setProperty("--ui-scale", "1");
        out.push({ label, s100: a.fs, s130: b.fs, follows: Math.abs(b.fs - a.fs * 1.3) < 1.2, outX: b.outX });
      };
      localStorage.setItem("sakura_help_seen_v1", "[]");
      document.documentElement.style.setProperty("--ui-scale", "1");
      window.__game.newGame(); await w(700);
      await m(".tutorial-title", "教程标题"); await m(".tutorial-list", "教程列表");
      // v3.5.236：130% 下教程卡内容 610px 高于 320×480 视口（卡片被 max-height 限到 424 后可滚），
      // 但「开始故事」按钮原本被推到滚动区外（btnTop 563 > 480）。现按钮 sticky 吸底。
      document.documentElement.style.setProperty("--ui-scale", "1.3"); await w(400);
      const tutCrowd = (() => {
        const layer = document.getElementById("tutorial-layer");
        const card = document.querySelector(".tutorial-card");
        const btn = document.querySelector("#tutorial-layer .tutorial-ok");
        if (!layer || !card || !btn) return { missing: true };
        const cr = card.getBoundingClientRect(), br = btn.getBoundingClientRect();
        const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
        return { cardTop: Math.round(cr.top), cardBottom: Math.round(cr.bottom), vh: innerHeight,
                 btnIn: br.top >= 0 && br.bottom <= innerHeight, hitOk: !!hit && (btn === hit || btn.contains(hit)),
                 layerOv: getComputedStyle(layer).overflowY };
      })();
      document.documentElement.style.setProperty("--ui-scale", "1"); await w(300);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await w(300);
      window.__game.gotoNode("letter_1"); await w(500);
      document.querySelector('#top-bar button[data-menu="save"]')?.click(); await w(800);
      await m(".save-slot .slot-info .slot-title", "存档槽标题"); await m(".save-slot .slot-info .slot-meta", "存档槽副信息");
      document.querySelector(".overlay-close")?.click(); await w(300);
      window.__game.gotoNode("sn_ending_good"); await w(2600);
      await m("#ending-type", "结局类型"); await m("#ending-title", "结局标题");
      await m("#ending-text", "结局正文"); await m(".ending-actions button", "结局按钮");
      // v3.5.235：130% 下结局屏内容会高于 320×480 视口，普通 flex center 会把首尾同时切掉
      // （实测 .ending-content box top=-9px，「GOOD ENDING」顶部被裁）。safe center + overflow-y 后不再裁。
      document.documentElement.style.setProperty("--ui-scale", "1.3"); await w(400);
      const crowd = (() => {
        const screen = document.getElementById("ending-screen");
        if (!screen || screen.classList.contains("hidden")) return { noScreen: true };
        const box = screen.querySelector(".ending-content");
        const r = box.getBoundingClientRect();
        const btns = [...screen.querySelectorAll(".ending-actions button")];
        const last = btns[btns.length - 1];
        const lb = last ? last.getBoundingClientRect() : null;
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight,
                 lastIn: lb ? lb.top >= 0 && lb.bottom <= innerHeight : false };
      })();
      document.documentElement.style.setProperty("--ui-scale", "1");
      return { out, crowd, tutCrowd };
    })()`);
    const bads = rows.out.filter((r) => r.missing || !r.follows || r.outX !== 0);
    const t = rows.tutCrowd || {};
    const tutOk = !t.missing && t.cardTop >= 0 && t.cardBottom <= t.vh && t.btnIn && t.hitOk && t.layerOv === "auto";
    const c = rows.crowd || {};
    const crowdOk = !c.noScreen && c.top >= 0 && c.bottom <= c.vh && c.lastIn;
    record("结局屏/教程层/存档槽跟随界面字号 + 结局屏与教程层矮屏不裁（320×480，9 处 + 2 处 130% 裁切）",
      bads.length === 0 && crowdOk && tutOk, { rows: rows.out, bads, crowd: c, tutorial: t });
    await ctx.close();
  }

  // 1aa 玩法内「玩家必读」小字跟随「界面字号」（v3.5.232）
  // 背景：--ui-scale（设置里的界面字号）此前只作用到对白/选项/名牌/说明栏。玩法卡面上的判断依据仍写死 11~12px——
  // 气味记忆卡描述（「焦糖似的，发苦」）、灯笼「目标顺序」、折纸/香水/拼图动作说明、时光胶囊计数、
  // 后日谈四个玩法的卡面 <small>。130% 下对白 22px、说明栏 16px，这些线索仍 11px，等于把玩法线索藏起来。
  // 现在统一 calc(Npx * var(--ui-scale, 1))；本用例锁住两个代表玩法：字号确实变大、且没被挤出层。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const probe = async (node, sel) => page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.gotoNode("${node}"); await wait(2600);
      document.querySelector(".gh-modal button")?.click(); await wait(150);
      const el = document.querySelector("${sel}");
      if (!el) return { missing: true };
      const at = (scale) => {
        document.documentElement.style.setProperty("--ui-scale", String(scale));
        const layer = el.closest(".game-layer") || document.getElementById("game");
        const r = el.getBoundingClientRect(), L = layer.getBoundingClientRect();
        return { fs: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10,
                 out: Math.max(0, Math.round(L.left - r.left), Math.round(r.right - L.right),
                               Math.round(L.top - r.top), Math.round(r.bottom - L.bottom)) };
      };
      const a = at(1), b = at(1.3);
      document.documentElement.style.setProperty("--ui-scale", "1");
      return { s100: a, s130: b, text: (el.textContent || "").trim().slice(0, 16) };
    })()`);
    await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      document.documentElement.style.setProperty("--ui-scale", "1");
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
    })()`);
    const scent = await probe("d3_scentmem", ".sm-card-desc");
    await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      window.__game.gotoNode("letter_1"); await wait(300);
    })()`);
    const lantern = await probe("d13_lantern", ".la-target");
    const grows = (r) => r && r.s100 && r.s130 && Math.abs(r.s130.fs - r.s100.fs * 1.3) < 1.2 && r.s130.out === 0;
    const ok = grows(scent) && grows(lantern);
    record("玩法必读小字跟随界面字号（320×480，气味记忆卡 + 灯笼目标顺序）", ok, { scent, lantern });
    await ctx.close();
  }

  // 1v 选项与说话人名牌跟随「界面字号」（v3.5.228）
  // 背景：--ui-scale 只作用于 #dialog-text。130% 下正文 22.1px，而 .choice-btn 写死 19px（窄屏覆盖 17px）、
  // #speaker 写死 18px，同一屏两套字号；选项是玩家最常读的正文之一。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const measure = async (scale) => page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      document.documentElement.style.setProperty("--ui-scale", String(${scale}));
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("day2_choice"); await wait(900);
      const ch = document.getElementById("choices");
      const btns = [...ch.querySelectorAll(".choice-btn")];
      const spk = document.getElementById("speaker");
      const last = btns[btns.length - 1].getBoundingClientRect();
      return {
        count: btns.length,
        btnFs: btns.length ? Math.round(parseFloat(getComputedStyle(btns[0]).fontSize) * 10) / 10 : null,
        spkFs: spk ? Math.round(parseFloat(getComputedStyle(spk).fontSize) * 10) / 10 : null,
        clips: btns.filter((b) => b.scrollHeight > b.clientHeight + 1).length,
        lastInView: btns.length ? (last.bottom <= innerHeight + 1) : null,
        scrollable: ch.scrollHeight > ch.clientHeight + 1,
      };
    })()`);
    const base = await measure(1);
    await page.evaluate(() => window.__game.backToTitle?.());
    const big = await measure(1.3);
    const ok = base.count >= 3 && big.count === base.count
      && Math.abs(base.btnFs - 17) < 0.6 && Math.abs(base.spkFs - 18) < 0.6
      && Math.abs(big.btnFs - 17 * 1.3) < 0.8 && Math.abs(big.spkFs - 18 * 1.3) < 0.8
      && big.clips === 0 && big.lastInView === true;
    record("选项与名牌字号跟随界面字号（130% 不裁字）", ok, { base, big });
    await ctx.close();
  }

  // 1u 玩法说明栏跟随「界面字号」（v3.5.227）
  // 背景：设置里「界面字号」只把 --ui-scale 用到对白，#dialog-text 会变大，而 .game-help-bar 写死 12px、
  // 跳过键 11.5px（媒体查询里还有一处 12.5px 覆盖）——130% 下最需要放大的玩法说明一动不动。
  // 现在四处都改成 calc(Npx * var(--ui-scale, 1))，这里锁死「字号真的跟着变 + 跳过键仍可达」。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const measure = async (scale) => page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      document.documentElement.style.setProperty("--ui-scale", String(${scale}));
      localStorage.removeItem("sakura_help_seen_v1");
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d3_spectrum"); await wait(1000);
      const bar = document.querySelector(".game-help-bar");
      if (!bar) return { missing: true };
      const skip = bar.querySelector(".gh-skip");
      bar.scrollTop = bar.scrollHeight; await wait(150);
      const sk = skip.getBoundingClientRect();
      const b = bar.getBoundingClientRect();
      return {
        fs: Math.round(parseFloat(getComputedStyle(bar).fontSize) * 10) / 10,
        skipFs: Math.round(parseFloat(getComputedStyle(skip).fontSize) * 10) / 10,
        skipInView: sk.top >= -1 && sk.bottom <= innerHeight + 1,
        cardInView: b.top >= -1 && b.bottom <= innerHeight + 1,
      };
    })()`);
    const base = await measure(1);
    await page.evaluate(() => window.__game.backToTitle?.());
    const big = await measure(1.3);
    const ok = !base.missing && !big.missing
      && Math.abs(base.fs - 12.5) < 0.6 && Math.abs(base.skipFs - 12.5) < 0.6
      && Math.abs(big.fs - 12.5 * 1.3) < 0.8 && Math.abs(big.skipFs - 12.5 * 1.3) < 0.8
      && big.cardInView === true && big.skipInView === true;
    record("玩法说明栏字号跟随界面字号（130% 仍可达）", ok, { base, big });
    await ctx.close();
  }

  // 1t 窄屏首次说明不吞掉玩法区的触摸（v3.5.226）
  // 背景：`.game-help-bar` 首次遇到玩法默认展开，320×480 上是一张 250×230 的浮卡贴左上角
  //（占 37% 屏），压住 spectrum 的横轴/纵轴标签与拖动平面左上三分之一——点上去落在浮卡上，
  // 平面收不到 pointerdown，玩家以为玩法「点不动」。现在 ≤480px 首次进入改成遮罩 + 居中卡片，
  // 「知道了」收起后只剩一行胶囊，容器 pointer-events:none，触摸直接穿透到玩法区。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      localStorage.removeItem("sakura_help_seen_v1");
      window.__game.newGame(); await wait(600);
      document.querySelector("#tutorial-layer .tutorial-ok")?.click(); await wait(300);
      window.__game.gotoNode("d3_spectrum"); await wait(1000);
      const bar = document.querySelector(".game-help-bar");
      const layer = document.querySelector("#game > .game-layer");
      if (!bar || !layer) return { missing: true, bar: !!bar, layer: !!layer };
      const br = bar.getBoundingClientRect();
      const scrimOnOpen = !!document.querySelector(".gh-scrim");
      const modal = bar.classList.contains("gh-modal");
      const centered = Math.abs((br.top + br.height / 2) - innerHeight / 2) < 24 && br.left >= 4 && br.right <= innerWidth - 4;
      const toggle = bar.querySelector(".gh-toggle");
      const labelOpen = (toggle.textContent || "").trim();
      const headH = Math.round(bar.querySelector(".gh-head").getBoundingClientRect().height);
      const toggleH = Math.round(toggle.getBoundingClientRect().height);
      // 阅读态：卡片确实挡在前面（点上去落在遮罩或卡片上，而不是玩法层）
      const hitOpen = document.elementFromPoint(40, 60);
      const blockedOpen = !!hitOpen && (hitOpen === bar || bar.contains(hitOpen) || hitOpen.classList.contains("gh-scrim"));
      // 点「知道了」→ 收起胶囊
      toggle.click(); await wait(350);
      const scrimAfter = !!document.querySelector(".gh-scrim");
      const ar = bar.getBoundingClientRect();
      const skip = bar.querySelector(".gh-skip");
      const skipR = skip.getBoundingClientRect();
      const collapsed = bar.classList.contains("collapsed") && !bar.classList.contains("gh-modal");
      // 触摸穿透：胶囊正下方（不在按钮上）必须命中玩法层内部元素
      const below = document.elementFromPoint(150, Math.round(ar.bottom) + 20);
      const passthrough = !!below && layer.contains(below);
      // 胶囊自己那片空白（容器）也不能拦住触摸
      const inChipGap = document.elementFromPoint(Math.round(ar.right) - 3, Math.round(ar.top + ar.height / 2));
      const chipTransparent = !inChipGap || inChipGap !== bar;
      return {
        modal, scrimOnOpen, centered, labelOpen, headH, toggleH, blockedOpen, collapsed, scrimAfter,
        chip: { h: Math.round(ar.height), w: Math.round(ar.width) },
        skip: { w: Math.round(skipR.width), h: Math.round(skipR.height), visible: getComputedStyle(skip).display !== "none" },
        passthrough, chipTransparent,
      };
    })()`);
    const ok = !r.missing && r.modal === true && r.scrimOnOpen === true && r.centered === true
      && r.labelOpen === "知道了" && r.blockedOpen === true
      && r.collapsed === true && r.scrimAfter === false
      && r.chip.h >= 40 && r.chip.h <= 48 && r.skip.visible === true && r.skip.h >= 40 && r.toggleH >= 40
      && r.passthrough === true && r.chipTransparent === true;
    record("窄屏首次说明改模态且收起后触摸穿透", ok, r);
    await ctx.close();
  }

  // 1r 玩法浮层打开时顶栏必须让位（含不支持 :has() 的旧引擎）（v3.5.224）
  // 背景：顶栏隐藏原本只靠 CSS `#game:has(> .game-layer) #top-bar`。实测 Safari <15.4 / Firefox <121
  // 的 CSS.supports('selector(:has(*))') 为 false，这类浏览器里顶栏会继续盖在玩法说明与「跳过这个玩法」上方。
  // 现在 gamekit 在建层时给 body 挂 .game-layer-open，离场时撤掉；这里同时验证「删掉 :has 规则后仍然隐藏」。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const barState = () => {
        const s = getComputedStyle(document.getElementById("top-bar"));
        return { o: s.opacity, pe: s.pointerEvents };
      };
      (async () => {
        window.__game.newGame();
        await wait(400);
        document.querySelector("#tutorial-layer .tutorial-ok")?.click();
        await wait(250);
        window.__game.gotoNode("d5_perfume");
        for (let i = 0; i < 30 && !document.querySelector("#game > .game-layer"); i++) {
          document.getElementById("dialog-box")?.click();
          await wait(150);
        }
        await wait(450);                 // 等顶栏 opacity 过渡结束
        const flagOnOpen = document.body.classList.contains("game-layer-open");
        const b1 = barState();
        // 模拟旧引擎：删掉全部含 :has( 的样式规则
        for (const sheet of document.styleSheets) {
          let rules; try { rules = [...sheet.cssRules]; } catch { continue; }
          rules.filter((x) => (x.cssText || "").includes(":has(")).forEach((x) => { try { sheet.deleteRule(rules.indexOf(x)); } catch {} });
        }
        await wait(450);
        const b2 = barState();
        document.querySelector(".gh-skip")?.click();
        await wait(700);
        const flagAfter = document.body.classList.contains("game-layer-open");
        const leftLayer = !!document.querySelector("#game > .game-layer");
        const b3 = barState();
        resolve({ flagOnOpen, o1: b1.o, pe1: b1.pe, o2: b2.o, pe2: b2.pe, flagAfter, leftLayer, o3: b3.o, pe3: b3.pe });
      })();
    })`);
    const ok = r.flagOnOpen === true && Number(r.o1) < 0.02 && r.pe1 === "none"
      && Number(r.o2) < 0.02 && r.pe2 === "none"
      && r.flagAfter === false && r.leftLayer === false && r.pe3 === "auto";
    record("玩法层打开时顶栏让位（含无 :has 降级）", ok, r);
    await ctx.close();
  }

  // 1m 中文避头尾禁则：破折号/省略号等不得落行首（v3.5.219）
  // 背景：Chromium 的 line-break:strict 对全角破折号不做禁则，320px 下 383 个长节点有 29 个
  // 出现「——」孤悬行首。现由渲染层在禁则字符前插 U+2060 解决，这里锁死三档视口。
  for (const [tag, vp, WIDTH] of [["320", { width: 320, height: 480 }, 259], ["390", { width: 390, height: 844 }, 325], ["844", { width: 844, height: 390 }, 706]]) {
    const { ctx, page } = await openPage({ viewport: vp, hasTouch: true, isMobile: true });
    const r = await page.evaluate(async ({ WIDTH }) => {
      const KIN = /([\u2014\u2026\u3001\u3002\uff0c\uff1f\uff01\uff1b\uff1a\u201d\u300b\u300d\uff09\u300f\u3011,.;:?!)\]%])/g;
      const t = document.getElementById("dialog-text");
      const st = getComputedStyle(t);
      const ids = Object.keys(SCRIPT).filter((k) => SCRIPT[k] && SCRIPT[k].text && SCRIPT[k].text.length >= 40).slice(0, 120);
      const measure = (txt) => {
        const host = document.createElement("div");
        host.style.cssText = `position:fixed;left:-99999px;top:0;width:${WIDTH}px;font:${st.font};line-height:${st.lineHeight};letter-spacing:${st.letterSpacing};`;
        host.textContent = txt;
        document.body.appendChild(host);
        const tn = host.firstChild; const range = document.createRange(); const lines = new Map();
        for (let i = 0; i < txt.length; i++) {
          range.setStart(tn, i); range.setEnd(tn, i + 1);
          const rc = range.getBoundingClientRect();
          const k = Math.round(rc.top);
          if (!lines.has(k)) lines.set(k, []);
          lines.get(k).push({ ch: txt[i], left: Math.round(rc.left) });
        }
        host.remove();
        const bad = [];
        const arr = [...lines.entries()].sort((a, b) => a[0] - b[0]).slice(1);
        for (const [, cs] of arr) {
          cs.sort((a, b) => a.left - b.left);
          const f = cs.find((c) => c.ch.trim());
          if (f && "，。、；：？！）」』】》,.;:?!)]}%…—·".includes(f.ch)) bad.push(f.ch);
        }
        return bad;
      };
      // 处理前必须有违规样本（否则断言空转），处理后必须为 0
      let rawBad = 0; let fixedBad = 0; const sample = [];
      for (const id of ids) {
        const txt = SCRIPT[id].text;
        if (measure(txt).length) rawBad++;
        const f = measure(txt.replace(KIN, "\u2060$1"));
        if (f.length) { fixedBad++; if (sample.length < 3) sample.push({ id, chars: f }); }
      }
      // 渲染路径必须真的带上禁则（否则只测了纯函数）
      window.__game.gotoNode("d2_loop_senior_3");
      await new Promise((res) => setTimeout(res, 80));
      document.getElementById("dialog-box").click();
      await new Promise((res) => setTimeout(res, 120));
      const shown = document.getElementById("dialog-text").textContent || "";
      return { rawBad, fixedBad, sample, n: ids.length, rendered: shown.includes("\u2060—"), hasSrc: SCRIPT.d2_loop_senior_3.text.includes("——") };
    }, { WIDTH });
    // 320 档原文本就有违规，三档处理版都必须 0；渲染路径必须生效
    record(`中文禁则：${tag} 档禁则后无行首标点（原文本 ${r.rawBad}/${r.n} 有违规）`,
      r.fixedBad === 0 && r.rendered && r.hasSrc, r);
    await ctx.close();
  }

  // 1as 一屏余量不报页码（v3.5.288）
  //   原缺陷：320×480@130% 的 270 个溢出节点里 132 个「一屏就能看完」（32 个余量不足一行，最少 12px），
  //   提示却写「▼ 下翻 1/2」，玩家以为还要翻两屏，点一下其实已经到底。
  //   现在一屏余量只说「▼ 下翻」，三屏以上（如 sy_13_good_2 的 6 页）仍报 p/total。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(`new Promise((resolve) => {
      document.documentElement.style.setProperty('--ui-scale', '1.3');
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(() => {
        const hint = document.getElementById('click-hint');
        const t = document.getElementById('dialog-text');
        const box = document.getElementById('dialog-box');
        const tiny = 'prologue_26';
        window.__game.gotoNode(tiny);
        setTimeout(() => {
          box.click(); // 跳过打字机
          setTimeout(() => {
            const over = Math.round(t.scrollHeight - t.clientHeight);
            const one = hint.textContent.trim();
            box.click(); // 翻这一屏
            setTimeout(() => {
              const afterOne = { hint: hint.textContent.trim(), cur: window.__game.state.currentNode,
                remain: Math.round(t.scrollHeight - t.clientHeight - t.scrollTop) };
              window.__game.gotoNode('sy_13_good_2');
              setTimeout(() => {
                box.click();
                setTimeout(() => {
                  const many = hint.textContent.trim();
                  resolve({
                    ok: over > 0 && over < 60 && one === '▼ 下翻'
                      && afterOne.hint === '▼' && afterOne.remain === 0 && afterOne.cur === tiny
                      && Number((many.match(/^▼ 下翻 1\\/(\\d+)$/) || [])[1]) >= 3,
                    over, one, afterOne, many,
                  });
                }, 700);
              }, 700);
            }, 200);
          }, 700);
        }, 700);
      }, 900);
    })`);
    record('一屏余量只说「▼ 下翻」、多页仍报页码 320x480@130%', r.ok === true, r);
    await ctx.close();
  }

  // 1at 正文末行不被切半（v3.5.290）
  //   原缺陷：320×480@130% 正文框上限 197.6px、行高 41.99px＝4.7 行，静止时最下面那行只露 16.8px，
  //   523 个节点里 270 个溢出、269 个有半截行。现在打字结束/转屏后按行高向下取整，末行完整。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    const probe = (nodeId) => `new Promise((resolve) => {
      const t = document.getElementById('dialog-text');
      const hint = document.getElementById('click-hint');
      window.__game.gotoNode(${JSON.stringify(nodeId)});
      setTimeout(() => {
        document.getElementById('dialog-box').click();
        setTimeout(() => {
          const cs = getComputedStyle(t);
          const lh = parseFloat(cs.lineHeight);
          const boxBottom = t.getBoundingClientRect().top + t.clientHeight;
          const tn = t.firstChild;
          let partial = 0;
          if (tn && tn.nodeType === 3) {
            const range = document.createRange();
            for (let i = 0; i < tn.data.length; i++) {
              range.setStart(tn, i); range.setEnd(tn, i + 1);
              const rc = range.getBoundingClientRect();
              if (rc.height < 1) continue;
              if (rc.bottom > boxBottom + 0.6 && rc.top < boxBottom - 0.6) { partial = Math.round(boxBottom - rc.top); break; }
              if (rc.top > boxBottom) break;
            }
          }
          resolve({ lh, ch: t.clientHeight, over: Math.round(t.scrollHeight - t.clientHeight),
            residue: Math.round((t.clientHeight % lh) * 10) / 10, partial, hint: hint.textContent.trim() });
        }, 700);
      }, 700);
    })`;
    const r = await page.evaluate(`new Promise(async (resolve) => {
      document.documentElement.style.setProperty('--ui-scale', '1.3');
      window.__game.newGame();
      setTimeout(() => document.querySelector('#tutorial-layer .tutorial-ok')?.click(), 600);
      setTimeout(async () => {
        const a = await (${probe('prologue_26')});
        const b = await (${probe('common_day2_morning')});
        resolve({ a, b });
      }, 900);
    })`);
    const bad = [r.a, r.b].filter((x) => x.partial > 1 || x.over <= 0 || !/^▼ 下翻/.test(x.hint));
    record('正文末行不被切半、仍有下翻提示 320x480@130%', bad.length === 0, r);
    await ctx.close();
  }

  // 1au 短屏星盘放大、说明单行、对齐态不溢出（v3.5.291）
  //   原缺陷：320×480@130% 的玩法说明折成两行白吃 27px，盘只能到 33vh（158px）；
  //   对齐成功、提示句出现后整层还要滚 7px，「当前：X」贴近吸底确认键。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.evaluate(`window.__game.gotoNode('d4_astronomy')`);
    await page.waitForTimeout(2400);
    await page.click('#astronomy-layer ~ .gh-modal button, .gh-modal button').catch(() => {});
    const r = await page.evaluate(`new Promise((resolve) => {
      const layer = document.getElementById('astronomy-layer');
      const q = (s) => layer.querySelector(s);
      const box = (s) => { const n = q(s); if (!n) return null; const b = n.getBoundingClientRect(); return { y: b.top, b: b.bottom, h: b.height }; };
      const ov = (a, b) => (a && b) ? Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y)) : 0;
      const promptH0 = box('.as-prompt') ? Math.round(box('.as-prompt').h) : -1;
      const diskH0 = box('.as-disk') ? Math.round(box('.as-disk').h) : -1;
      const scroll0 = layer.scrollHeight - layer.clientHeight;
      const s = document.getElementById('as-slider');
      s.value = '6';
      s.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(() => {
        resolve({
          promptH0, diskH0, scroll0,
          clueText: (q('.as-clue').textContent || '').trim().length,
          scroll1: layer.scrollHeight - layer.clientHeight,
          ov: Math.round(ov(box('#as-info'), box('#as-confirm'))),
          promptH1: box('.as-prompt') ? Math.round(box('.as-prompt').h) : -1,
        });
      }, 600);
    })`);
    record('短屏星盘放大、说明单行、对齐态零溢出 320x480@130%',
      r.promptH0 > 0 && r.promptH0 <= 30 && r.diskH0 >= 170 && r.scroll0 === 0
      && r.clueText > 8 && r.scroll1 === 0 && r.ov === 0 && r.promptH1 === r.promptH0, r);
    await ctx.close();
  }

  // 1av 设置面板滑杆行不错位、数值不被裁（v3.5.292）
  //   原缺陷：数值标签写死 width:40px，@130% 下「130%」要 52px → 整行撑破，
  //   320×480 上「界面字号」变成「标签+滑杆」一行、「130%」掉第二行左侧，与其它行不一致。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.evaluate(`document.querySelector('[data-menu="config"]')?.click()`);
    await page.waitForTimeout(900);
    const r = await page.evaluate(`(() => {
      const rows = [...document.querySelectorAll('.config-row')];
      const report = [];
      for (const row of rows) {
        const range = row.querySelector('input[type="range"]');
        if (!range) continue;
        const val = row.querySelector('.config-val');
        const lr = range.getBoundingClientRect();
        const vr = val ? val.getBoundingClientRect() : null;
        report.push({
          label: (row.querySelector('label')?.textContent || '').trim().slice(0, 8),
          sameLine: !!vr && Math.abs(((lr.top + lr.bottom) / 2) - ((vr.top + vr.bottom) / 2)) <= 8,
          valClip: val ? val.scrollWidth - val.clientWidth : 0,
          sliderW: Math.round(lr.width),
        });
      }
      return report;
    })()`);
    const bad = r.filter((x) => !x.sameLine || x.valClip > 1 || x.sliderW < 70);
    // v3.5.293：「▶ 试听」提到标签行后，音效滑杆不再被挤到 88px
    const sfx = r.find((x) => /音效/.test(x.label));
    record('设置滑杆行：数值与滑杆同行、不裁字、滑杆≥70px（音效≥160px）320x480@130%',
      r.length >= 4 && bad.length === 0 && !!sfx && sfx.sliderW >= 160, { rows: r, bad, sfx });
    await ctx.close();
  }

  // 1aw 星象星座名单行、盘再大一档、对齐态零溢出（v3.5.293）
  //   原缺陷：星座名「白羊座」3 字在 31px 列宽里折成两行（32px 高），既难看又白吃 16px。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.evaluate(`window.__game.gotoNode('d4_astronomy')`);
    await page.waitForTimeout(2400);
    await page.click('.gh-modal button').catch(() => {});
    const r = await page.evaluate(`new Promise((resolve) => {
      const L = document.getElementById('astronomy-layer');
      const spans = [...L.querySelectorAll('.as-labels span')];
      const labelLines = Math.max(...spans.map((x) => Math.round(x.getBoundingClientRect().height)));
      const labelText = spans.map((x) => x.textContent.trim()).join('');
      const diskH = Math.round(L.querySelector('.as-disk').getBoundingClientRect().height);
      const scroll0 = L.scrollHeight - L.clientHeight;
      const s = document.getElementById('as-slider');
      s.value = '6'; s.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(() => {
        const info = L.querySelector('#as-info').getBoundingClientRect();
        const conf = L.querySelector('#as-confirm').getBoundingClientRect();
        resolve({ labelLines, labelText, diskH, scroll0, scroll1: L.scrollHeight - L.clientHeight,
          ov: Math.round(Math.max(0, Math.min(info.bottom, conf.bottom) - Math.max(info.top, conf.top))) });
      }, 600);
    })`);
    record('星象星座名单行、盘≥185px、对齐态零溢出 320x480@130%',
      r.labelLines > 0 && r.labelLines <= 20 && !/座/.test(r.labelText)
      && r.diskH >= 185 && r.scroll0 === 0 && r.scroll1 === 0 && r.ov === 0, r);
    await ctx.close();
  }

  // 1ax 「界面模糊」下拉在窄屏整行分区、文案不裁（v3.5.294）
  //   原缺陷：三个选项最长「自动（低配关闭）」在 320@130% 下需要 192px，标签后只剩 146px，
  //   于是标签一行、下拉缩进在左，与其它行的「标签 … 下拉」右对齐不一致。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.evaluate(`document.querySelector('[data-menu="config"]')?.click()`);
    await page.waitForTimeout(900);
    const r = await page.evaluate(`(() => {
      const row = [...document.querySelectorAll('.config-row')].find((x) => x.querySelector('select') && /界面模糊/.test(x.textContent));
      if (!row) return null;
      const rowBox = row.getBoundingClientRect();
      const lb = row.querySelector('label').getBoundingClientRect();
      const sel = row.querySelector('select');
      const sb = sel.getBoundingClientRect();
      return { rowW: Math.round(rowBox.width - 16), selW: Math.round(sb.width), selX: Math.round(sb.left), rowX: Math.round(rowBox.left + 8),
        below: sb.top >= lb.bottom - 1, clip: sel.scrollWidth - sel.clientWidth,
        optionW: Math.max(...[...sel.options].map((o) => o.textContent.length)) };
    })()`);
    record('设置「界面模糊」窄屏整行分区、下拉满宽、文案不裁 320x480@130%',
      !!r && r.selW >= r.rowW - 2 && Math.abs(r.selX - r.rowX) <= 2 && r.below && r.clip === 0 && r.optionW >= 6, r);
    await ctx.close();
  }

  // 1ay 拨号玩法（d4_dial）输入阶段键盘不被吸底按钮压住、整层不溢出（v3.5.296）
  //   原缺陷：320×480@130% 键盘 4 行 ×70px＝310px，加显示屏 71 与挤成两行的按钮组 112，
  //   整层超 130px，第 4 行「* 0 #」被半透明按钮盖住——「0」点不到还得滚动。
  //   注意：键盘在 4s「记住号码」倒计时结束后才出现，必须等过去再量。
  for (const [w, h] of [[320, 480], [844, 390]]) {
    const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 600 });
    await page.evaluate(`localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 }))`);
    await page.reload();
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    await page.evaluate(`window.__game.gotoNode('d4_dial')`);
    await page.waitForTimeout(2400);
    await page.click('.gh-modal button').catch(() => {});
    await page.waitForTimeout(6000);
    const r = await page.evaluate(`(() => {
      const L = document.getElementById('dial-layer');
      if (!L) return null;
      const keys = [...L.querySelectorAll('.dl-key')];
      const rects = keys.map((k) => k.getBoundingClientRect());
      const acts = [...L.querySelectorAll('.dl-actions button')].map((b) => b.getBoundingClientRect());
      // 每个键与任一按钮的交集面积（真缺陷是按钮压在键上，半透明仍看得见字，但点不到）
      let ov = 0;
      rects.forEach((kr) => acts.forEach((ar) => {
        const w2 = Math.min(kr.right, ar.right) - Math.max(kr.left, ar.left);
        const h2 = Math.min(kr.bottom, ar.bottom) - Math.max(kr.top, ar.top);
        if (w2 > 0 && h2 > 0) ov += w2 * h2;
      }));
      const rows = new Set(acts.map((a) => Math.round(a.top))).size;
      const minKey = Math.round(Math.min(...rects.map((x) => Math.min(x.width, x.height))));
      const allIn = rects.every((x) => x.bottom <= innerHeight + 1 && x.top >= 0);
      return { over: L.scrollHeight - L.clientHeight, keys: keys.length, ov: Math.round(ov),
        rows, minKey, allIn, vw: innerWidth, vh: innerHeight };
    })()`);
    record(`拨号键盘不被按钮压住、整层不溢出 ${w}x${h}@130%`,
      !!r && r.keys === 12 && r.over === 0 && r.ov === 0 && r.rows === 1 && r.minKey >= 44 && r.allIn, r);
    await ctx.close();
  }

  // 1az 后日谈五层在 320×480@130% 不再溢出、按钮不被滚动内容压住（v3.5.297）
  //   原缺陷：四层卡片 442 > 可用 416，卡底 26px 落到视口外，「确认」被切；
  //   明信片卡 662px（印章被 max-width:768 媒体查询排成 1 列）超 246px，卷轴以下全看不见。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    const ids = ['afterword_postcard', 'afterword_timeline', 'afterword_mailbox_triage', 'afterword_wall', 'afterword_proofread'];
    for (const id of ids) {
      await page.evaluate((id) => window.__game.gotoNode(id), id);
      await page.waitForTimeout(2200);
      await page.click('.gh-modal button').catch(() => {});
      await page.waitForTimeout(400);
      const r = await page.evaluate(`(() => {
        const L = [...document.querySelectorAll('#game > *')].filter((e) => /-layer$/.test(e.id || '') && getComputedStyle(e).display !== 'none').pop();
        if (!L) return null;
        const card = L.querySelector('[class$="-card"]');
        const cb = card.getBoundingClientRect();
        const btn = card.querySelector('[class$="-actions"] button');
        const bb = btn.getBoundingClientRect();
        // 卡片可视区内、按钮上边缘以上的最后一个可见内容块（滚动体中）是否越过按钮
        const scroller = card.querySelector('[class$="-stage"], [class$="-columns"]');
        const sr = scroller && scroller.getBoundingClientRect();
        const stamps = [...L.querySelectorAll('.postcard-stamp')].map((s) => s.getBoundingClientRect());
        const cols = stamps.length ? new Set(stamps.map((x) => Math.round(x.left))).size : 0;
        return {
          layer: L.id, over: L.scrollHeight - L.clientHeight,
          cardBottom: Math.round(cb.bottom), btnBottom: Math.round(bb.bottom), btnTop: Math.round(bb.top),
          btnInCard: bb.bottom <= cb.bottom + 1 && bb.top >= cb.top - 1,
          scrollerBottom: sr ? Math.round(sr.bottom) : null,
          // 滚动体不能盖到按钮上（两者是上下邻居，不是叠层）
          gap: sr ? Math.round(bb.top - sr.bottom) : null,
          stamps: stamps.length, cols,
          stampsIn: stamps.every((x) => x.bottom <= cb.bottom + 1),
          vh: innerHeight,
        };
      })()`);
      const okPostcard = id !== 'afterword_postcard' || (r && r.stamps === 4 && r.cols === 2 && r.stampsIn);
      record(`后日谈层不溢出、按钮完整可见 ${id} 320x480@130%`,
        !!r && r.over === 0 && r.btnInCard && r.btnBottom <= r.vh && (r.gap === null || r.gap >= 0) && okPostcard, r);
    }
    await ctx.close();
  }

  // 1bb 后日谈时间线层：事件卡不再被 40px 触控下限压扁、窄屏单列可读（v3.5.299）
  //   原缺陷：`#game [class$="-layer"] button { min-height:40px }`（1-2-1）盖掉 `.timeline-event`
  //   的 82px，四张卡 h=40 / sh=77~95，文字纵向被切；且池子两列每列 93px，日期逐字竖排。
  {
    for (const [w, h, tag] of [[320, 480, '320x480'], [844, 390, '844x390']]) {
      const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.gotoNode('afterword_timeline'));
      await page.waitForTimeout(2400);
      await page.click('.gh-modal button').catch(() => {});
      await page.waitForTimeout(400);
      const r = await page.evaluate(`(() => {
        const L = document.querySelector('#timeline-layer');
        if (!L || getComputedStyle(L).display === 'none') return null;
        const stage = L.querySelector('.timeline-stage');
        const evs = [...L.querySelectorAll('#timeline-pool .timeline-event')].map((e) => {
          const b = e.getBoundingClientRect();
          return { w: Math.round(b.width), h: Math.round(b.height), sh: e.scrollHeight, cut: e.scrollHeight > e.clientHeight + 1 };
        });
        const acts = L.querySelector('.timeline-actions');
        const acs = getComputedStyle(acts);
        const label = L.querySelector('.timeline-pool-label');
        return {
          evs, count: evs.length,
          stageCl: stage.clientHeight, stageSh: stage.scrollHeight,
          over: stage.scrollHeight - stage.clientHeight,
          actsStatic: acs.position === 'static', actsNoBg: acs.backgroundImage === 'none',
          labelHidden: label ? getComputedStyle(label).display === 'none' : true,
        };
      })()`);
      const singleCol = w < 560;
      record(`时间线事件卡内容不被裁切 ${tag}`,
        !!r && r.count === 4 && r.evs.every((e) => !e.cut && e.h >= e.sh - 1 && e.w >= (singleCol ? 150 : 300)), r && r.evs);
      // 320 竖屏 4 张卡必然超出 200px 可视区（可滚属正常），横屏 844 两列两行应当零滚动
      record(`时间线层按钮行回到常态（无吸底渐变横带） ${tag}`, !!r && r.actsStatic && r.actsNoBg, r);
      record(`时间线层可视区排布合理 ${tag}`, !!r && (w < 560 ? r.over > 0 && r.stageCl > 180 : r.over <= 8), r);
      await ctx.close();
    }
  }

  // 1bc 马赛克拼图矮屏改左右并排（v3.5.300）
  //   原缺陷：`@media (max-width:768px)` 把 .mo-stage 排成竖排，两张 200px 方阵叠成 460px，
  //   加标题/说明/按钮整层 665px > 480，确认键被挤出首屏 185px；而且「目标」在上「当前」在下，
  //   玩家没法边看目标边拼。
  //   断言：320×480 与 844×390 两档——层不溢出、目标与当前同排（top 差 < 60）、
  //         当前盘单格 ≥34px、确认键在视口内。
  {
    for (const [w, h, tag] of [[320, 480, '320x480'], [844, 390, '844x390']]) {
      const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.gotoNode('d13_mosaic'));
      await page.waitForTimeout(2400);
      await page.click('.gh-modal button').catch(() => {});
      await page.waitForTimeout(400);
      const r = await page.evaluate(`(() => {
        const L = document.querySelector('#mosaic-layer');
        if (!L || getComputedStyle(L).display === 'none') return null;
        const t = L.querySelector('#mo-target').getBoundingClientRect();
        const c = L.querySelector('#mo-current').getBoundingClientRect();
        const cell = L.querySelector('#mo-current .mo-cell').getBoundingClientRect();
        const conf = L.querySelector('.mo-confirm').getBoundingClientRect();
        return {
          over: L.scrollHeight - L.clientHeight,
          sameRow: Math.abs(t.top - c.top) < 60,
          cell: Math.round(Math.min(cell.width, cell.height)),
          confInView: conf.top >= 0 && conf.bottom <= innerHeight,
        };
      })()`);
      record(`马赛克拼图矮屏左右并排且能一屏操作 ${tag}`,
        !!r && r.over <= 4 && r.sameRow && r.cell >= 34 && r.confInView, r);
      await ctx.close();
    }
  }

  // 1bd 横屏 844×390 调音玩法：吸底的「确认」不能压在滑杆上（v3.5.301）
  //   原缺陷：层内容 396 > 390，sticky 的按钮行正好盖住滑杆左端（滑杆就是核心操作）。
  //   断言：①层溢出 ≤4；②所有按钮与滑杆的矩形交集为 0；③滑杆完整在视口内。
  {
    const { ctx, page } = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1200);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    await page.evaluate(() => window.__game.gotoNode('d9_tuning'));
    await page.waitForTimeout(2400);
    await page.click('.gh-modal button').catch(() => {});
    await page.waitForTimeout(400);
    const r = await page.evaluate(`(() => {
      const L = document.querySelector('#tuning-layer');
      if (!L || getComputedStyle(L).display === 'none') return null;
      const slider = L.querySelector('.tn-slider');
      if (!slider) return { noSlider: true };
      const s = slider.getBoundingClientRect();
      const btns = [...L.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
      const overlap = btns.filter((b) => {
        const q = b.getBoundingClientRect();
        return q.left < s.right && q.right > s.left && q.top < s.bottom && q.bottom > s.top;
      }).map((b) => (b.textContent || '').trim().slice(0, 4));
      return {
        over: L.scrollHeight - L.clientHeight,
        overlap,
        sliderInView: s.top >= 0 && s.bottom <= innerHeight && s.left >= 0 && s.right <= innerWidth,
        sliderW: Math.round(s.width),
      };
    })()`);
    record('横屏调音滑杆不被按钮遮挡（844×390）',
      !!r && !r.noSlider && r.over <= 4 && r.overlap.length === 0 && r.sliderInView && r.sliderW > 100, r);
    await ctx.close();
  }

  // 1be 矮屏（320×480@130%）玩法层溢出收口（v3.5.302）
  //   原缺陷：7 个玩法层内容高于视口 5~37px，吸底的「确认/继续」压住状态行、末张卡片或筹码；
  //   折纸（d4_fold）的纸张被 flex 压成 2px 高——核心对象直接看不见。
  //   断言：①六层 over ≤4；②每个按钮与核心控件（滑杆/画布/方阵/输入框）矩形交集为 0；
  //        ③折纸纸张高度 ≥ 80（看得见纸）。
  {
    const { ctx, page } = await openPage({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
    await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1300);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    for (const id of ['d4_evening_scent', 'd8_balance', 'd4_fold', 'd13_mirror', 'd15_jigsaw', 'd15_flag']) {
      await page.evaluate((n) => window.__game.gotoNode(n), id);
      await page.waitForTimeout(2200);
      for (let i = 0; i < 3; i++) {
        const btn = await page.$('.gh-modal button');
        if (btn) { await btn.click({ force: true }).catch(() => {}); await page.waitForTimeout(220); } else break;
      }
      const r = await page.evaluate(`(() => {
        const L = [...document.querySelectorAll('#game > .game-layer, #game > [class$="-layer"]')]
          .filter((e) => !/-(bg|char|clue|tutorial)-layer/.test(e.id || '') && getComputedStyle(e).display !== 'none'
            && e.getBoundingClientRect().height > 40).pop();
        if (!L) return { none: true };
        const rect = (e) => e.getBoundingClientRect();
        const inter = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const cands = [...L.querySelectorAll('input[type="range"], canvas, input, textarea')]
          .filter((e) => { const q = rect(e); return q.width > 24 && q.height > 12; });
        const grids = [...L.querySelectorAll('[class*="grid"], [class*="board"], [class*="cells"], [class*="slots"]')]
          .filter((e) => { const q = rect(e); return q.width > 60 && q.height > 60; });
        const btns = [...L.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
        const hits = [];
        for (const b of btns) {
          const q = rect(b);
          for (const c of [...cands, ...grids]) {
            if (c === b || b.contains(c)) continue;
            if (inter(q, rect(c))) hits.push((b.textContent || '').trim().slice(0, 4) + '×' + (c.className || c.tagName));
          }
        }
        const paper = L.querySelector('.fd-paper');
        return {
          layer: L.id, over: L.scrollHeight - L.clientHeight, hits: [...new Set(hits)],
          paperH: paper ? Math.round(rect(paper).height) : null,
        };
      })()`);
      record(`矮屏玩法层不溢出且按钮不压核心控件 ${id}`,
        !!r && !r.none && r.over <= 4 && r.hits.length === 0 && (id !== 'd4_fold' || r.paperH >= 80), r);
    }
    await ctx.close();
  }

  // 1bf 横屏（844×390@130%）玩法层溢出收口 + 画布不被压扁（v3.5.303）
  //   原缺陷：15 个玩法层内容高于视口 9~312px，6 处吸底按钮压在滑杆/方阵/画布上；
  //   修法首版「统一压 canvas max-height」把风向标罗盘压成椭圆、水钟器物压成扁盒，被本条②③否掉。
  //   断言：①每层 over ≤4；②按钮与滑杆/画布/方阵/输入框矩形交集为 0；
  //        ③画布可辨识下限：canvas 高 ≥180、风向标罗盘宽高差 ≤3（正方形）；
  //        ④所有滑杆完整在视口内且宽 ≥100。
  {
    const { ctx, page } = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
    await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1300);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    const ids = ['d3_focus', 'd12_weave', 'd12_windmill', 'd5_palette', 'd11_gear', 'd10_astrolabe',
      'd14_drum', 'd13_lantern', 'd14_vane', 'd15_clepsydra', 'd12_dye', 'd4_silence',
      'd13_ripple', 'd14_celestial', 'd4_wind'];
    for (const id of ids) {
      await page.evaluate((n) => window.__game.gotoNode(n), id);
      await page.waitForTimeout(2200);
      for (let i = 0; i < 3; i++) {
        const btn = await page.$('.gh-modal button');
        if (btn) { await btn.click({ force: true }).catch(() => {}); await page.waitForTimeout(220); } else break;
      }
      const r = await page.evaluate(`(() => {
        const L = [...document.querySelectorAll('#game > .game-layer, #game > [class$="-layer"]')]
          .filter((e) => !/-(bg|char|clue|tutorial)-layer/.test(e.id || '') && getComputedStyle(e).display !== 'none'
            && e.getBoundingClientRect().height > 40).pop();
        if (!L) return { none: true };
        const rect = (e) => e.getBoundingClientRect();
        const inter = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const cands = [...L.querySelectorAll('input[type="range"], canvas, input, textarea')]
          .filter((e) => { const q = rect(e); return q.width > 24 && q.height > 12; });
        const grids = [...L.querySelectorAll('[class*="grid"], [class*="board"], [class*="cells"], [class*="slots"]')]
          .filter((e) => { const q = rect(e); return q.width > 60 && q.height > 60; });
        const btns = [...L.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
        const hits = [];
        for (const b of btns) {
          const q = rect(b);
          for (const c of [...cands, ...grids]) {
            if (c === b || b.contains(c)) continue;
            if (inter(q, rect(c))) hits.push((b.textContent || '').trim().slice(0, 4) + '×' + (c.className || c.tagName));
          }
        }
        const canvases = [...L.querySelectorAll('canvas')].filter((c) => rect(c).width > 40 && rect(c).height > 40);
        const minCanvasH = canvases.length ? Math.min(...canvases.map((c) => Math.round(rect(c).height))) : 999;
        const vane = L.querySelector('.va-canvas');
        const vaneSquare = vane ? Math.abs(rect(vane).width - rect(vane).height) : 0;
        const sliders = [...L.querySelectorAll('input[type="range"]')].filter((e) => rect(e).width > 30);
        const slidersOk = sliders.every((e) => { const q = rect(e); return q.top >= 0 && q.bottom <= innerHeight && q.width >= 100; });
        return {
          layer: L.id || L.className, over: L.scrollHeight - L.clientHeight, hits: [...new Set(hits)],
          minCanvasH, vaneSquare, slidersOk,
        };
      })()`);
      record(`横屏玩法层不溢出且按钮不压核心控件 ${id}`,
        !!r && !r.none && r.over <= 4 && r.hits.length === 0 && r.minCanvasH >= 180 && r.vaneSquare <= 3 && r.slidersOk, r);
    }
    await ctx.close();
  }

  // 1bg 沙画（d10_sandpaint）竖屏画布不再溢出舞台、被按钮盖住（v3.5.304）
  //   根因是类名撞车：`.sp-*` 被「情绪光谱」和「沙画」共用，光谱那份 `.sp-stage` 是
  //   `width/height:min(60vmin,360px)` 的正圆 + overflow:hidden；沙画舞台没写 height，
  //   390×844 上只有 234 高而画布 320——画布溢出 86px 钻到底部按钮下面。
  //   断言：①画布完整落在舞台内（四边各留 1px 容差）；②按钮与画布矩形交集为 0；
  //        ③画布高 ≥200；④整层 over ≤4。
  {
    const { ctx, page } = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
    await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(`window.__game.newGame()`);
    await page.waitForTimeout(1300);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    await page.evaluate(() => window.__game.gotoNode('d10_sandpaint'));
    await page.waitForTimeout(2400);
    for (let i = 0; i < 3; i++) {
      const btn = await page.$('.gh-modal button');
      if (btn) { await btn.click({ force: true }).catch(() => {}); await page.waitForTimeout(220); } else break;
    }
    const r = await page.evaluate(`(() => {
      const L = document.querySelector('.sandpaint-layer');
      if (!L || getComputedStyle(L).display === 'none') return { none: true };
      const stage = L.querySelector('.sp-stage');
      const c = L.querySelector('.sp-canvas');
      if (!stage || !c) return { noEl: true };
      const s = stage.getBoundingClientRect(), q = c.getBoundingClientRect();
      const inner = q.top >= s.top - 1 && q.bottom <= s.bottom + 1 && q.left >= s.left - 1 && q.right <= s.right + 1;
      const btns = [...L.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
      const hits = btns.filter((b) => {
        const t = b.getBoundingClientRect();
        return t.left < q.right - 0.5 && t.right > q.left + 0.5 && t.top < q.bottom - 0.5 && t.bottom > q.top + 0.5;
      }).map((b) => (b.textContent || '').trim().slice(0, 4));
      return { over: L.scrollHeight - L.clientHeight, inner, hits, canvasH: Math.round(q.height), stageH: Math.round(s.height) };
    })()`);
    record('沙画画布完整在舞台内且不被按钮盖住（390×844@130%）',
      !!r && !r.none && !r.noEl && r.over <= 4 && r.inner && r.hits.length === 0 && r.canvasH >= 200, r);
    await ctx.close();
  }

  // 1bh 宽屏面板用上宽度：数据统计改两列网格 + 设置滑杆四行对齐（v3.5.305）
  //   背景：统计八张卡原是八条单列大卡（内联 margin-bottom），844×390@130% 正文区宽 718px
  //   只排一列、首屏可见 2 张（第 3 张被面板底边切掉）；同一批面板里流程图/图鉴本来就多列。
  //   设置四行滑杆靠 flex space-between 分配——标签右沿到滑杆左沿空 96~138px，
  //   音效行滑杆被拉成 448px 而其余 200px，右端数值都贴同一列右沿，整块像随手摆的。
  //   断言（844×390@130%）：①统计网格两列、首屏完整卡 ≥4；②四条滑杆左端同列、宽度相同、
  //   数值右端同列、标签到滑杆间距 ≤20；③统计与设置都不横向溢出。
  //   同时锁窄屏不回归：320×480@130% 统计仍是单列、卡宽等于正文区宽。
  {
    const measure = async (viewport) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1300);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      const openMenu = async (menu) => {
        await page.evaluate((m) => document.querySelector('#top-bar button[data-menu="' + m + '"]')?.click(), menu);
        await page.waitForTimeout(700);
      };
      await openMenu('stats');
      const stats = await page.evaluate(`(() => {
        const body = document.getElementById('overlay-body');
        const grid = body && body.querySelector('.stat-grid');
        if (!grid) return { noGrid: true };
        const br = body.getBoundingClientRect();
        const cards = [...grid.children].map((e) => e.getBoundingClientRect());
        const cols = new Set(cards.map((r) => Math.round(r.left))).size;
        const fully = cards.filter((r) => r.bottom <= br.bottom - 2).length;
        const pr = document.querySelector('#overlay .overlay-panel').getBoundingClientRect();
        const overX = [...grid.querySelectorAll('div,span')].filter((e) => e.getBoundingClientRect().width > 0)
          .map((e) => Math.round(Math.max(0, e.getBoundingClientRect().right - pr.right - 1))).filter((x) => x > 1).length;
        // 正文区「内容宽」= 内边距内可用宽（padding 20px 24px），卡宽应等于它才是满列
        const cs = getComputedStyle(body);
        const contentW = Math.round(br.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
        /* v3.5.439：窄档改 2 列后要能算「两列 + 列间距 = 内容宽」，否则两列半就等于溢出 */
        const colGap = Math.round(parseFloat(getComputedStyle(grid).columnGap) || 0);
        return { cols, fully, n: cards.length, cardW: Math.round(cards[0].width), contentW, colGap, overX, hOver: Math.max(0, body.scrollWidth - body.clientWidth) };
      })()`);
      await page.click('.overlay-close').catch(() => {});
      await page.waitForTimeout(250);
      await openMenu('config');
      /* v3.5.458：音乐音量行也改成了两段式（滑杆进 .config-slider-line，与音效行同款），
         原来的选择器 `:has(> input[type=range])` 只认「直接子元素是滑杆」的行，于是音乐行掉出去、
         行数从 4 变 3 —— 是本条选择器过期，不是产品回归。改为按 id 显式取五条滑杆，
         并把判据拆成「三条纯滑杆行同列同宽」+「两条带试听按钮的行同列同宽」+「五条数值右沿同列」。 */
      const config = await page.evaluate(`(() => {
        const IDS = ["cfg-textspeed", "cfg-autodelay", "cfg-fontscale", "cfg-sfxvolume", "cfg-bgmvolume"];
        const info = IDS.map((id) => {
          const el = document.getElementById(id);
          const r = el && el.closest('.config-row');
          if (!r) return null;
          const rg = el.getBoundingClientRect();
          const v = r.querySelector('.config-val').getBoundingClientRect();
          const l = r.querySelector('label').getBoundingClientRect();
          return { id, rangeLeft: Math.round(rg.left), rangeW: Math.round(rg.width), valRight: Math.round(v.right), gap: Math.round(rg.left - l.right) };
        });
        const pr = document.querySelector('#overlay .overlay-panel').getBoundingClientRect();
        const overX = [...document.querySelectorAll('#overlay .config-row *')].filter((e) => e.getBoundingClientRect().width > 0)
          .map((e) => Math.round(Math.max(0, e.getBoundingClientRect().right - pr.right - 1))).filter((x) => x > 1).length;
        return { rows: info, overX };
      })()`);
      await ctx.close();
      return { stats, config };
    };

    const wide = await measure({ width: 844, height: 390 });
    const ws = wide.stats, wc = wide.config.rows;
    const flat = wc.filter(Boolean);
    const sameCol = (k, list = flat) => new Set(list.map((r) => r[k])).size === 1;
    const plain = flat.slice(0, 3);        // 文字速度 / 自动延迟 / 界面字号：滑杆是行的直接子元素
    const withBtn = flat.slice(3);         // 音效音量 / 背景音乐音量：滑杆在 .config-slider-line 里（带「▶ 试听」）
    /* v3.5.440：844×390 这类横屏矮屏（正文可视高只有 207px）从 2 列 4 行改成 3 列 3 行 ——
       原来首屏只看得到 4 张、要滚 1.57 屏；3 列紧凑后卡高 46、八张一屏看完（首屏 8 张）。
       判据同步：cols 2 → 3、首屏 4 → ≥6。滑杆部分不变。 */
    record('宽屏面板用上宽度：统计三列紧凑 + 滑杆五条对齐（844×390@130%）',
      !ws.noGrid && ws.cols === 3 && ws.fully >= 6 && ws.overX === 0 && ws.hOver === 0
      // 五条滑杆都在、数值右沿同列（这是「整块像随手摆的」的那条病根）
      && flat.length === 5 && sameCol('valRight')
      // 三条纯滑杆行：左端同列、宽度相同、标签到滑杆间距 ≤20
      && sameCol('rangeLeft', plain) && sameCol('rangeW', plain) && plain.every((r) => r.gap <= 20)
      // 两条带试听按钮的行：彼此同列同宽（按钮占位相同），且滑杆比纯滑杆行更靠右、更窄
      && sameCol('rangeLeft', withBtn) && sameCol('rangeW', withBtn)
      && withBtn.every((r) => r.rangeLeft > plain[0].rangeLeft && r.rangeW < plain[0].rangeW)
      && wide.config.overX === 0, wide);

    const narrow = await measure({ width: 320, height: 480 });
    const ns = narrow.stats;
    /* v3.5.439：320 档从「1 列满宽」改为「2 列紧凑」——八张卡原来各占一整行，
       正文高 604px 而可视区只有 308px，首屏只看得到 3 张，「累计时长」要滚 2 屏。
       改成 2 列后（100% 档正文 604→254、一屏看完；130% 档首屏 6 张）本条用例同步改判据：
       锁「恰好 2 列 + 两列加列间距正好等于内容宽（不出现两列半/溢出）+ 无横向溢出 + 首屏 ≥6 张」。
       原来那句「单列」是本条要防的「挤成两列半」的偷懒近似，现在直接量宽度等式更准。 */
    record('窄屏统计两列紧凑且不溢出（320×480@130%）',
      !ns.noGrid && ns.cols === 2 && ns.n === 8
      && Math.abs((ns.cardW * 2 + ns.colGap) - ns.contentW) <= 3
      && ns.fully >= 6 && ns.overX === 0 && ns.hOver === 0, narrow);
  }

  // 1bi 存档 / 读档面板宽屏改两列网格（v3.5.306，v3.5.305 统计卡同族）
  //   九个槽原是九条 670px 单列长条（自带 margin-bottom），内容只占两端：
  //   1280×800@100% 首屏 6 条、844×390@130% 只 2 条。改 .save-grid 自动网格后：
  //   ①844 档两列、首屏完整槽 ≥4、按钮 ≥40×40、无溢出；②1280 档两列、9 条全在一屏；
  //   ③320 档仍单列满宽（槽宽 = 正文区内容宽）。
  {
    const probeSave = async (viewport, menu) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1300);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate((m) => window.__game.openOverlay(m), menu);
      await page.waitForTimeout(700);
      const r = await page.evaluate(`(() => {
        const body = document.getElementById('overlay-body');
        const grid = body && body.querySelector('.save-grid');
        if (!grid) return { noGrid: true };
        const br = body.getBoundingClientRect();
        const cs = getComputedStyle(body);
        const contentW = Math.round(br.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
        const rects = [...grid.children].map((e) => e.getBoundingClientRect());
        const cols = new Set(rects.map((q) => Math.round(q.left))).size;
        const fully = rects.filter((q) => q.bottom <= br.bottom - 2).length;
        const pr = document.querySelector('#overlay .overlay-panel').getBoundingClientRect();
        const overX = [...grid.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0)
          .map((e) => Math.round(Math.max(0, e.getBoundingClientRect().right - pr.right - 1))).filter((x) => x > 1).length;
        const tiny = [...grid.querySelectorAll('button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && (q.width < 40 || q.height < 40); }).length;
        return { n: rects.length, cols, fully, slotW: Math.round(rects[0].width), contentW, overX, hOver: Math.max(0, body.scrollWidth - body.clientWidth), tiny };
      })()`);
      await ctx.close();
      return r;
    };

    const wide = await probeSave({ width: 844, height: 390 }, 'save');
    const wideLoad = await probeSave({ width: 844, height: 390 }, 'load');
    record('存档/读档槽宽屏两列、首屏 ≥4 且无溢出（844×390@130%）',
      !wide.noGrid && !wideLoad.noGrid && wide.n === 9 && wide.cols === 2 && wide.fully >= 4
      && wide.overX === 0 && wide.hOver === 0 && wide.tiny === 0
      && wideLoad.n === 9 && wideLoad.cols === 2 && wideLoad.overX === 0 && wideLoad.tiny === 0, { wide, wideLoad });

    const desk = await probeSave({ width: 1280, height: 800 }, 'save');
    record('存档槽桌面 1280×800 两列、9 条全在一屏', !desk.noGrid && desk.n === 9 && desk.cols === 2 && desk.fully === 9, desk);

    const narrowSave = await probeSave({ width: 320, height: 480 }, 'save');
    record('存档槽窄屏仍单列满宽（320×480@130%）',
      !narrowSave.noGrid && narrowSave.n === 9 && narrowSave.cols === 1
      && Math.abs(narrowSave.slotW - narrowSave.contentW) <= 2 && narrowSave.overX === 0, narrowSave);
  }

  // 1bj 有数据的存档槽（v3.5.307）
  //   1bi 只量空槽，于是 v3.5.306 的两列网格通过了检查；真实存档（覆盖/命名/导出/删除 四个按钮
  //   合计约 247px）塞进 330px 的槽后只给 .slot-info 剩 40px，中文标题与时间戳被压成一字一行的
  //   竖排（844×390@130% 槽高 596px、一屏连一个完整槽都放不下）。断点从「视口宽」改成
  //   「槽自身可用宽」后：信息区 ≥100px、正文行数正常、四个按钮仍在一行、槽高 ≤200。
  {
    const probeFilledSave = async (viewport) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(() => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: 1.3 })));
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1300);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.openOverlay('save'));
      await page.waitForTimeout(600);
      for (const slot of [1, 2]) {
        await page.evaluate((s) => document.querySelector(`#overlay-body button[data-act="save"][data-slot="${s}"]`)?.click(), slot);
        await page.waitForTimeout(480);
      }
      const r = await page.evaluate(`(() => {
        const body = document.getElementById('overlay-body');
        const filled = [...body.querySelectorAll('.save-slot')].filter((e) => e.querySelector('button[data-act="del"]'));
        if (!filled.length) return { noFilled: true };
        const rows = filled.map((el) => {
          const info = el.querySelector('.slot-info');
          const meta = el.querySelector('.slot-meta');
          const title = el.querySelector('.slot-title');
          const btns = [...el.querySelectorAll('.slot-actions button')];
          const boxes = btns.map((b) => b.getBoundingClientRect());
          const ir = info.getBoundingClientRect();
          const mr = meta.getBoundingClientRect();
          const cs = getComputedStyle(meta);
          const lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 15) * 1.5;
          return {
            h: Math.round(el.getBoundingClientRect().height),
            infoW: Math.round(ir.width),
            metaLines: Math.max(1, Math.round(mr.height / lh)),
            titleLines: Math.max(1, Math.round(title.getBoundingClientRect().height / (parseFloat(getComputedStyle(title).fontSize) * 1.2))),
            btnRows: new Set(boxes.map((q) => Math.round(q.top))).size,
            btns: btns.length,
            btnMin: Math.min(...boxes.map((q) => Math.round(Math.min(q.width, q.height)))),
          };
        });
        const br = body.getBoundingClientRect();
        const fully = [...body.querySelectorAll('.save-slot')].filter((e) => e.getBoundingClientRect().bottom <= br.bottom - 2).length;
        return { n: filled.length, rows, fully, hOver: Math.max(0, body.scrollWidth - body.clientWidth) };
      })()`);
      await ctx.close();
      return r;
    };

    const w844 = await probeFilledSave({ width: 844, height: 390 });
    record('有数据的存档槽不竖排（844×390@130%）：信息区 ≥100px、按钮一行、槽高 ≤200、首屏 ≥2',
      !w844.noFilled && w844.n === 2 && w844.hOver === 0 && w844.fully >= 2
      && w844.rows.every((x) => x.infoW >= 100 && x.btnRows === 1 && x.btns === 4 && x.h <= 200 && x.metaLines <= 2 && x.btnMin >= 40), w844);

    const w1280 = await probeFilledSave({ width: 1280, height: 800 });
    record('有数据的存档槽桌面 1280×800 信息区 ≥100px、按钮一行、槽高 ≤200',
      !w1280.noFilled && w1280.n === 2 && w1280.hOver === 0
      && w1280.rows.every((x) => x.infoW >= 100 && x.btnRows === 1 && x.btns === 4 && x.h <= 200), w1280);

    const w320 = await probeFilledSave({ width: 320, height: 480 });
    record('有数据的存档槽窄屏 320×480@130% 仍不竖排（信息区 ≥100px、按钮一行）',
      !w320.noFilled && w320.n === 2 && w320.hOver === 0
      && w320.rows.every((x) => x.infoW >= 100 && x.btnRows === 1 && x.btns === 4), w320);
  }

  // 1bk 矮屏下两个「收集图鉴」的首屏密度（v3.5.308）
  //   844×390@130% 的 overlay-body 内容可视高只有 179px，而 CG 图鉴是 minmax(220px,1fr) 两列
  //   → 卡片 327×269，首屏完整卡 0 张（连缩略图都只能看到上半截）；结局图鉴 .gallery-card
  //   18px padding + 三行字 = 122 高，同样一张都露不全。矮屏（max-height:560px）把它们改成
  //   CG 4 列/卡 126、结局 3 列/卡 102~124，并压掉收集进度条 16px 外边距与 14/18 padding。
  {
    const probeCollections = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1300);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      const unlocked = await page.evaluate(() => {
        const cgs = (window.CGS || []).slice(0, 8);
        cgs.forEach((c) => window.Saves.unlockCG(c.id));
        return cgs.length;
      });
      const measure = async (menu, cardSel, titleSel) => {
        await page.evaluate((m) => window.__game.openOverlay(m), menu);
        await page.waitForTimeout(1400); // CG 首批 4 张 + IntersectionObserver 追加
        const r = await page.evaluate(([sel, tsel]) => {
          const body = document.getElementById('overlay-body');
          const br = body.getBoundingClientRect();
          const cards = [...body.querySelectorAll(sel)];
          const rows = cards.map((el) => {
            const q = el.getBoundingClientRect();
            const t = el.querySelector(tsel);
            return {
              w: Math.round(q.width), h: Math.round(q.height), bottom: Math.round(q.bottom),
              tOver: t ? Math.round(t.scrollWidth - t.clientWidth) : 0,
            };
          });
          return {
            n: cards.length,
            cols: new Set(cards.map((e) => Math.round(e.getBoundingClientRect().left))).size,
            fully: rows.filter((x) => x.bottom <= br.bottom - 2).length,
            w: [...new Set(rows.map((x) => x.w))],
            maxH: Math.max(...rows.map((x) => x.h)),
            maxTOver: Math.max(...rows.map((x) => x.tOver)),
            hOver: Math.max(0, body.scrollWidth - body.clientWidth),
          };
        }, [cardSel, titleSel]);
        await page.evaluate(() => document.querySelector('.overlay-close')?.click());
        await page.waitForTimeout(300);
        return r;
      };
      const cg = await measure('cg', '.cg-card', '.cg-title');
      const gal = await measure('gallery', '.gallery-card', '.g-title');
      await ctx.close();
      return { unlocked, cg, gal };
    };

    const c844 = await probeCollections({ width: 844, height: 390 }, 1.3);
    record('矮屏收集图鉴一屏可读（844×390@130%）：CG 4 列卡高 ≤160、结局卡高 ≤140、首屏各 ≥3、无横向溢出',
      c844.unlocked >= 8 && c844.cg.n >= 4 && c844.gal.n >= 9
      && c844.cg.w.every((w) => w <= 200) && c844.cg.maxH <= 160 && c844.cg.fully >= 3
      && c844.cg.maxTOver <= 20 && c844.cg.hOver === 0
      && c844.gal.maxH <= 140 && c844.gal.fully >= 3 && c844.gal.hOver === 0, c844);

    const c1280 = await probeCollections({ width: 1280, height: 800 }, 1.0);
    record('桌面 1280×800 收集图鉴不退化（CG 仍 2 列 ≥300 宽、结局 3 列、无溢出）',
      c1280.unlocked >= 8 && c1280.cg.n >= 4 && c1280.gal.n >= 9
      && c1280.cg.w.every((w) => w >= 300 && w <= 400) && c1280.cg.maxH <= 270 && c1280.cg.hOver === 0
      && c1280.gal.w.every((w) => w >= 180) && c1280.gal.maxH <= 130 && c1280.gal.hOver === 0, c1280);

    const c320 = await probeCollections({ width: 320, height: 480 }, 1.3);
    record('窄屏 320×480@130% 收集图鉴单列可读（CG 卡高 ≤200、标题不截断、首屏 ≥1）',
      c320.unlocked >= 8 && c320.cg.n >= 4 && c320.cg.w.every((w) => w >= 200)
      && c320.cg.maxH <= 200 && c320.cg.maxTOver <= 0 && c320.cg.fully >= 1 && c320.cg.hOver === 0, c320);

    /* v3.5.317：竖屏手机（390×844，最常见尺寸）此前完全没被收集图鉴用例覆盖 ——
       v3.5.308 只修了矮屏（max-height:560），竖屏落到默认 minmax(220px,1fr)，
       内容宽 317 只排 1 列、卡 317×263，首屏完整 **1 张**，11 张要滚十屏。
       现在「宽 ≤480 且高 ≥561」单独一档改 2 列，且信息区竖排（标题独占 133px），
       130% 下 5 字标题也不再被省略号截（修前 maxTOver=26）。
       两档实测：100% 卡 153×137 / 首屏 6；130% 卡 153×146 / 首屏 6；结局图鉴 2 列 8 与 6。 */
    const c390 = await probeCollections({ width: 390, height: 844 }, 1.0);
    record('竖屏手机 390×844 收集图鉴两列可读（CG 2 列 ≥140 宽、卡高 ≤145、首屏 ≥5、标题不截断）',
      c390.unlocked >= 8 && c390.cg.n >= 8 && c390.cg.cols === 2 && c390.cg.w.every((w) => w >= 140 && w <= 175)
      && c390.cg.maxH <= 145 && c390.cg.fully >= 5 && c390.cg.maxTOver <= 0 && c390.cg.hOver === 0
      && c390.gal.cols === 2 && c390.gal.maxH <= 145 && c390.gal.fully >= 6 && c390.gal.hOver === 0, c390);

    const c390x = await probeCollections({ width: 390, height: 844 }, 1.3);
    record('竖屏手机 390×844@130% 收集图鉴两列仍可读（CG 卡高 ≤155、首屏 ≥5、5 字标题不截断）',
      c390x.unlocked >= 8 && c390x.cg.n >= 8 && c390x.cg.cols === 2 && c390x.cg.w.every((w) => w >= 140 && w <= 175)
      && c390x.cg.maxH <= 155 && c390x.cg.fully >= 5 && c390x.cg.maxTOver <= 0 && c390x.cg.hOver === 0
      && c390x.gal.cols === 2 && c390x.gal.maxH <= 175 && c390x.gal.fully >= 5 && c390x.gal.hOver === 0, c390x);
  }

  // 1bt 流程图节点可点开看全文（v3.5.318）
  //   背景：`.flow-node` 只渲染 node.text 的前 16 字 + 「…」，完整正文只放在 title 属性里 ——
  //   触屏设备没有 hover，手机上玩家永远读不到那段话，而「流程图」的用途正是认路（v3.5.252 已为
  //   此把节点从单行省略改成两行折行，但两行仍然装不下 40~400 字的对白）。
  //   现在点节点在它下面展开 `.flow-detail`（独占整行、max-height 42vh 内滚），再点收起、点别的切换。
  //   断言：①展开后只有一个详情、文本长度 ≥20 且含 prologue_1 结尾「红毯」；②再点同一节点收起；
  //   ③点第二个节点切换（aria-expanded 转移）；④四档横向不溢出、无 JS 报错。
  {
    const probeFlowDetail = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      const errs = [];
      page.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.openOverlay('flowchart'));
      await page.waitForTimeout(800);
      // 展开 prologue_1
      const first = await page.evaluate(() => {
        const n = [...document.querySelectorAll('#overlay-body .flow-node')].find((x) => x.getAttribute('data-node') === 'prologue_1');
        if (!n) return { missing: true };
        n.click();
        const d = n.nextElementSibling;
        const body = document.getElementById('overlay-body');
        const panel = document.querySelector('#overlay .overlay-panel').getBoundingClientRect();
        const dr = d ? d.getBoundingClientRect() : null;
        return {
          n: document.querySelectorAll('#overlay-body .flow-detail').length,
          ok: !!(d && d.classList.contains('flow-detail')),
          textLen: d ? (d.innerText || '').trim().length : 0,
          hasTail: d ? (d.innerText || '').includes('红毯') : false,
          hOver: d ? Math.max(0, d.scrollWidth - d.clientWidth) : -1,
          rightOver: dr ? Math.round(dr.right - panel.right) : null,
          aria: document.querySelectorAll('#overlay-body .flow-node[aria-expanded="true"]').length,
        };
      });
      const again = await page.evaluate(() => {
        const n = [...document.querySelectorAll('#overlay-body .flow-node')].find((x) => x.getAttribute('data-node') === 'prologue_1');
        n.click();
        return {
          n: document.querySelectorAll('#overlay-body .flow-detail').length,
          aria: document.querySelectorAll('#overlay-body .flow-node[aria-expanded="true"]').length,
        };
      });
      const swap = await page.evaluate(() => {
        const n = [...document.querySelectorAll('#overlay-body .flow-node')].find((x) => x.getAttribute('data-node') === 'prologue_8');
        n.click();
        return {
          n: document.querySelectorAll('#overlay-body .flow-detail').length,
          expanded: document.querySelector('#overlay-body .flow-node[aria-expanded="true"]')?.getAttribute('data-node'),
        };
      });
      await ctx.close();
      return { first, again, swap, errs };
    };

    const f844 = await probeFlowDetail({ width: 844, height: 390 }, 1.3);
    record('流程图节点可展开全文（844×390@130%）：点击展开唯一详情、含完整正文、再点收起、可切换',
      f844.first.n === 1 && f844.first.ok && f844.first.aria === 1
      && f844.first.textLen >= 20 && f844.first.hasTail
      && f844.first.hOver <= 1 && f844.first.rightOver <= 1
      && f844.again.n === 0 && f844.again.aria === 0
      && f844.swap.n === 1 && f844.swap.expanded === 'prologue_8'
      && f844.errs.length === 0, f844);

    const f320 = await probeFlowDetail({ width: 320, height: 480 }, 1.3);
    record('流程图节点可展开全文（320×480@130%）：窄屏详情不横向溢出、全文可达',
      f320.first.n === 1 && f320.first.ok && f320.first.textLen >= 20 && f320.first.hasTail
      && f320.first.hOver <= 1 && f320.first.rightOver <= 1
      && f320.again.n === 0 && f320.swap.n === 1 && f320.errs.length === 0, f320);
  }

  // 1bu 玩法灰置按钮的「为什么点不了」要看得见（v3.5.319）
  //   背景：玩法里的「完成/确认」按钮初始 disabled，原因说明（v3.4.21）只写在 title 属性里。
  //   触屏没有 hover，玩家看到灰按钮点一下没反应，也读不到「还没完成交互」——点了两次就以为卡死。
  //   现在 `.confirm-locked` 有可见外观（虚线边 + 右上「未完成」角标），点一下由 gamekit 的
  //   pointerdown 捕获弹顶部提示。断言四档：①命中 disabled 确认按钮且带 confirm-locked；
  //   ②计算样式 border-style=dashed、::after 内容含「未完成」且 pointer-events=none（不挡点击）；
  //   ③真实 mouse 点按钮中心（先收起窄屏「怎么玩」模态，否则点会被遮罩吃掉）→ #flash-hint 出现
  //   且文案含「还不能点」；④无 JS 报错。
  {
    const probeLockHint = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      const errs = [];
      page.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.evaluate(() => window.__game.gotoNode('d3_rubbing'));
      await page.waitForTimeout(1200);
      // 窄屏首次进玩法会挂「怎么玩」模态（.gh-scrim），点它会吃掉按钮上的点击
      const scrim = await page.$('.gh-scrim');
      const hadScrim = !!scrim;
      if (scrim) await page.click('.gh-modal button').catch(() => {});
      await page.waitForTimeout(300);
      const vis = await page.evaluate(() => {
        const btn = document.querySelector('button.ru-confirm');
        if (!btn) return { found: false };
        const cs = getComputedStyle(btn);
        const after = getComputedStyle(btn, '::after');
        const r = btn.getBoundingClientRect();
        return {
          found: true, disabled: btn.disabled, locked: btn.classList.contains('confirm-locked'),
          dashed: cs.borderTopStyle === 'dashed', badge: (after.content || '').includes('未完成'),
          pointer: after.pointerEvents, cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2),
        };
      });
      let hint = null;
      if (vis.found) {
        await page.mouse.click(vis.cx, vis.cy);
        await page.waitForTimeout(250);
        hint = await page.evaluate(() => {
          const h = document.getElementById('flash-hint');
          if (!h) return null;
          return { text: (h.textContent || '').trim(), opacity: h.style.opacity };
        });
      }
      await ctx.close();
      return { hadScrim, vis, hint, errs };
    };

    const judge = (r) => !!(r.vis.found && r.vis.disabled && r.vis.locked && r.vis.dashed && r.vis.badge
      && r.vis.pointer === 'none'
      && r.hint && r.hint.opacity === '1' && r.hint.text.includes('还不能点')
      && r.errs.length === 0);

    const l844 = await probeLockHint({ width: 844, height: 390 }, 1.3);
    const l320 = await probeLockHint({ width: 320, height: 480 }, 1.3);
    const l390 = await probeLockHint({ width: 390, height: 844 }, 1.0);
    const l1280 = await probeLockHint({ width: 1280, height: 800 }, 1.0);
    record('玩法灰置按钮的不可点原因触屏可见（虚线+未完成角标+点按提示，320/390/844/1280）',
      judge(l844) && judge(l320) && judge(l390) && judge(l1280),
      { l844, l320, l390, l1280 });
  }

  // 1bv 存档槽长名字触屏可看全（v3.5.320）
  //   背景：`.slot-title` 从 v3.5.307 起是单行 `text-overflow:ellipsis`（为控槽高），
  //   而自定义命名最长 20 字、场景名最长 8 字 —— 窄屏信息区只有 169~248px，15 字的名字必被截，
  //   而且原来连 title 属性都没有，截了就彻底看不到。现在带 title + data-full-name，点被截的标题弹全名。
  //   断言：①标题始终带 title/data-full-name 等于原名；
  //   ②320×480@130% 必被截（真窄屏保底场景）→ 真实点标题中心弹 #flash-hint 等于原名；
  //   ③844×390@130% 按不变式判：被截则必弹、未被截则不弹（v3.5.410 起存档槽收窄字号跟随放大，
  //     248px 已放得下 15 字，旧断言「844 必被截」锁的是旧布局尺寸，改为守恒「被截 ↔ 能看全」）；
  //   ④1280×800 未截断时不弹（不打扰）。
  {
    const LONG = '樱海学园旧校舍三楼钟楼计时室';
    const probeSlotName = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e).slice(0, 90)));
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(async (long) => {
        window.__game.newGame();
        await new Promise((r) => setTimeout(r, 900));
        document.querySelector('#tutorial-layer .tutorial-ok')?.click();
        window.__game.gotoNode('prologue_3');
        await new Promise((r) => setTimeout(r, 700));
        window.__game.saveToSlot(1);
        await new Promise((r) => setTimeout(r, 400));
        window.Saves.renameSave(1, long);
        window.__game.openOverlay('load');
        await new Promise((r) => setTimeout(r, 700));
      }, LONG);
      const info = await page.evaluate(() => {
        const t = document.querySelector('.save-slot[data-slot="1"] .slot-title');
        if (!t) return { missing: true };
        const r = t.getBoundingClientRect();
        return {
          text: t.textContent.trim(), full: t.dataset.fullName || null, attr: t.getAttribute('title'),
          truncated: t.scrollWidth > t.clientWidth + 1, sw: t.scrollWidth, cw: t.clientWidth,
          cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2),
        };
      });
      let hint = null;
      if (!info.missing) {
        // 上一次测试可能留了提示条，先清掉再点，确保读到的是本次的
        await page.evaluate(() => { const h = document.getElementById('flash-hint'); if (h) h.textContent = ''; });
        await page.mouse.click(info.cx, info.cy);
        await page.waitForTimeout(250);
        hint = await page.evaluate(() => {
          const h = document.getElementById('flash-hint');
          return h ? (h.textContent || '').trim() : null;
        });
      }
      await ctx.close();
      return { info, hint, errs };
    };

    const a844 = await probeSlotName({ width: 844, height: 390 }, 1.3);
    const a320 = await probeSlotName({ width: 320, height: 480 }, 1.3);
    const a1280 = await probeSlotName({ width: 1280, height: 800 }, 1.0);
    // 不变式：标题被截 ⇒ 点一下必须能看到全名；未被截 ⇒ 不许弹（不打扰）
    const canSeeFull = (a) => a.info.truncated ? a.hint === LONG : a.hint !== LONG;
    record('存档槽长名字触屏可看全（被截时点标题弹全名，320 必截必弹、1280 未截不弹）',
      !!((a844.info.full === LONG && a844.info.attr === LONG && canSeeFull(a844))
        && a320.info.truncated && a320.info.full === LONG && a320.hint === LONG
        && a1280.info.truncated === false && a1280.hint !== LONG
        && a844.errs.length === 0 && a320.errs.length === 0 && a1280.errs.length === 0),
      { a844, a320, a1280 });
  }

  // 1bw 存档槽副信息行触屏可看全（v3.5.321）
  //   背景：`.slot-meta`（时间 · 对白预览）从 v3.5.307 起是 `-webkit-line-clamp:2`（为控槽高），
  //   130% 字号下 844×390 / 390×844 / 320×480 三档实测 scrollHeight 66~88 > clientHeight 44，
  //   第三行起被切掉，而且连 title 都没有 —— 触屏和桌面都读不到后半截。v3.5.320 只补了标题那一行。
  //   断言：①844×390@130% 与 320×480@130% 副信息 truncated=true（纵向判据）且 data-full-meta 含「·」；
  //   ②真实点副信息中心 → #flash-hint 文案等于 data-full-meta；③1280×800 未截断时不弹（不打扰）。
  {
    const probeSlotMeta = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e).slice(0, 90)));
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(async () => {
        window.__game.newGame();
        await new Promise((r) => setTimeout(r, 900));
        document.querySelector('#tutorial-layer .tutorial-ok')?.click();
        window.__game.gotoNode('prologue_3');
        await new Promise((r) => setTimeout(r, 700));
        window.__game.saveToSlot(1);
        await new Promise((r) => setTimeout(r, 400));
        window.__game.openOverlay('load');
        await new Promise((r) => setTimeout(r, 700));
      });
      const info = await page.evaluate(() => {
        const m = document.querySelector('.save-slot[data-slot="1"] .slot-meta');
        if (!m) return { missing: true };
        const r = m.getBoundingClientRect();
        return {
          text: m.textContent.trim().slice(0, 40), full: m.dataset.fullMeta || null, attr: m.getAttribute('title'),
          // 两行 clamp 是纵向截断：scrollHeight 才是判据（横向可能一点不溢出）
          truncated: m.scrollHeight > m.clientHeight + 1, sh: m.scrollHeight, ch: m.clientHeight,
          cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2),
        };
      });
      let hint = null;
      if (!info.missing) {
        await page.evaluate(() => { const h = document.getElementById('flash-hint'); if (h) h.textContent = ''; });
        await page.mouse.click(info.cx, info.cy);
        await page.waitForTimeout(250);
        hint = await page.evaluate(() => {
          const h = document.getElementById('flash-hint');
          return h ? (h.textContent || '').trim() : null;
        });
      }
      await ctx.close();
      return { info, hint, errs };
    };

    const m844 = await probeSlotMeta({ width: 844, height: 390 }, 1.3);
    const m320 = await probeSlotMeta({ width: 320, height: 480 }, 1.3);
    const m1280 = await probeSlotMeta({ width: 1280, height: 800 }, 1.0);
    /* 1280×800@100% 是否截断取决于对白预览有多长（实测同一条 prologue_3 预览 51/34 也被截 ——
       信息区宽 248px、字号 15.6px 时三行就超）。所以这一档不做「必须不截」的死断言，
       只做「截了就一定弹全、没截就一定不弹」的一致性断言：既锁住行为，又不会因剧本字数变化而假红。 */
    const ok1280 = m1280.hint !== null
      && (m1280.info.truncated ? m1280.hint === m1280.info.full : m1280.hint !== m1280.info.full);
    record('存档槽副信息行触屏可看全（被两行 clamp 截断时点它弹全文，三档一致）',
      !!(m844.info.truncated && !!m844.info.full && m844.info.full.includes('·') && m844.info.attr === m844.info.full && m844.hint === m844.info.full
        && m320.info.truncated && !!m320.info.full && m320.hint === m320.info.full
        && ok1280
        && m844.errs.length === 0 && m320.errs.length === 0 && m1280.errs.length === 0),
      { m844, m320, m1280 });
  }

  // 1bl 矮屏收件箱 / 朋友圈的单卡纵向预算（v3.5.309）
  //   与 1bk 同源（844×390@130% 的 #overlay-body 内容可视 159px），但这两块不能靠加列解决：
  //   收件箱单条 .inbox-msg 原 padding 14/16 + 40px 头像 + 三行（from 18.2 / 预览 15.6 / 时间 14.3）
  //   = 106 高，首屏完整 1 条；朋友圈 .moment-card 原 padding 16 + 头 46 + 正文 3 行×34.6 + 操作 40
  //   + 评论选项 46 = 283，首屏完整 0 条。
  //   矮屏压到 inbox 56（首屏 2 条）、moments 176~201（首屏能看到头 + 正文前 2 行）。
  {
    const probeFeed = async (viewport, fontScale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((fs) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: fs })), fontScale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1300);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.waitForTimeout(200);
      await page.click('.gh-modal button').catch(() => {});
      const seeded = await page.evaluate(() => {
        const chs = Object.keys(window.CHARACTERS || {});
        for (let i = 1; i <= 6; i += 1) {
          window.Saves.saveInbox({ id: `qa-bl-${i}`, char: chs[i % chs.length], from: `测试来信人${i}`, title: `第${i}封信`,
            body: '这是一段用于压力测试的收信正文，长度控制在四十字上下，看看会不会被截断成一团。', ts: Date.now() - i * 3600 * 1000 });
        }
        const ms = (window.MOMENTS || []).slice(0, 5);
        ms.forEach((m) => window.Saves.addMoment(m.id));
        return { inbox: window.Saves.getInbox().length, moments: window.Saves.getMoments().length };
      });
      const measure = async (menu, cardSel, textSel) => {
        await page.evaluate((m) => window.__game.openOverlay(m), menu);
        await page.waitForTimeout(900);
        const r = await page.evaluate(([sel, tsel]) => {
          const body = document.getElementById('overlay-body');
          const br = body.getBoundingClientRect();
          const cards = [...body.querySelectorAll(sel)];
          const rows = cards.map((el) => {
            const q = el.getBoundingClientRect();
            const t = el.querySelector(tsel);
            let textTop = null; let lineH = null;
            if (t) {
              const tr = t.getBoundingClientRect();
              textTop = tr.top;
              lineH = parseFloat(getComputedStyle(t).lineHeight) || 20;
            }
            return { h: Math.round(q.height), bottom: Math.round(q.bottom), textTop, lineH };
          });
          return {
            n: cards.length,
            fully: rows.filter((x) => x.bottom <= br.bottom - 2).length,
            maxH: Math.max(...rows.map((x) => x.h)),
            // 首屏能看到「卡头 + 正文前两行」的卡数（收件箱用 from/preview 两行同理）
            introVisible: rows.filter((x) => x.textTop !== null && x.textTop + 2 * x.lineH <= br.bottom - 2).length,
            hOver: Math.max(0, body.scrollWidth - body.clientWidth),
          };
        }, [cardSel, textSel]);
        await page.evaluate(() => document.querySelector('.overlay-close')?.click());
        await page.waitForTimeout(280);
        return r;
      };
      const inbox = await measure('inbox', '.inbox-msg', '.inbox-preview');
      const moments = await measure('moments', '.moment-card', '.moment-text');
      await ctx.close();
      return { seeded, inbox, moments };
    };

    const f844 = await probeFeed({ width: 844, height: 390 }, 1.3);
    record('矮屏收件箱 / 朋友圈一屏可读（844×390@130%）：消息单条 ≤60 且首屏 ≥2、动态单卡 ≤210 且首屏能看到正文前 2 行',
      f844.seeded.inbox === 6 && f844.seeded.moments === 5
      && f844.inbox.n === 6 && f844.inbox.maxH <= 60 && f844.inbox.fully >= 2 && f844.inbox.hOver === 0
      && f844.moments.n === 5 && f844.moments.maxH <= 210 && f844.moments.introVisible >= 1 && f844.moments.hOver === 0, f844);

    const f1280 = await probeFeed({ width: 1280, height: 800 }, 1.0);
    record('桌面 1280×800 收件箱 / 朋友圈不退化（消息单条 ≤100 首屏 ≥4、动态单卡 ≤260 首屏 ≥2）',
      f1280.seeded.inbox === 6 && f1280.inbox.maxH <= 100 && f1280.inbox.fully >= 4 && f1280.inbox.hOver === 0
      && f1280.moments.maxH <= 260 && f1280.moments.fully >= 2 && f1280.moments.hOver === 0, f1280);

    const f320 = await probeFeed({ width: 320, height: 480 }, 1.3);
    record('窄屏 320×480@130% 收件箱单条 ≤80、首屏 ≥2、无横向溢出',
      f320.seeded.inbox === 6 && f320.inbox.maxH <= 80 && f320.inbox.fully >= 2 && f320.inbox.hOver === 0
      && f320.moments.maxH <= 340 && f320.moments.hOver === 0, f320);
  }

  // 1bm 存档槽破坏性操作二次确认（v3.5.310）
  //   背景：面板里「覆盖」「删除」「导入到有存档的槽」三处此前点了就生效，全项目只有「清空全部」
  //   有 confirm。存档不可撤销（deleteSave 直接清槽），手滑即丢档。
  //   断言：①空槽点「存档」不弹确认；②有存档时「覆盖」必弹且文案含槽号与存档名，选取消 → 槽内容不变；
  //         ③选确定 → 槽内容被新进度替换；④「删除」选取消 → 槽仍在；选确定 → 槽变空、面板重绘。
  {
    const { ctx, page } = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(() => window.__game.newGame());
    await page.waitForTimeout(1300);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    await page.evaluate(() => window.__game.openOverlay('save'));
    await page.waitForTimeout(600);

    /* dialog 队列：mode = accept / dismiss，message 逐条记录，供断言文案内容 */
    let dialogMode = 'dismiss';
    const seen = [];
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => { seen.push(d.message()); if (dialogMode === 'accept') await d.accept(); else await d.dismiss(); });

    const clickSlot = async (slot, act) => {
      await page.evaluate(([sl, a]) => document.querySelector(`#overlay-body button[data-act="${a}"][data-slot="${sl}"]`)?.click(), [slot, act]);
      await page.waitForTimeout(420);
    };
    const slotStamp = async (slot) => page.evaluate((sl) => {
      const d = window.Saves.load(sl);
      return d ? { has: true, ts: d.timestamp, name: d.name || d.sceneLabel || '' } : { has: false };
    }, slot);
    const slotHasDel = async (slot) => page.evaluate((sl) => Boolean(document.querySelector(`#overlay-body button[data-act="del"][data-slot="${sl}"]`)), slot);

    // ①空槽存档：不应弹确认
    await clickSlot(1, 'save');
    const afterFirstSave = await slotStamp(1);
    const quietOnEmpty = seen.length === 0 && afterFirstSave.has === true;

    // ②有存档时覆盖：取消 → 内容不变
    const before = afterFirstSave;
    await page.waitForTimeout(1100); // 让时间戳有区分度（毫秒级，但保持保守等待）
    dialogMode = 'dismiss';
    seen.length = 0;
    await clickSlot(1, 'save');
    const afterDismiss = await slotStamp(1);
    const overwriteAsked = seen.length === 1 && /覆盖槽位 2/.test(seen[0]) && /覆盖/.test(seen[0]);
    const overwriteCancelled = afterDismiss.has && afterDismiss.ts === before.ts;

    // ③覆盖选确定 → 内容被替换
    dialogMode = 'accept';
    seen.length = 0;
    await clickSlot(1, 'save');
    const afterAccept = await slotStamp(1);
    const overwriteApplied = seen.length === 1 && afterAccept.has && afterAccept.ts !== before.ts;

    // ④删除：取消 → 槽仍在；确定 → 槽变空
    dialogMode = 'dismiss';
    seen.length = 0;
    await clickSlot(1, 'del');
    const delCancelled = seen.length === 1 && /删除槽位 2/.test(seen[0]) && (await slotHasDel(1)) === true;
    dialogMode = 'accept';
    seen.length = 0;
    await clickSlot(1, 'del');
    const delApplied = seen.length === 1 && (await slotHasDel(1)) === false;

    record('存档槽覆盖/删除/导入前先二次确认，取消时不改存档（844×390）',
      quietOnEmpty && overwriteAsked && overwriteCancelled && overwriteApplied && delCancelled && delApplied,
      { quietOnEmpty, overwriteAsked, overwriteCancelled, overwriteApplied, delCancelled, delApplied, dialogs: seen });
    await ctx.close();
  }

  // 1bn 读档的二次确认（v3.5.311，v3.5.310 覆盖/删除/导入确认的镜像）
  //   背景：`loadFromSlot` 直接 `restoreSnapshot`，局内点错槽位就会整局替换当前进度，
  //   未保存的内容立刻消失且无撤销。现在只有「局内」才问：标题页 / 结局屏没有可丢的进度。
  //   断言：①局内点「读取」弹 1 条且文案含槽号；选取消 → 正文不变、面板仍开；
  //         ②选确定 → 正文换成存档节点；③标题页点「读取」不弹、直接进局。
  {
    const { ctx, page } = await openPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
    await page.evaluate(() => window.__game.newGame());
    await page.waitForTimeout(1300);
    await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await page.waitForTimeout(200);
    await page.click('.gh-modal button').catch(() => {});
    await page.waitForTimeout(300);
    const dialogText = () => page.evaluate(() => (document.getElementById('dialog-text')?.textContent || '').slice(0, 24));
    /* v3.5.321 加固：这条用例原来在 gotoNode 后固定等 800ms 就抓正文，而 letter_1 是长节点、
       打字机 30ms/字还在输出 —— before 抓到「…却越」、afterDismiss 抓到「…却越跑」，
       两串天然不等，dismissKept 被判 false（真机 42 分钟全量跑里偶发红，本轮复跑就中了）。
       取消读档本来就不该动节点，所以要等打字机停稳再比文本。 */
    const settleText = async () => {
      await page.waitForFunction(() => !window.__game.state.isTyping, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(150);
    };
    const overlayOpen = () => page.evaluate(() => Boolean(document.querySelector('#overlay') && !document.querySelector('#overlay').hidden));

    // 局内先存一个槽
    await page.evaluate(() => window.__game.openOverlay('save'));
    await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelector('#overlay-body button[data-act="save"][data-slot="3"]')?.click());
    await page.waitForTimeout(500);
    const savedNode = await page.evaluate(() => window.Saves.load(3)?.nodeId || '');
    await page.evaluate(() => document.querySelector('.overlay-close')?.click());
    await page.waitForTimeout(300);

    // 走到别的节点
    await page.evaluate(() => window.__game.gotoNode('letter_1'));
    await page.waitForTimeout(800);
    await settleText();
    const before = await dialogText();

    let dialogMode = 'dismiss';
    const seen = [];
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => { seen.push(d.message()); if (dialogMode === 'accept') await d.accept(); else await d.dismiss(); });

    await page.evaluate(() => window.__game.openOverlay('load'));
    await page.waitForTimeout(600);
    dialogMode = 'dismiss';
    seen.length = 0;
    await page.evaluate(() => document.querySelector('#overlay-body button[data-act="load"][data-slot="3"]')?.click());
    await page.waitForTimeout(700);
    await settleText();
    const afterDismiss = await dialogText();
    const askedInGame = seen.length === 1 && /读取槽位 4/.test(seen[0]) && /当前这一局/.test(seen[0]);
    const dismissKept = afterDismiss === before && (await overlayOpen()) === true;

    dialogMode = 'accept';
    seen.length = 0;
    await page.evaluate(() => document.querySelector('#overlay-body button[data-act="load"][data-slot="3"]')?.click());
    await page.waitForTimeout(1000);
    const afterAccept = await dialogText();
    const acceptApplied = seen.length === 1 && afterAccept !== before && afterAccept.length > 0;

    // 标题页读档不弹确认
    await page.evaluate(() => window.__game.backToTitle?.());
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.__game.openOverlay('load'));
    await page.waitForTimeout(700);
    dialogMode = 'dismiss';
    seen.length = 0;
    await page.evaluate(() => document.querySelector('#overlay-body button[data-act="load"][data-slot="3"]')?.click());
    await page.waitForTimeout(1000);
    const titleNoDialog = seen.length === 0 && (await dialogText()).length > 0;

    record('局内读档先确认、取消不改当前进度；标题页读档不弹（844×390）',
      Boolean(savedNode) && askedInGame && dismissKept && acceptApplied && titleNoDialog,
      { savedNode, askedInGame, dismissKept, acceptApplied, titleNoDialog, before, afterDismiss, afterAccept });
    await ctx.close();
  }

  // 1bo 设置面板五条滑杆右端与长度一致（v3.5.312）
  //   「自动模式基础延迟」原显示「4000ms」，比其它行数值宽 20px，数值列自适应时把这一行滑杆压短：
  //   320×480@130% 滑杆右端 217/197/217/217/217、长度 175/154/175/175/175。
  //   改按秒显示（4.0s）后五条都在 4 字符内。断言四档：右端 / 长度 / 数值左沿三者各自唯一，
  //   且延迟行数值以 s 结尾（防止哪天又被改回 ms）。
  {
    const probeCfg = async (viewport, scale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((sc) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: sc })), scale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.openOverlay('config'));
      await page.waitForTimeout(900);
      const r = await page.evaluate(`(() => {
        const rows = [...document.querySelectorAll('#overlay-body .config-row')];
        const out = [];
        for (const row of rows) {
          const range = row.querySelector('input[type="range"]');
          if (!range) continue;
          const rb = range.getBoundingClientRect();
          const val = row.querySelector('.config-val');
          const vb = val ? val.getBoundingClientRect() : null;
          out.push({
            label: (row.querySelector('label')?.textContent || '').trim().slice(0, 8),
            right: Math.round(rb.right), w: Math.round(rb.width),
            valLeft: vb ? Math.round(vb.left) : null,
            valText: val ? (val.textContent || '').trim() : '',
          });
        }
        const body = document.getElementById('overlay-body');
        return { rows: out, hOver: Math.max(0, body.scrollWidth - body.clientWidth) };
      })()`);
      await ctx.close();
      return r;
    };
    const uniq = (arr) => new Set(arr).size;
    /* 带「▶ 试听」的行滑杆天然更短（按钮与滑杆同行，v3.5.293 起就是两段式）：
       宽屏 844/1280 下比不带按钮的三行短 80px 是刻意的。所以长度一致性分两组判：
       ①「文字速度 / 自动延迟 / 界面字号」三行同宽；②「音效音量 / 背景音乐音量」两行同宽
       （v3.5.458 起音乐行也加了试听按钮，与音效行同结构，因此从「四条同宽」变成「三 + 二」）；
       ③右端与数值左沿对五条都要求一致。 */
    const check = (r) => {
      const withBtn = r.rows.filter((x) => /音效|背景音乐/.test(x.label));
      const plain = r.rows.filter((x) => !/音效|背景音乐/.test(x.label));
      return r.rows.length === 5 && r.hOver === 0
        && plain.length === 3 && withBtn.length === 2
        && uniq(plain.map((x) => x.w)) === 1 && uniq(withBtn.map((x) => x.w)) === 1
        && uniq(r.rows.map((x) => x.right)) === 1
        && uniq(r.rows.map((x) => x.valLeft)) === 1
        && plain.every((x) => x.w >= 160) && withBtn.every((x) => x.w >= 160)
        && /s$/.test(r.rows.find((x) => /自动/.test(x.label))?.valText || '');
    };

    const n320 = await probeCfg({ width: 320, height: 480 }, 1.3);
    const n390 = await probeCfg({ width: 390, height: 844 }, 1.3);
    const land = await probeCfg({ width: 844, height: 390 }, 1.3);
    const desk = await probeCfg({ width: 1280, height: 800 }, 1.0);
    record('设置面板五条滑杆右端/长度/数值左沿四档一致，延迟按秒显示（320/390/844/1280）',
      check(n320) && check(n390) && check(land) && check(desk),
      { n320, n390, land, desk });
  }

  // 1bp 存档「命名」槽内就地编辑（v3.5.313）
  //   原来用原生 window.prompt：盖住整个游戏、样式与面板不统一、同步阻塞主循环，
  //   部分移动端 WebView 直接返回 null。改为槽内 <input>：回车/点确定/失焦保存，Esc/点取消撤销，
  //   编辑态按钮组换成「确定 / 取消」。断言三档全链路，并**断言全程没有原生 dialog**。
  {
    const probeRename = async (viewport, scale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      const dialogs = [];
      page.on('dialog', async (d) => { dialogs.push(d.message()); await d.accept(); });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((sc) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: sc })), scale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.openOverlay('save'));
      await page.waitForTimeout(700);
      await page.click('.save-slot[data-slot="1"] button[data-act="save"]');
      await page.waitForTimeout(450);
      const snap = () => page.evaluate(`(() => {
        const slot = document.querySelector('.save-slot[data-slot="1"]');
        return {
          name: (window.Saves.load(1) || {}).name,
          title: (slot.querySelector('.slot-title') || {}).textContent.trim(),
          hasInput: !!slot.querySelector('.slot-rename'),
          acts: [...slot.querySelectorAll('.slot-actions button')].map((b) => b.dataset.act),
          overlayOpen: !document.getElementById('overlay').classList.contains('hidden'),
          cancelHit: !!slot.querySelector('button[data-act="rename-cancel"]'),
        };
      })()`);

      /* 1) 点「命名」→ 槽内 input，且已聚焦、maxlength 20 */
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(220);
      const editing = await page.evaluate(`(() => {
        const inp = document.querySelector('.save-slot[data-slot="1"] .slot-rename');
        const t = document.querySelector('.save-slot[data-slot="1"] .slot-title');
        const body = document.getElementById('overlay-body');
        return inp ? {
          focused: document.activeElement === inp, maxLength: inp.maxLength,
          w: Math.round(inp.getBoundingClientRect().width), infoW: Math.round(t.getBoundingClientRect().width),
          hOver: Math.max(0, body.scrollWidth - body.clientWidth),
          hasOk: !!document.querySelector('.save-slot[data-slot="1"] button[data-act="rename-ok"]'),
          hasCancel: !!document.querySelector('.save-slot[data-slot="1"] button[data-act="rename-cancel"]'),
        } : null;
      })()`);

      /* 2) 输入 + 回车 = 保存 */
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '樱时第一幕');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(350);
      const afterEnter = await snap();

      /* 3) 再进编辑 + Esc = 取消：名字不变、面板不关、按钮组还原且仍可用 */
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(200);
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '不该保存');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(320);
      const afterEsc = await snap();
      /* 取消之后按钮不能变哑巴：再点一次「命名」应能重新进入编辑 */
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(200);
      const reEditable = await page.evaluate(() => !!document.querySelector('.save-slot[data-slot="1"] .slot-rename'));

      /* 4) 点「取消」按钮 = 不保存（不能被 input 的 blur 抢先提交） */
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '点了取消');
      await page.click('.save-slot[data-slot="1"] button[data-act="rename-cancel"]');
      await page.waitForTimeout(320);
      const afterCancelBtn = await snap();

      /* 5) 点「确定」按钮 = 保存 */
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(200);
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '点了确定');
      await page.click('.save-slot[data-slot="1"] button[data-act="rename-ok"]');
      await page.waitForTimeout(320);
      const afterOkBtn = await snap();

      /* 6) 失焦 = 保存；留空 = 清除命名（回落场景名） */
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(200);
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '失焦保存');
      await page.click('.save-slot[data-slot="3"] .slot-no', { force: true });
      await page.waitForTimeout(320);
      const afterBlur = await snap();
      await page.click('.save-slot[data-slot="1"] button[data-act="rename"]');
      await page.waitForTimeout(200);
      await page.fill('.save-slot[data-slot="1"] .slot-rename', '');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(320);
      const afterClear = await snap();

      await ctx.close();
      return { editing, afterEnter, afterEsc, reEditable, afterCancelBtn, afterOkBtn, afterBlur, afterClear, dialogs };
    };

    const judge = (r) => Boolean(r.editing)
      && r.editing.focused && r.editing.maxLength === 20 && r.editing.hasOk && r.editing.hasCancel
      && r.editing.w >= r.editing.infoW - 2 && r.editing.hOver === 0
      && r.afterEnter.name === '樱时第一幕' && !r.afterEnter.hasInput && r.afterEnter.overlayOpen
      && r.afterEsc.name === '樱时第一幕' && !r.afterEsc.hasInput && r.afterEsc.overlayOpen
      && r.reEditable === true
      && r.afterCancelBtn.name === '樱时第一幕' && !r.afterCancelBtn.hasInput && r.afterCancelBtn.acts.includes('rename')
      && r.afterOkBtn.name === '点了确定' && !r.afterOkBtn.hasInput
      && r.afterBlur.name === '失焦保存' && !r.afterBlur.hasInput
      && r.afterClear.name === '' && Boolean(r.afterClear.title) && !r.afterClear.hasInput
      && r.dialogs.length === 0;

    const r390 = await probeRename({ width: 390, height: 844 }, 1.0);
    const r320 = await probeRename({ width: 320, height: 480 }, 1.3);
    const rDesk = await probeRename({ width: 1280, height: 800 }, 1.0);
    record('存档命名改为槽内就地编辑：回车/确定/失焦保存、Esc/取消撤销、全程无原生 dialog（320/390/1280）',
      judge(r390) && judge(r320) && judge(rDesk),
      { r390, r320, rDesk });
  }

  // 1bs 回信卡倒计时「进卡即见」（v3.5.450）
  //   限时消息的倒计时此前挂在卡内滚动区末尾（v3.5.403 为挤空间）：320×480@130% 滚动区可视 233px、
  //   内容 268px，倒计时落在 229–264 的下沿 —— 初始完全看不到；844×390@130% 正文区只有 84px，
  //   它整条压在正文上。限时玩法唯一的时效信息成了最看不见的东西。
  //   现在它被挂进卡头那一行（与头像/发信人同行右侧），高度零增长、进卡即见。
  //   断言：四档下倒计时 rect 完整落在卡内、且落在滚动区的可视范围内（初始 scrollTop=0）。
  {
    const r = [];
    for (const [w, h, sc] of [[320, 480, '1.3'], [320, 480, '1'], [844, 390, '1.3'], [390, 844, '1.3']]) {
      const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((s) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: s })), sc);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      const out = await page.evaluate(`(async () => {
        const w = (ms) => new Promise((r) => setTimeout(r, ms));
        try { window.Saves.clearAll(); } catch (e) {}
        window.__game.newGame(); await w(600);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click(); await w(250);
        window.__game.gotoNode('d2_noon'); await w(600);
        document.getElementById('dialog-box')?.click(); await w(600);
        window.__game.openOverlay('inbox'); await w(500);
        document.querySelector('#overlay .inbox-msg:not(.read), #overlay .inbox-msg')?.click(); await w(700);
        const card = document.querySelector('.inbox-reply-card');
        if (!card) return { err: 'no reply card' };
        const sc = card.querySelector('.inbox-reply-scroll');
        const cd = card.querySelector('.inbox-countdown');
        if (!cd) return { err: 'no countdown' };
        const R = (e) => { const q = e.getBoundingClientRect(); return { t: Math.round(q.top), b: Math.round(q.bottom) }; };
        const c = R(card), s = R(sc), d = R(cd);
        return {
          inCard: d.t >= c.t - 1 && d.b <= c.b + 1,
          inScrollView: d.t >= s.t - 1 && d.b <= s.b + 1,
          card: c, scroll: s, cd: d,
          head: !!card.querySelector('.inbox-reply-head'),
          scrollTop: sc.scrollTop,
        };
      })()`);
      await ctx.close();
      r.push({ vp: w + 'x' + h, sc, ...out });
    }
    record('回信卡倒计时进卡即见（四档，不占正文高度）', r.every((x) => !x.err && x.inCard && x.inScrollView && x.head && x.scrollTop === 0), r);
  }

  // 1bx 回信卡卡头行长名字不把读信区挤成可滚（v3.5.451）
  //   倒计时挪进卡头行后（v3.5.450），中间那列（发信人 + 标题）是不可收缩的自动宽度：
  //   长名字 + 长标题时整列只能换行，320×480@130% 卡头行 51→162px、滚动区内容 233→322。
  //   现在中间列 flex:1 1 96px + min-width:0、名字与标题单行省略，卡头行恒 51px。
  //   断言：注入 8 字名字 + 16 字标题后，卡头行高度 ≤ 55px（不换行）、无横向溢出、
  //   名字自身确实被省略（scrollWidth > clientWidth，证明是「截断」而非「撑破」）、
  //   滚动区不因此变成可滚（ch ≥ sh - 2）。
  {
    const r = [];
    for (const [w, h, sc] of [[320, 480, '1.3'], [844, 390, '1.3']]) {
      const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((s) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: s })), sc);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      const out = await page.evaluate(`(async () => {
        const w = (ms) => new Promise((r) => setTimeout(r, ms));
        try { window.Saves.clearAll(); } catch (e) {}
        window.__game.newGame(); await w(600);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click(); await w(250);
        window.__game.gotoNode('d2_noon'); await w(600);
        document.getElementById('dialog-box')?.click(); await w(600);
        window.__game.openOverlay('inbox'); await w(500);
        document.querySelector('#overlay .inbox-msg:not(.read), #overlay .inbox-msg')?.click(); await w(700);
        const card = document.querySelector('.inbox-reply-card');
        if (!card) return { err: 'no reply card' };
        const head = card.querySelector('.inbox-reply-head');
        if (!head) return { err: 'no head row' };
        const mid = head.children[1];
        const nameEl = mid.children[0];
        const titleEl = mid.children[1];
        const sc = card.querySelector('.inbox-reply-scroll');
        const baseSh = sc.scrollHeight;   // 注入前的滚动区内容高（基线）
        const baseHeadH = Math.round(head.getBoundingClientRect().height);
        nameEl.textContent = '欧阳雨晴晴晴晴晴晴';
        if (titleEl) titleEl.textContent = '关于你昨天说的那篇小说投稿和后续修改';
        await w(200);
        return {
          baseHeadH, baseSh,
          headH: Math.round(head.getBoundingClientRect().height),
          headOverflowX: head.scrollWidth - head.clientWidth,
          nameCut: nameEl.scrollWidth > nameEl.clientWidth + 1,
          midW: Math.round(mid.getBoundingClientRect().width),
          sh: sc.scrollHeight,      // 注入后内容高：卡头行若换行，这里会显著变大
          cdVisible: !!card.querySelector('.inbox-countdown'),
        };
      })()`);
      await ctx.close();
      r.push({ vp: w + 'x' + h, sc, ...out });
    }
    /* 判据口径（v3.5.451 第二版）：
       ①两档卡头行高度都必须 ≤55px 且与注入前一致（不换行）；
       ②无横向溢出；
       ③滚动区内容高不得比注入前显著变大（卡头行换行会把内容撑高——原来 ch>=sh-2 的要求是错的：
         844×390@130% 的正文区本来就只有 84~99px（v3.5.404 已确认的可滚下限），天然 sh>ch）；
       ④320×480 档名字必须被省略（证明是「截断」而不是「撑破」，844 档宽 362px 放得下 8 字名，不要求）；
       ⑤倒计时仍在卡内。 */
    record('回信卡卡头行长名字不换行、不挤读信区（两档）',
      r.every((x) => !x.err && x.headH <= 55 && x.headH <= x.baseHeadH + 2 && x.headOverflowX <= 0
        && x.sh <= x.baseSh + 4 && x.cdVisible)
        && r.filter((x) => x.vp === '320x480').every((x) => x.nameCut), r);
  }

  // 1by 回信卡卡头行名字/标题被省略后能看全名，且未截断时不打扰（v3.5.452）
  //   v3.5.451 把两行改成单行省略后，截断即等于「永远读不到全文」：触屏没有 hover、两行也不在
  //   Tab 序列里。存档槽早立过「被截断的单行必须能点一下看全名」的规矩，本条把同一条锁在卡头行。
  //   断言（渲染时就已截断的真路径：先把剧本标题改 16 字再打开卡片）：
  //   ①320×480@130% 标题被截（scrollWidth>clientWidth）→ tabIndex=0 且 role=button，并出现在卡内可聚焦列表里；
  //   ②点它 → #flash-hint 文本等于完整标题、z-index 9999、完全在视口内；
  //   ③844×390@130% 名字列 343px 放得下 16 字 → 不截断、tabIndex=-1 且无 role（不进 Tab、不打扰）；
  //   ④卡头行仍 ≤55px、滚动区内容高不变（不允许为了看全名把读信区挤走）。
  {
    const r = [];
    for (const [w, h, sc] of [[320, 480, '1.3'], [844, 390, '1.3']]) {
      const { ctx, page } = await openPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((s) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: s })), sc);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      const out = await page.evaluate(`(async () => {
        const w = (ms) => new Promise((r) => setTimeout(r, ms));
        /* 造一条「标题很长」的限时私信：走 Saves.saveInbox，消息形状与剧本里投递的完全一致
           （玩家真实会遇到的长标题），不像改 DOM 那样造假。
           注意**不能**改 window.SCRIPT 里那条：本页面 reload 过，剧情包是异步加载的，
           遍历 SCRIPT 时它可能还是空壳 —— 第一版就这么写，注入静默失败、msgId 为 null，
           用例判红（产品行为其实是对的）。 */
        const LONG_TITLE = '关于你昨天说的那篇小说投稿和后续修改';
        const msgId = 'qa_long_title_452';
        window.Saves.clearAll();
        window.__game.newGame(); await w(600);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click(); await w(250);
        window.__game.gotoNode('d2_noon'); await w(600);
        /* 投递放在 newGame/gotoNode **之后**：newGame 会重建存档对象，先塞进去可能被覆盖掉 */
        window.Saves.saveInbox({
          id: msgId, char: 'shiyu', from: '林诗雨', title: LONG_TITLE,
          body: '你说「角色 A 推开门」——如果她推开门后什么都没有呢？我卡在这里了。给我一点建议，30秒内回我。',
          deadline: 30000, type: 'free', hint: '写下你的建议…', matchings: [],
        });
        document.getElementById('dialog-box')?.click(); await w(600);
        window.__game.openOverlay('inbox'); await w(500);
        // 点「标题是我造的那条」—— 收件箱里第一条不一定是它
        const target = [...document.querySelectorAll('#overlay .inbox-msg')]
          .find((e) => (e.textContent || '').includes(LONG_TITLE));
        if (!target) return { err: 'long-title message not listed', msgId };
        target.click(); await w(900);
        const card = document.querySelector('.inbox-reply-card');
        if (!card) return { err: 'no reply card' };
        const head = card.querySelector('.inbox-reply-head');
        const nameEl = card.querySelector('.inbox-head-name');
        const titleEl = card.querySelector('.inbox-head-title');
        const scrollEl = card.querySelector('.inbox-reply-scroll');
        if (!head || !nameEl || !titleEl) return { err: 'missing head name/title' };
        const base = {
          msgId,
          headH: Math.round(head.getBoundingClientRect().height),
          sh: scrollEl.scrollHeight,
          titleText: titleEl.textContent,
          titleCut: titleEl.scrollWidth > titleEl.clientWidth + 1,
          nameCut: nameEl.scrollWidth > nameEl.clientWidth + 1,
          titleTab: titleEl.tabIndex,
          titleRole: titleEl.getAttribute('role'),
          nameTab: nameEl.tabIndex,
          nameRole: nameEl.getAttribute('role'),
          focusables: [...card.querySelectorAll('*')].filter((e) => e.tabIndex >= 0 && e.offsetParent !== null)
            .map((e) => e.className || e.tagName),
        };
        // 点被截断的那一行：应弹出完整文本
        titleEl.click(); await w(260);
        const hint = document.getElementById('flash-hint');
        const hr = hint ? hint.getBoundingClientRect() : null;
        const cs = hint ? getComputedStyle(hint) : null;
        return {
          ...base,
          hintText: hint ? hint.textContent : null,
          hintZ: cs ? cs.zIndex : null,
          hintInView: hr ? (hr.top >= 0 && hr.bottom <= innerHeight + 1 && hr.left >= 0 && hr.right <= innerWidth + 1) : null,
        };
      })()`);
      await ctx.close();
      r.push({ vp: w + 'x' + h, sc, ...out });
    }
    /* 判据：
       ①两档都必须能打开卡片（msgId 命中、无 err）；
       ②卡头行 ≤55px、滚动区内容高与 v3.5.451 基线一致量级（51px / 233 与 84~160，不因本条变大）；
       ③320×480 档：标题被截 → tabIndex=0、role=button、进入卡内可聚焦列表，点它弹完整标题且在视口内；
       ④844×390 档：标题不被截 → tabIndex=-1、无 role（不占 Tab 站、点它不打扰）；
       ⑤名字行同理按是否截断给。 */
    record('卡头行被省略的名字/标题能点一下看全名（两档，未截断不打扰）',
      r.every((x) => !x.err && x.msgId && x.headH <= 55 && x.hintZ === '9999' && x.hintInView)
        && r.filter((x) => x.vp === '320x480').every((x) => x.titleCut && x.titleTab === 0
          && x.titleRole === 'button' && x.focusables.includes('inbox-head-title') && x.hintText === x.titleText)
        && r.filter((x) => x.vp === '844x390').every((x) => !x.titleCut && x.titleTab === -1 && !x.titleRole
          && x.hintText !== x.titleText)
        && r.every((x) => (x.nameCut ? (x.nameTab === 0 && x.nameRole === 'button') : (x.nameTab === -1 && !x.nameRole))), r);
  }

  // 1bz 切后台 / 锁屏 / 进 bfcache 必须暂停音频，回来再恢复（v3.5.453 → v3.5.454 扩两入口）
  //   v3.4.79 只补了「回前台恢复音频」（AudioContext.resume + BGM 元素 play），hidden 分支
  //   一直只有 autoSave(true)：手机锁屏、切到别的 App、切标签，配乐照旧在响。
  //   修完必须两路都实测：①真实曲目（audio/bgm/*.ogg 可用）hidden 后 el.paused=true；
  //   ②程序化兜底（把 ogg 全拦成 404 逼出 WebAudio 合成）ctx running → suspended → running。
  //   v3.5.454 又发现暂停只挂在 visibilitychange 上是漏的：只发 pagehide（Safari 进 bfcache、
  //   pagehide 先于 visibilitychange）时实测 after 仍是 paused:false / ctx:running，配乐照旧在响。
  //   所以本条从「两路」扩成「两个入口 × 两条路径」4 组，每组三态（before/hidden/back）都要对上，
  //   另要求 mood 三态一致（不许因为切后台换曲）、settings.bgm 仍为 true、pageerror 0。
  {
    const probe = async (forceProgram, entry) => {
      const { ctx, page } = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 160)));
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      if (forceProgram) {
        /* 逼引擎走程序化兜底：拦掉全部 bgm 采样后 reload，startRealBgm 失败即回落 WebAudio */
        await page.route('**/audio/bgm/*.ogg*', (r) => r.fulfill({ status: 404, body: '' }));
        await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      }
      const out = await page.evaluate(`(async (entry) => {
        const w = (ms) => new Promise((r) => setTimeout(r, ms));
        window.Saves.clearAll();
        window.Saves.updateSetting('bgm', true);
        window.__game.newGame(); await w(1200);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click(); await w(1200);
        if (typeof window.__game.bgmState !== 'function') return { err: 'no bgmState diag' };
        const before = window.__game.bgmState();
        /* 两个入口都要停：①visibilitychange hidden（主流内核）；②只有 pagehide（Safari 进 bfcache、
           pagehide 先于 visibilitychange 的情形）。v3.5.454 之前第二个入口是漏的。 */
        if (entry === 'pagehide') {
          window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
          await w(900);
          const hidden = window.__game.bgmState();
          window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
          await w(900);
          const back = window.__game.bgmState();
          return { before, hidden, back };
        }
        /* 模拟切后台：改写 visibilityState 再派发 visibilitychange（与真实事件同一入口） */
        const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
        await w(900);
        const hidden = window.__game.bgmState();
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
        document.dispatchEvent(new Event('visibilitychange'));
        await w(900);
        const back = window.__game.bgmState();
        if (desc) Object.defineProperty(document, 'visibilityState', desc);
        return { before, hidden, back };
      })(${JSON.stringify(entry)})`);
      await ctx.close();
      return { ...out, errs };
    };
    /* 两个入口 × 两条音频路径 = 4 组；每组三态（before/hidden/back）都要对上 */
    const cases = [];
    for (const entry of ['visibility', 'pagehide']) {
      cases.push({ entry, kind: 'real', r: await probe(false, entry) });
      cases.push({ entry, kind: 'prog', r: await probe(true, entry) });
    }
    /* 判据（4 组 × 三态）：
       ①真实曲目：hidden 前在播（el.paused=false）→ 入口后暂停（true）→ 回来后恢复（false）；
       ②程序化兜底：hidden 前 ctx=running → 入口后 suspended → 回来后 running；
       ③每组的 mood 三态一致、enabled 仍 true、pageerror 0。
       两个入口都过才算绿 —— v3.5.454 之前 pagehide 入口是漏的（实测 after 仍是 paused:false / running）。 */
    const okReal = (x) => !x.err && x.before?.el && x.before.el.paused === false
      && x.hidden?.el && x.hidden.el.paused === true
      && x.back?.el && x.back.el.paused === false
      && x.before.mood === x.hidden.mood && x.hidden.mood === x.back.mood && x.hidden.enabled === true;
    const okProg = (x) => !x.err && x.before?.ctx === 'running' && x.hidden?.ctx === 'suspended'
      && x.back?.ctx === 'running' && x.before.program === true
      && x.before.mood === x.hidden.mood && x.hidden.mood === x.back.mood;
    const passed = cases.every((c) => (c.kind === 'real' ? okReal(c.r) : okProg(c.r)) && c.r.errs.length === 0);
    record('切后台/锁屏/进 bfcache 暂停音频、回来恢复（hidden 与 pagehide 两个入口 × 两条音频路径）',
      passed, { cases: cases.map((c) => ({ entry: c.entry, kind: c.kind, r: c.r })) });
  }

  // 1bq 设置面板「清空」与「数据备份」两行窄屏右对齐（v3.5.314）
  //   窄屏 flex 档里这两行的控件放不下会换到第二行，而 space-between 在「一行只剩一个 item」时
  //   退化成左对齐：320×480@130% 实测「清空」按钮右端 110（右侧空 170px）、数据备份按钮组右端 275，
  //   与五条滑杆的数值列右端 277 对不上。改成 margin-left:auto 后两者都是 277（390 档 345、
  //   844 档 749、1280 档 967），四档与数值列右端一致。
  {
    const probeRight = async (viewport, scale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((sc) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: sc })), scale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.click('.gh-modal button').catch(() => {});
      await page.evaluate(() => window.__game.openOverlay('config'));
      await page.waitForTimeout(900);
      const r = await page.evaluate(`(() => {
        const body = document.getElementById('overlay-body');
        const vals = [...body.querySelectorAll('.config-row .config-val')].map((v) => Math.round(v.getBoundingClientRect().right));
        const box = body.querySelector('.config-data-actions > div');
        const clear = document.getElementById('cfg-clear');
        return {
          valRights: vals,
          uniqVal: [...new Set(vals)],
          dataRight: box ? Math.round(box.getBoundingClientRect().right) : null,
          clearRight: clear ? Math.round(clear.getBoundingClientRect().right) : null,
          clearH: clear ? Math.round(clear.getBoundingClientRect().height) : null,
          hOver: Math.max(0, body.scrollWidth - body.clientWidth),
        };
      })()`);
      await ctx.close();
      return r;
    };
    /* 数值列右端是这一屏的公共右边界（v3.5.312 已保证五条一致）；「清空」按钮与数据备份按钮组
       要落在同一条线上，容差 2px（2.6em 取整会差 1~2px）。 */
    const judge = (r) => r.uniqVal.length === 1
      && Math.abs(r.dataRight - r.uniqVal[0]) <= 2
      && Math.abs(r.clearRight - r.uniqVal[0]) <= 2
      && r.clearH >= 36 && r.hOver === 0;

    const n320 = await probeRight({ width: 320, height: 480 }, 1.3);
    const n390 = await probeRight({ width: 390, height: 844 }, 1.3);
    const land = await probeRight({ width: 844, height: 390 }, 1.3);
    const desk = await probeRight({ width: 1280, height: 800 }, 1.0);
    record('设置面板「清空」与「数据备份」两行右端与滑杆数值列同一条线（320/390/844/1280）',
      judge(n320) && judge(n390) && judge(land) && judge(desk),
      { n320, n390, land, desk });
  }

  // 1br 存档空槽文案：两种模式语义分明、标题不被省略号截断（v3.5.316）
  //   原来空槽写「快存槽 / 空槽位」+「— 空 —」：标题和副文案说的是同一件事（空），
  //   「空槽位」还容易被读成「槽位号为空」；玩家看不出下一步该点哪个按钮。
  //   现在标题 = 快存槽 / 未存过档，副文案 = 按模式给操作提示（save「点存档写入」/ load「点导入读入」）。
  //   同时锁死「标题不被 text-overflow:ellipsis 截断」——844×390@130% save 模式槽位宽只有 112px，
  //   第一版写成「快存槽 · 未存过」当场被截成「快存槽 · 未存…」，是这条用例要防的回归。
  {
    const probeSlots = async (viewport, scale) => {
      const { ctx, page } = await openPage({ viewport, hasTouch: true, isMobile: true });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate((sc) => localStorage.setItem('sakura_letters_settings_v2', JSON.stringify({ fontScale: sc })), scale);
      await page.evaluate(() => localStorage.setItem('sakura_help_seen_v1', '[]'));
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      await page.evaluate(`window.__game.newGame()`);
      await page.waitForTimeout(1200);
      await page.click('#tutorial-layer .tutorial-ok').catch(() => {});
      await page.click('.gh-modal button').catch(() => {});
      const out = {};
      for (const mode of ['save', 'load']) {
        await page.evaluate((m) => window.__game.openOverlay(m), mode);
        await page.waitForTimeout(700);
        out[mode] = await page.evaluate(`(() => {
          const pick = (slot) => {
            const el = document.querySelector('.save-slot[data-slot="' + slot + '"]');
            if (!el) return null;
            const t = el.querySelector('.slot-title');
            const m = el.querySelector('.slot-meta');
            return {
              title: (t.textContent || '').trim(),
              meta: (m.textContent || '').trim(),
              titleCut: t.scrollWidth > t.clientWidth + 1,
              metaOver: m.scrollWidth - m.clientWidth,
            };
          };
          return { quick: pick(0), one: pick(1), eight: pick(8) };
        })()`);
        await page.evaluate(() => document.querySelector('#overlay .overlay-close')?.click());
        await page.waitForTimeout(300);
      }
      await ctx.close();
      return out;
    };
    /* 三个槽都要满足：无旧文案、标题不截、副文案无横向溢出；
       save 模式副文案必须提「存档」、load 模式必须提「导入」（否则玩家不知道能做什么）。 */
    const judge = (r) => ['quick', 'one', 'eight'].every((k) => {
      const s = r.save[k] && r.load[k];
      if (!s) return false;
      return [r.save[k], r.load[k]].every((x) => !x.title.includes('空槽位')
          && !x.meta.includes('— 空 —') && !x.titleCut && x.metaOver <= 1)
        && r.save[k].meta.includes('存档') && r.load[k].meta.includes('导入')
        && r.save.quick.title === '快存槽';
    });

    const n320 = await probeSlots({ width: 320, height: 480 }, 1.3);
    const n390 = await probeSlots({ width: 390, height: 844 }, 1.3);
    const land = await probeSlots({ width: 844, height: 390 }, 1.3);
    const desk = await probeSlots({ width: 1280, height: 800 }, 1.0);
    record('存档空槽文案语义分明且标题不被截断（320/390/844/1280 × save/load）',
      judge(n320) && judge(n390) && judge(land) && judge(desk),
      { n320, n390, land, desk });
  }

  /* v3.5.367：浮层打开时背景必须从无障碍树摘掉（读屏虚拟光标不受 trapFocusIn 的 keydown 约束）。
     判据：浮层打开期间 #btn-moments 的祖先链上出现 aria-hidden="true"，且可访问按钮名只剩面板内的；
     关闭后全部还原（顶栏按钮重新可访问），pageerror 为 0。 */
  {
    /* v3.5.367：走本文件统一的 openPage（负责 blockSW 并等 story ready），不要自建 context 硬 goto。 */
    const { ctx, page: p } = await openPage({ viewport: { width: 1280, height: 800 } });
    const err = [];
    p.on("pageerror", (e) => err.push(String(e).split("\n")[0]));
    await p.evaluate(() => window.__game.newGame());
    await p.waitForTimeout(1200);
    await p.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await p.waitForTimeout(200);
    await p.click('.gh-modal button').catch(() => {});
    const a11y = () => p.evaluate(() => {
      const names = [];
      const walk = (n) => {
        if (!n) return;
        if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return;
        const role = n.getAttribute && n.getAttribute('role');
        const label = n.getAttribute && (n.getAttribute('aria-label') || n.getAttribute('title'));
        if (label && (role === 'button' || n.tagName === 'BUTTON')) names.push(label);
        [...(n.children || [])].forEach(walk);
      };
      walk(document.body);
      return names;
    });
    const before = await a11y();
    await p.evaluate(() => window.__game.openOverlay('config'));
    await p.waitForTimeout(400);
    const during = await a11y();
    const hiddenWhileOpen = await p.evaluate(() => {
      let n = document.querySelector('#btn-moments');
      while (n && n !== document.body) {
        if (n.getAttribute('aria-hidden') === 'true') return true;
        n = n.parentElement;
      }
      return false;
    });
    await p.evaluate(() => document.querySelector('#overlay .overlay-close')?.click());
    await p.waitForTimeout(350);
    const after = await a11y();
    await ctx.close();
    const bgNames = ['朋友圈', '存档', '收件箱'];
    const leaked = bgNames.filter((x) => during.includes(x));
    const restored = bgNames.filter((x) => after.includes(x));
    record('浮层打开时背景从无障碍树摘掉、关闭后还原', err.length === 0 && hiddenWhileOpen
      && leaked.length === 0 && restored.length === bgNames.length
      && before.length > during.length && during.length > 0,
      { beforeCount: before.length, duringCount: during.length, afterCount: after.length, leaked, restored, hiddenWhileOpen, err });
  }

  /* v3.5.422：面板打开位置普查进全量门。
     v3.5.420 的坑：419 给面板顶部加的折叠按钮成了「第一个可聚焦元素」，
     打开面板时 ensureOverlayFocus 送焦点，浏览器默认把目标滚进视野 —— 面板一打开就停在中部，
     顶部信息被顶出视口（320×480@130% 实测 scrollTop 330、提示行 top -87）。
     这条门盯两件事：九类面板打开后 scrollTop 必须为 0；焦点必须留在面板内
     （首次打开可能先弹玩法说明层盖在面板上，焦点在该层也算通过）。 */
  {
    const { ctx, page: p } = await openPage({ viewport: { width: 320, height: 480 } });
    const err = [];
    p.on("pageerror", (e) => err.push(String(e).split("\n")[0]));
    await p.evaluate(() => window.__game.newGame());
    await p.waitForTimeout(1100);
    await p.click('#tutorial-layer .tutorial-ok').catch(() => {});
    await p.waitForTimeout(220);
    await p.click('.gh-modal button').catch(() => {});
    const PANELS = ["keywords", "gallery", "cg", "flowchart", "stats", "inbox", "moments", "config", "save"];
    const bad = [];
    for (const t of PANELS) {
      await p.evaluate((x) => window.__game.openOverlay(x), t);
      await p.waitForTimeout(420);
      const r = await p.evaluate(() => {
        const overlay = document.getElementById("overlay");
        const body = overlay?.querySelector(".overlay-body");
        const act = document.activeElement;
        const help = document.querySelector(".tutorial-layer, .gh-modal");
        return {
          st: Math.round(body?.scrollTop ?? -1),
          inOverlay: !!(act && overlay?.contains(act)),
          inHelp: !!(act && help?.contains(act)),
        };
      });
      if (!(r.st === 0 && (r.inOverlay || r.inHelp))) bad.push({ panel: t, ...r });
      await p.evaluate(() => window.__game.closeOverlay());
      await p.waitForTimeout(220);
    }
    await ctx.close();
    record('九类面板打开后不被自动滚动、焦点留在面板内', err.length === 0 && bad.length === 0, { bad, err });

  /* 1cb 面板内「单行文本被裁」普查（v3.5.425）
     v3.5.424 证明文档级 docOverflowX 看不见卡片内溢出（溢出被父级裁剪吸收），
     所以把「只量元素自身」的普查也接进门：九面板 × 四档（320/390@130%、320@90、1280@130%），
     并且先跑量具自检（注入超宽块必须被检出），避免「0 问题」是不可信的绿。 */
  {
    /* 必须用**异步** execFile：defects 自带的 HTTP server 就跑在这个进程里，
       同步调用会把事件循环堵死 → 子进程的浏览器连 127.0.0.1:41791 导航超时（第一次接入踩的就是这个坑）。 */
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-inner-overflow.mjs", "--self-test", String(PORT)], {
        cwd: ROOT, encoding: "utf8", timeout: 900000,
      }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("面板内单行文本溢出普查（九面板×四档 + 量具自检）", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }
  }

  /* 1cc 关键词面板「已合成概念」默认折叠（v3.5.426）
     整段展开时，合得越多越把自己真正的「已发现关键词」压到后面；本用例把
     「默认收起 / 头部自带条数与最新一件 / 点开点收双向 / 合成成功后自动展开且新卡在视野内」
     做成两档（320×480@130%、390×844）断言，避免下轮又退回全展开。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-compose-done.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("关键词「已合成概念」折叠（默认收起/头部信息/合成后自动展开）", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }

  /* 1cd 「本页 N 项新解锁」定位条落在折叠段里（v3.5.427）
     v3.5.426 把「已合成概念」默认折叠后，v3.5.365 的 locateFirstNew() 对 hidden 容器内的卡
     做 scrollIntoView 既不报错也不生效：banner 说有 3 项新，点下去屏幕不动（实测 cardTop=0、inView=false）。
     本项两档（320×480@130%、390×844）断言「先展开 → 高亮 → 落在面板视野内」。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-gal-locate-fold.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("图鉴定位条先展开折叠段再定位", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }

  /* 1ce 关键词面板「记忆片段」默认折叠（v3.5.428）
     实测依据（tools/qa-panel-density.mjs）：满收集时 320×480@130% 记忆段 1300px，「已发现关键词」在第 10 屏（3094）。
     本项两档断言「默认收起 / 头部写条数与最新一段 / 点开见全部记忆卡 / 收起把关键词段提前 200px 以上」。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-mem-fold.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("关键词「记忆片段」折叠（默认收起/头部信息/点开点收）", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }

  /* 1cf 未解锁关键词改为一行锁位（v3.5.429）
     改前：新玩家 11 张锁卡在 320×480@130% 单列排 11 行、锁位区 1280px、面板 1821 —— 两屏「你还没有」。
     本项两档断言：11 个锁位、每个一行（≤78/60px）、锁位区 <420、面板 <1200、
     解锁 3 词后锁位剩 8 且解锁卡仍是三行卡（描述可见）、chip 自身零溢出。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-locked-kw.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("未解锁关键词压成一行锁位（新玩家面板 1821→994）", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }

  /* 1cg 合成台只列未合成配方（v3.5.430）
     改前满收集（11 条合了 10 条）时 10 条「已合成」死行在 320@130% 合计 1485px（5.2 屏），
     同一批信息下面「已合成概念」段已有一份。本项三场景 × 两档：无死行、列表条数 = 未合成数、
     每条都有合成按钮、全合完给「N 条配方已全部合成」、已合成段卡数不减。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-compose-list.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("合成台只列未合成配方（满收集面板 3190→1953）", run.code === 0, { tail: run.out.trim().split("\n").slice(-6) });
  }

  /* 1ch 信件层收起对话框 + 「上一句」引用（v3.5.431）
     改前 showLetter 打开 #choices（inset:0 全屏层，0.66 暗底 + blur）不收起 #dialog-box，
     对白整块留在暗层底下、被选项按钮压住（320×480@130% 对话框 316~466 与按钮完全重叠，
     正文中心 elementFromPoint = BUTTON#.choice-btn）。本项走真实信件节点 letter_1 / letter_2 × 三档：
     ①#dialog-box 必须 hidden ②.letter-lastline 存在、非空、在屏内 ③不与选项/输入框重叠 ④pageerror 0。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-letter-layer.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("信件层收起对话框 + 「上一句」引用（6/6 档）", run.code === 0, { tail: run.out.trim().split("\n").slice(-4) });
  }

  /* 1ci 浮字提示条压面板（v3.5.433）
     改前提示条位置只在弹出那一刻算一次：玩家先看到「🌸 林诗雨 发了新动态」，1.2 秒窗口内
     点开关键词面板，提示条仍钉在 top:88 —— 320×480@130% 与「收集进度 · 关键词 0/11 · 合成 0/11 ·
     记忆 0 段」那行重叠 13494px²（线上 3.5.432 实测复现），390×844 压正文区 7577px²、
     844×390 压 8539px²。本项走 tools/qa-flash-hint.mjs 的三档三场景：
     ①提示先弹→面板后开 重叠必须 0 ②面板先开→提示后弹 同 ③关面板后提示归位、不压对话框。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-flash-hint.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("浮字提示条不压浮层面板（3 档 × 3 场景）", run.code === 0, { tail: run.out.trim().split("\n").slice(-4) });
  }

  /* 1cj CG 图鉴大视口下永远少 3 张（v3.5.434）
     改前分页只靠 IntersectionObserver 的「相交状态翻转」补批（每批 4 张）。390×844 下内容不足两屏，
     哨兵长期落在 rootMargin 240px 内、插入第二批后不再翻转 —— 11 张全解锁也只渲染 8 张，滚到底
     仍是 8 张，底部那行「向下滚动加载更多」是纯文本（点不动、Tab 停不到）。本项走
     tools/qa-cg-more.mjs 三档（390×844 / 320×480 / 1280×900）：390 打开即全量、滚到底全量、
     底部必须是可点 button、320 点按钮能补批、三档 pageerror 0。 */
  {
    const { execFile } = await import("node:child_process");
    const run = await new Promise((resolve) => {
      execFile(process.execPath, ["tools/qa-cg-more.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 600000 }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.code ?? 1) : 0, out: String(stdout || "") + String(stderr || "") });
      });
    });
    record("CG 图鉴分批加载覆盖全部画（3 档视口）", run.code === 0, { tail: run.out.trim().split("\n").slice(-4) });
  }

  /* 1ca 配乐被浏览器拦下时玩家侧完全无感知（v3.5.455）
     改前：startRealBgm 的 play() 被自动播放策略拒 → 只 bindBgmUnlock 等手势，一句提示都没有。
     实测（覆盖 HTMLMediaElement.play 成 reject(NotAllowedError)）el.paused=true、#flash-hint 不存在，
     设置里音乐显示「开启」但一点声都没有 —— 玩家只会以为音乐坏了或以为自己关过。
     本项三断言：①被拦时提示条出现且文案是「被拦」那句、bgmState.blocked=true、el.paused=true；
     ②解除拦截并派发真实 pointerdown 后 700ms：提示切到「音乐已恢复播放」、blocked 回 false、el 起播；
     ③全程 pageerror 0。 */
  {
    const { ctx, page } = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
      initScript: () => {
        window.__blockPlay = true;
        const raw = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          if (window.__blockPlay) {
            const e = new Error("blocked by autoplay policy"); e.name = "NotAllowedError";
            return Promise.reject(e);
          }
          return raw.apply(this, arguments);
        };
      } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 160)));
    let r = null;
    try {
      await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
      r = await page.evaluate(async () => {
        const w = (ms) => new Promise((x) => setTimeout(x, ms));
        const hint = () => { const el = document.getElementById('flash-hint'); return el ? el.textContent : ''; };
        window.Saves.clearAll();
        window.Saves.updateSetting('bgm', true);
        window.__game.newGame();
        await w(1500);
        document.querySelector('#tutorial-layer .tutorial-ok')?.click();
        await w(1500);
        const blocked = { text: hint(), state: window.__game.bgmState() };
        window.__blockPlay = false;                       // 解除拦截 = 真实浏览器在用户手势后放行
        document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        await w(1400);
        const after = { text: hint(), state: window.__game.bgmState() };
        return { blocked, after };
      });
    } finally { await ctx.close(); }
    const ok = r && r.blocked.state.blocked === true && r.blocked.state.el && r.blocked.state.el.paused === true
      && r.blocked.text === '音乐被系统拦下，点一下屏幕就能播放'
      && r.after.state.blocked === false && r.after.state.el && r.after.state.el.paused === false
      && r.after.text === '音乐已恢复播放' && errs.length === 0;
    record('配乐被自动播放策略拦下时给出可见提示、点屏恢复后闭环（390×844）', ok, { r, errs });
  }

  /* 1cb 设置面板看不到音乐的真实状态（v3.5.456）
     v3.5.455 的 toast 只停 1.8 秒，玩家事后打开设置仍然只看到「背景音乐 开启」。本项两档
     （390×844@100% / 320×480@130%）四断言：
     ①被拦时 #cfg-bgm-state 出现、文案是「⚠ 音乐被系统拦下，点一下屏幕即可播放」、无横向溢出；
     ②解除拦截点屏后该行 hidden 复原、高度 0（正常态零占位 —— .config-row 的 flex 会盖掉 [hidden]，
       漏了 .config-row[hidden]{display:none} 这里就会剩 48px 空白）；
     ③面板开着时状态变化能即时刷新（靠 game:bgmstate 事件，不重开面板）；
     ④pageerror 0。 */
  {
    const rows = [];
    for (const vp of [{ w: 390, h: 844, scale: 1 }, { w: 320, h: 480, scale: 1.3 }]) {
      const { ctx, page } = await openPage({ viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true,
        initScript: () => {
          window.__blockPlay = true;
          const raw = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            if (window.__blockPlay) { const e = new Error("blocked"); e.name = "NotAllowedError"; return Promise.reject(e); }
            return raw.apply(this, arguments);
          };
        } });
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 160)));
      let r = null;
      try {
        await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
        r = await page.evaluate(async (scale) => {
          const w = (ms) => new Promise((x) => setTimeout(x, ms));
          window.Saves.clearAll();
          window.Saves.updateSetting("bgm", true);
          if (scale !== 1) window.Saves.updateSetting("fontScale", scale);
          window.__game.newGame();
          await w(1500);
          document.querySelector("#tutorial-layer .tutorial-ok")?.click();
          await w(1500);
          document.querySelector('#top-bar button[data-menu="config"]')?.click();
          await w(900);
          const read = () => {
            const row = document.getElementById("cfg-bgm-state");
            if (!row) return { missing: true };
            const rect = row.getBoundingClientRect();
            const t = row.querySelector(".config-state-text");
            return { hidden: row.hidden, text: t ? t.textContent : "", h: Math.round(rect.height),
              overflowX: row.scrollWidth > row.clientWidth + 1 };
          };
          const blocked = read();
          window.__blockPlay = false;
          document.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
          await w(1600);
          const after = read();     // 不重开面板：验证 game:bgmstate 即时刷新
          return { blocked, after };
        }, vp.scale);
      } finally { await ctx.close(); }
      rows.push({ vp: `${vp.w}x${vp.h}@${Math.round(vp.scale * 100)}%`, r, errs });
    }
    const ok = rows.every((x) => x.r && !x.r.blocked.missing
      && x.r.blocked.hidden === false && x.r.blocked.text === "⚠ 音乐被系统拦下，点一下屏幕即可播放"
      && x.r.blocked.overflowX === false
      && x.r.after.hidden === true && x.r.after.h === 0 && x.errs.length === 0);
    record('设置面板常驻说明音乐真实状态、恢复后零占位（两档）', ok, rows);
  }

  // 1cc. 被拦态必须有显式「立即重试」入口，且它真的能把音乐救回来（v3.5.457）
  //   原缺陷：455/456 只给了隐式自救（「点一下屏幕」是指针手势重试）。玩家在设置里想主动救一次，
  //   只能去点别处，而点位常常正好落在对话框上，顺手推进了一句对白 —— 状态行看得见了，却没人能按。
  {
    const rows = [];
    for (const vp of [{ w: 390, h: 844, scale: 1 }, { w: 320, h: 480, scale: 1.3 }]) {
      const { ctx, page } = await openPage({ viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true,
        initScript: () => {
          window.__blockPlay = true;
          const raw = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            if (window.__blockPlay) { const e = new Error("blocked"); e.name = "NotAllowedError"; return Promise.reject(e); }
            return raw.apply(this, arguments);
          };
        } });
      let r = null; const errs = [];
      page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 120)));
      try {
        await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
        r = await page.evaluate(async (scale) => {
          const w = (ms) => new Promise((x) => setTimeout(x, ms));
          window.Saves.clearAll();
          window.Saves.updateSetting("bgm", true);
          if (scale !== 1) window.Saves.updateSetting("fontScale", scale);
          window.__game.newGame();
          await w(1500);
          document.querySelector("#tutorial-layer .tutorial-ok")?.click();
          await w(1500);
          document.querySelector('#top-bar button[data-menu="config"]')?.click();
          await w(900);
          const row = document.getElementById("cfg-bgm-state");
          const btn = row?.querySelector(".config-state-retry");
          const read = () => {
            if (!row) return { missing: true };
            const br = btn ? btn.getBoundingClientRect() : null;
            return {
              rowHidden: row.hidden, btnHidden: btn ? btn.hidden : null,
              btnH: br ? Math.round(br.height) : 0, btnW: br ? Math.round(br.width) : 0,
              overflowX: row.scrollWidth > row.clientWidth + 1,
            };
          };
          const before = read();
          btn?.click(); await w(1400);                       // 仍被拦：必须给失败反馈，按钮留着
          const stillBlocked = { ...read(), hint: document.getElementById("flash-hint")?.textContent || null };
          window.__blockPlay = false;
          btn?.click(); await w(1500);                       // 解除后再点：必须恢复
          const bst = window.__game.bgmState();
          const recovered = { ...read(), hint: document.getElementById("flash-hint")?.textContent || null,
            // 坑：bgmState() 没有顶层 paused —— 真实曲目是 new Audio(url) 且不入 DOM，暂停位挂在 el 上，
            // 写成 bgmState().paused 会恒为 undefined，断言永远失败（本轮实测踩到）。
            elPaused: bst.el ? bst.el.paused : null, blocked: bst.blocked };
          // 关掉音乐这种「玩家自己关的」态，不许出现重试按钮
          window.Saves.updateSetting("bgm", false);
          window.__game.closeOverlay(); await w(300);
          document.querySelector('#top-bar button[data-menu="config"]')?.click(); await w(700);
          const off = (() => { const rr = document.getElementById("cfg-bgm-state");
            return rr ? { hidden: rr.hidden, btnHidden: rr.querySelector(".config-state-retry")?.hidden } : { missing: true }; })();
          window.Saves.updateSetting("bgm", true);
          return { before, stillBlocked, recovered, off, retryFn: typeof window.__game.retryBgm };
        }, vp.scale);
      } finally { await ctx.close(); }
      rows.push({ vp: `${vp.w}x${vp.h}@${Math.round(vp.scale * 100)}%`, r, errs });
    }
    const ok = rows.every((x) => x.r && x.r.retryFn === "function"
      && x.r.before.btnHidden === false && x.r.before.btnH >= 32 && x.r.before.overflowX === false
      && x.r.stillBlocked.btnHidden === false && /仍无法播放/.test(x.r.stillBlocked.hint || "")
      && x.r.recovered.rowHidden === true && x.r.recovered.btnHidden === true
      && x.r.recovered.elPaused === false && x.r.recovered.blocked === false
      && /音乐已恢复播放/.test(x.r.recovered.hint || "")
      && x.r.off.hidden === true && x.r.off.btnHidden === true
      && x.errs.length === 0);
    record('被拦态有「立即重试」按钮且能救回音乐、关音乐时不给按钮（两档）', ok, rows);
  }

  // 1cd. 音乐音量行必须有「▶ 试听」，并且真的能试出来（v3.5.458）
  //   原缺陷：音效行一直有试听按钮、滑杆松手还自动试听，音乐行什么都没有。
  //   玩家拖 BGM 音量滑杆时，音乐若没在播/被拦/关着就完全没声，只能凭猜。
  //   本用例同时锁住「加了按钮不能把五条滑杆挤歪」（320@130% 最容易出事）。
  {
    const rows = [];
    for (const vp of [{ w: 390, h: 844, scale: 1 }, { w: 320, h: 480, scale: 1.3 }]) {
      const { ctx, page } = await openPage({ viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true,
        initScript: () => {
          window.__blockPlay = true;
          const raw = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            if (window.__blockPlay) { const e = new Error("blocked"); e.name = "NotAllowedError"; return Promise.reject(e); }
            return raw.apply(this, arguments);
          };
        } });
      let r = null; const errs = [];
      page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 120)));
      try {
        await page.waitForFunction(() => window.__game && window.__game.newGame, null, { timeout: 30000 });
        r = await page.evaluate(async (scale) => {
          const w = (ms) => new Promise((x) => setTimeout(x, ms));
          window.Saves.clearAll();
          window.Saves.updateSetting("bgm", true);
          if (scale !== 1) window.Saves.updateSetting("fontScale", scale);
          window.__game.newGame();
          await w(1500);
          document.querySelector("#tutorial-layer .tutorial-ok")?.click();
          await w(1400);
          document.querySelector(".gh-modal button")?.click();
          await w(400);
          document.querySelector('#top-bar button[data-menu="config"]')?.click();
          await w(900);
          const btn = document.getElementById("cfg-bgm-test");
          const geo = () => {
            if (!btn) return { missing: true };
            const b = btn.getBoundingClientRect();
            const sl = document.getElementById("cfg-bgmvolume");
            const sr = sl ? sl.getBoundingClientRect() : null;
            const sfx = document.getElementById("cfg-sfxvolume")?.getBoundingClientRect();
            const rowEl = btn.closest(".config-row");
            return { h: Math.round(b.height), w: Math.round(b.width),
              bgmRight: sr ? Math.round(sr.right) : null, bgmW: sr ? Math.round(sr.width) : null,
              sfxRight: sfx ? Math.round(sfx.right) : null, sfxW: sfx ? Math.round(sfx.width) : null,
              rowOverflowX: rowEl ? rowEl.scrollWidth > rowEl.clientWidth + 1 : null,
              label: btn.getAttribute("aria-label") };
          };
          // 被拦：点试听必须如实说被拦，且不许把状态说成已在播放
          const blocked = { ...geo(), hint: null };
          btn?.click(); await w(1600);
          blocked.hint = document.getElementById("flash-hint")?.textContent || null;
          blocked.blocked = window.__game.bgmState().blocked;
          // 解除拦截：再点一次必须真的起来
          window.__blockPlay = false;
          btn?.click(); await w(1700);
          const bst = window.__game.bgmState();
          const fixed = { ...geo(), hint: document.getElementById("flash-hint")?.textContent || null,
            blocked: bst.blocked, elPaused: bst.el ? bst.el.paused : null };
          // 关掉音乐：不许瞎播，要给「先打开再试听」
          window.Saves.updateSetting("bgm", false);
          btn?.click(); await w(1100);
          const off = { hint: document.getElementById("flash-hint")?.textContent || null,
            enabled: window.__game.bgmState().enabled };
          window.Saves.updateSetting("bgm", true);
          // 320 档按钮要能滚进视口点到
          btn?.scrollIntoView({ block: "center" }); await w(250);
          const br = btn ? btn.getBoundingClientRect() : null;
          const reachable = br ? br.top >= 0 && br.bottom <= innerHeight + 1 : false;
          return { before: geo(), blocked, fixed, off, reachable };
        }, vp.scale);
      } finally { await ctx.close(); }
      rows.push({ vp: `${vp.w}x${vp.h}@${Math.round(vp.scale * 100)}%`, r, errs });
    }
    const ok = rows.every((x) => x.r && !x.r.before.missing
      && x.r.before.h >= 32 && x.r.before.label === "试听背景音乐"
      && x.r.before.rowOverflowX === false && x.r.reachable === true
      && x.r.blocked.hint && /音乐被系统拦下/.test(x.r.blocked.hint) && x.r.blocked.blocked === true
      && /背景音乐已在播放（音量/.test(x.r.fixed.hint || "") && x.r.fixed.blocked === false
      && x.r.fixed.elPaused === false
      && /先打开再试听/.test(x.r.off.hint || "") && x.r.off.enabled === false
      // 加了按钮之后滑杆仍与音效行同形（右端与宽度一致），否则五条滑杆会歪
      && x.r.before.bgmRight === x.r.before.sfxRight && x.r.before.bgmW === x.r.before.sfxW
      && x.errs.length === 0);
    record('音乐音量行有「▶ 试听」且能救回音乐、关音乐时提示先打开（两档）', ok, rows);
  }

  console.log(JSON.stringify(results, null, 1));
  console.log(`缺陷回归：通过 ${results.length - skipped.length} / ${results.length}，跳过 ${skipped.length}${skipped.length ? "（" + skipped.join("；") + "）" : ""}`);
  assert.equal(failures.length, 0, `失败 ${failures.length} 项：${JSON.stringify(failures)}`);
});