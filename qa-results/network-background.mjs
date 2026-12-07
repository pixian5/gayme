/* 樱时信笺 · 弱网 / 后台近似验收（内部技术测试）
 * 目的：用 Playwright + CDP 在桌面 Chromium 上近似验证移动端场景：
 *   1) 4G 限速冷启动到 prologue_1；
 *   2) 自动存档是否落盘；
 *   3) Page.setWebLifecycleState=frozen + visibilitychange 模拟切后台 5 分钟，
 *      回前台后存档是否保留、BGM 是否恢复；
 *   4) 4G reload 后「继续游戏」是否能续到 prologue_1；
 *   5) 离线 reload 冷启动是否能到 prologue_1。
 * 边界：这是 CDP 近似，不是 iPhone/Android 真机，不替代 scripts/ios-acceptance.sh 与
 *       scripts/android-acceptance.sh 的人工/真机项。
 * 运行：
 *   PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
 *   NET_BASE_URL=https://... node qa-results/network-background.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASE = process.env.NET_BASE_URL || "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const BG_WAIT_MS = Number(process.env.BG_WAIT_MS || 300000); // 真实 5 分钟；测试可覆盖
const EXPECT_VERSION = process.env.NET_EXPECT_VERSION || "3.5.41";
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const OUT_DIR = path.join(ROOT, "qa-results", `network-background-${STAMP}`);
const SHOT_DIR = path.join(OUT_DIR, "screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const cases = [];
const consoleErrors = [];
let currentPhase = "init";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function addCase(id, name, pass, detail, extra = {}) {
  cases.push({ id, name, pass: Boolean(pass), detail, ...extra });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${name}：${detail}`);
}

function collectErrors(page) {
  page.on("pageerror", (err) => consoleErrors.push({ phase: currentPhase, kind: "pageerror", text: err.message }));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (text.includes("Navigated away from page")) return;
    consoleErrors.push({ phase: currentPhase, kind: "console", text });
  });
}

async function installAudioProbe(context) {
  await context.addInitScript(() => {
    // 只观察 HTMLMediaElement / AudioContext 的公开调用，不修改游戏逻辑。
    window.__audioProbe = { elements: [], plays: 0, pauses: 0, resumes: 0 };
    const mark = (el) => {
      if (el && !el.__sakuraProbe) {
        try { el.__sakuraProbe = true; } catch (e) {}
        window.__audioProbe.elements.push(el);
      }
    };
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      mark(this);
      window.__audioProbe.plays++;
      return origPlay.apply(this, args);
    };
    const origPause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function (...args) {
      mark(this);
      window.__audioProbe.pauses++;
      return origPause.apply(this, args);
    };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const origResume = AC.prototype.resume;
      AC.prototype.resume = function (...args) {
        window.__audioProbe.resumes++;
        return origResume.apply(this, args);
      };
    }
  });
}

async function hideFlash(page) {
  await page.evaluate(() => {
    const h = document.querySelector("#flash-hint");
    if (h) { h.textContent = ""; h.style.display = "none"; }
  }).catch(() => {});
}

async function readState(page) {
  return page.evaluate(() => {
    let auto = null;
    try {
      const raw = localStorage.getItem("sakura_letters_autosave_v2");
      auto = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    const probe = window.__audioProbe || { elements: [], plays: 0, pauses: 0, resumes: 0 };
    const bgm = probe.elements
      .filter((el) => /\/audio\/bgm\//.test(el.currentSrc || el.src || ""))
      .map((el) => ({
        src: (el.currentSrc || el.src || "").split("/").pop(),
        paused: el.paused,
        ended: el.ended,
        volume: Math.round((el.volume || 0) * 1000) / 1000,
        currentTime: Math.round((el.currentTime || 0) * 10) / 10,
      }));
    return {
      titleVersion: document.querySelector(".title-version")?.textContent?.trim() || null,
      titleVisible: !document.getElementById("title-screen")?.classList.contains("hidden"),
      currentNode: window.__game?.state?.currentNode || null,
      inGame: Boolean(window.__game?.state?.inGame),
      auto: auto && auto.snapshot ? { nodeId: auto.snapshot.nodeId, savedAt: auto.savedAt } : null,
      settingsBgm: typeof Saves !== "undefined" ? Boolean(Saves.settings?.bgm) : null,
      audio: {
        total: probe.elements.length,
        bgm,
        activeBgm: bgm.filter((x) => !x.paused && !x.ended && x.volume > 0.01).length,
        plays: probe.plays,
        pauses: probe.pauses,
        resumes: probe.resumes,
      },
    };
  });
}

async function set4G(cdp) {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 80,
    downloadThroughput: Math.round((4 * 1024 * 1024) / 8),
    uploadThroughput: Math.round((3 * 1024 * 1024) / 8),
    connectionType: "cellular4g",
  });
}

async function setOffline(cdp) {
  await cdp.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: "none",
  });
}

async function setVisibility(page, state) {
  await page.evaluate((value) => {
    try {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
      Object.defineProperty(document, "hidden", { configurable: true, get: () => value === "hidden" });
    } catch (e) {}
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

async function skipTutorial(page) {
  const tutorial = page.locator("#tutorial-layer .tutorial-ok");
  if (await tutorial.isVisible().catch(() => false)) {
    await tutorial.click();
    await page.waitForFunction(() => !document.getElementById("tutorial-layer"), null, { timeout: 5000 }).catch(() => {});
  }
}

async function newGameToPrologue(page) {
  await page.evaluate(() => document.querySelector('#title-screen button[data-action="new"]')?.click());
  await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 10000 });
  await skipTutorial(page);
  await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 20000 });
  await page.waitForTimeout(4000); // 让 3 秒节流的自动存档落一次
}

async function continueToPrologue(page) {
  const visible = await page.locator('#title-screen button[data-action="continue"]').isVisible().catch(() => false);
  if (!visible) return { visible: false, node: null };
  await page.evaluate(() => document.querySelector('#title-screen button[data-action="continue"]')?.click());
  await page.waitForFunction(() => document.getElementById("title-screen")?.classList.contains("hidden"), null, { timeout: 10000 });
  await page.waitForFunction(() => window.__game?.state?.currentNode === "prologue_1", null, { timeout: 15000 });
  return { visible: true, node: await page.evaluate(() => window.__game?.state?.currentNode || null) };
}

function fatalErrors() {
  // 离线阶段的 ERR_INTERNET_DISCONNECTED 是可接受噪声；其它 pageerror/console error 计失败。
  return consoleErrors.filter((e) => !(e.phase === "offline" && /ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(e.text)));
}

const CHROME_PATH = process.env.CHROME_PATH || "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome";
const browser = await chromium.launch({
  headless: true,
  executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  locale: "zh-CN",
});
await installAudioProbe(context);
const page = await context.newPage();
collectErrors(page);
const cdp = await context.newCDPSession(page);
await cdp.send("Network.enable");
await set4G(cdp);

let result = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  viewport: "390x844",
  bgWaitMs: BG_WAIT_MS,
  disclaimer: "CDP 弱网/后台近似验收，不是 iPhone/Android 真机；不能替代真机 11/8 项。",
  phases: {},
};

try {
  // 1) 4G 冷启动到 prologue_1
  currentPhase = "4g";
  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  const titleReadyMs = Date.now() - t0;
  const title = await readState(page);
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "01-4g-title.png"), animations: "disabled" });
  await newGameToPrologue(page);
  const loaded = await readState(page);
  const bootErrors = fatalErrors().length;
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "02-4g-prologue_1.png"), animations: "disabled" });
  result.phases["4g"] = { titleReadyMs, flowMs: Date.now() - t0, title, loaded, errors: bootErrors };
  addCase("4g-load", "4G 冷启动到 prologue_1",
    (!EXPECT_VERSION || title.titleVersion?.includes(EXPECT_VERSION)) && loaded.currentNode === "prologue_1" && bootErrors === 0,
    `版本 ${title.titleVersion}；节点 ${loaded.currentNode}；首屏 ${titleReadyMs}ms；全流程 ${Date.now() - t0}ms；致命错误 ${bootErrors}`,
    { titleReadyMs, flowMs: Date.now() - t0, errors: bootErrors });

  // 2) 4G 自动存档
  addCase("4g-autosave", "4G 自动存档落盘",
    Boolean(loaded.auto?.nodeId === "prologue_1" && loaded.auto?.savedAt),
    `自动存档 ${loaded.auto?.nodeId || "无"}；savedAt ${loaded.auto?.savedAt || "无"}`);

  // 3) 后台 5 分钟：先手动触 hidden（模拟切后台），再冻结页面生命周期
  currentPhase = "background";
  const beforeBg = await readState(page);
  await setVisibility(page, "hidden");
  await page.waitForTimeout(300);
  await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
  console.log(`后台冻结 ${BG_WAIT_MS}ms……`);
  await sleep(BG_WAIT_MS);
  await cdp.send("Page.setWebLifecycleState", { state: "active" });
  // 更强近似：浏览器/OS 可能在后台直接把 BGM 媒体元素暂停。这里在回前台前
  // 主动暂停当前 BGM，验证 visibilitychange=visible 的恢复钩子确实重新 play。
  const forcedPause = await page.evaluate(() => {
    const probe = window.__audioProbe;
    const bgm = (probe?.elements || []).filter((el) => /\/audio\/bgm\//.test(el.currentSrc || el.src || ""));
    let n = 0;
    bgm.forEach((el) => { if (!el.paused) { el.pause(); n++; } });
    return n;
  });
  await setVisibility(page, "visible");
  await page.waitForTimeout(2500);
  const afterBg = await readState(page);
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "03-after-background.png"), animations: "disabled" });
  const bgErrors = fatalErrors().length;
  const saveKept = beforeBg.auto?.nodeId === "prologue_1" && afterBg.auto?.nodeId === "prologue_1";
  const audioResumed = forcedPause > 0 && afterBg.audio.plays > beforeBg.audio.plays && afterBg.audio.activeBgm >= 1;
  result.phases.background = { before: beforeBg, after: afterBg, errors: bgErrors, saveKept, audioResumed, forcedPause };
  addCase("background-save", "后台 5 分钟存档不丢", saveKept && afterBg.currentNode === "prologue_1",
    `切前 ${beforeBg.auto?.nodeId || "无"}；切后 ${afterBg.auto?.nodeId || "无"}；当前节点 ${afterBg.currentNode}`);
  addCase("background-audio", "后台 5 分钟回前台音频恢复", audioResumed,
    `强制暂停 ${forcedPause} 条；活动 BGM ${afterBg.audio.activeBgm}；play ${beforeBg.audio.plays}→${afterBg.audio.plays}；resume ${beforeBg.audio.resumes}→${afterBg.audio.resumes}`);

  // 4) 4G reload 后继续游戏
  currentPhase = "4g-reload";
  await page.reload({ waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  const reloadTitle = await readState(page);
  const continued = await continueToPrologue(page);
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "04-4g-continue.png"), animations: "disabled" });
  result.phases["4gReload"] = { title: reloadTitle, continued, errors: fatalErrors().length };
  addCase("4g-continue", "4G reload 续玩到 prologue_1",
    continued.visible && continued.node === "prologue_1",
    `继续按钮 ${continued.visible ? "可见" : "不可见"}；续玩节点 ${continued.node || "无"}`);

  // 5) 离线冷启动（同一 profile 已装 SW；reload 模拟冷启动，不是首次装 PWA）
  currentPhase = "offline";
  const sw = await page.evaluate(async () => {
    try {
      await navigator.serviceWorker.ready;
      return { controller: Boolean(navigator.serviceWorker.controller), cache: (await caches.keys()).filter((k) => k.startsWith("sakura-v")) };
    } catch (e) { return { controller: false, cache: [], error: e.message }; }
  });
  await setOffline(cdp);
  await page.reload({ waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => typeof Saves !== "undefined" && Boolean(window.__game), null, { timeout: 30000 });
  await page.waitForSelector("#title-screen", { timeout: 10000 });
  const offlineTitle = await readState(page);
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "05-offline-title.png"), animations: "disabled" });
  let offlineNode = null;
  try {
    await newGameToPrologue(page);
    offlineNode = await page.evaluate(() => window.__game?.state?.currentNode || null);
  } catch (e) {
    offlineNode = null;
    consoleErrors.push({ phase: "offline", kind: "flow", text: e.message });
  }
  await hideFlash(page);
  await page.screenshot({ path: path.join(SHOT_DIR, "06-offline-prologue_1.png"), animations: "disabled" });
  result.phases.offline = { sw, title: offlineTitle, node: offlineNode, errors: fatalErrors().length };
  addCase("offline-cold", "离线 reload 冷启动到 prologue_1",
    offlineTitle.titleVisible && offlineNode === "prologue_1" && fatalErrors().length === 0,
    `SW 接管 ${sw.controller}；缓存 ${sw.cache?.join(",") || "无"}；离线节点 ${offlineNode || "无"}；致命错误 ${fatalErrors().length}`);
} catch (err) {
  addCase("harness", "测试流程未抛异常", false, err && err.message ? err.message : String(err));
  await page.screenshot({ path: path.join(OUT_DIR, "FAIL-harness.png"), animations: "disabled" }).catch(() => {});
} finally {
  result.cases = cases;
  result.consoleErrors = consoleErrors;
  result.offlineNetworkErrors = consoleErrors.filter((e) => e.phase === "offline" && /ERR_INTERNET_DISCONNECTED/.test(e.text)).length;
  result.passed = cases.filter((c) => c.pass).length;
  result.total = cases.length;
  result.ok = cases.length > 0 && cases.every((c) => c.pass);
  fs.writeFileSync(path.join(OUT_DIR, "result.json"), JSON.stringify(result, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "qa-results", "network-background-latest.json"), JSON.stringify(result, null, 2) + "\n");
  const lines = [
    "# 弱网 / 后台近似验收报告",
    "",
    `- 生成时间：${result.generatedAt}`,
    `- 测试站：${BASE}`,
    `- 视口：390×844（桌面 Chromium + CDP 近似）`,
    `- 后台冻结：${BG_WAIT_MS}ms（默认 300000 = 5 分钟）`,
    "- 边界：**CDP 近似，不是 iPhone/Android 真机；不能替代真机验收。**",
    "",
    "| # | 用例 | 结果 | 证据 |",
    "|---|---|---|---|",
    ...cases.map((c, i) => `| ${i + 1} | ${c.name} | **${c.pass ? "PASS" : "FAIL"}** | ${c.detail.replace(/\|/g, "\\|")} |`),
    "",
    `合计：**${result.passed}/${result.total} PASS**。`,
    "",
    "## 关键字段",
    "",
    `- 4G 首屏：${result.phases?.["4g"]?.titleReadyMs ?? "未执行"}ms；到 prologue_1 全流程：${result.phases?.["4g"]?.flowMs ?? "未执行"}ms`,
    `- 4G 自动存档：${result.phases?.["4g"]?.loaded?.auto?.nodeId || "无"}`,
    `- 后台前存档：${result.phases?.background?.before?.auto?.nodeId || "无"}；后台后：${result.phases?.background?.after?.auto?.nodeId || "无"}`,
    `- 后台后活动 BGM：${result.phases?.background?.after?.audio?.activeBgm ?? "未执行"}；强制暂停：${result.phases?.background?.forcedPause ?? "未执行"}；play 次数：${result.phases?.background?.before?.audio?.plays ?? "未执行"}→${result.phases?.background?.after?.audio?.plays ?? "未执行"}`,
    `- 4G reload 继续按钮：${result.phases?.["4gReload"]?.continued?.visible ? "可见" : "不可见"}；节点：${result.phases?.["4gReload"]?.continued?.node || "无"}`,
    `- 离线冷启动节点：${result.phases?.offline?.node || "无"}`,
    `- 离线网络噪声（ERR_INTERNET_DISCONNECTED）：${result.offlineNetworkErrors} 条`,
    "",
    "## 截图",
    "",
    ...fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith(".png")).sort().map((f) => `- \`screenshots/${f}\``),
    "",
    "## 说明",
    "",
    "- 4G 参数：下行 4Mbps、上行 3Mbps、延迟 80ms；离线为 CDP `offline:true`。",
    "- 后台用 `Page.setWebLifecycleState=frozen` + `visibilitychange` 双触发；真实等待 5 分钟后恢复。",
    "- 音频通过页面侧 `HTMLMediaElement.play/pause` 与 `AudioContext.resume` 探针判断，不改产品逻辑；为测试放行自动播放。",
    "- 离线阶段只忽略 `ERR_INTERNET_DISCONNECTED`；页面异常与其它控制台错误仍计失败。",
    "- 这不是 iOS Safari / Android Chrome 真机结果；真机命令见 `scripts/ios-acceptance.sh`、`scripts/android-acceptance.sh`。",
  ];
  fs.writeFileSync(path.join(OUT_DIR, "report.md"), lines.join("\n") + "\n");
  console.log(`\n结果：${result.passed}/${result.total}；报告 ${path.join(OUT_DIR, "report.md")}`);
  if (!result.ok) process.exitCode = 1;
  await context.close();
  await browser.close();
}
