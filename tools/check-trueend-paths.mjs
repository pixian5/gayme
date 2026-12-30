/* 真结局三条路径端到端检查（v3.5.369 起）
   ------------------------------------------------------------------
   为什么单独有它：`npm run test:play` 的 11 个画像只覆盖 8 个普通结局
   （shiyu/xiazhi/sunian 的 good/normal/bad），从来没有走到真结局、学姐线结局与后日谈 ——
   而这三条恰好是条件最复杂、最容易「条件互相打架」的地方（v3.5.368 修的学姐线永久
   不可达就是这样被藏住的：unit 层断言全绿，真人却永远走不到）。
   本脚本用真浏览器把三条路径走完，校验「结局屏出现 + 结局 id 已写进图鉴 + 无 pageerror」。

   A 普通选项 → true_ending / true_unbroken（LOOP ENDING「未 破 环」）
   B 合成樱花信 → true_break_ending / true_end（TRUE ENDING「樱 花 信 · 破 环」）
   C 学姐线（只解锁 true_end + loop 0）→ senior_ending / senior_shadow（SIDE ENDING「看 见」）

   用法：
     PLAYWRIGHT_BROWSERS_PATH=... GAYME_CHROMIUM=... node tools/check-trueend-paths.mjs
   前置：本地静态服务（默认 http://127.0.0.1:41799，可用 SAKURA_URL 覆盖）
   退出码：0 = 三条全过；1 = 有路径没到预期结局 / 图鉴没写入 / 有 pageerror
   ------------------------------------------------------------------ */
/* v3.5.441：原来直连 `chromium.launch({executablePath: process.env.GAYME_CHROMIUM})` ——
   该变量没设时就退回 Playwright 自己锁的 revision，这台机器上装的是 chromium-1169，
   于是一跑就 "Executable doesn't exist at .../chromium_headless_shell-1248/..."，
   三条真结局路径检查实际上已经很久跑不起来了（门禁里没人发现，因为它不在 npm test / defects 里）。
   改为复用 tests/browser/browser-paths.mjs 的解析逻辑（扫 PLAYWRIGHT_BROWSERS_PATH 下的 chromium-*）。 */
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../tests/browser/browser-paths.mjs";

const BASE = (process.env.SAKURA_URL || "http://127.0.0.1:41799").replace(/\/$/, "") + "/index.html";
const browser = await chromium.launch(chromiumLaunchOptions());

async function run(label, setup, startNode, opts = {}) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => window.__game && window.Saves, null, { timeout: 20000 });
  await page.evaluate(async () => { try { await window.__game.ensureStory(); } catch {} });
  await page.waitForFunction(() => { try { return window.__game.isStoryReady(); } catch { return false; } }, null, { timeout: 20000 });

  // 预置状态（走 Saves 的公开 API，避免内存缓存问题）
  const pre = await page.evaluate((setup) => {
    setup.keywords.forEach((k) => { try { window.Saves.unlockKeyword(k); } catch {} });
    setup.endings.forEach((e) => { try { window.Saves.unlockEnding(e); } catch {} });
    (setup.compose || []).forEach(([a, b, r]) => { try { window.Saves.composeKeyword(a, b, r); } catch {} });
    window.__GAYME_E2E = true;
    window.__game.newGame();
    return { loop: setup.loop };
  }, setup);
  await page.waitForTimeout(300);
  if (pre.loop) {
    await page.evaluate((n) => { window.__game.state.loopCount = n; }, pre.loop);
  }

  // 起点：优先标题页按钮（后日谈这类独立入口），否则直接跳节点
  if (opts.titleAction) {
    const clicked = await page.evaluate((act) => {
      // 回标题，让标题页按钮按解锁状态重算
      try { window.__game.backToTitle(); } catch {}
      const btn = document.querySelector('#title-screen button[data-action="' + act + '"]');
      if (!btn) return { ok: false, why: "标题页没有 data-action=" + act + " 按钮" };
      btn.click();
      return { ok: true, text: (btn.textContent || "").trim() };
    }, opts.titleAction);
    if (!clicked.ok) {
      console.log(`\n[${label}] 阻断：${clicked.why}`);
      await page.close();
      return { label, node: null, endings: [], errors: errors.length, blocked: clicked.why };
    }
    console.log(`\n[${label}] 点了标题页按钮「${clicked.text}」`);
    await page.waitForTimeout(900);
  } else {
    await page.evaluate((n) => { window.__game.gotoNode(n); }, startNode);
    await page.waitForTimeout(400);
  }

  // 通用推进器：点对白 → 有选项点指定的 → 遇 letter 就写一句寄出
  const result = await page.evaluate(async (opts) => {
    const seen = { choices: 0, letters: 0, steps: 0, choiceTexts: [] };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const LIMIT = opts.maxSteps || 220;
    for (let i = 0; i < LIMIT; i += 1) {
      seen.steps = i;
      const st = window.__game.state;
      // 结局屏
      const ending = document.getElementById("ending-screen");
      if (ending && !ending.classList.contains("hidden")) {
        return { done: "ending", node: st.currentNode, seen,
                 title: (document.getElementById("ending-title")?.textContent || "").trim(),
                 type: (document.getElementById("ending-type")?.textContent || "").trim() };
      }
      // 信件节点：填一句再寄出
      const ta = document.querySelector("#choices textarea, #letter-input, textarea");
      if (ta) {
        seen.letters += 1;
        ta.focus();
        ta.value = "我想留下这封信，写给明天的自己。";
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        await sleep(120);
        const send = [...document.querySelectorAll("#choices button, .letter-actions button")]
          .find((b) => /寄出|发送|提交/.test(b.textContent || ""));
        if (send) { send.click(); await sleep(700); continue; }
      }
      // 有选项
      const btns = [...document.querySelectorAll("#choices .choice-btn, #choices button")]
        .filter((b) => b.offsetParent !== null && !/寄出|发送/.test(b.textContent || ""));
      if (btns.length) {
        seen.choices += 1;
        seen.choiceTexts = btns.map((b) => (b.textContent || "").trim().slice(0, 18));
        let target = btns[0];
        if (opts.preferText) {
          const hit = btns.find((b) => (b.textContent || "").includes(opts.preferText));
          if (hit) target = hit;
        } else if (opts.lastChoice) {
          target = btns[btns.length - 1];
        }
        target.click();
        await sleep(600);
        continue;
      }
      // 普通对白
      document.getElementById("dialog-box")?.click();
      await sleep(160);
    }
    return { done: "timeout", node: window.__game.state.currentNode, seen };
  }, opts);

  const post = await page.evaluate(() => ({
    endingsUnlocked: ["true_unbroken","true_end","senior_shadow","afterword"].filter((id) => { try { return window.Saves.isEndingUnlocked(id); } catch { return false; } }),
    loopCount: window.__game.state.loopCount,
    inGame: window.__game.state.inGame,
    endingVisible: !!document.querySelector("#ending-screen:not(.hidden)"),
  }));

  console.log(`\n[${label}] 终点=${result.node} 结局屏=${result.endingVisible || post.endingVisible}`
    + ` 标题="${result.title || ""}" 类型="${result.type || ""}" 步数=${result.seen.steps}`
    + ` 选项=${result.seen.choices} 信件=${result.seen.letters}`);
  if (result.seen.choiceTexts.length) console.log(`    最后一次选项: ${result.seen.choiceTexts.join(" / ")}`);
  console.log(`    已解锁结局: ${post.endingsUnlocked.join(",") || "无"} | loopCount=${post.loopCount} | pageerror=${errors.length}`);
  errors.slice(0, 4).forEach((e) => console.log("    !! " + e));
  await page.close();
  return { label, node: result.node, endings: post.endingsUnlocked, errors: errors.length };
}

const out = [];
// A：普通选项 → true_unbroken（不合成就往下走）
out.push(await run("A 普通选项→true_unbroken",
  { keywords: ["樱花祭", "回信", "匿名信", "学姐"], endings: [], loop: 1, compose: [] },
  "true_5", { preferText: "一个敢走进别人人生的人" }));

// B：合成樱花信 → true_break_loop → true_end（隐藏项）
out.push(await run("B 樱花信→true_end",
  { keywords: ["樱花祭", "回信", "匿名信", "学姐"],
    endings: [],
    loop: 1,
    compose: [["樱花祭", "回信", "祭信"], ["匿名信", "学姐", "未寄信"], ["祭信", "未寄信", "樱花信"]] },
  "true_5", { preferText: "樱花信" }));

// C：学姐线（只解锁 true_end、loop 0 —— 上轮修的真实状态）
out.push(await run("C 学姐线→senior_shadow",
  { keywords: ["樱花祭", "回信", "匿名信", "学姐"], endings: ["true_end"], loop: 0, compose: [] },
  "d5_route_check", { preferText: "学姐" }));

// D：后日谈**入口**可达性（需先解锁真结局）
//    后日谈由明信片/时间线/分类/张贴/校对五个玩法串成，操作玩法不在本脚本能力内
//    （playtest 也会有「兜底」），所以这里只验「标题页按钮点得进、进入首个后日谈节点、无报错」。
out.push(await run("D 后日谈入口",
  { keywords: ["樱花祭", "回信", "匿名信", "学姐"], endings: ["true_end"], loop: 0, compose: [] },
  null, { titleAction: "afterword", maxSteps: 3 }));

console.log("\n=== 汇总 ===");
const EXPECT = {
  "A 普通选项→true_unbroken": { node: "true_ending", ending: "true_unbroken" },
  "B 樱花信→true_end": { node: "true_break_ending", ending: "true_end" },
  "C 学姐线→senior_shadow": { node: "senior_ending", ending: "senior_shadow" },
  "D 后日谈入口": { nodePrefix: "afterword_", ending: null },
};
let bad = 0;
out.forEach((r) => {
  if (r.blocked) { bad += 1; console.log(`FAIL ${r.label}: 未进入（${r.blocked}）`); return; }
  const want = EXPECT[r.label] || {};
  const okNode = want.nodePrefix ? String(r.node || "").startsWith(want.nodePrefix) : (!want.node || r.node === want.node);
  const okEnding = !want.ending || r.endings.includes(want.ending);
  const okErr = r.errors === 0;
  if (!(okNode && okEnding && okErr)) bad += 1;
  console.log(`${okNode && okEnding && okErr ? "PASS" : "FAIL"} ${r.label}: 节点=${r.node}(${okNode ? "ok" : "期望 " + (want.nodePrefix || want.node)}) `
    + `结局=${r.endings.join(",") || "无"}(${okEnding ? "ok" : "期望含 " + want.ending}) pageerror=${r.errors}`);
});
console.log(bad === 0 ? "\nRESULT PASS（真结局三条路径 + 后日谈入口全通）" : `\nRESULT FAIL（${bad} 条不达标）`);
await browser.close();
process.exit(bad === 0 ? 0 : 1);
