/* 五画像真人试玩（v3.4.25）
   —— 与 graph.e2e（直接 gotoNode 遍历全量节点）互补：
      graph 证明「节点不崩」，本脚本证明「玩家点得下去」。

   模拟的五种真人行为：
     lazy    懒人：每个玩法都点「跳过这个玩法」
     careful 认真：读说明栏 → 按说明操作 → 点确认收尾（实在搞不定才兜底跳过）
     explore 探索：先展开说明栏读一遍再操作；选项优先走苏念线
     fast    快通：二周目 + 快进，什么都不点，看玩法是否自动中性收尾
     loop    二周目：注入全节点已读 + loopCount=2，验证循环计数/既视感文本，并优先走进学姐线隐藏入口
     xiazhi  夏织线：优先选夏织路线；夏织的选择按默认（第 5 日先治脚 = treat 支），玩法全跳过
              —— v3.5.78–3.5.120 条件门 else 支全失效时，五画像里没有一条走夏织线，这条分支始终没被真人点过
     reverse 逆选：走诗雨线，中段两选项一律取「后一项」（不翻稿纸 / 先填表 / 自己签名），
              最终三选一取第一项 GOOD；专门覆盖 sy2_if / sy3_1 / sy3_2 / sy3_3 / sy4_gate 的 else 支
     sunan   苏念逆选：走苏念线，A/B/C 三个两选项都取后一项（只看画 leave / 不交材料 web / 先按住 hold），
              最终三选一取第一项；覆盖 sn_drafts / sn_track / sn_loose 三条 else 支，落 BAD
     sunan_web 苏念挂墙：同上但 C 取「松手」（loose），走 sn4_gate_b 的 web 支 → sn4_wall → NORMAL
     xiazhi_rev 夏织逆选：走夏织线，三处两选项都取后一项（练完这组 train / 自己签 her / 报替补 bench），
              最终三选一取 GOOD；覆盖 xz2_open、xz3_if、xz4_if、xz11_care 四门的 else 支
     shiyu_bad 诗雨 BAD：走诗雨线，最终三选一取「也许她真的该消失一次」，
              整局真实点击覆盖 sy_10_bad → sy4_bad_gate → sy_11_bad → shiyu_bad 这条此前只在
              story-graph 静态可达断言里的结局链

   全部走真实点击 / 真实鼠标拖动（Playwright），只做真人会做的动作，不强推。

   用法：npm run test:play                （chromium，五画像全跑，约 3-6 分钟）
        PERSONA=careful npm run test:play （只跑一个画像，排查用）
        PLAY_VIEWPORT=320x480 PERSONA=fast npm run test:play（手机窄屏真实点击整局，v3.5.199）
        PLAY_BASE_URL=https://... PERSONA=lazy npm run test:play（对主站跑单画像整局）
        PLAY_BASE_URL=https://... npm run test:play（线上全量 11 画像；入口抖动时逐画像自动重开）
        PLAY_RETRIES=0 npm run test:play  （关掉逐画像自动重开；默认 2 次，只重开「页面没打开」类失败）
        PERSONA=xiazhi npm run test:play（只跑夏织线：第 5 日先治脚 → 第 6 日医务室，treat 支）
        BROWSER=firefox npm run test:play
   不进 pre-push 默认集（耗时）；内容/玩法大改后必跑。PREPUSH_PLAY=1 可并入。 */
import { TEST_TIMEOUT, PAGE_TIMEOUT } from "./test-timeouts.mjs";
import { browserLaunchOptions } from "./browser-paths.mjs";
import { closePageQuietly } from "./close-guard.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41792;   // 与 engine.e2e / graph.e2e 错开，避免并行跑时端口打架
// 默认跑仓库本地构建；PLAY_BASE_URL 可指向主站/fallback，复用同一套真人点击逻辑做线上整局冒烟
const BASE_URL = process.env.PLAY_BASE_URL || `http://localhost:${PORT}/`;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json",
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

const { chromium, firefox } = await import("playwright");
const engineName = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const engine = engineName === "firefox" ? firefox : chromium;

test.after(() => { server.close(); server.closeAllConnections?.(); });

const MAX_STEPS = Number(process.env.MAX_STEPS || 1200);   // 单画像步数上限（一周目实测 220~280 步）
const ALL = ["lazy", "careful", "explore", "fast", "loop", "xiazhi", "reverse", "shiyu_bad", "sunan", "sunan_web", "xiazhi_rev"];
const ONLY = process.env.PERSONA ? process.env.PERSONA.split(",") : ALL;
/* v3.5.176：线上盒子 / 隧道入口层间歇不可用（page.goto 60s 超时、隧道连接失败）时，
   一轮全量 11 画像常有一半没进页面、只能人工逐画像复跑。现每个画像遇到「页面还没打开」
   的导航类失败自动整画像重开，默认最多重开 2 次（PLAY_RETRIES 可调，0 为关闭）。
   进了页面之后的卡住 / 控制台报错 / 断言失败照旧立刻判红，绝不用重试掩盖。 */
const PERSONA_RETRIES = Number.isFinite(Number(process.env.PLAY_RETRIES))
  ? Math.max(0, Math.floor(Number(process.env.PLAY_RETRIES))) : 2;

/* ---------- 页面内：抓一份「现在屏幕上有什么」的快照 ---------- */
const SNAPSHOT = `(() => {
  const g = window.__game;
  const vis = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains("hidden"); };
  // 非玩法的常驻/可选层：背景层、新手引导、视角补充、CG 查看器 —— 不算「玩法浮层」
  const NOT_GAME = ["bg-layer", "char-layer", "clue-layer", "tutorial-layer", "perspective-layer", "cg-viewer-layer"];
  const layers = [...document.querySelectorAll("#game [id$='-layer'], #game [class$='-layer'], #game .mg-overlay")]
    .map((e) => e.id || e.className)
    .filter((n) => !NOT_GAME.includes(n));
  const help = document.querySelector(".game-help-bar");
  const enabled = (sel) => [...document.querySelectorAll(sel)].filter((b) => !b.disabled).map((b) => (b.textContent || "").trim());
  const node = SCRIPT[g.state.currentNode] || {};
  // v3.5.161：玩法 chunk 还在路上时，屏幕上确实什么都没有——但这不叫卡死。
  let lazyPending = [];
  try { lazyPending = window.__GAME_LAZY__?.pending?.() || []; } catch (_) { lazyPending = []; }
  return {
    node: g.state.currentNode,
    lazyPending,
    hasEnding: !!node.ending,
    endingId: node.ending ? node.ending.id : null,
    endingShown: vis("ending-screen"),
    typing: !!g.state.isTyping,
    dialog: vis("dialog-box"),
    choices: vis("choices") ? [...document.querySelectorAll("#choices button")].map((b) => (b.textContent || "").trim()) : [],
    hasTextarea: !!document.querySelector("#choices textarea"),
    layers: layers.length,
    layerNames: layers.slice(0, 4),
    tutorial: !!document.getElementById("tutorial-layer"),
    perspective: !!document.getElementById("perspective-layer"),
    help: !!help,
    helpCollapsed: help ? help.classList.contains("collapsed") : null,
    fastBar: !!document.querySelector(".fast-replay-bar"),
    confirm: enabled('#game button[class*="-confirm"], #game button[class*="-submit"], #game button[class*="-finish"]'),
    reading: enabled('#game [class*="-reading-close"]'),
  };
})()`;

/* ---------- 页面内：给玩法浮层里的可操作元素打标记，供 Node 侧真实点击/拖动 ---------- */
const TAG = `(() => {
  const root = document.getElementById("game");
  root.querySelectorAll("[data-pt]").forEach((e) => e.removeAttribute("data-pt"));
  const areas = [...root.querySelectorAll("[id$='-layer'], [class$='-layer'], .mg-overlay")];
  const scope = areas.length ? areas : [root];
  let n = 0;
  const out = { buttons: [], sliders: [], canvases: [], cards: [], confirm: [], skip: [] };
  const mark = (el, kind, text) => {
    const m = kind + "-" + (n++);
    el.dataset.pt = m;
    if (out[kind]) out[kind].push({ m, text });
    return m;
  };
  for (const area of scope) {
    area.querySelectorAll("button").forEach((b) => {
      if (b.disabled) return;
      const t = (b.textContent || "").trim();
      if (t.includes("跳过")) { mark(b, "skip", t); return; }          // 兜底用，不当普通按钮点
      if (/-confirm|-submit|-finish/.test(b.className || "")) { mark(b, "confirm", t); return; }
      mark(b, "buttons", t);
    });
    area.querySelectorAll('input[type="range"]').forEach((el) => mark(el, "sliders", ""));
    area.querySelectorAll("canvas").forEach((el) => mark(el, "canvases", ""));
    // 卡片/格子类的可选元素（按钮已单独处理，避免重复点导致 toggle 型被取消选中）
    area.querySelectorAll("[class*='card'],[class*='tile'],[class*='opt'],[class*='item'],[class*='slot'],[class*='chip'],[class*='pick'],[class*='cell']")
      .forEach((el) => { if (!el.dataset.pt && el.tagName !== "BUTTON") mark(el, "cards", (el.textContent || "").trim().slice(0, 12)); });
  }
  return out;
})()`;

const snap = (page) => page.evaluate(SNAPSHOT);
const tag = (page) => page.evaluate(TAG);

async function clickMark(page, m) {
  const el = page.locator(`[data-pt="${m}"]`);
  if (await el.count() === 0) return false;
  // v3.4.50：2.5s + force 重试——低配/软件渲染下首次点击偶发被动画稳定检查拖过阈值，不应当失败
  try { await el.first().click({ timeout: 2500 }); return true; } catch {
    try { await el.first().click({ timeout: 2500, force: true }); return true; } catch { return false; }
  }
}

async function dragMark(page, m, kind) {
  const el = page.locator(`[data-pt="${m}"]`);
  if (await el.count() === 0) return false;
  const box = await el.first().boundingBox().catch(() => null);
  if (!box || box.width < 4 || box.height < 4) return false;
  try {
    if (kind === "sliders") {
      // 滑杆：从左 1/4 拖到 ~72%
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * 0.15, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.72, y, { steps: 8 });
      await page.mouse.up();
    } else {
      // 画布：之字形扫一遍（覆盖类玩法如拓印/茶渍需要扫够面积）
      const rows = 7;
      for (let r = 0; r < rows; r++) {
        const y = box.y + box.height * ((r + 0.5) / rows);
        const left = r % 2 === 0;
        await page.mouse.move(box.x + (left ? box.width * 0.08 : box.width * 0.92), y);
        if (r === 0) await page.mouse.down();
        await page.mouse.move(box.x + (left ? box.width * 0.92 : box.width * 0.08), y, { steps: 10 });
      }
      await page.mouse.up();
    }
    return true;
  } catch { return false; }
}

/* 认真 / 探索画像：按说明栏的指引在玩法里真实操作一遍
   —— 一轮手势（启动键 → 滑杆 → 画布 → 卡片）→ 点确认；确认还灰着就再补两个按钮，
      仍不行才交给调用方兜底跳过。刻意压短等待：五画像要跑完近百个玩法。 */
async function playMinigame(page, stats, readHelpFirst) {
  if (readHelpFirst) {
    const help = page.locator(".game-help-bar.collapsed .gh-toggle");
    if (await help.count() > 0) await help.first().click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(80);
  }
  const t = await tag(page);
  // 1) 启动类按钮（开始/播放/试音/敲击…）
  const startLike = t.buttons.filter((b) => /开始|启动|播放|试音|敲击|翻面|翻开|抽取|播种|摇一摇|试一试|点我/.test(b.text));
  for (const b of startLike.slice(0, 2)) { await clickMark(page, b.m); await page.waitForTimeout(90); }
  // 2) 滑杆
  for (const s of t.sliders.slice(0, 2)) { await dragMark(page, s.m, "sliders"); await page.waitForTimeout(60); }
  // 3) 画布（优先 canvas 本体，别点外层容器——上一轮模拟器就是踩了这个坑）
  for (const c of t.canvases.slice(0, 1)) { await dragMark(page, c.m, "canvases"); await page.waitForTimeout(70); }
  // 4) 卡片/格子：每个最多点一次（toggle 型连点会取消选中）
  for (const c of t.cards.slice(0, 5)) { await clickMark(page, c.m); await page.waitForTimeout(45); }
  // 5) 收尾：有可用的确认按钮就点
  await page.waitForTimeout(200);
  const t2 = await tag(page);
  if (t2.confirm.length) {
    await clickMark(page, t2.confirm[0].m);
    await page.waitForTimeout(220);
    stats.played++;
    return true;
  }
  // 6) 还没完成：再补点两个普通按钮（仍跳过「跳过」键），然后看确认键是否点亮
  const rest = t2.buttons.slice(0, 2);
  for (const b of rest) { await clickMark(page, b.m); await page.waitForTimeout(80); }
  await page.waitForTimeout(160);
  const t3 = await tag(page);
  if (t3.confirm.length) {
    await clickMark(page, t3.confirm[0].m);
    await page.waitForTimeout(220);
    stats.played++;
    return true;
  }
  return false;   // 交给调用方兜底跳过
}

/* 兜底脱身：优先点「跳过这个玩法」；回声/气味闪回这类「选项型浮层」没有跳过键，
   真人的做法是选一个——选第一个（与懒人画像在选项节点的行为一致） */
async function dismissMinigame(page) {
  /* v3.5.260：窄屏首次进入玩法会弹说明栏模态（.gh-scrim 整屏盖住 + 卡片），
     此时层里的「跳过」按钮点不到（Playwright 会报 gh-skip/gh-scrim 拦截 pointer events），
     兜底就会原地打转。先像真人一样把模态处理掉：模态里本来就有「跳过这个玩法」，直接点它。 */
  if (await page.locator(".gh-scrim").count() > 0) {
    const modalSkip = page.locator(".gh-modal .gh-skip");
    if (await modalSkip.count() > 0) {
      await modalSkip.first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
      return "skip";
    }
    const known = page.locator(".gh-modal button").filter({ hasText: "知道了" });
    if (await known.count() > 0) {
      await known.first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
  }
  const t = await tag(page);
  if (t.skip.length) { await clickMark(page, t.skip[0].m); return "skip"; }
  const gh = page.locator(".gh-skip");
  if (await gh.count() > 0) { await gh.first().click({ timeout: 1500 }).catch(() => {}); return "skip"; }
  if (t.buttons.length) { await clickMark(page, t.buttons[0].m); return "choice"; }
  return "";
}

async function skipMinigame(page) {
  return (await dismissMinigame(page)) !== "";
}

const LETTER_TEXT = {
  xiazhi: "我在看台等你。跑完再说。",
  reverse: "这一版我想看。写完再说。",
  sunan: "那张画里的手，可以松开了。",
  sunan_web: "贴出来吧。第一张贴出来最难。",
  xiazhi_rev: "跑完这组就停。我陪你到终点线。",
  shiyu_bad: "也许她真的该消失一次。写完再说。",
  lazy: "嗯，我知道了。",
  careful: "谢谢你把信写给我。这个春天，我会记住的。",
  explore: "我想把这句话原样还给你：写下去比写完重要。",
  fast: "嗯。",
  loop: "这一轮，换我先开口。",
};

async function pickChoice(page, texts, persona, stats) {
  let idx = 0;
  if (persona === "explore") {
    const found = texts.findIndex((t) => /苏念|美术室/.test(t));
    if (found >= 0) idx = found;
  }
  // 逆选画像：走诗雨线；中段两选项一律取后一项，最终三选一取第一项（GOOD）
  // —— 诗雨的 else 支（wait/study/her）在 v3.5.78–v3.5.121 期间同样从没被真人走过
  if (persona === "reverse") {
    const route = texts.findIndex((t) => /林诗雨/.test(t));
    if (route >= 0) { idx = route; if (stats) stats.shiyuLine = true; }
    else idx = texts.length === 2 ? 1 : 0;
    if (stats) {
      if (texts[idx]?.includes("等她递")) stats.syWait = true;
      if (texts[idx]?.includes("先把表填了")) stats.syStudy = true;
      if (texts[idx]?.includes("这名字得你自己签")) stats.syHer = true;
    }
  }
  // 诗雨 BAD 画像：走诗雨线；前面两选项保持默认，最终三选一取「消失」那一项
  // —— shiyu_bad 此前只有 story-graph 的可达断言，没有任何一条整局真人点击走过
  if (persona === "shiyu_bad") {
    const route = texts.findIndex((t) => /林诗雨/.test(t));
    if (route >= 0) { idx = route; if (stats) stats.shiyuLine = true; }
    const gone = texts.findIndex((t) => /消失/.test(t));
    if (gone >= 0) { idx = gone; if (stats) stats.syBad = true; }
  }
  // 苏念逆选画像：走苏念线；两选项一律取后一项（leave / web / hold），最终三选一取第一项
  // —— 苏念的 else 支（leave / web / hold）此前没有一条画像走过（explore 走 read/expo/loose）
  if (persona === "sunan" || persona === "sunan_web" || persona === "xiazhi_rev") {
    const route = texts.findIndex((t) => /苏念/.test(t));
    if (route >= 0) { idx = route; if (stats) stats.sunanLine = true; }
    else {
      const loose = texts.findIndex((t) => /松手/.test(t));
      if (persona === "sunan_web" && loose >= 0) idx = loose;        // C 选择：松手 → loose
      else idx = texts.length === 2 ? 1 : 0;                         // A/B 取后一项；最终三选一取第一项
    }
    if (stats) {
      if (texts[idx]?.includes("绕过去")) stats.snLeave = true;
      if (texts[idx]?.includes("先别交")) stats.snWeb = true;
      if (texts[idx]?.includes("先按住")) stats.snHold = true;
      if (texts[idx]?.includes("松手")) stats.snLoose = true;
    }
  }
  // 夏织逆选画像：走夏织线；三处两选项都取后一项（train / her / bench），最终三选一取第一项 GOOD
  // —— 夏织的 else 支（练完这组 / 自己签 / 报替补）此前只有 treat / me / run 被整局走过
  if (persona === "xiazhi_rev") {
    const route = texts.findIndex((t) => /夏织/.test(t));
    if (route >= 0) { idx = route; if (stats) stats.xiazhiLine = true; }
    else idx = texts.length === 2 ? 1 : 0;
    if (stats) {
      if (texts[idx]?.includes("练完这组")) stats.xzTrain = true;
      if (texts[idx]?.includes("表给你")) stats.xzHer = true;
      if (texts[idx]?.includes("先报替补")) stats.xzBench = true;
    }
  }
  // 夏织线画像：优先进夏织线；夏织第 5 日选择优先「先停下，去医务室」（treat 支，v3.5.121 前会卡死）
  if (persona === "xiazhi") {
    const found = texts.findIndex((t) => /夏织/.test(t));
    if (found >= 0) { idx = found; if (stats) stats.xiazhiLine = true; }
    const treat = texts.findIndex((t) => /去医务室/.test(t));
    if (treat >= 0) { idx = treat; if (stats) stats.xiazhiTreat = true; }
  }
  // 二周目画像：优先选隐藏的学姐线入口（v3.4.25 放宽门槛后 loopCount≥2 可见）——给入口改动做 e2e 覆盖
  if (persona === "loop") {
    const found = texts.findIndex((t) => /旧校舍后面/.test(t));
    if (found >= 0) { idx = found; if (stats) stats.seniorLine = true; }
  }
  // v3.4.50：先等选项层就绪，再给 8s 点击预算；超过 1s 记为慢点击（只统计、不判失败）
  await page.waitForFunction(() => document.querySelectorAll("#choices button").length > 0, null, { timeout: 8000 }).catch(() => {});
  const btn = page.locator("#choices button").nth(idx);
  const t0 = Date.now();
  try {
    await btn.click({ timeout: 8000 });
  } catch (err) {
    // v3.5.160：选项点不动时先取证再抛——2026-12-15 线上全量回归里出现过一次
    // 「constellation 浮层截住选项点击」，当时只有一句 locator 超时，查不出是哪一层没关。
    const diag = await dumpChoiceIntercept(page);
    const msg = `选项点击被拦截 text=${texts[idx] || ""} node=${diag.node} top=${diag.topEl} layers=${JSON.stringify(diag.layers)}`;
    console.log("[diag2] " + JSON.stringify({ btnRect: diag.btnRect, vh: diag.vh, chain: diag.chain, pe: diag.pe, topHtml: diag.topHtml, topRect: diag.topRect }));
    console.log(`[diag] ${msg}`);
    throw new Error(`${msg}｜原始错误：${String(err && err.message || err).split("\n")[0]}`);
  }
  const dt = Date.now() - t0;
  if (stats && dt > 1000) {
    stats.slowClicks = (stats.slowClicks || 0) + 1;
    stats.slowClickMax = Math.max(stats.slowClickMax || 0, dt);
  }
  return texts[idx] || "";
}

/* v3.5.160：选项点不动时取证——当前节点、命中元素、还挂着的玩法浮层。
   线上回归里「浮层没关挡住选项」只表现为 locator 超时，事后完全看不出是哪一层。 */
async function dumpChoiceIntercept(page) {
  try {
    return await page.evaluate(() => {
      const btn = document.querySelector("#choices button");
      const rect = btn?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : 0;
      const cy = rect ? rect.top + rect.height / 2 : 0;
      const top = document.elementFromPoint(cx, cy);
      const layers = [...document.querySelectorAll(".game-layer")].map((el) => {
        const b = el.getBoundingClientRect();
        return {
          id: el.id,
          cls: String(el.className).replace(/\s+/g, "."),
          rect: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)],
        };
      });
      const chain = rect ? document.elementsFromPoint(cx, cy).slice(0, 6).map((el) => `${el.tagName}#${el.id || ""}.${String(el.className || "").replace(/\s+/g, ".").slice(0, 30)}`) : [];
      const pe = [];
      for (let el = btn; el && el !== document.body; el = el.parentElement) {
        const cs2 = getComputedStyle(el);
        pe.push(`${el.tagName}#${el.id || ""}.${String(el.className || "").replace(/\s+/g, ".").slice(0, 24)}=${cs2.pointerEvents}/${cs2.visibility}/${cs2.opacity}`);
      }
      return {
        node: (window.__game && window.__game.state && window.__game.state.currentNode) || "",
        topEl: top ? `${top.tagName}#${top.id || ""}.${String(top.className || "").replace(/\s+/g, ".")}` : "",
        btnRect: rect ? [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)] : null,
        vh: window.innerHeight,
        chain,
        topHtml: top ? String(top.outerHTML || "").slice(0, 160) : "",
        topRect: top ? (() => { const b2 = top.getBoundingClientRect(); const cs3 = getComputedStyle(top); return [Math.round(b2.left), Math.round(b2.top), Math.round(b2.width), Math.round(b2.height), cs3.position, cs3.zIndex, cs3.pointerEvents, cs3.backgroundColor]; })() : null,
        pe,
        layers,
      };
    });
  } catch (err) {
    return { error: String(err && err.message || err), layers: [] };
  }
}

async function answerLetter(page, persona) {
  const ta = page.locator("#choices textarea");
  if (await ta.count() > 0) {
    await ta.first().fill(LETTER_TEXT[persona] || "嗯。");
    await page.waitForTimeout(80);
  }
  const send = page.locator("#choices button").last();   // 自由书写模式最后一个按钮 = ✉ 寄出
  await send.click({ timeout: 8000 });
}

async function setup(page, persona) {
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);          // 规矩：浏览器实测前必须静音
    Saves.updateSetting("sfxVolume", 0);
    Saves.updateSetting("textSpeed", 5);         // 打字机拉到最快，缩短试玩耗时
    window.__game.newGame();
  });
  // v3.5.40 test fix：newGame 在 story 未就绪时会异步加载后再次进入，
  // 若此时先点 #btn-skip，异步 newGame 完成会把 skipMode 重置为 false。
  // 先等 currentNode 真正落到序章，再注入已读/循环与开快进。
  await page.waitForFunction(() => {
    const g = window.__game;
    return !!g && !!g.state.currentNode && !document.body.classList.contains("title-mode");
  }, null, { timeout: 15000 });
  // 新手引导（新档首次必现）会盖住顶栏按钮，真人的第一件事就是点「开始故事」
  await page.waitForTimeout(150);
  await page.locator("#tutorial-layer .tutorial-ok").click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(100);

  if (persona === "fast" || persona === "loop") {
    /* 二周目/快通画像：预设「全节点已读 + 循环计数」。
       必须放在 newGame 之后：newGame 不动 visitedNodes/loopCount（两者读自 Saves flag，引擎初始化时快照），
       但会重置 skipMode 与 variables——所以 #btn-skip 也必须放在 newGame 之后点，否则等于没开。 */
    await page.evaluate((loops) => {
      const visited = {};
      Object.keys(SCRIPT).forEach((id) => { visited[id] = 2; });   // 全节点已读
      window.__game.state.visitedNodes = visited;
      window.__game.state.loopCount = loops;
      Saves.setFlag("loopCount", loops);
    }, persona === "fast" ? 1 : 2);
    if (persona === "fast") {
      // force：顶栏按钮带常驻浮动动画，Playwright 的「稳定」检查在无头环境等不到
      //（真人不受伤，视觉审计 P4 同源）；用 force 跳过可点性检查直接点击
      await page.click("#btn-skip", { timeout: 3000, force: true });   // 开快进
      await page.waitForFunction(() => window.__game.state.skipMode === true, null, { timeout: 3000 }).catch(() => {});
    }
  }
}

async function runPersona(page, persona) {
  const stats = {
    persona, steps: 0, choices: 0, letters: 0, skipped: 0, played: 0, fallback: 0, fastAuto: 0, idle: 0, visited: new Set(),
    // v3.5.173：等加载按节点记账（拍数 + 真实耗时），排查线上「等加载 N 拍」时能直接看出卡在哪个节点、等了多久。
    loadingWait: 0, loadingByNode: {}, loadingOrder: [], loadingMsByNode: {}, loadingRuns: 0, loadingSince: 0, loadingNode: null,
  };
  const t0 = Date.now();
  await setup(page, persona);
  let lastKey = "";
  let lastNode = null;
  const trail = [];   // 最近走过的节点（失败时打印，便于定位死循环）
  // 结束当前这段等加载，把真实耗时记到触发等待的节点上（同节点多段会累加，段数另记）。
  const closeLoadingRun = () => {
    if (!stats.loadingSince || !stats.loadingNode) { stats.loadingSince = 0; stats.loadingNode = null; return; }
    const ms = Date.now() - stats.loadingSince;
    stats.loadingMsByNode[stats.loadingNode] = (stats.loadingMsByNode[stats.loadingNode] || 0) + ms;
    stats.loadingRuns += 1;
    stats.loadingSince = 0;
    stats.loadingNode = null;
  };

  while (stats.steps++ < MAX_STEPS) {
    const s = await snap(page);
    stats.visited.add(s.node);
    // v3.5.161：chunk 正在加载 ≠ 卡死。
    // 3.5.160 线上全量回归里 sunan 卡在 d3_rubbing：26 秒、浮层 0、对白 0、控制台 0 错误，
    // 同一轮的 sunan_web 却正常开了 85 个浮层。差别只在那一刻玩法包还没回来——
    // 玩法节点既不建浮层也不出对白，屏幕本来就是空的，于是被判成「连续 11 步无进展」。
    // 现在 pending 非空就按「等加载」计，最多等 50 秒；50 秒还没回来才判红
    // （产品侧 45 秒会自己按 next 跳过，正常走不到 50 秒）。
    if (s.lazyPending.length) {
      // v3.5.171：等加载预算按「节点」重置——两个同模块玩法节点背靠背超时（d2_dreamweave → d3_tarot）时，
      // 中间 pending 一刻都没空过，原来 loadingSince 不重置，50 秒总预算被第一段 45 秒吃掉大半，
      // 第二段才等 5 秒就落到卡死判定（线上 3.5.170 全量里 sunan 就因此被误报「卡在 d3_tarot」）。
      if (!stats.loadingSince || stats.loadingNode !== s.node) {
        closeLoadingRun();        // 上一段（别的节点）先结算耗时
        stats.loadingSince = Date.now();
        stats.loadingNode = s.node;
        if (!stats.loadingOrder.includes(s.node)) stats.loadingOrder.push(s.node);
      }
      stats.loadingWait += 1;
      stats.loadingByNode[s.node] = (stats.loadingByNode[s.node] || 0) + 1;
      if (Date.now() - stats.loadingSince < 50000) {
        lastKey = "";             // 加载结束后重新计数，别把「在等」算成原地打转
        await page.waitForTimeout(200);
        continue;
      }
    } else {
      closeLoadingRun();
    }
    // 卡死检测：节点、浮层、选项数都没变 → 连续 10 步原地打转就判失败
    const key = [s.node, s.layerNames.join(","), s.choices.length, s.confirm.length, s.reading.length].join("|");
    if (key === lastKey) stats.idle++; else { stats.idle = 0; lastKey = key; }
    if (stats.idle > 10) {
      stats.stuckAt = s.node;
      stats.stuckLayers = s.layerNames;
      stats.stuckPending = s.lazyPending.slice();
      // v3.5.173：卡住那一瞬若还在等加载（等满 50s 预算后落进卡死判定），把节点/耗时/拍数留下
      stats.stuckLoading = stats.loadingSince
        ? { node: stats.loadingNode, waitedMs: Date.now() - stats.loadingSince, ticks: stats.loadingByNode[stats.loadingNode] || 0, pending: s.lazyPending.slice() }
        : null;
      closeLoadingRun();
      stats.trail = trail.slice(-40);
      stats.secs = ((Date.now() - t0) / 1000).toFixed(1);
      return stats;
    }
    if (s.node !== lastNode) { trail.push(s.node); if (trail.length > 60) trail.shift(); lastNode = s.node; }
    if (s.endingShown || (s.hasEnding && s.layers === 0)) {
      if (!s.endingShown) {
        // v3.4.50：字符串表达式在 CSP script-src 'self' 下会触发 unsafe-eval 违反（被记成 pageerror），改用函数
        await page.waitForFunction(() => {
          const el = document.getElementById("ending-screen");
          return !!el && !el.classList.contains("hidden");
        }, null, { timeout: 8000 }).catch(() => {});
      }
      stats.endingId = s.endingId || (await page.evaluate(() => (SCRIPT[window.__game.state.currentNode] || {}).ending?.id || null));
      // 快通画像：记录结局时的 skipMode——若被中途关掉，「已读快通」的覆盖就是假的
      stats.skipOn = await page.evaluate(() => !!window.__game.state.skipMode);
      // v3.5.147：结局时不应再有 echo/dream 等玩法浮层残留（背景/立绘/线索层不算）
      stats.endingLayers = s.layerNames;
      closeLoadingRun();
      stats.secs = ((Date.now() - t0) / 1000).toFixed(1);
      return stats;
    }
    // 1) 玩法结果面板 → 点「继续」
    if (s.reading.length) {
      await page.locator('#game [class*="-reading-close"]').first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(120);
      continue;
    }
    // 2) 选项 / 回信
    if (s.choices.length || s.hasTextarea) {
      if (s.hasTextarea) { await answerLetter(page, persona); stats.letters++; }
      else { await pickChoice(page, s.choices, persona, stats); stats.choices++; }
      await page.waitForTimeout(150);
      continue;
    }
    // 3) 新手引导 / 视角补充（非玩法，直接关掉即可）
    if (s.tutorial) {
      await page.click("#tutorial-layer .tutorial-ok", { timeout: 2000 }).catch(() => {});
      stats.tutorial = (stats.tutorial || 0) + 1;
      await page.waitForTimeout(120);
      continue;
    }
    if (s.perspective) {
      const btn = page.locator("#perspective-layer button").last();
      await btn.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(120);
      continue;
    }
    // 4) 玩法浮层
    if (s.layers > 0 || s.help || s.fastBar) {
      stats.layerNodes = stats.layerNodes || new Set();
      stats.layerNodes.add(s.node);
      if (["lazy", "loop", "xiazhi", "reverse", "shiyu_bad", "sunan", "sunan_web", "xiazhi_rev"].includes(persona)) {
        // 懒人全跳过；二周目画像只验证「循环计数 + 既视感文本」，玩法同样走跳过（否则一条线要 8 分钟）
        await skipMinigame(page); stats.skipped++;
        await page.waitForTimeout(120);
      } else if (persona === "fast") {
        // 快通：玩法层里什么都不点，等已读快通自动收尾（v3.4.13）。
        // 判定口径 = 节点是否自己变了（可能是下一个玩法节点，所以不能只看「有没有浮层」）
        const before = s.node;
        await page.waitForTimeout(700);
        const s2 = await snap(page);
        if (s2.node !== before) { stats.fastAuto++; continue; }
        if (s2.reading.length) {
          stats.fastAuto++;
          await page.locator('#game [class*="-reading-close"]').first().click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(100);
          continue;
        }
        // 回声/气味闪回这类非玩法浮层没有快通通道，真人还是要选一个
        stats.fallback++;
        stats.fbLayers = stats.fbLayers || [];
        if (stats.fbLayers.length < 20) stats.fbLayers.push(s2.layerNames.join("+") || "?");
        await skipMinigame(page);
        await page.waitForTimeout(120);
      } else {
        const ok = await playMinigame(page, stats, persona === "explore");
        if (!ok) {
          // v3.5.241：兜底也留证——记下是哪些浮层没被脚本搞定（只记录，不判红）。
          // 目的：careful 整局 45 完成 / 39 兜底时，先分清「脚本不会拖拽」还是「玩法真卡住」。
          stats.fbLayers = stats.fbLayers || [];
          if (stats.fbLayers.length < 40) stats.fbLayers.push(s.layerNames.join("+") || "?");
          await skipMinigame(page); stats.fallback++;
        }
        await page.waitForTimeout(120);
      }
      continue;
    }
    // 5) 对白：点对话框推进（打字中点一次先跳过打字，再点一次推进）
    if (s.dialog) {
      await page.click("#dialog-box", { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(s.typing ? 90 : 60);
      continue;
    }
    // 6) 什么都没有（无对白、无选项、无浮层）→ 等一拍再看
    await page.waitForTimeout(250);
  }
  stats.timeout = true;
  closeLoadingRun();
  stats.trail = trail.slice(-40);
  stats.secs = ((Date.now() - t0) / 1000).toFixed(1);
  return stats;
}

/* v3.5.173：等加载按节点展开成「N 拍 / Xs」，线上日志不再只有总拍数看不出卡在哪。 */
function formatLoadingBreakdown(r) {
  const order = r.loadingOrder || [];
  if (!order.length) return "";
  const parts = order.map((node) => {
    const ticks = (r.loadingByNode && r.loadingByNode[node]) || 0;
    const ms = (r.loadingMsByNode && r.loadingMsByNode[node]) || 0;
    return `${node} ${ticks} 拍/${(ms / 1000).toFixed(1)}s`;
  });
  return `（${r.loadingRuns || order.length} 段：${parts.join("，")}）`;
}

function report(r) {
  console.log(`[play] ${r.persona.padEnd(7)} → ${r.endingId || (r.stuckAt ? "卡在 " + r.stuckAt : "未到结局")}` +
    ` | ${r.steps} 步 / ${r.secs}s | 玩法 跳过${r.skipped} 完成${r.played} 兜底${r.fallback} 快通${r.fastAuto}` +
    ` | 选项${r.choices} 回信${r.letters} | 浮层节点 ${r.layerNodes ? r.layerNodes.size : 0}` +
    (r.seniorLine ? " | 学姐线已进入" : "") + ` | chunk失败 ${r.chunk?.failures?.length || 0} 重试 ${r.chunk?.retries || 0}` +
    ` | 剧本加载 ${r.chunk?.storyAttempts || 0} 次` +
    `（失败 ${r.chunk?.storyFailures || 0} 超时 ${r.chunk?.storyTimeouts || 0}，脚本超时 ${r.chunk?.scriptTimeouts || 0}）` +
    // v3.5.159：标题包（title.bundle）原来是唯一不进日志的加载环节——它挂住时玩家连标题页都进不去，
    // 但整局试玩能跑通，事后完全看不出这一次标题包重试过几次。
    ` | 标题加载 ${r.chunk?.bootAttempts || 0} 次（失败 ${r.chunk?.bootFailures || 0} 超时 ${r.chunk?.bootTimeouts || 0}）` +
    ` | 控制台错误 ${r.errors.length}` +
    (r.loadingWait ? ` | 等加载 ${r.loadingWait} 拍${formatLoadingBreakdown(r)}` : ""));
  if (r.chunk?.failures?.length) console.log(`       chunk 失败明细：${r.chunk.failures.join("，")}`);
  if (r.stuckLoading) console.log(`       卡住时的等加载：node=${r.stuckLoading.node} waited=${r.stuckLoading.waitedMs}ms ticks=${r.stuckLoading.ticks} pending=[${r.stuckLoading.pending.join(",")}]`);
  if (!r.endingId) console.log(`       最近节点：${(r.trail || []).slice(-25).join(" → ")}` +
    (r.stuckLayers ? `\n       卡住时的浮层：${r.stuckLayers.join(" / ")}` : ""));
  if (r.stuckState) {
    const s = r.stuckState;
    console.log(`       卡住时的加载：pending=[${s.pending.join(",")}] loaded=[${s.loaded.join(",")}]` +
      ` failures=${s.failures} lazyLoader=${s.lazyLoader ? "有" : "无"} GameKit=${s.hasGameKit ? s.types + " 型" : "无"}`);
    console.log(`       卡住时的界面：node=${s.nodeId} keys=[${s.nodeKeys.join(",")}]` +
      ` dialog="${s.dialogClass}" text="${s.typedText}" 层=[${s.layers.join(",")}]` +
      ` #game=[${s.gameChildren.join(",")}]`);
  }
  if (r.fbLayers && r.fbLayers.length) console.log(`       兜底浮层（已收尾）：${r.fbLayers.join("，")}`);
}

// v3.5.149：Firefox 整局 11 画像实测 780.7s（Chromium 463.9s），m15 只剩 119s 余量，
// 换 m30 兜住慢机器；页面内等待不受影响，断言没有变松。
// v3.5.176：默认允许逐画像重开（PLAY_RETRIES=2），入口抖动时最坏墙钟多出「60s goto 超时 × 重开次数」，
// 整条用例上限统一放到 m30（1800s）：只是给重开留时间，所有断言与页面内等待上限不变。
test(`真人试玩画像（${engineName}：${ONLY.join("/")}）`,
  { timeout: TEST_TIMEOUT.m30 }, async () => {
  // v3.5.149：以前这里无条件把 Chromium 的 --no-sandbox/--disable-dev-shm-usage 传给 Firefox，
  // 且没有 Firefox 可执行文件回退，`BROWSER=firefox npm run test:play` 这条用法实际跑不起来。
  const browser = await engine.launch(browserLaunchOptions(engineName, { firefox }));
  const allErrors = [];

  /* 每个画像独立 context：localStorage 互不干扰（快通/二周目画像要注入「全节点已读」）。
     默认并行——试玩绝大部分时间在等动画/等打字，并行不会互相污染，
     墙钟时间从「五条相加」降到「最慢的一条」。排查复现时可 SEQ=1 串行。 */
  const runOnce = async (persona) => {
    // v3.5.199：支持手机视口真实试玩（PLAY_VIEWPORT=320x480），手机上是另一套布局，
    // 桌面视口全绿不代表手机点得下去。
    const VIEWPORT_ENV = process.env.PLAY_VIEWPORT || "";
    const [pw, ph] = VIEWPORT_ENV.split("x").map(Number);
    /* v3.5.238：Instabox 免费箱的证书链在 Playwright 自带 Chromium 里不被信任，
       线上冒烟会直接死在 page.goto: ERR_CERT_AUTHORITY_INVALID（本地 http 服务不受影响）。
       这是测试环境问题不是产品问题，所以只在显式 PLAY_INSECURE=1 时跳过证书校验，
       默认仍然校验——不要把「跳过证书」变成线上冒烟的默认行为。 */
    const ctx = await browser.newContext({
      ...(VIEWPORT_ENV
        ? { viewport: { width: pw || 320, height: ph || 480 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
        : {}),
      ...(process.env.PLAY_INSECURE === "1" ? { ignoreHTTPSErrors: true } : {}),
    });
    const page = await ctx.newPage();
    try {
      return await playOne(persona, page);
    } finally {
      // v3.5.160：断言/点击失败也要关上下文——2026-12-15 线上回归失败后进程吊住不退出，
      // 卷进整轮时间（与 v3.5.158 close-guard 同一课）。browser 是共用的，不能在这里关。
      await closePageQuietly(page, ctx, null);
    }
  };

  /* v3.5.176：逐画像重试账本——只在真的重开过时登记；键为画像名，值 { attempts, reasons }。
     reasons 记每次重开前的首行错误（如 page.goto: net::ERR_TIMED_OUT），跑完汇总打印。 */
  const personaRetries = new Map();
  const runOne = async (persona) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await runOnce(persona);
      } catch (e) {
        // 只重开「页面还没打开」的导航类失败（navFailure，由 playOne 的 goto / 引擎就绪段标记）；
        // 进页后的卡住、控制台报错、断言失败不是 navFailure，照旧立刻抛出判红。
        if (!e?.navFailure || attempt > PERSONA_RETRIES) throw e;
        const reason = String(e?.message || e).split("\n")[0];
        const rec = personaRetries.get(persona) || { attempts: 0, reasons: [] };
        rec.attempts = attempt + 1;
        rec.reasons.push(reason);
        personaRetries.set(persona, rec);
        console.log(`[play] 重试 ${persona}：第 ${attempt} 次没打开页面（${reason}）→ 第 ${attempt + 1}/${PERSONA_RETRIES + 1} 次尝试`);
      }
    }
  };

  const playOne = async (persona, page) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      if (m.text().includes("Navigated away from page")) return;   // Firefox 刷新良性噪音
      errors.push("console: " + m.text());
    });
    // v3.5.164：线上偶发「load」迟迟不落地（30s 超时）——改为不等全部子资源，只等 DOM 就绪；
    // 引擎就绪交给下一句 waitForFunction（15s→30s）。页面变慢时不再一上来就把整条画像判死。
    // v3.5.174：goto 与引擎就绪两档等待上限收进 test-timeouts.mjs 的 PAGE_TIMEOUT（数值不变）。
    // v3.5.176：这两步都还属于「页面没打开」——失败标 navFailure，交给外层 runOne 整画像重开。
    try {
      await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT.goto });
      await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: PAGE_TIMEOUT.engineReady });
    } catch (e) {
      e.navFailure = true;
      throw e;
    }
    const r = await runPersona(page, persona);
    // v3.5.151：整局结束时读一次玩法 chunk 的失败/重试计数。
    // 线上偶发 503 以前只能靠“卡住”倒推，现在每个画像都能直接报出来（有失败不判红，只记录）。
    r.chunk = await page.evaluate(() => {
      const lazy = window.__GAME_LAZY__ || {};
      const story = window.__STORY_LOAD__ || {};
      const scripts = window.__SCRIPT_LOAD__ || {};
      const boot = window.__BOOT_LOAD__ || {};
      return {
        failures: (lazy.failures || []).map((f) => `${f.module}:${f.reason.slice(0, 24)}`),
        retries: lazy.retried?.total || 0,
        // v3.5.156：剧本包与标题壳脚本的看护也要能报出来——三轮容错改动后，
        // 线上是否真触发过超时不该再靠“感觉没卡”判断。
        storyAttempts: story.attempts || 0,
        storyFailures: story.failures || 0,
        storyTimeouts: story.timeouts || 0,
        scriptTimeouts: scripts.timeouts || 0,
        // v3.5.159：标题包是加载链第一包，v3.5.157 补了重试与看护却没进日志；
        // 这组数正常局面恒为 1/0/0，一旦大于 1 就说明这一次开局标题页真的失败/超时过。
        bootAttempts: boot.attempts || 0,
        bootFailures: boot.failures || 0,
        bootTimeouts: boot.timeouts || 0,
      };
    }).catch(() => ({ failures: [], retries: 0, storyAttempts: 0, storyFailures: 0, storyTimeouts: 0, scriptTimeouts: 0, bootAttempts: 0, bootFailures: 0, bootTimeouts: 0 }));
    // v3.5.161：卡住时必须能区分「包没回来 / 回来了但浮层没开 / 根本不是玩法节点」。
    // 上一轮只有「浮层为空」这一条信息，只能猜；这次把注册表、加载中、对话框与层列表一起打出来。
    if (r.stuckAt) {
      r.stuckState = await page.evaluate(() => {
        const lazy = window.__GAME_LAZY__ || {};
        const dialog = document.getElementById("dialog-box");
        const game = document.getElementById("game");
        const nodeId = window.__game?.state?.currentNode || "";
        return {
          pending: (lazy.pending?.() || []),
          loaded: lazy.loaded ? [...lazy.loaded] : [],
          failures: (lazy.failures || []).length,
          hasGameKit: !!window.GameKit,
          types: (window.GameKit?.types?.() || []).length,
          lazyLoader: !!window.__GAME_LAZY__,
          nodeId,
          nodeKeys: Object.keys(window.SCRIPT?.[nodeId] || {}).slice(0, 14),
          dialogClass: dialog ? dialog.className : "(缺失)",
          typedText: (document.getElementById("dialog-text")?.textContent || "").slice(0, 20),
          layers: game ? [...game.querySelectorAll(".game-layer")].map((e) => e.id) : [],
          gameChildren: game ? [...game.children].map((e) => e.id || e.className).slice(0, 10) : [],
        };
      }).catch(() => null);
    }
    r.errors = errors.slice(0, 5);
    allErrors.push(...errors.map((e) => `[${persona}] ${e}`));
    report(r);
    return r;
  };

  let results = [];
  /* v3.5.164：一条画像失败不能把后面的批次一起吞掉，也不能把 browser 留在那儿。
     —— 3.5.163 线上全量：careful 在 page.goto 上偶发超时 → Promise.all 立刻 reject →
        测试抛错跳过 browser.close() → node 进程吊到外层 20 分钟 timeout 才被杀，
        后面的 sunan / sunan_web / xiazhi_rev 根本没跑。
     —— 现在每批 allSettled：失败的记进 batchFailures，其余批次照跑；browser.close() 进 finally。 */
  const batchFailures = [];
  const collectSettled = (settled, personas) => {
    settled.forEach((item, i) => {
      if (item.status === "fulfilled") results.push(item.value);
      else batchFailures.push({ persona: personas[i], error: item.reason });
    });
  };
  try {
    if (process.env.SEQ) {
      for (const p of ONLY) {
        const [item] = await Promise.allSettled([runOne(p)]);
        collectSettled([item], [p]);
      }
    } else {
      /* v3.5.130：fast 单独一批。五条并行在空闲机器上够用，但机器有负载时
         80ms 快通定时器仍会被抢——实测 5 条同跑时 fast 兜底 85 次、fastAuto 0、断言红。
         其余按「轻/重/收尾」分三批，批次内并行、批次间串行，总墙钟约 9 分钟。 */
      const BATCHES = [
        ["fast"],
        ["lazy", "loop", "xiazhi", "reverse"],
        ["shiyu_bad"],
        ["careful", "explore"],
        ["sunan", "sunan_web", "xiazhi_rev"],
      ];
      const plan = ONLY.length <= 2
        ? [ONLY]
        : BATCHES.map((b) => b.filter((p) => ONLY.includes(p))).filter((b) => b.length);
      const planned = new Set(plan.flat());
      const leftovers = ONLY.filter((p) => !planned.has(p));
      if (leftovers.length) {
        if (plan.length) plan[plan.length - 1].push(...leftovers);
        else plan.push(leftovers);
      }
      for (const batch of plan) {
        collectSettled(await Promise.allSettled(batch.map(runOne)), batch);
      }
    }
  } finally {
    // 无论成功、失败还是被中断，浏览器都必须关：否则那条 IPC 连接会让 node 进程一直挂着
    await browser.close();
  }

  for (const f of batchFailures) {
    console.error(`[play] ${f.persona} 画像没跑完：${String(f.error?.message || f.error).split("\n")[0]}`);
  }
  // v3.5.176：汇总本局有哪些画像因入口类失败被重开过、各重开了几次（人工复跑的依据不再靠翻日志）。
  if (personaRetries.size) {
    console.log(`[play] 逐画像重试：${[...personaRetries].map(([p, rec]) => `${p} 重开 ${rec.attempts - 1} 次`).join("，")}`);
  }

  // v3.4.48：控制台错误非空时打印全文（此前只印数量，排障需要原文）
  if (allErrors.length) console.log("CONSOLE_ERRORS", JSON.stringify(allErrors, null, 1));

  for (const r of results) {
    assert.ok(!r.timeout, `${r.persona} 画像超过 ${MAX_STEPS} 步未到结局（疑似死循环）`);
    assert.ok(!r.stuckAt, `${r.persona} 画像卡在节点 ${r.stuckAt}（连续 11 步无进展）`);
    assert.ok(r.endingId, `${r.persona} 画像未走到任何结局`);
    assert.deepEqual(r.errors, [], `${r.persona} 画像控制台报错：${r.errors.join(" | ")}`);
    assert.deepEqual(r.endingLayers, [], `${r.persona} 画像结局时仍残留浮层：${(r.endingLayers || []).join(" / ")}`);
  }
  assert.equal(batchFailures.length, 0,
    `有 ${batchFailures.length} 条画像没跑完：${batchFailures.map((f) => `${f.persona}（${String(f.error?.message || f.error).split("\n")[0]}）`).join("；")}`);
  assert.deepEqual(allErrors, [], `控制台错误 ${allErrors.length} 条：\n  ${allErrors.slice(0, 10).join("\n  ")}`);

  /* 画像特有断言：防止「测试跑了但覆盖是假的」——
     快通画像必须全程保持快进且真的吃到已读快通；二周目画像必须走进学姐线入口（v3.4.25 门槛改动的 e2e 覆盖） */
  const by = Object.fromEntries(results.map((r) => [r.persona, r]));
  if (by.fast) {
    assert.ok(by.fast.skipOn, "快通画像结局时 skipMode 被关掉——「已读快通」覆盖不成立（setup 顺序是否又被改回去了？）");
    assert.ok(by.fast.fastAuto > 0, `快通画像一次自动收尾都没有（fastAuto=${by.fast.fastAuto}）——已读快通（v3.4.13）失效？`);
  }
  if (by.loop) {
    assert.ok(by.loop.seniorLine, "二周目画像没走进学姐线入口——门槛改动（playCount>=1 || loopCount>=2）没有 e2e 覆盖");
  }
  if (by.xiazhi) {
    assert.ok(by.xiazhi.xiazhiLine, "夏织画像没走进夏织线——路线覆盖是假的");
    assert.ok(by.xiazhi.xiazhiTreat, "夏织画像没走到 treat 支——v3.5.121 修过的条件门 else 分支没有真实覆盖");
  }
  if (by.reverse) {
    assert.ok(by.reverse.shiyuLine, "逆选画像没走进诗雨线——路线覆盖是假的");
    assert.ok(by.reverse.syWait && by.reverse.syStudy && by.reverse.syHer,
      `逆选画像没把诗雨三个 else 支走全（wait=${!!by.reverse.syWait} study=${!!by.reverse.syStudy} her=${!!by.reverse.syHer}）`);
    assert.equal(by.reverse.endingId, "shiyu_good",
      "逆选画像应在「不翻稿纸 + 先填表 + 自己签名」后落到诗雨 GOOD（sy4_gate 的 else 支）");
  }
  if (by.shiyu_bad) {
    assert.ok(by.shiyu_bad.shiyuLine && by.shiyu_bad.syBad,
      `诗雨 BAD 画像没走全（line=${!!by.shiyu_bad.shiyuLine} badChoice=${!!by.shiyu_bad.syBad}）`);
    assert.ok(by.shiyu_bad.visited.has("sy_10_bad") && by.shiyu_bad.visited.has("sy_11_bad"),
      "诗雨 BAD 画像必须经过 sy_10_bad 与 sy_11_bad（结局链不能只靠 next 直达）");
    assert.equal(by.shiyu_bad.endingId, "shiyu_bad",
      "最终选「也许她真的该消失一次」应落到诗雨 BAD（sy_10_bad → sy_11_bad → shiyu_bad）");
  }
  if (by.sunan) {
    assert.ok(by.sunan.sunanLine, "苏念逆选画像没走进苏念线——路线覆盖是假的");
    assert.ok(by.sunan.snLeave && by.sunan.snWeb && by.sunan.snHold,
      `苏念逆选画像没把 leave/web/hold 三条 else 支走全（leave=${!!by.sunan.snLeave} web=${!!by.sunan.snWeb} hold=${!!by.sunan.snHold}）`);
    assert.equal(by.sunan.endingId, "sunian_bad",
      "按住画布（sn_loose=hold）后应落到苏念 BAD（sn4_gate_a 的 then 支 → sn4_hold_end）");
  }
  if (by.sunan_web) {
    assert.ok(by.sunan_web.sunanLine, "苏念挂墙画像没走进苏念线——路线覆盖是假的");
    assert.ok(by.sunan_web.snLeave && by.sunan_web.snWeb && by.sunan_web.snLoose,
      `苏念挂墙画像没走全 leave/web/loose（leave=${!!by.sunan_web.snLeave} web=${!!by.sunan_web.snWeb} loose=${!!by.sunan_web.snLoose}）`);
    assert.ok(by.sunan_web.visited.has("sn4_wall"),
      "松手 + 没交材料应经 sn4_gate_b 的 web 支落到 sn4_wall（挂墙 NORMAL）");
    assert.equal(by.sunan_web.endingId, "sunian_normal",
      "松手 + 没交材料应落到苏念 NORMAL（sn4_gate_b → sn4_wall → sn_10_normal）");
  }
  if (by.xiazhi_rev) {
    assert.ok(by.xiazhi_rev.xiazhiLine, "夏织逆选画像没走进夏织线——路线覆盖是假的");
    assert.ok(by.xiazhi_rev.xzTrain && by.xiazhi_rev.xzHer && by.xiazhi_rev.xzBench,
      `夏织逆选画像没把 train/her/bench 三条 else 支走全（train=${!!by.xiazhi_rev.xzTrain} her=${!!by.xiazhi_rev.xzHer} bench=${!!by.xiazhi_rev.xzBench}）`);
    assert.ok(by.xiazhi_rev.visited.has("xz_minigame") && by.xiazhi_rev.visited.has("xz2_1_train"),
      "「练完这组」应走 xz_mg_gate/xz2_open 的 train 支（xz_minigame → xz2_1_train）");
    assert.ok(by.xiazhi_rev.visited.has("xz3_3_her"), "「自己签」应走 xz3_if 的 her 支（xz3_3_her）");
    assert.ok(by.xiazhi_rev.visited.has("xz4_2_bench"), "「报替补」应走 xz4_if 的 bench 支（xz4_2_bench）");
    assert.ok(by.xiazhi_rev.visited.has("xz_11_good_train"), "train + GOOD 应走 xz11_care 的 train 支（xz_11_good_train）");
    assert.equal(by.xiazhi_rev.endingId, "xiazhi_good", "逆选后最终取 GOOD，应落到夏织 GOOD");
  }
  console.log(`[play] 全部到达结局：${results.map((r) => `${r.persona}=${r.endingId}`).join("，")}` +
    (by.fast ? ` | 快通自动收尾 ${by.fast.fastAuto} 次` : "") +
    (by.loop ? ` | 学姐线入口 ${by.loop.seniorLine ? "已进入" : "未进入"}` : ""));
});
