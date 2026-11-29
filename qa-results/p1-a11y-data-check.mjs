/* 樱时信笺 · P1 键盘无障碍 / 减少动效 / 存档导入导出 / 多标签（内部技术测试）
 * 覆盖：
 *   A. 键盘：方向键移焦、Enter/Space 确认、数字键快选、Escape 关浮层
 *   B. 减少动效：设置项 reduceMotion + 系统 prefers-reduced-motion 双通道；粒子应停、剧情仍可推进
 *   C. 存档导入导出：导出结构、往返恢复、损坏/数组/空体/高版本/未知键全部拒绝且不破坏现有存档
 *   D. 多标签：B 读 A 的槽位、B 写入后 A 刷新读到新值、无控制台错误
 * 运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright node qa-results/p1-a11y-data-check.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 42310 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 390, height: 844 };
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg",
};

const server = createServer(async (req, res) => {
  const pathname = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(pathname)));
    res.writeHead(200, { "content-type": MIME[extname(pathname)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(PORT, resolve));

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`[p1] 通过：${name}`);
  } catch (err) {
    failures.push(`${name} → ${err.message}`);
    console.log(`[p1] 失败：${name} → ${err.message}`);
  }
}

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  const hookErrors = (p, tag) => {
    p.on("pageerror", (err) => errors.push(`${tag} pageerror: ${err.message}`));
    p.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("Navigated away from page")) errors.push(`${tag} console: ${msg.text()}`);
    });
  };
  hookErrors(page, "A");

  const boot = async (p) => {
    await p.goto(`${BASE}/`, { waitUntil: "load", timeout: 60000 });
    await p.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
    await p.evaluate(() => {
      Saves.updateSetting("bgm", false);
      Saves.updateSetting("sfxVolume", 0);
      Saves.setFlag("tutorialSeen", true);
      window.__game.newGame();
    });
    await p.waitForFunction(() => !document.getElementById("dialog-box").classList.contains("hidden"), null, { timeout: 15000 });
  };
  const gotoChoice = async (p, id = "day2_choice") => {
    await p.evaluate((nodeId) => { window.__game.gotoNode(nodeId); }, id);
    await p.waitForSelector("#choices button", { timeout: 15000 });
  };

  await boot(page);

  // A. 键盘无障碍
  await check("键盘：方向键把焦点移进选项", async () => {
    await gotoChoice(page);
    await page.keyboard.press("ArrowDown");   // 从无焦点进入第 1 项
    const first = await page.evaluate(() => document.activeElement?.textContent || "");
    await page.keyboard.press("ArrowDown");   // 第 2 项
    const second = await page.evaluate(() => document.activeElement?.textContent || "");
    assert.ok(first.length > 0, "第一次方向键后应聚焦选项");
    assert.notEqual(first, second, "第二次方向键应移动到另一个选项");
  });

  await check("键盘：Enter 确认并推进剧情", async () => {
    const before = await page.evaluate(() => window.__game.state.currentNode);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__game.state.currentNode);
    assert.notEqual(after, before, `Enter 后节点未变化（仍为 ${before}）`);
  });

  await check("键盘：数字键 1 快选", async () => {
    await gotoChoice(page);
    const before = await page.evaluate(() => window.__game.state.currentNode);
    await page.keyboard.press("1");
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__game.state.currentNode);
    assert.notEqual(after, before, "数字键 1 未触发选项");
  });

  await check("键盘：Escape 关闭设置浮层", async () => {
    await page.click('[data-menu="config"]');
    await page.waitForFunction(() => !document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
  });

  await check("无障碍树：选项暴露为带名称的 button，容器有 aria-live", async () => {
    await gotoChoice(page);
    const client = await context.newCDPSession(page);
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    const names = nodes
      .filter((n) => n.role?.value === "button" && n.name?.value)
      .map((n) => n.name.value);
    const expected = ["图书馆（林诗雨）", "操场（夏织）", "美术室（苏念）", "天台透气"];
    for (const name of expected) {
      assert.ok(names.some((n) => n.includes(name)), `无障碍树缺少选项「${name}」，实际：${names.slice(0, 12).join(" / ")}`);
    }
    const live = await page.getAttribute("#choices", "aria-live");
    assert.equal(live, "polite", `#choices aria-live=${live}`);
  });

  // B. 减少动效：设置通道
  await check("减少动效（设置）：body 挂 reduce-motion 且过渡被压到 0.001s", async () => {
    // 走真实 UI 路径：打开设置 → 选「开启」→ 触发 change（直接改 Saves 不会调 applyUiSettings）
    await page.click('[data-menu="config"]');
    await page.waitForSelector("#cfg-reducemotion", { timeout: 5000 });
    await page.selectOption("#cfg-reducemotion", "true");
    await page.waitForTimeout(200);
    const state = await page.evaluate(() => {
      const on = document.body.classList.contains("reduce-motion");
      const btn = document.querySelector("#choices button") || document.querySelector(".title-menu button") || document.body;
      const style = getComputedStyle(btn);
      return { on, duration: style.transitionDuration, anim: style.animationDuration };
    });
    assert.equal(state.on, true, "body 未加 reduce-motion");
    assert.ok(state.duration.includes("0.001s") || state.anim.includes("0.001s"), `过渡/动画未被压缩：${state.duration} / ${state.anim}`);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
  });

  await check("减少动效（设置）：剧情仍可推进", async () => {
    await gotoChoice(page, "day2_choice");
    const before = await page.evaluate(() => window.__game.state.currentNode);
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.__game.state.currentNode);
    assert.notEqual(after, before, "减少动效下剧情未推进");
    await page.evaluate(() => { Saves.updateSetting("reduceMotion", false); });
  });

  // B2. 减少动效：系统通道（媒体查询 + 粒子画布应保持全透明）
  await check("减少动效（系统）：新建上下文即声明 reduce，粒子不绘制", async () => {
    // 系统偏好必须在页面加载时就存在：引擎只在启动/换场景时读 matchMedia，
    // 中途改偏好不会立刻停掉已在跑的粒子（已知行为，不算缺陷）。
    const ctx2 = await browser.newContext({
      viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: "reduce",
    });
    const p2 = await ctx2.newPage();
    hookErrors(p2, "RM");
    await boot(p2);
    const matched = await p2.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    assert.equal(matched, true, "上下文的 reduce 媒体查询未生效");
    await p2.evaluate(() => { window.__game.gotoNode("d2_library_1"); });
    await p2.waitForTimeout(1000);
    const alpha = await p2.evaluate(() => {
      const canvas = document.getElementById("particles");
      const ctx = canvas.getContext("2d");
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      for (let i = 3; i < data.length; i += 4) sum += data[i];
      return sum;
    });
    assert.equal(alpha, 0, `粒子画布仍有像素，alpha 合计 ${alpha}`);
    await ctx2.close();
  });

  await check("键盘：菜单按钮仍走原生激活（修复未抢走 Enter）", async () => {
    await page.evaluate(() => window.__game.newGame());
    await page.waitForTimeout(300);
    await page.focus('[data-menu="config"]');
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
  });

  // C. 存档导入导出
  await check("导出：结构与 schemaVersion 合法", async () => {
    await page.evaluate(() => window.__game.gotoNode("d2_library_1"));
    const exported = await page.evaluate(() => {
      window.__game.saveToSlot(3);
      return Saves.exportData();
    });
    assert.ok(Number.isInteger(exported.schemaVersion), "schemaVersion 不是整数");
    assert.equal(typeof exported.records, "object", "records 不是对象");
    assert.ok(Object.keys(exported.records).length > 0, "导出没有记录");
  });

  await check("导入：完整往返后槽位节点一致", async () => {
    const result = await page.evaluate(() => {
      const payload = Saves.exportData();
      const saved = Saves.load(3)?.nodeId;
      // 先破坏再导入，确保恢复来自备份
      Saves.deleteSave(3);
      const ok = Saves.importData(payload);
      return { ok, saved, restored: Saves.load(3)?.nodeId };
    });
    assert.equal(result.ok, true, "合法备份被拒");
    assert.equal(result.restored, result.saved, `导入后节点不一致：${result.saved} → ${result.restored}`);
  });

  await check("导入：损坏 / 数组 / 空体 / 高版本 / 未知键全部拒绝且不破坏存档", async () => {
    const result = await page.evaluate(() => {
      const before = Saves.load(3)?.nodeId || null;
      const payload = Saves.exportData();
      const bad = [
        "not-json",
        [],
        {},
        null,
        { ...payload, schemaVersion: payload.schemaVersion + 1 },
        { schemaVersion: payload.schemaVersion, records: { evil_key: 1 } },
      ];
      const accepted = bad.map((item) => Saves.importData(item));
      return { accepted, before, after: Saves.load(3)?.nodeId || null };
    });
    assert.deepEqual(result.accepted, [false, false, false, false, false, false], `有非法备份被接受：${JSON.stringify(result.accepted)}`);
    assert.equal(result.after, result.before, "非法导入破坏了现有存档");
  });

  // D. 多标签
  await check("多标签：B 能读到 A 写入的槽位", async () => {
    const b = await context.newPage();
    hookErrors(b, "B");
    await boot(b);
    const seen = await b.evaluate(() => Saves.load(3)?.nodeId || null);
    const expect = await page.evaluate(() => Saves.load(3)?.nodeId || null);
    assert.ok(expect, "A 的槽位为空，无法比对");
    assert.equal(seen, expect, `B 读到 ${seen}，A 为 ${expect}`);
    await b.close();
  });

  await check("多标签：B 覆盖写入后 A 刷新读到新节点", async () => {
    const b = await context.newPage();
    hookErrors(b, "B2");
    await boot(b);
    await b.evaluate(() => { window.__game.gotoNode("d2_library_1"); window.__game.saveToSlot(3); });
    await page.reload({ waitUntil: "load" });
    await page.waitForFunction(() => typeof Saves !== "undefined" && window.__game, null, { timeout: 30000 });
    const after = await page.evaluate(() => Saves.load(3)?.nodeId || null);
    assert.equal(after, "d2_library_1", `A 刷新后读到 ${after}`);
    await b.close();
  });

  await check("控制台：全程无错误", async () => {
    assert.deepEqual(errors, [], errors.slice(0, 3).join(" | "));
  });

  console.log(`[p1] 结果：通过 ${passed} 项，失败 ${failures.length} 项`);
  if (failures.length) {
    console.log(failures.map((line) => `[p1] - ${line}`).join("\n"));
    process.exitCode = 1;
  }
  await context.close();
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
