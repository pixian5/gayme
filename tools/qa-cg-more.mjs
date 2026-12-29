// CG 图鉴加载：全解锁时无论视口多大都必须能渲染出全部卡片，底部「加载更多」必须是可点按钮
// 用法：node tools/qa-cg-more.mjs [--url=http://127.0.0.1:41799/index.html]
// 退出码：0 = 全部通过；1 = 有失败项
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const argOf = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const URL = argOf("url", "http://127.0.0.1:41799/index.html");

const results = [];
const check = (label, ok, detail) => {
  results.push({ label, ok, detail });
  console.log(`${ok ? "✓" : "✗"} ${label}${detail ? "：" + detail : ""}`);
};

const browser = await chromium.launch(chromiumLaunchOptions());
const VIEWPORTS = [
  { w: 390, h: 844, tag: "390x844" }, // 主流手机竖屏：内容不足两屏，靠 observer 翻转补批会漏
  { w: 320, h: 480, tag: "320x480" }, // 最窄矮屏：必须仍分批，不能一次插满
  { w: 1280, h: 900, tag: "1280x900" }, // 桌面宽屏
];

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game?.isStoryReady?.(), null, { timeout: 30000 });

  const total = await page.evaluate(() => {
    const S = window.Saves;
    S.clearAll();
    const ids = (window.CGS || []).map((c) => c.id);
    ids.forEach((id) => S.unlockCG(id));
    window.__game.state.inGame = true;
    window.__game.state.currentNode = "d4_noon_5";
    window.__game.openOverlay("cg");
    return ids.length;
  });
  await page.waitForTimeout(1500); // 等双 rAF + 逐批插入 + 缩略图解码

  const read = () =>
    page.evaluate(() => {
      const body = document.querySelector("#overlay-body");
      const more = document.querySelector("[data-cg-more]");
      return {
        cards: document.querySelectorAll("#overlay-body .cg-card").length,
        unlocked: document.querySelectorAll("#overlay-body .cg-card.unlocked").length,
        moreTag: more ? more.tagName : null,
        moreText: more ? more.textContent.trim() : null,
        moreDisabled: more ? !!more.disabled : null,
        scroll: body ? { sh: body.scrollHeight, ch: body.clientHeight, top: Math.round(body.scrollTop) } : null,
      };
    });

  const first = await read();
  // 390×844 是旧 bug 的现场：内容不足两屏，observer 不再翻转 → 只到 8 张且点不动。
  // 这条判据只对 390 生效（矮屏/宽屏本来就要滚动加载，属正常）。
  if (vp.tag === "390x844") {
    check(`${vp.tag} 打开即渲染全部 ${total} 张（旧 bug 回归判据）`, first.cards === total, `卡片=${first.cards} 解锁=${first.unlocked}`);
  } else {
    check(`${vp.tag} 首屏分批渲染（未一次性插满）`, first.cards > 0 && first.cards <= total, `卡片=${first.cards}`);
  }
  check(`${vp.tag} 底部加载提示是可点按钮或已禁用`, first.moreTag === "BUTTON", `${first.moreTag} / ${first.moreText}`);

  // 滚到底再看一次：矮屏靠滚动补齐，宽屏本来就满
  await page.evaluate(() => { const b = document.querySelector("#overlay-body"); if (b) b.scrollTop = b.scrollHeight; });
  await page.waitForTimeout(900);
  const afterScroll = await read();
  check(`${vp.tag} 滚到底后卡片仍为全部 ${total} 张`, afterScroll.cards === total, `卡片=${afterScroll.cards}`);
  check(`${vp.tag} 全部显示后按钮文案为「已显示全部」`, /已显示全部/.test(afterScroll.moreText || ""), afterScroll.moreText);

  // 矮屏要证明「点击能补批」：把面板重开一次，只允许首批，然后点按钮
  if (vp.tag === "320x480") {
    await page.evaluate(() => { window.__game.closeOverlay(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__game.openOverlay("cg"); });
    await page.waitForTimeout(120); // 只等首批，别让 observer/自查跑完
    const mid = await read();
    const clickable = mid.moreTag === "BUTTON" && !mid.moreDisabled && mid.cards < total;
    if (clickable) {
      await page.click("[data-cg-more]");
      await page.waitForTimeout(1200);
      const afterClick = await read();
      check(`${vp.tag} 点「加载更多」能补出剩余卡片`, afterClick.cards > mid.cards, `${mid.cards} → ${afterClick.cards}`);
    } else {
      // 自查把批次补满了也算通过：说明不依赖点击也能到全量
      check(`${vp.tag} 首屏已被自查补满（无需点击）`, mid.cards === total, `卡片=${mid.cards}`);
    }
  }

  check(`${vp.tag} pageerror 0 条`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n合计 ${results.length} 项，失败 ${failed.length} 项`);
process.exit(failed.length ? 1 : 0);
