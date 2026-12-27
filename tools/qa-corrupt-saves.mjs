/* 损坏存档容错普查（v3.5.384 起常驻）
   ------------------------------------------------------------------
   为什么需要：存档全部在 localStorage，玩家侧有太多办法把它写坏 ——
     浏览器扩展乱写、手动清理只清了一半、存储配额写满后写了半截、
     换设备同步工具把 JSON 截断。
   这些情况下游戏必须还能启动、还能「开始新游戏」，不能白屏或抛 pageerror。

   判据（每个用例都要求全过）：
     1. window.__game 存在（脚本没崩在半路）
     2. 标题屏可见
     3. 点「开始新游戏」能进游戏（state.inGame === true）
     4. 0 个 pageerror

   用法：node tools/qa-corrupt-saves.mjs       退出码 0 = 全过
   ------------------------------------------------------------------ */
import { chromium } from "playwright-core";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const CASES = [
  { name: "全部非法 JSON", value: '{"broken": tru' },
  { name: "存档是字符串不是对象", value: '"oops"' },
  { name: "存档是 null", value: "null" },
  { name: "槽位数组里塞字符串", value: '{"slots":["a","b","c"]}' },
  { name: "超大数字", value: '{"slots":[{"timestamp":1e999,"nodeId":"x"}]}' },
];

const KEYS = ["sakura_letters_saves_v2", "sakura_letters_autosave_v2", "sakura_letters_endings_v2",
  "sakura_letters_keywords_v2", "sakura_letters_cg_v2", "sakura_letters_letters_v2",
  "sakura_letters_flags_v2", "sakura_letters_memories_v2", "sakura_letters_clues_v2"];

const browser = await chromium.launch(chromiumLaunchOptions({ headless: true }));
let fail = 0;
for (const c of CASES) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
  await page.goto("http://127.0.0.1:41799/index.html", { waitUntil: "domcontentloaded" });
  await page.evaluate(({ keys, v }) => { keys.forEach((k) => localStorage.setItem(k, v)); }, { keys: KEYS, v: c.value });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const st = await page.evaluate(() => ({
    hasGame: !!window.__game,
    titleVisible: !document.querySelector("#title-screen")?.classList.contains("hidden"),
    newBtn: !!document.querySelector('#title-screen [data-action="new"]'),
  }));
  let startOk = false;
  if (st.newBtn) {
    await page.click('#title-screen [data-action="new"]', { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.click("#tutorial-layer .tutorial-ok", { timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(600);
    startOk = await page.evaluate(() => !!window.__game?.state?.inGame);
  }
  const bad = errs.length > 0 || !startOk;
  if (bad) fail++;
  console.log(`${bad ? "✗" : "✓"} ${c.name}｜启动=${st.hasGame} 标题=${st.titleVisible} 新游戏可进=${startOk} pageerror=${errs.length}${errs.length ? " → " + errs[0] : ""}`);
  await page.close();
}
await browser.close();
console.log(`\n损坏存档容错：${CASES.length - fail}/${CASES.length} 通过`);
process.exit(fail ? 1 : 0);
