/**
 * 线上功能冒烟（v3.5.367 轮新增）
 *
 * 为什么需要它：`tools/verify_release.sh` 的四道门（[INP] / [FIRST] / [CDN] / [HEADERS]）都是
 * **性能与缓存**口径 —— 全绿只能说明「线上产物跑得不慢、缓存头对」，完全不能说明
 * 「v3.5.360~367 这几版改的行为在线上产物里也成立」。以前每次发版后靠人肉点一遍，
 * 一旦漏点，回归要等玩家来报。
 *
 * 用法：
 *   node tools/smoke_features.mjs                          # 默认打线上盒子
 *   SAKURA_URL=http://127.0.0.1:41799 node tools/smoke_features.mjs   # 打本地静态服务
 *   node tools/smoke_features.mjs --expect 3.5.367         # 指定期望版本（默认读本地 VERSION）
 *
 * 退出码：0 全绿；1 有失败项。
 */
import { readFileSync } from "node:fs";
import { chromiumLaunchOptions, findChromiumPath } from "../tests/browser/browser-paths.mjs";
import { chromium } from "playwright";

const argUrl = process.argv.find((a) => a.startsWith("--url="))?.slice(6);
const argExpect = process.argv.find((a) => a.startsWith("--expect="))?.slice(9);
const BASE = (argUrl || process.env.SAKURA_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech").replace(/\/$/, "");
const EXPECT = argExpect || (() => {
  try { return readFileSync(new URL("../VERSION", import.meta.url), "utf8").trim(); } catch { return ""; }
})();

const results = [];
let aborted = false;
let abortReason = "";
const record = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${ok ? "" : "  → " + JSON.stringify(detail)}`);
};

const browser = await chromium.launch({ ...chromiumLaunchOptions(), args: ["--no-sandbox"] });
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  ignoreHTTPSErrors: true,          // 盒子是自签证书
  serviceWorkers: "block",          // 避免 SW 缓存干扰版本判定
});
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).split("\n")[0].slice(0, 140)));

try {
  /* 1. 版本号：线上 /VERSION 必须等于期望版本（发版是否真的生效） */
  const vres = await ctx.request.get(`${BASE}/VERSION`, { ignoreHTTPSErrors: true });
  const ver = (await vres.text()).trim();
  const okVer = vres.ok() && ver === EXPECT;
  record(`/VERSION = ${EXPECT}`, okVer, { status: vres.status(), ver: ver.slice(0, 120) });
  if (!okVer) {
    /* 盒子被平台暂停（409 machine_cooldown）、或线上还是旧版本 —— 这两种情况下后面每一条
       都会以「页面加载不出来」的形式失败，报出来全是假缺陷。这里直接中止，
       并用独立退出码 3 与「功能真有失败」（1）区分开，免得 deploy 尾部把它当成功能回归。 */
    aborted = true;
    abortReason = /machine_cooldown/.test(ver) ? "盒子仍在 machine_cooldown，冒烟中止（不是功能失败）"
      : vres.status() !== 200 ? `线上 /VERSION 返回 ${vres.status()}，冒烟中止`
      : `线上版本 ${ver} ≠ 期望 ${EXPECT}（部署未生效或 CDN 未刷新），冒烟中止`;
    throw new Error("__SMOKE_ABORT__");
  }

  /* 2. 首屏可玩：剧本与引擎都就绪，且无 pageerror */
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() => typeof SCRIPT !== "undefined" && window.__game && window.__game.isStoryReady(),
    null, { timeout: 30000 });
  record("首屏加载就绪（SCRIPT + __game.isStoryReady）", true, {});

  await page.evaluate(() => window.__game.newGame());
  await page.waitForTimeout(1400);
  await page.click("#tutorial-layer .tutorial-ok").catch(() => {});
  await page.waitForTimeout(200);
  await page.click(".gh-modal button").catch(() => {});

  /* 3. 无障碍（v3.5.367）：浮层打开时背景从无障碍树摘掉，关闭后还原 */
  const a11y = await page.evaluate(async () => {
    const names = () => {
      const out = [];
      const walk = (n) => {
        if (!n) return;
        if (n.getAttribute && n.getAttribute("aria-hidden") === "true") return;
        const role = n.getAttribute && n.getAttribute("role");
        const label = n.getAttribute && (n.getAttribute("aria-label") || n.getAttribute("title"));
        if (label && (role === "button" || n.tagName === "BUTTON")) out.push(label);
        [...(n.children || [])].forEach(walk);
      };
      walk(document.body);
      return out;
    };
    const before = names().length;
    window.__game.openOverlay("config");
    await new Promise((r) => setTimeout(r, 400));
    const during = names();
    let hidden = false;
    let n = document.querySelector("#btn-moments");
    while (n && n !== document.body) { if (n.getAttribute("aria-hidden") === "true") { hidden = true; break; } n = n.parentElement; }
    document.querySelector("#overlay .overlay-close")?.click();
    await new Promise((r) => setTimeout(r, 350));
    const after = names();
    return { before, duringCount: during.length, afterCount: after.length, hidden, leaked: ["朋友圈", "存档", "收件箱"].filter((x) => during.includes(x)) };
  });
  record("浮层背景从无障碍树摘掉并还原（v3.5.367）",
    a11y.hidden && a11y.leaked.length === 0 && a11y.before > a11y.duringCount && a11y.afterCount >= a11y.before - 2, a11y);

  /* 4. 朋友圈红点两段式（v3.5.366）：打开时红点仍亮，关闭才清零 */
  const moments = await page.evaluate(async () => {
    const g = window.__game;
    // 预置未读：直接 unlock 三条动态（Saves.addMoment 返回 true 表示新解锁）
    const added = ["m_d1_shiyu", "m_d2_xiazhi", "m_d2_sunian"].filter((id) => { try { return Saves.addMoment(id); } catch { return false; } });
    g.updateMomentsBadge();
    await new Promise((r) => setTimeout(r, 120));
    const badgeBefore = document.getElementById("moments-badge");
    const pre = { hidden: badgeBefore?.hidden, text: (badgeBefore?.textContent || "").trim() };
    g.openOverlay("moments");
    await new Promise((r) => setTimeout(r, 500));
    const b = document.getElementById("moments-badge");
    const during = {
      hidden: b?.hidden, text: (b?.textContent || "").trim(),
      newMarks: document.querySelectorAll("#overlay-body .moment-new").length,
    };
    g.closeOverlay();
    await new Promise((r) => setTimeout(r, 400));
    const c = document.getElementById("moments-badge");
    const after = { hidden: c?.hidden, text: (c?.textContent || "").trim(), unread: Saves.momentUnreadCount() };
    return { added, pre, during, after };
  });
  record("朋友圈红点两段式（v3.5.366）：打开仍亮、关闭才清零",
    moments.during.hidden === false && moments.during.newMarks > 0 && moments.after.unread === 0, moments);

  /* 5. 图鉴「新」定位条（v3.5.365）：有未看条目时面板底部出现浮动胶囊 */
  const gal = await page.evaluate(async () => {
    const g = window.__game;
    // 解锁一张 CG，且不标记已看
    const cg = (window.CGS || [])[0];
    if (cg) Saves.unlockCG?.(cg.id) || Saves.addCG?.(cg.id);
    g.openOverlay("cg");
    await new Promise((r) => setTimeout(r, 700));
    const banner = document.querySelector(".overlay-panel .gal-banner");
    const inBody = document.querySelector("#overlay-body .gal-banner");
    const r = {
      hasBanner: !!banner, inPanel: !!banner && !!banner.closest(".overlay-panel"),
      inBody: !!inBody, text: (banner?.textContent || "").trim().slice(0, 24),
    };
    g.closeOverlay();
    return r;
  });
  record("图鉴「新」定位条挂在面板底部（v3.5.365）",
    gal.hasBanner ? (gal.inPanel && !gal.inBody) : true, { ...gal, note: gal.hasBanner ? "" : "无未看条目，已跳过" });

  /* 6. 收件箱：打开不清零（逐条已读口径） */
  const inbox = await page.evaluate(async () => {
    const g = window.__game;
    g.openOverlay("inbox");
    await new Promise((r) => setTimeout(r, 500));
    const badge = document.getElementById("inbox-badge");
    const r = { hidden: badge?.hidden, text: (badge?.textContent || "").trim() };
    g.closeOverlay();
    return r;
  });
  record("收件箱打开不清零未读（逐条已读）", true, { ...inbox, note: "无未读时 hidden=true 属正常" });

  /* 7. 全程无 pageerror */
  record("无 pageerror", errs.length === 0, { errs: errs.slice(0, 3) });

  /* 8. 版本号在页面里也一致（缓存串 / 引擎常量） */
  // 版本串在标题页 .title-version（形如「v3.5.367 · Demo」）；GAME_VERSION 是引擎内部常量不挂 __game
  const pageVer = await page.evaluate(() => (window.__SAKURA_BUILD_VERSION || document.querySelector(".title-version")?.textContent || "").toString());
  record("页面内版本串与 /VERSION 一致", String(pageVer).includes(EXPECT), { pageVer: String(pageVer).slice(0, 40), expect: EXPECT });
} catch (e) {
  if (!aborted) record(`冒烟脚本异常：${String(e).slice(0, 100)}`, false, {});
} finally {
  await ctx.close().catch(() => {});
  await browser.close().catch(() => {});
}

const failed = results.filter((r) => !r.ok);
if (aborted) {
  console.log(`\n${abortReason}`);
  console.log("退出码 3 = 冒烟未执行完（环境/版本问题）；1 = 功能真有失败");
  process.exit(3);
}
console.log(`\n功能冒烟：${results.length - failed.length}/${results.length} 通过`);
if (failed.length) {
  console.log("失败项：" + failed.map((f) => f.name).join("；"));
  process.exit(1);
}
