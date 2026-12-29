// 界面截图巡检：把标题屏、各面板、游戏内各浮层逐个截图，供人工肉眼比对找可见缺陷。
// 用法：node tools/shots.mjs [--w=390] [--h=844] [--tag=run1]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split("=").slice(1).join("=") : d;
};
const W = Number(arg("w", 390));
const H = Number(arg("h", 844));
const TAG = arg("tag", "run1");
const SCENE = arg("scene", "ui");   // ui | ending | afterword | gamekit | all
const SCALE = Number(arg("scale", "1"));   // 界面字号档（1 / 1.15 / 1.3 / 1.5），v3.5.421 起支持
const URL = arg("url", "http://127.0.0.1:41799/index.html");
const OUT = `qa-results/shots/${TAG}`;
mkdirSync(OUT, { recursive: true });

const issues = [];
let shotIdx = 0;
const shot = async (page, name, note) => {
  await page.waitForTimeout(260);
  const p = `${OUT}/${String(shotIdx++).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: p });
  // 顺手记一下当前可见层与滚动量，方便回看图时定位
  const meta = await page.evaluate(() => {
    const vis = [...document.querySelectorAll("body *")].filter((el) => {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 40 && r.height > 40 && r.top < innerHeight && r.bottom > 0;
    });
    const scrollers = vis
      .filter((el) => el.scrollHeight > el.clientHeight + 4)
      .slice(0, 6)
      .map((el) => `${el.id || el.className || el.tagName}: ${el.clientHeight}/${el.scrollHeight}`);
    return { scrollers, docOverflowX: document.documentElement.scrollWidth - innerWidth };
  });
  console.log(`  ${name} -> ${p}  横溢出=${meta.docOverflowX}px 可滚=[${meta.scrollers.join(" | ")}]`);
  if (meta.docOverflowX > 1) issues.push(`${name}: 横向溢出 ${meta.docOverflowX}px`);
  return p;
};

/* v3.5.421：本机 Playwright 的默认 headless shell 不在预装路径（安装的 chromium 版本与包内置期望不一致），
   截图巡检一跑就 "Executable doesn't exist"。统一走 tests/browser/browser-paths.mjs 的解析结果，
   与所有 e2e 用同一个浏览器；GAYME_CHROMIUM 仍可覆盖。 */
const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
page.on("console", (m) => {
  if (m.type() === "error") pageErrors.push("console: " + m.text().slice(0, 160));
});

await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });
await page.evaluate(() => localStorage.clear());
if (SCALE !== 1) {
  /* v3.5.421：截图巡检此前只跑 100% 字号，130% 这一档（玩家真实最常用）的裁切问题从来没进过截图。
     注入字号档后 reload，让后续所有截图都按该档渲染。 */
  await page.evaluate((s) => localStorage.setItem("sakura_letters_settings_v2", JSON.stringify({ fontScale: s })), SCALE);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game?.isStoryReady?.());
}
await page.reload({ waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });

console.log(`[标题屏]`);
await page.waitForTimeout(700);
await shot(page, "title");

const TITLE_ACTIONS = [
  ["cg", "cg图鉴"], ["gallery", "结局图鉴"], ["keywords", "关键词"],
  ["flowchart", "流程图"], ["stats", "数据统计"], ["trueend", "真结局"],
  ["afterword", "后日谈"], ["about", "关于"], ["load", "读档"], ["continue", "继续"],
];
for (const [action, label] of TITLE_ACTIONS) {
  const ok = await page.evaluate((a) => {
    const el = document.querySelector(`[data-action="${a}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, action);
  if (!ok) { issues.push(`标题屏缺少 [data-action=${action}]`); continue; }
  await page.waitForTimeout(420);
  await shot(page, `title-${action}-${label}`);
  // 关浮层：优先 [data-close]，其次 Esc，其次返回标题
  await page.evaluate(() => {
    const c = document.querySelector("#overlay:not(.hidden) [data-close]");
    if (c) c.click();
  });
  await page.waitForTimeout(200);
  // v3.5.385：Esc 现在会弹「返回标题？未保存的进度会丢失」确认框，脚本一律不用 Esc 关面板
  // 若仍在浮层/别的屏，回标题兜底
  const stuck = await page.evaluate(() => !!document.querySelector("#overlay:not(.hidden)"));
  if (stuck) {
    await page.evaluate(() => {
      const c = document.querySelector("#overlay [data-close]");
      c && c.click();
    });
    await page.waitForTimeout(200);
  }
}

console.log(`[游戏内]`);
await page.evaluate(() => document.querySelector('[data-action="new"]')?.click());
await page.waitForTimeout(900);
// 新手引导
await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await page.waitForTimeout(300);
// 往前点几步，到有内容的位置
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => document.querySelector("#dialog-box:not(.hidden)")?.click());
  await page.waitForTimeout(420);
}
await shot(page, "game-dialog");

const MENUS = [
  ["inbox", "消息"], ["moments", "朋友圈"], ["history", "历史"], ["save", "存档"],
  ["load", "读档"], ["config", "设置"], ["keywords", "关键词"], ["cg", "cg"],
  ["flowchart", "流程图"], ["stats", "统计"],
];
for (const [menu, label] of MENUS) {
  const ok = await page.evaluate((m) => {
    const el = document.querySelector(`[data-menu="${m}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, menu);
  if (!ok) { issues.push(`游戏内缺少 [data-menu=${menu}]`); continue; }
  await page.waitForTimeout(520);
  await shot(page, `game-${menu}-${label}`);
  await page.evaluate(() => {
    const c = document.querySelector("#overlay:not(.hidden) [data-close]");
    if (c) c.click();
    const l = document.querySelector(".panel-close, .layer-close, [data-layer-close]");
    if (l) l.click();
  });
  await page.waitForTimeout(260);
}

/* v3.5.386：结局屏此前不在截图巡检里 —— 22 张全是标题/面板/对话，13 个结局屏一张没看过。
   这块恰恰是玩家最在意的「通关那一屏」。按剧本里带 ending 键的节点逐个真实进入再截。
   注意：结局屏出现后 state.inGame 变 false，必须先 newGame() 再 gotoNode，否则不重渲染。 */
if (SCENE === "ending" || SCENE === "all") {
  console.log(`[结局屏]`);
  await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
  await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
  await page.waitForTimeout(300);

  const endings = await page.evaluate(() =>
    Object.keys(window.SCRIPT || {})
      .filter((k) => window.SCRIPT[k] && window.SCRIPT[k].ending)
      .map((k) => ({
        node: k,
        id: window.SCRIPT[k].ending.id,
        type: window.SCRIPT[k].ending.type || "",
        title: window.SCRIPT[k].ending.title || "",
      })),
  );
  console.log(`  剧本里带 ending 的节点 ${endings.length} 个`);

  for (const e of endings) {
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(420);
    const entered = await page.evaluate((n) => {
      try { window.__game.gotoNode(n); return true; } catch { return false; }
    }, e.node);
    if (!entered) { issues.push(`结局 ${e.id} 进不去`); continue; }
    // 先点一下正文让打字机瞬间播完（VN 惯例），再等结局屏
    await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
    const shown = await page
      .waitForFunction(() => {
        const el = document.getElementById("ending-screen");
        return !!(el && !el.classList.contains("hidden"));
      }, null, { timeout: 12000 })
      .then(() => true)
      .catch(() => false);
    if (!shown) { issues.push(`结局 ${e.id} 屏未显示`); continue; }
    await page.waitForTimeout(420);
    const safe = `${e.id}-${(e.title || "").replace(/\s+/g, "")}`;
    await shot(page, `ending-${safe}`, e.type);
    // 结局屏自己要能滚（320×480 下正文可能超出视口）
    const meta = await page.evaluate(() => {
      const ec = document.querySelector(".ending-content");
      const screen = document.getElementById("ending-screen");
      if (!ec || !screen) return null;
      const r = ec.getBoundingClientRect();
      const buttons = [...ec.querySelectorAll("button")].map((b) => {
        const br = b.getBoundingClientRect();
        return { text: b.textContent.trim().slice(0, 8), bottom: Math.round(br.bottom), top: Math.round(br.top), h: Math.round(br.height) };
      });
      return {
        contentH: Math.round(r.height),
        vh: innerHeight,
        screenScroll: `${screen.clientHeight}/${screen.scrollHeight}`,
        buttons,
      };
    });
    if (meta) {
      const clipped = meta.buttons.filter((b) => b.bottom > meta.vh + 1 || b.h < 32);
      if (clipped.length) {
        issues.push(`结局 ${e.id} 按钮被挤出视口或过小：${clipped.map((b) => `${b.text}(${b.h}px,bottom=${b.bottom})`).join(", ")}`);
      }
      console.log(`    ${e.id} 内容高 ${meta.contentH} / 视口 ${meta.vh}｜ended 屏滚 ${meta.screenScroll}｜按钮 ${meta.buttons.map((b) => b.text + ":" + b.h).join(" ")}`);
    }
  }
}

/* v3.5.387：后日谈 37 个节点 + 5 类自绘玩法层（明信片盖章 / 时间线 / 纸条墙 / 校刊校对 / 分流）
   一直没进过截图巡检。这几层是脚本里手写的特殊结构，排版最容易翻车，而且玩家只在真结局后才看得到。 */
if (SCENE === "afterword" || SCENE === "all") {
  console.log(`[后日谈]`);
  const nodes = await page.evaluate(() =>
    Object.keys(window.SCRIPT || {})
      .filter((k) => k.startsWith("afterword") && !(window.SCRIPT[k] && window.SCRIPT[k].ending)),
  );
  console.log(`  后日谈节点 ${nodes.length} 个（ending 节点归结局屏那批）`);

  for (const node of nodes) {
    // 结局屏会让 state.inGame 变 false，每个节点都重新开局最稳
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(360);
    await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
    await page.waitForTimeout(160);
    const entered = await page.evaluate((n) => {
      try { window.__game.gotoNode(n); return true; } catch { return false; }
    }, node);
    if (!entered) { issues.push(`后日谈 ${node} 进不去`); continue; }
    // 打字机播完后才会挂玩法层，多点几下推它到底
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
      await page.waitForTimeout(180);
    }
    await page.waitForTimeout(520);
    const kind = await page.evaluate((n) => {
      const s = window.SCRIPT[n] || {};
      const marks = ["postcard", "timeline", "triage", "wall", "proofread", "letter", "choice", "personality"];
      return marks.filter((m) => s[m]).join("+") || "plain";
    }, node);
    await shot(page, `aw-${node.replace(/^afterword_/, "")}`, kind);

    /* v3.5.387：判「元素在视口外」之前必须先把层内所有可滚祖先滚到底。
       来历：纸条墙 320×480 下滚动容器是内层 .wall-columns（160/930），卡片本身 overflow:hidden、
       scrollHeight 恒等于 clientHeight；第一版判据没滚它，把 4 张纸条与 3 个处理位置全报成
       「整块在视口下方」——实际滚到底全都能点，是假阳性。
       口径与 v3.5.284 给 qa-overlap 定的一致：吸底栏盖住「滚动中的」内容属设计，
       真缺陷只有一种 —— 滚到底也看不到。 */
    await page.evaluate(() => {
      let el = document.querySelector(".wall-note, .proofread-quote, .timeline-event, .postcard-stamp, .triage-card");
      while (el && el !== document.body) {
        if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight;
        el = el.parentElement;
      }
    });
    await page.waitForTimeout(220);

    // 玩法层内的可点元素不能越出视口（这是自绘层最常见的翻车点）
    const bad = await page.evaluate(() => {
      const layer = [...document.querySelectorAll(".postcard-layer, .timeline-layer, .wall-layer, .proofread-layer")]
        .find((e) => e.offsetParent);
      const scope = layer || document;
      const els = [...scope.querySelectorAll("button, .postcard-stamp, .timeline-event, .wall-note, .proofread-quote")]
        .filter((e) => e.offsetParent);
      const out = [];
      for (const e of els) {
        const r = e.getBoundingClientRect();
        if (r.right > innerWidth + 1 || r.left < -1) out.push(`${e.textContent.trim().slice(0, 8)} 横向越界(${Math.round(r.left)}~${Math.round(r.right)}/${innerWidth})`);
        if (r.height > 0 && r.height < 32) out.push(`${e.textContent.trim().slice(0, 8)} 点击区过小(${Math.round(r.height)}px)`);
        if (r.top > innerHeight && r.height > 0) out.push(`${e.textContent.trim().slice(0, 8)} 整块在视口下方(${Math.round(r.top)})`);
      }
      return { count: els.length, out };
    });
    if (bad.out.length) issues.push(`后日谈 ${node}：${bad.out.join("；")}`);
    console.log(`    ${node} [${kind}] 可点元素 ${bad.count}`);
  }
}

/* v3.5.388：88 个 gamekit 玩法层（craft/direct/imagery/mechanism/nature/perception/senses 六个文件）
   跟后日谈一样，从来没进过截图巡检。这是最后一个覆盖盲区 —— 玩法层是玩家真正要动手的地方，
   排版翻车的代价比对话屏更高（按钮点不到 = 玩法做不完）。
   判据与后日谈分支一致：先把层内所有可滚祖先滚到底，再判越界。 */
if (SCENE === "gamekit" || SCENE === "all") {
  console.log(`[gamekit 玩法层]`);
  /* 玩法节点没有统一的 gamekit 字段 —— 剧本里写的是「节点的一个键就等于 kind 名」，
     例如 d4_tea 里是 `tea: { prompt, ... }`。所以这里按 js/games/*.js 里 register 过的
     88 个 kind 名去匹配节点键。名单由 register 调用自动收集，新增玩法记得同步。 */
  const KINDS = ["abacus", "astrolabe", "astronomy", "balance", "bottle", "breath", "candle", "celestial", "chess", "chime", "clepsydra", "collage", "collect", "compass", "constellation", "decode", "dial", "dice", "doodle", "dreamweave", "drum", "dye", "echoloc", "eclipse", "firefly", "flag", "focus", "foggy", "fold", "gear", "handwriting", "hourglass", "jigsaw", "kaleido", "kite", "lantern", "lens", "lightdraw", "lock", "metronome", "mimic", "mirror", "mosaic", "orbit", "origami", "palette", "pendulum", "perfume", "photo", "piano", "postcard", "proofread", "pulse", "puzzle", "rain", "reflection", "rhythm", "ripple", "rubbing", "sandpaint", "scent", "scentmem", "season", "shadow", "spectrum", "stamp", "starchart", "stele", "stethoscope", "sugar", "sundial", "tarot", "tea", "tealeaf", "telegraph", "temperature", "timecapsule", "timeline", "topo", "touch", "triage", "tuning", "vane", "wall", "weave", "wind", "windchime", "windmill"];
  const gkNodes = await page.evaluate((ks) => {
    const set = new Set(ks);
    const S = window.SCRIPT || {};
    const out = [];
    for (const node of Object.keys(S)) {
      const hit = Object.keys(S[node] || {}).find((k) => set.has(k));
      if (hit) out.push({ node, kind: hit });
    }
    return out;
  }, KINDS);
  const kinds = [...new Set(gkNodes.map((g) => g.kind))];
  console.log(`  带 gamekit 的节点 ${gkNodes.length} 个，覆盖 ${kinds.length} 个 kind`);

  for (const g of gkNodes) {
    await page.evaluate(() => { try { window.Saves.clearAll(); } catch {} });
    await page.evaluate(() => { try { window.__game.newGame(); } catch {} });
    await page.waitForTimeout(320);
    await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
    await page.waitForTimeout(140);
    const entered = await page.evaluate((n) => {
      try { window.__game.gotoNode(n); return true; } catch { return false; }
    }, g.node);
    if (!entered) { issues.push(`玩法 ${g.kind}（${g.node}）进不去`); continue; }
    // 打字机播完才挂层
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => { try { document.getElementById("dialog-box")?.click(); } catch {} });
      await page.waitForTimeout(160);
    }
    const mounted = await page
      .waitForSelector("#game > .game-layer, #game > .mg-overlay", { timeout: 6000 })
      .then(() => true)
      .catch(() => false);
    if (!mounted) { issues.push(`玩法 ${g.kind}（${g.node}）层未挂载`); continue; }
    await page.waitForTimeout(360);
    // 首次进入会弹玩法说明，点掉「知道了」再截图（截图要拍玩法本体）
    await page.evaluate(() => {
      const t = document.querySelector(".game-help-bar.gh-modal .gh-toggle");
      if (t) t.click();
    });
    await page.waitForTimeout(300);
    await shot(page, `gk-${g.kind}`);

    // 先把层内所有可滚祖先滚到底，再判越界
    await page.evaluate(() => {
      const layer = document.querySelector("#game > .game-layer, #game > .mg-overlay");
      if (!layer) return;
      layer.querySelectorAll("*").forEach((el) => {
        if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight;
      });
      if (layer.scrollHeight > layer.clientHeight + 2) layer.scrollTop = layer.scrollHeight;
    });
    await page.waitForTimeout(200);
    const gkBad = await page.evaluate(() => {
      const layer = document.querySelector("#game > .game-layer, #game > .mg-overlay");
      if (!layer) return { count: 0, out: [] };
      const els = [...layer.querySelectorAll("button, [role='button'], [class*='-card'], [class*='-tile']")]
        .filter((e) => e.offsetParent);
      const out = [];
      for (const e of els) {
        const r = e.getBoundingClientRect();
        const label = (e.textContent || e.className || "?").trim().slice(0, 8);
        if (r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)) out.push(`${label} 横向越界`);
        /* v3.5.388：点击区判据只对真正的按钮生效。首版把卡片里的标题行也算了进去，
           scentmem 的「旧书的味道」（20px 的 strong）被报成点击区过小 —— 它不是控件。 */
        const clickable = e.tagName === "BUTTON" || e.getAttribute("role") === "button";
        if (clickable && r.height > 0 && r.height < 32) out.push(`${label} 点击区过小(${Math.round(r.height)}px)`);
        /* v3.5.388：这里已经是「滚到底」的状态，所以只可能漏掉底部的内容；
           顶部元素被滚出视口上方是正常现象。首版同时判 top，把每条长列表的第一项都报了假阳性
           （wall 的第一张纸条、proofread 的第一句稿件）。 */
        if (r.height > 0 && r.top > innerHeight + 1) out.push(`${label} 滚到底仍在视口外`);
      }
      return { count: els.length, out: [...new Set(out)] };
    });
    if (gkBad.out.length) issues.push(`玩法 ${g.kind}：${gkBad.out.slice(0, 4).join("；")}`);
    console.log(`    ${g.kind}（${g.node}）可点元素 ${gkBad.count}`);
  }
}

await browser.close();

console.log(`\n横溢出/缺失项：${issues.length}`);
issues.forEach((s) => console.log("  ✗ " + s));
console.log(`pageerror/console.error：${pageErrors.length}`);
pageErrors.slice(0, 6).forEach((s) => console.log("  ! " + s));
console.log(`截图目录：${OUT}`);
process.exit(issues.length || pageErrors.length ? 1 : 0);
