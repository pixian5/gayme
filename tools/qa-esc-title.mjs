// v3.5.385 缺陷回归：Esc 键此前无确认直回标题（丢整局进度），与工具栏 🏠 按钮口径不一致。
// 本探针验证四条：Esc 弹确认 / 取消后进度不动 / 确认后才真回标题 / 🏠 按钮同样弹确认。
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const URL = process.env.GAYME_URL || "http://127.0.0.1:41799/index.html";
const fails = [];
const ok = (cond, label, extra = "") => {
  console.log(`${cond ? "✓" : "✗"} ${label}${extra ? "｜" + extra : ""}`);
  if (!cond) fails.push(label);
};

const browser = await chromium.launch({
  ...chromiumLaunchOptions(),   /* v3.5.441：统一解析浏览器路径，GAYME_CHROMIUM 未设时也能找到 chromium-1169 */
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const dialogs = [];
// 默认 dismiss（= 玩家点「取消」）；后续按需切换动作
let dialogAction = "dismiss";
page.on("dialog", async (d) => {
  dialogs.push({ type: d.type(), message: d.message() });
  if (dialogAction === "accept") await d.accept();
  else await d.dismiss();
});
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));

await page.goto(URL, { waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForFunction(() => !!window.__game, { timeout: 20000 });

// 进入游戏并推几步
await page.evaluate(() => document.querySelector('[data-action="new"]')?.click());
await page.waitForTimeout(900);
await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await page.waitForTimeout(300);
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => document.querySelector("#dialog-box:not(.hidden)")?.click());
  await page.waitForTimeout(380);
}
const snap = () =>
  page.evaluate(() => {
    const g = window.__game;
    return {
      inGame: !!g.state?.inGame,
      node: g.state?.currentNode ?? null,
      seq: g.state?.nodeEnterSeq ?? null,
      titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
    };
  });
const before = await snap();
ok(before.inGame && !before.titleVisible, "已进入游戏", `node=${before.node} seq=${before.seq}`);

// ① Esc 应弹确认框
dialogs.length = 0;
dialogAction = "dismiss";
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
ok(dialogs.length === 1, "Esc 弹出确认框", dialogs[0]?.message || "无");
ok(/返回标题/.test(dialogs[0]?.message || ""), "确认框文案提到返回标题", dialogs[0]?.message || "—");

// ② 点取消后应该原地不动
const afterCancel = await snap();
ok(afterCancel.inGame && !afterCancel.titleVisible, "取消后仍在游戏中");
ok(
  afterCancel.node === before.node && afterCancel.seq === before.seq,
  "取消后节点与进度一字未动",
  `node=${afterCancel.node} seq=${afterCancel.seq}`,
);

// ③ 点确认后才真的回标题
dialogs.length = 0;
dialogAction = "accept";
await page.keyboard.press("Escape");
await page.waitForTimeout(600);
const afterAccept = await snap();
ok(dialogs.length === 1, "第二次 Esc 再次弹确认");
ok(!afterAccept.inGame && afterAccept.titleVisible, "确认后回到标题屏");

// ④ 工具栏 🏠 按钮走同一条确认
await page.evaluate(() => document.querySelector('[data-action="new"]')?.click());
await page.waitForTimeout(900);
await page.evaluate(() => document.querySelector(".tutorial-ok")?.click());
await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector("#dialog-box:not(.hidden)")?.click());
await page.waitForTimeout(400);
dialogs.length = 0;
dialogAction = "dismiss";
await page.evaluate(() => document.querySelector('[data-menu="title"]')?.click());
await page.waitForTimeout(500);
ok(dialogs.length === 1, "🏠 按钮弹出确认框", dialogs[0]?.message || "无");
const afterHomeCancel = await snap();
ok(afterHomeCancel.inGame && !afterHomeCancel.titleVisible, "🏠 取消后仍在游戏中");

ok(errs.length === 0, "0 pageerror", errs.slice(0, 2).join(" / "));

await browser.close();
console.log(`\nEsc 返回标题确认：${fails.length ? "失败 " + fails.length : "9/9 通过"}`);
process.exit(fails.length ? 1 : 0);
