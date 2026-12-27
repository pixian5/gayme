/* 存储层三件套：设置持久化 / 存档槽位边界 / 多标签并发
   ==================================================================
   为什么放一起：这三件事都只跟 localStorage 有关，都不是「画面问题」，
   也都不在对比度 / 触控 / 整局试玩这三把尺子能照到的地方。
   跑一次约 15 秒。

   覆盖：
     A. 设置持久化 —— 改 4 项 → 刷新 → 仍是新值；越界夹紧（80/5/4000）；
        非法值（"abc" / null）不破坏设置
     B. 存档槽位 —— 9 槽全存；槽位 9 / -1 / 1.5 / "3" / null / NaN 全部被拒且不动数据；
        重命名超 20 字截断；空名清空；刷新后 9 槽仍在
     C. 多标签 —— 同一浏览器上下文开两个标签各点「开始新游戏」各走 15 步，
        两边都正常推进、0 pageerror（storage 事件会互相刷缓存，不能炸）

   用法：node tools/qa-storage.mjs        退出码 0 = 三组全过
   ------------------------------------------------------------------ */
import { chromium } from "playwright-core";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const URL_BASE = (process.argv.find((a) => a.startsWith("--url="))?.slice(6) || "http://127.0.0.1:41799").replace(/\/$/, "");
const URL = `${URL_BASE}/index.html`;
const launch = () => chromium.launch(chromiumLaunchOptions({ headless: true }));
const results = [];
const rec = (ok, label, extra = "") => { results.push({ ok, label }); console.log(`${ok ? "✓" : "✗"} ${label}${extra ? "｜" + extra : ""}`); };

async function freshPage(browser, ctxOpts = { viewport: { width: 390, height: 844 } }) {
  const ctx = await browser.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message.slice(0, 90)));
  p.on("dialog", (d) => d.accept());
  await p.goto(URL, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  return { ctx, p, errs };
}
const openNewGame = async (p) => {
  await p.click('#title-screen [data-action="new"]', { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(600);
  await p.click("#tutorial-layer .tutorial-ok", { timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(300);
};

/* ---------- A. 设置持久化 ---------- */
{
  const b = await launch();
  const { ctx, p, errs } = await freshPage(b);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  const read = () => p.evaluate(() => {
    const s = window.Saves.settings || {};
    return { textSpeed: s.textSpeed, autoDelay: s.autoDelay, particles: s.particles, reduceMotion: s.reduceMotion };
  });
  await p.evaluate(() => {
    window.Saves.updateSetting("textSpeed", 55);
    window.Saves.updateSetting("autoDelay", 3000);
    window.Saves.updateSetting("particles", false);
    window.Saves.updateSetting("reduceMotion", true);
  });
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  const after = await read();
  rec(after.textSpeed === 55 && after.autoDelay === 3000 && after.particles === false && after.reduceMotion === true,
    "A1 设置跨刷新持久化（4 项）", JSON.stringify(after));

  const clamp = await p.evaluate(() => {
    window.Saves.updateSetting("textSpeed", 999); const hi = window.Saves.settings.textSpeed;
    window.Saves.updateSetting("textSpeed", -5); const lo = window.Saves.settings.textSpeed;
    window.Saves.updateSetting("autoDelay", 99999); const ah = window.Saves.settings.autoDelay;
    return { hi, lo, ah };
  });
  rec(clamp.hi === 80 && clamp.lo === 5 && clamp.ah === 4000, "A2 越界值夹紧到 80 / 5 / 4000", JSON.stringify(clamp));

  const nasty = await p.evaluate(() => {
    window.Saves.updateSetting("textSpeed", "abc"); const a = window.Saves.settings.textSpeed;
    window.Saves.updateSetting("textSpeed", null); const c = window.Saves.settings.textSpeed;
    return { afterStr: a, afterNull: c };
  });
  rec(typeof nasty.afterStr === "number" && typeof nasty.afterNull === "number", "A3 非法值不破坏设置", JSON.stringify(nasty));
  rec(errs.length === 0, "A4 设置组 0 pageerror");
  await ctx.close(); await b.close();
}

/* ---------- B. 存档槽位 ---------- */
{
  const b = await launch();
  const { ctx, p, errs } = await freshPage(b);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  await openNewGame(p);

  const filled = await p.evaluate(() => {
    for (let i = 0; i < 9; i++) window.__game.saveToSlot(i);
    return window.Saves.data.slots.filter(Boolean).length;
  });
  rec(filled === 9, "B1 9 个槽位全部可存", `实际 ${filled}`);

  const bad = await p.evaluate(() => {
    const before = JSON.stringify(window.Saves.data.slots);
    const r = {};
    for (const v of [9, -1, 1.5, "3", null, undefined, NaN]) {
      try { r[String(v)] = window.__game.saveToSlot(v); } catch (e) { r[String(v)] = "throw"; }
    }
    return { r, same: JSON.stringify(window.Saves.data.slots) === before };
  });
  /* 拒绝的返回值可能是 false，也可能什么都不返回（undefined）——只要不是 true 就算拒 */
  rec(bad.same && !Object.values(bad.r).some((x) => x === true), "B2 越界/非整数槽位被拒且不动数据");

  const rn = await p.evaluate(() => {
    window.Saves.renameSave(1, "很长的存档名字".repeat(6));
    return (window.Saves.data.slots[1]?.name || "").length;
  });
  rec(rn > 0 && rn <= 20, "B3 重命名超长截断到 20 字", `${rn} 字`);

  const empty = await p.evaluate(() => { window.Saves.renameSave(1, "   "); return window.Saves.data.slots[1]?.name || ""; });
  rec(empty.trim() === "", "B4 空名清空命名");

  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  const after = await p.evaluate(() => ({ n: window.Saves.data.slots.filter(Boolean).length }));
  rec(after.n === 9, "B5 刷新后 9 槽仍在", `${after.n}`);
  rec(errs.length === 0, "B6 槽位组 0 pageerror");
  await ctx.close(); await b.close();
}

/* ---------- C. 多标签并发 ---------- */
{
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const errs = [];
  const boot = async () => {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message.slice(0, 90)));
    p.on("dialog", (d) => d.accept());
    await p.goto(URL, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
    return p;
  };
  const p1 = await boot();
  await p1.evaluate(() => window.Saves.clearAll());
  await p1.reload({ waitUntil: "domcontentloaded" });
  await p1.waitForFunction(() => !!window.__game, null, { timeout: 15000 });
  await openNewGame(p1);
  const p2 = await boot();
  await openNewGame(p2);

  const walk = async (p) => {
    for (let i = 0; i < 15; i++) {
      const st = await p.evaluate(() => ({
        choice: document.querySelectorAll("#choices:not(.hidden) .choice-btn").length > 0,
        boxHidden: document.querySelector("#dialog-box")?.classList.contains("hidden"),
        tut: !!document.querySelector("#tutorial-layer"),
      }));
      if (st.tut) { await p.click("#tutorial-layer .tutorial-ok", { timeout: 2000 }).catch(() => {}); continue; }
      if (st.choice) await p.click("#choices .choice-btn", { timeout: 1500 }).catch(() => {});
      else if (!st.boxHidden) await p.click("#dialog-box", { timeout: 1500 }).catch(() => {});
      await p.waitForTimeout(110);
    }
  };
  await walk(p1); await walk(p2);
  const s1 = await p1.evaluate(() => ({ node: window.__game.state.currentNode, seq: window.__game.state.nodeEnterSeq, inGame: window.__game.state.inGame }));
  const s2 = await p2.evaluate(() => ({ node: window.__game.state.currentNode, seq: window.__game.state.nodeEnterSeq, inGame: window.__game.state.inGame }));
  rec(s1.inGame && s2.inGame && s1.seq > 1 && s2.seq > 1, "C1 两标签并行各自推进正常", `tab1 ${s1.node}/${s1.seq} · tab2 ${s2.node}/${s2.seq}`);
  rec(errs.length === 0, "C2 多标签组 0 pageerror", errs.length ? errs[0] : "");
  await ctx.close(); await b.close();
}

const bad = results.filter((r) => !r.ok);
console.log(`\n存储层三件套：${results.length - bad.length}/${results.length} 通过${bad.length ? "；失败：" + bad.map((x) => x.label).join("、") : ""}`);
process.exit(bad.length ? 1 : 0);
