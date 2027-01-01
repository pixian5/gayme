/* 后日谈全链路 e2e（v3.5.114）
   —— 后日谈（afterword）此前只有 story-graph 的静态可达断言：入口按钮、
      5 个玩法（明信片 / 时间线 / 回信分拣 / 留言墙 / 校刊校对）、
      2 封自由信、afterword 结局都没有真实 DOM 交互跑过。

   本文件两条用例：
     1) 全链路：未解锁时入口隐藏且动作被拒 → 解锁 true_end 后按钮出现 →
        真实点击进入 → 逐段点过 5 个玩法（按正确配置）→ 两封自由信各回一句 →
        afterword 结局屏；并核对 4 份玩法记录真的写进 Saves。
     2) 两封自由信的分支：三条 matchings + defaultReply 各回一次，
        锁住关键词表与 free 信路由（含 v3.5.113 的命中数排序）。

   用法：npm run test:afterword        （chromium）
        BROWSER=firefox npm run test:afterword
   不进 pre-push 默认集；后日谈 / GameKit / 自由信改动后必跑。 */
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41796;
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

const LOCAL_CHROMIUM = engineName === "chromium" ? findChromiumPath() : "";
const LAUNCH_OPTS = {
  ...(LOCAL_CHROMIUM ? { executablePath: LOCAL_CHROMIUM } : {}),
  ...(engineName === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
};

test.after(() => { server.close(); server.closeAllConnections?.(); });

/* 只点对话框推进，停在指定节点；遇到选项 / 信件 / 玩法层也停，交给调用方处理。 */
async function advanceTo(page, stopNode) {
  for (let i = 0; i < 90; i++) {
    const st = await page.evaluate(() => ({
      node: window.__game.state.currentNode,
      typing: window.__game.state.isTyping,
      inGame: window.__game.state.inGame,
    }));
    if (st.node === stopNode) return st.node;
    if (!st.inGame) return st.node;
    const blocked = await page.evaluate(() => {
      const c = document.querySelector("#choices");
      const choiceOpen = !!c && !c.classList.contains("hidden")
        && c.querySelectorAll(".choice-btn, textarea").length > 0;
      return { choiceOpen, game: !!document.querySelector(".game-layer") };
    });
    if (blocked.choiceOpen || blocked.game) return st.node;
    await page.click("#dialog-box", { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(50);
    if (await page.evaluate(() => window.__game.state.isTyping)) {
      await page.click("#dialog-box", { timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(50);
    }
    await page.waitForFunction((prev) => window.__game.state.currentNode !== prev, st.node, { timeout: 6000 })
      .catch(() => {});
  }
  throw new Error(`推进超过 90 步仍未到 ${stopNode}`);
}

async function waitNode(page, id, timeout = 15000) {
  await page.waitForFunction((n) => window.__game.state.currentNode === n, id, { timeout });
}

async function bootReady(page) {
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.Engine && window.Engine.ready === true, null, { timeout: 30000 });
  await page.evaluate(() => window.Saves.updateSetting("textSpeed", 5)); // 5ms/字
}


/* v3.5.463：结算结果面板必须是「卡片在上、结果在下」的竖排（层挂 gk-has-reading），不能并排 ——
   此前五层的层容器是横排 flex，showReading 把 .xxx-reading append 成第二子项把卡片挤窄
   （320×480 卡片 110px、390×844 按钮掉出视口）。这里在真实跑到的五层各锁一次。
   postcard 的结果面板与卡片同宽（min(680px,100%)）；其余四张卡更宽（760~940），结果面板 680 居中即可。 */
async function assertReadingStacked(page, prefix) {
  const r = await page.evaluate((p) => {
    const layer = document.querySelector(`.${p}-layer`);
    const card = layer.querySelector(`.${p}-card`).getBoundingClientRect();
    const reading = layer.querySelector(`.${p}-reading`).getBoundingClientRect();
    const cs = getComputedStyle(layer);
    return {
      hasClass: layer.classList.contains("gk-has-reading"),
      dir: cs.flexDirection, overflowY: cs.overflowY,
      cardLeft: card.left, cardW: card.width, cardBottom: card.bottom,
      readLeft: reading.left, readW: reading.width, readTop: reading.top,
    };
  }, prefix);
  assert.equal(r.hasClass, true, `${prefix} 结果态层应挂 gk-has-reading`);
  assert.equal(r.dir, "column", `${prefix} 结果态层应为竖排（结果面板在卡片下方，不是并排）`);
  assert.ok(r.overflowY === "auto" || r.overflowY === "scroll", `${prefix} 结果态层应可纵向滚动（overflow-y=${r.overflowY}）`);
  assert.ok(r.readTop >= r.cardBottom - 1, `${prefix} 结果面板应在卡片下方（readTop=${Math.round(r.readTop)} cardBottom=${Math.round(r.cardBottom)}）`);
  if (prefix === "postcard") {
    assert.ok(Math.abs(r.readLeft - r.cardLeft) <= 2 && Math.abs(r.readW - r.cardW) <= 2,
      `${prefix} 结果面板应与卡片同宽左对齐（card ${Math.round(r.cardLeft)}/${Math.round(r.cardW)} vs reading ${Math.round(r.readLeft)}/${Math.round(r.readW)}）`);
  }
  return r;
}

/* 双列匹配：点左条目 → 点右归类。locator 每次重新解析，render() 重建 DOM 也不影响下一步。 */
async function assignPair(page, kind, leftText, rightText) {
  await page.locator(`.${kind}-note`, { hasText: leftText }).first().click();
  await page.locator(`.${kind}-reply`, { hasText: rightText }).first().click();
}

test(`后日谈全链路：入口门槛 → 5 个玩法 → 2 封自由信 → afterword 结局（${engineName}）`, { timeout: TEST_TIMEOUT.m4 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  try {
    await bootReady(page);

    // 1) 入口门槛：未解锁 true_end 时按钮必须是隐藏的，直接调动作也只提示、不进剧情
    const gated = await page.evaluate(async () => {
      const btn = document.querySelector('#title-screen button[data-action="afterword"]');
      window.Engine.game.handleTitleAction("afterword");
      await new Promise((r) => setTimeout(r, 120));
      return {
        hidden: btn.classList.contains("hidden"),
        visible: btn.offsetParent !== null,
        inGame: window.__game.state.inGame,
        node: window.__game.state.currentNode,
        hint: document.getElementById("flash-hint")?.textContent?.trim() || "",
      };
    });
    assert.equal(gated.hidden, true, "未解锁 true_end 时后日谈按钮应带 hidden");
    assert.equal(gated.visible, false, "未解锁 true_end 时后日谈按钮不应可见");
    assert.equal(gated.inGame, false, "未解锁时直接调 afterword 不应进入剧情");
    assert.equal(gated.node, null);
    assert.match(gated.hint, /完成真正的樱花信结局/, "未解锁时应有明确提示");

    // 2) 解锁后回标题，按钮应立刻出现（不靠重启）
    await page.evaluate(() => {
      window.Saves.unlockEnding("true_end");
      window.__game.backToTitle();
    });
    const afterwordBtn = page.locator('#title-screen button[data-action="afterword"]');
    await afterwordBtn.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await afterwordBtn.isVisible(), true, "解锁 true_end 后后日谈按钮应可见");

    await afterwordBtn.click();
    await waitNode(page, "afterword_entry");
    assert.equal(await page.evaluate(() => window.Saves.isCGUnlocked("cg_festival")), true,
      "后日谈开篇应解锁学园祭 CG（cg_festival 唯一解锁点）");

    // 3) 明信片：写成一条路（写下 + 开门）
    const atPostcard = await advanceTo(page, "afterword_postcard");
    assert.equal(atPostcard, "afterword_postcard", "应走到明信片玩法");
    // 引导段必须先被渲染（v3.5.114 前走通用分发，玩法层直接盖住对话框，这段从未显示）
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("学姐寄来一张明信片"),
      null, { timeout: 6000 });
    await page.waitForSelector(".postcard-layer", { timeout: 10000 });
    await page.locator(".postcard-stamp", { hasText: "写下" }).click();
    await page.locator(".postcard-stamp", { hasText: "开门" }).click();
    assert.equal(await page.locator(".postcard-confirm").isDisabled(), false, "选满 2 枚后应可寄出");
    await page.click(".postcard-confirm");
    await page.waitForSelector(".postcard-reading-close", { timeout: 10000 });
    await assertReadingStacked(page, "postcard");
    assert.match(await page.textContent(".postcard-reading-title"), /把门写成一条路/,
      "写下 + 开门 应落到「把门写成一条路」解释");
    await page.click(".postcard-reading-close");
    await waitNode(page, "afterword_stamp");

    // 4) 落款三选一 → 见面支
    assert.equal(await advanceTo(page, "afterword_signature"), "afterword_signature");
    const meetOpt = page.locator("#choices .choice-btn", { hasText: "下次见" });
    await meetOpt.waitFor({ timeout: 10000 });
    await meetOpt.click();
    await waitNode(page, "afterword_signature_meet");

    // 5) 第一封自由信：回「下次见。照顾好自己。」→ 见面支
    assert.equal(await advanceTo(page, "afterword_reply"), "afterword_reply", "应走到第一封自由信");
    await page.waitForSelector("#choices textarea", { timeout: 15000 });
    await page.fill("#choices textarea", "下次见。照顾好自己。");
    await page.locator("#choices button", { hasText: "寄出" }).click();
    await waitNode(page, "afterword_reply_meet");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("我们可以期待见面"),
      null, { timeout: 8000 });

    // 6) 时间线：四件事按发生顺序排
    assert.equal(await advanceTo(page, "afterword_timeline"), "afterword_timeline");
    await page.waitForFunction(
      () => (document.getElementById("dialog-text")?.textContent || "").includes("我们把明信片摊在桌上"),
      null, { timeout: 6000 });
    await page.waitForSelector(".timeline-layer", { timeout: 10000 });
    for (const date of ["樱花祭之夜", "三天后", "一周后", "今天"]) {
      await page.locator(".timeline-pool .timeline-event", { hasText: date }).click();
    }
    assert.equal(await page.locator(".timeline-confirm").isDisabled(), false, "排满 4 件后可确认");
    await page.click(".timeline-confirm");
    await page.waitForSelector(".timeline-reading-close", { timeout: 10000 });
    await assertReadingStacked(page, "timeline");
    assert.match(await page.textContent(".timeline-reading-title"), /日子往前了/, "正确顺序应成功");
    await page.click(".timeline-reading-close");
    await waitNode(page, "afterword_autumn");

    // 7) 第二封自由信：回「可以先留下，慢慢来。」→ 留下支
    assert.equal(await advanceTo(page, "afterword_mailbox_reply"), "afterword_mailbox_reply",
      "应走到回信角的第一封公开回信");
    await page.waitForSelector("#choices textarea", { timeout: 15000 });
    await page.fill("#choices textarea", "可以先留下，慢慢来。");
    await page.locator("#choices button", { hasText: "寄出" }).click();
    await waitNode(page, "afterword_mailbox_stay");

    // 8) 回信角规则三选一 → 署名支 → 回信分拣
    assert.equal(await advanceTo(page, "afterword_mailbox_rules"), "afterword_mailbox_rules");
    const signRule = page.locator("#choices .choice-btn", { hasText: "写上名字和日期" });
    await signRule.waitFor({ timeout: 10000 });
    await signRule.click();
    await waitNode(page, "afterword_mailbox_rule_sign");
    assert.equal(await advanceTo(page, "afterword_mailbox_triage"), "afterword_mailbox_triage");
    await page.waitForSelector(".triage-layer", { timeout: 12000 });
    await assignPair(page, "triage", "想留在美术室", "给她一点空间");
    await assignPair(page, "triage", "想先试一小步", "把路缩成一步");
    await assignPair(page, "triage", "想有人听完", "先问她愿不愿意被听");
    assert.equal(await page.locator(".triage-confirm").isDisabled(), false, "三张纸条都匹配后可确认");
    await page.click(".triage-confirm");
    await page.waitForSelector(".triage-reading-close", { timeout: 10000 });
    await assertReadingStacked(page, "triage");
    assert.match(await page.textContent(".triage-reading-title"), /先听见，再回应/, "正确映射应成功");
    await page.click(".triage-reading-close");
    await waitNode(page, "afterword_wall");

    // 9) 留言墙：明确同意才公开，不确定的留给本人或暂缓
    await page.waitForSelector(".wall-layer", { timeout: 12000 });
    const wallPairs = [
      ["愿意署名的海报", "公开回应"],
      ["只想自己确认", "交还本人"],
      ["写到一半", "暂不张贴"],
      ["替朋友写的留言", "暂不张贴"],
    ];
    for (const [note, bin] of wallPairs) {
      await page.locator(".wall-note", { hasText: note }).first().click();
      await page.locator(".wall-bin", { hasText: bin }).first().click();
    }
    assert.equal(await page.locator(".wall-confirm").isDisabled(), false, "四张留言都归类后可确认");
    await page.click(".wall-confirm");
    await page.waitForSelector(".wall-reading-close", { timeout: 10000 });
    await assertReadingStacked(page, "wall");
    assert.match(await page.textContent(".wall-reading-title"), /先确认谁有决定权/, "正确归类应成功");
    await page.click(".wall-reading-close");
    await waitNode(page, "afterword_wall_reflection");

    // 10) 校刊校对：事实 / 推测 / 交还本人
    assert.equal(await advanceTo(page, "afterword_proofread"), "afterword_proofread");
    await page.waitForSelector(".proofread-layer", { timeout: 12000 });
    const proofPairs = [
      ["学姐的旧经历", "已有依据"],
      ["学姐的未来", "只能推测"],
      ["学姐的选择", "已有依据"],
      ["匿名信的含义", "只能推测"],
      ["苏念的画", "交还本人"],
      ["回信角的作用", "只能推测"],
    ];
    for (const [card, bin] of proofPairs) {
      await page.locator(".proofread-quote", { hasText: card }).first().click();
      await page.locator(".proofread-bin", { hasText: bin }).first().click();
    }
    assert.equal(await page.locator(".proofread-confirm").isDisabled(), false, "六句都校对后可确认");
    await page.click(".proofread-confirm");
    await page.waitForSelector(".proofread-reading-close", { timeout: 10000 });
    await assertReadingStacked(page, "proofread");
    assert.match(await page.textContent(".proofread-reading-title"), /把知道的和不知道的分开/, "正确校对应成功");

    // 4 份玩法记录必须真的落进 Saves（record 回调）
    const records = await page.evaluate(() => ({
      timeline: window.Saves.getTimelineRecord("afterword_timeline"),
      triage: window.Saves.getTriageRecord("afterword_mailbox_triage"),
      wall: window.Saves.getWallRecord("afterword_wall"),
      proofread: window.Saves.getProofreadRecord("afterword_proofread"),
    }));
    assert.equal(records.timeline?.correct, true, "时间线记录应写入且 correct=true");
    assert.deepEqual(records.timeline?.order,
      ["festival_letter", "school_cleanup", "postcard_reply", "today_reply"]);
    assert.equal(records.triage?.correct, true, "分拣记录应写入且 correct=true");
    assert.deepEqual(records.triage?.assignment, { room: "space", step: "step", listen: "listen" });
    assert.equal(records.wall?.correct, true, "留言墙记录应写入且 correct=true");
    assert.deepEqual(records.wall?.assignment,
      { poster: "public", private: "private", unfinished: "hold", friend: "hold" });
    assert.equal(records.proofread?.correct, true, "校刊记录应写入且 correct=true");
    assert.deepEqual(records.proofread?.assignment, {
      senior_school: "fact", senior_return: "inference", senior_leave: "fact",
      anonymous_watch: "inference", sunian_gallery: "private", mailbox_answer: "inference",
    });

    await page.click(".proofread-reading-close");
    await waitNode(page, "afterword_proofread_clean");

    // 11) 收尾：afterword 结局屏
    assert.equal(await advanceTo(page, "afterword_ending"), "afterword_ending");
    await page.waitForSelector("#ending-screen:not(.hidden)", { timeout: 15000 });
    assert.match((await page.textContent("#ending-title"))?.trim() || "", /樱\s*海\s*以\s*后/);
    assert.equal(await page.evaluate(() => document.getElementById("ending-affection")?.hidden), true,
      "后日谈不应显示三线的心动小结");
    assert.match((await page.textContent("#ending-type"))?.trim() || "", /AFTERWORD/);
    assert.equal(await page.evaluate(() => window.Saves.isEndingUnlocked("afterword")), true,
      "afterword 应写入结局表");
    assert.deepEqual(errors, [], `页面不应有 JS 报错：${errors.join(" | ")}`);
  } finally {
    await browser.close();
  }
});

/* ===== 两封自由信的分支（三条 matchings + defaultReply）=====
   全链路只各回了一句；这里把 afterword_reply / afterword_mailbox_reply 的
   关键词表逐条走一遍，防止以后改文案时悄悄把某个分支变成不可达。
   输入都刻意只命中所属支的 2 个关键词（或一个都不命中），不靠配置顺序兜底。 */
const LETTER_CASES = [
  { node: "afterword_reply", label: "见面", input: "下次见。", branch: "afterword_reply_meet", matched: "reply_meet" },
  { node: "afterword_reply", label: "放手", input: "继续往前走吧。", branch: "afterword_reply_release", matched: "reply_release" },
  { node: "afterword_reply", label: "写下去", input: "我会写下一章。", branch: "afterword_reply_write", matched: "reply_write" },
  { node: "afterword_reply", label: "默认", input: "海边的风很凉。", branch: "afterword_reply_default", matched: "" },
  { node: "afterword_mailbox_reply", label: "留下", input: "可以先留下。", branch: "afterword_mailbox_stay", matched: "mailbox_stay" },
  { node: "afterword_mailbox_reply", label: "一步", input: "先试一步。", branch: "afterword_mailbox_step", matched: "mailbox_step" },
  { node: "afterword_mailbox_reply", label: "倾听", input: "我会听你说完。", branch: "afterword_mailbox_listen", matched: "mailbox_listen" },
  { node: "afterword_mailbox_reply", label: "默认", input: "海边的风很凉。", branch: "afterword_mailbox_default", matched: "" },
];

test(`后日谈两封自由信：三条分支 + 默认支都可达（${engineName}）`, { timeout: TEST_TIMEOUT.m3 }, async () => {
  const browser = await engine.launch(LAUNCH_OPTS);
  try {
    for (const [idx, c] of LETTER_CASES.entries()) {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      try {
        await bootReady(page);
        await page.evaluate(() => {
          window.Saves.unlockEnding("true_end");
          window.Engine.game.handleTitleAction("afterword");
        });
        await waitNode(page, "afterword_entry");
        await page.evaluate((node) => window.__game.gotoNode(node), c.node);
        await page.waitForSelector("#choices textarea", { timeout: 12000 });

        if (idx === 0) {
          // 首条顺带验一次空输入与 200 字上限，避免两条自由信各有各的边界
          await page.locator("#choices button", { hasText: "寄出" }).click();
          await page.waitForTimeout(150);
          assert.equal(await page.evaluate(() => window.__game.state.currentNode), c.node,
            "空输入不应离开信件节点");
          assert.equal((await page.textContent("#flash-hint"))?.trim(), "信件不能为空");
          await page.locator("#choices textarea").focus();
          await page.keyboard.insertText("想".repeat(250));
          assert.equal(await page.evaluate(() => document.querySelector("#choices textarea").value.length), 200,
            "后日谈自由信也应受 maxlength=200 约束");
        }

        await page.locator("#choices textarea").fill(c.input);
        await page.locator("#choices button", { hasText: "寄出" }).click();
        await waitNode(page, c.branch, 8000).catch(async () => {
          const cur = await page.evaluate(() => ({
            node: window.__game.state.currentNode,
            typing: window.__game.state.isTyping,
            choices: document.getElementById("choices")?.className,
            text: document.getElementById("dialog-text")?.textContent?.slice(0, 40),
          }));
          throw new Error(`[${c.label}] 期望 ${c.branch}，实际 ${JSON.stringify(cur)}`);
        });

        // 两封自由信都应留下信件记录（answers.content + answers.matched）
        const rec = await page.evaluate((id) => window.Saves.getLetter(id)?.answers, c.node);
        assert.ok(rec, `[${c.label}] 应写入信件记录`);
        assert.equal(rec.content, c.input, `[${c.label}] 信件内容应原样保存`);
        assert.ok(Array.isArray(rec.matched), `[${c.label}] 应记录命中的分支 id 数组`);
        if (c.matched) assert.equal(rec.matched[0], c.matched, `[${c.label}] 应落到 ${c.matched}`);
        else assert.deepEqual(rec.matched, [], `[${c.label}] 不命中任何关键词时应记空数组`);
        assert.deepEqual(errors, [], `[${c.label}] 页面不应有 JS 报错：${errors.join(" | ")}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
});
