/* 可访问性验收（v3.4.94）
   覆盖 17 条玩法路由的 Tab 入口、焦点顺序（无正 tabindex 覆盖）、
   focus-visible 可见焦点环、Esc 关闭全部浮层、8 个交互组件的 role/aria、
   正文对比度 ≥4.5:1、prefers-reduced-motion 关闭动画且流程可走。

   路由条数：17；通用检查：12 项。合计 29 条验收。
   运行：PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
         node tests/browser/pwa-a11y.e2e.mjs
*/
import { TEST_TIMEOUT } from "./test-timeouts.mjs";
import { chromiumLaunchOptions, findChromiumPath } from "./browser-paths.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
};

// 17 条玩法路由：与 tests/browser/lazy-csp.e2e.mjs 的 8 个动态 chunk 对齐。
const ROUTES = [
  { type: "postcard", node: "afterword_postcard" },
  { type: "triage", node: "afterword_mailbox_triage" },
  { type: "timecapsule", node: "d4_timecapsule" },
  { type: "mimic", node: "d5_mimic" },
  { type: "origami", node: "d6_origami" },
  { type: "jigsaw", node: "d15_jigsaw" },
  { type: "chess", node: "d15_chess" },
  { type: "astronomy", node: "d4_astronomy" },
  { type: "constellation", node: "d1_night_stars" },
  { type: "eclipse", node: "d10_eclipse" },
  { type: "tarot", node: "d3_tarot" },
  { type: "rubbing", node: "d3_rubbing" },
  { type: "decode", node: "d4_decode" },
  { type: "lock", node: "d6_lock" },
  { type: "pendulum", node: "d8_pendulum" },
  { type: "stamp", node: "d10_stamp" },
  { type: "doodle", node: "d2_library_doodle" },
];

let site;
let browser;
test.before(async () => {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = await readFile(join(ROOT, decodeURIComponent(pathname)));
      res.writeHead(200, {
        "content-type": MIME[extname(pathname)] || "application/octet-stream",
        "cache-control": "no-cache",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("not found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  site = {
    server,
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((done) => {
      server.closeAllConnections?.();
      server.close(() => done());
    }),
  };
  browser = await chromium.launch({ ...chromiumLaunchOptions(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
  });
});
test.after(async () => {
  await browser?.close();
  await site?.close();
});

async function openFresh(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    serviceWorkers: "block",
    ...options,
  });
  const page = await context.newPage();
  await page.goto(site.base + "/", { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 30_000 });
  await page.evaluate(() => {
    Saves.updateSetting("bgm", false);
    Saves.setFlag("tutorialSeen", true);
  });
  return { context, page };
}

async function bootRoute(page, route) {
  await page.evaluate((node) => {
    window.__game.backToTitle();
    window.__game.newGame();
    window.__game.gotoNode(node);
  }, route.node);
  await page.waitForSelector(`#${route.type}-layer`, { timeout: 15_000 });
  await page.waitForTimeout(120);
}

function focusablesInLayer(page, type) {
  return page.evaluate((kind) => {
    const layer = document.getElementById(`${kind}-layer`);
    const nodes = [...layer.querySelectorAll("a[href],button,input,select,textarea,[tabindex]")]
      .filter((node) => !node.disabled && node.offsetParent !== null
        && getComputedStyle(node).visibility !== "hidden");
    return nodes.map((node, index) => {
      const rect = node.getBoundingClientRect();
      return {
        index,
        tag: node.tagName.toLowerCase(),
        text: (node.getAttribute("aria-label") || node.textContent || node.value || "").trim().slice(0, 24),
        tabIndex: node.tabIndex,
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
  }, type);
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const node = document.activeElement;
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      tag: node.tagName.toLowerCase(),
      cls: String(node.className || ""),
      text: (node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 32),
      visible: rect.width > 0 && rect.height > 0,
      inGame: !!node.closest("#game"),
    };
  });
}

test("ROUTE TABS：17 条玩法路由 Tab 入口与焦点顺序", { timeout: TEST_TIMEOUT.m5 }, async () => {
  const { context, page } = await openFresh();
  let passed = 0;
  try {
    for (const route of ROUTES) {
      await bootRoute(page, route);
      const info = await focusablesInLayer(page, route.type);
      assert.ok(info.length > 0, `${route.type} 没有可聚焦控件`);
      assert.equal(info.some((item) => item.tabIndex > 0), false,
        `${route.type} 使用正 tabindex 打乱顺序：${JSON.stringify(info)}`);
      assert.equal(info.every((item) => item.width > 0 && item.height > 0), true,
        `${route.type} 有不可见但可聚焦的控件`);

      await page.evaluate((kind) => document.getElementById(`${kind}-layer`).focus(), route.type);
      await page.keyboard.press("Tab");
      const first = await activeInfo(page);
      assert.ok(first && first.visible, `${route.type} 第一次 Tab 没有落到可见控件`);
      assert.equal(first.inGame, true, `${route.type} Tab 逃出 #game：${JSON.stringify(first)}`);
      for (let i = 0; i < Math.min(4, info.length); i++) {
        await page.keyboard.press("Tab");
        const next = await activeInfo(page);
        assert.ok(next && next.visible && next.inGame,
          `${route.type} 第 ${i + 2} 次 Tab 焦点异常：${JSON.stringify(next)}`);
      }
      passed++;
      console.log(`ROUTE_TAB ${route.type} ok：${info.length} 个可聚焦控件，首焦点 ${first.tag}`);
    }
    assert.equal(passed, 17, `17 条路由只通过 ${passed} 条`);
    console.log(`ROUTE_TABS ${passed}/17`);
  } finally {
    await context.close();
  }
});

test("A11Y-01 focus-visible：标题按钮焦点环可见", async () => {
  const { context, page } = await openFresh();
  try {
    await page.locator('#title-screen [data-action="new"]').focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => {
      const node = document.activeElement;
      const style = getComputedStyle(node);
      return {
        visible: node.matches(":focus-visible"),
        width: parseFloat(style.outlineWidth) || 0,
        style: style.outlineStyle,
        color: style.outlineColor,
      };
    });
    assert.equal(ring.visible, true, "标题按钮未命中 :focus-visible");
    assert.ok(ring.width >= 2 && ring.style !== "none", `焦点环不可见：${JSON.stringify(ring)}`);
    console.log(`A11Y_FOCUS title ok：outline ${ring.width}px ${ring.color}`);
  } finally {
    await context.close();
  }
});

test("A11Y-02 focus-visible：通用浮层关闭按钮焦点环可见", async () => {
  const { context, page } = await openFresh();
  try {
    await page.evaluate(() => window.__game.openOverlay("config"));
    await page.waitForSelector("#overlay:not(.hidden)");
    await page.locator(".overlay-close").focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => {
      const node = document.activeElement;
      const style = getComputedStyle(node);
      return { label: node.getAttribute("aria-label"), visible: node.matches(":focus-visible"),
        width: parseFloat(style.outlineWidth) || 0, style: style.outlineStyle };
    });
    assert.equal(ring.label, "关闭浮层");
    assert.equal(ring.visible, true);
    assert.ok(ring.width >= 2 && ring.style !== "none", `关闭按钮焦点环不可见：${JSON.stringify(ring)}`);
    console.log(`A11Y_FOCUS overlay ok：outline ${ring.width}px`);
  } finally {
    await context.close();
  }
});

test("A11Y-03 focus-visible：塔罗牌堆键盘焦点环可见", async () => {
  const { context, page } = await openFresh();
  try {
    await bootRoute(page, { type: "tarot", node: "d3_tarot" });
    await page.locator(".tarot-deck-stack").focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => {
      const node = document.activeElement;
      const style = getComputedStyle(node);
      return { role: node.getAttribute("role"), label: node.getAttribute("aria-label"),
        visible: node.matches(":focus-visible"), width: parseFloat(style.outlineWidth) || 0,
        style: style.outlineStyle };
    });
    assert.equal(ring.role, "button");
    assert.equal(ring.label, "抽一张塔罗牌");
    assert.equal(ring.visible, true);
    assert.ok(ring.width >= 2 && ring.style !== "none", `牌堆焦点环不可见：${JSON.stringify(ring)}`);
    console.log(`A11Y_FOCUS tarot ok：outline ${ring.width}px`);
  } finally {
    await context.close();
  }
});

test("A11Y-04 Esc：通用浮层关闭并回到触发焦点", async () => {
  const { context, page } = await openFresh();
  try {
    await page.locator('#title-screen [data-action="load"]').focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("#overlay:not(.hidden)");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("overlay").classList.contains("hidden"), null, { timeout: 5000 });
    const focus = await page.evaluate(() => document.activeElement?.getAttribute("data-action") || document.activeElement?.id);
    assert.equal(focus, "load", `关闭后焦点未回到触发按钮：${focus}`);
    console.log("A11Y_ESC overlay ok：hidden 且焦点回到 load");
  } finally {
    await context.close();
  }
});

test("A11Y-05 Esc：GameKit 玩法浮层关闭", async () => {
  const { context, page } = await openFresh();
  try {
    await bootRoute(page, { type: "postcard", node: "afterword_postcard" });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.getElementById("postcard-layer"), null, { timeout: 5000 });

    // 说明栏是 layer 的兄弟节点，焦点在说明栏时 Esc 也必须退出。
    await bootRoute(page, { type: "postcard", node: "afterword_postcard" });
    await page.locator(".game-help-bar .gh-toggle").focus();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.getElementById("postcard-layer"), null, { timeout: 5000 });
    console.log("A11Y_ESC gamekit ok：layer 内与说明栏 Esc 都移除 postcard-layer");
  } finally {
    await context.close();
  }
});

test("A11Y-06 Esc：基础小游戏浮层关闭", async () => {
  const { context, page } = await openFresh();
  try {
    await page.evaluate(() => {
      window.__game.newGame();
      window.__game.gotoNode("d3_xiazhi_minigame");
    });
    await page.waitForSelector(".mg-overlay", { timeout: 15000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector(".mg-overlay"), null, { timeout: 5000 });
    console.log("A11Y_ESC minigame ok：mg-overlay 已移除");
  } finally {
    await context.close();
  }
});

test("A11Y-07 Esc：CG 查看器关闭", async () => {
  const { context, page } = await openFresh();
  try {
    await page.evaluate(() => {
      Saves.unlockCG("cg_letter");
      window.__game.openCgViewer("cg_letter");
    });
    await page.waitForSelector(".cg-viewer-layer");
    const labelledby = await page.locator(".cg-viewer-layer").getAttribute("aria-labelledby");
    assert.equal(labelledby, "cg-viewer-title");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector(".cg-viewer-layer"), null, { timeout: 5000 });
    console.log("A11Y_ESC cg ok：cg-viewer-layer 已移除");
  } finally {
    await context.close();
  }
});

test("A11Y-08 八个交互组件 role/aria 正确", async () => {
  const { context, page } = await openFresh();
  try {
    const base = await page.evaluate(() => {
      const read = (selector, attrs) => {
        const node = document.querySelector(selector);
        if (!node) return null;
        return Object.fromEntries(attrs.map((attr) => [attr, node.getAttribute(attr)]));
      };
      return {
        topbar: read("#top-bar", ["role", "aria-label"]),
        title: read("#title-screen", ["role", "aria-label"]),
        titleMenu: read(".title-menu", ["role", "aria-label"]),
        dialog: read("#dialog-box", ["role", "aria-label"]),
        choices: read("#choices", ["role", "aria-label"]),
      };
    });
    assert.deepEqual(base.topbar, { role: "navigation", "aria-label": "游戏菜单" });
    assert.deepEqual(base.title, { role: "region", "aria-label": "标题画面" });
    assert.deepEqual(base.titleMenu, { role: "group", "aria-label": "标题菜单" });
    assert.deepEqual(base.dialog, { role: "dialog", "aria-label": "剧情对白" });
    assert.deepEqual(base.choices, { role: "group", "aria-label": "剧情选项" });

    await page.evaluate(() => window.__game.openOverlay("config"));
    await page.waitForSelector("#overlay:not(.hidden)");
    const overlay = await page.evaluate(() => {
      const node = document.getElementById("overlay");
      return { role: node.getAttribute("role"), modal: node.getAttribute("aria-modal"),
        labelledby: node.getAttribute("aria-labelledby"),
        labelText: document.getElementById(node.getAttribute("aria-labelledby"))?.textContent };
    });
    assert.deepEqual(overlay, { role: "dialog", modal: "true", labelledby: "overlay-title", labelText: "设置" });
    await page.evaluate(() => window.__game.closeOverlay());

    await bootRoute(page, { type: "postcard", node: "afterword_postcard" });
    const help = await page.evaluate(() => {
      const node = document.querySelector(".game-help-bar");
      return { role: node?.getAttribute("role"), label: node?.getAttribute("aria-label") };
    });
    assert.deepEqual(help, { role: "region", label: "玩法说明" });

    await page.evaluate(() => {
      window.__game.backToTitle();
      window.__game.newGame();
      window.__game.gotoNode("d3_xiazhi_minigame");
    });
    await page.waitForSelector(".mg-overlay");
    const mg = await page.evaluate(() => {
      const node = document.querySelector(".mg-overlay");
      return { role: node.getAttribute("role"), modal: node.getAttribute("aria-modal"),
        labelledby: node.getAttribute("aria-labelledby"),
        labelText: document.getElementById(node.getAttribute("aria-labelledby"))?.textContent };
    });
    assert.equal(mg.role, "dialog");
    assert.equal(mg.modal, "true");
    assert.ok(mg.labelledby && mg.labelText, `小游戏标题关联缺失：${JSON.stringify(mg)}`);

    await page.evaluate(() => {
      document.querySelector(".mg-overlay")?.remove();
      Saves.unlockCG("cg_letter");
      window.__game.openCgViewer("cg_letter");
    });
    await page.waitForSelector(".cg-viewer-layer");
    const cg = await page.evaluate(() => {
      const node = document.querySelector(".cg-viewer-layer");
      return { role: node.getAttribute("role"), modal: node.getAttribute("aria-modal"),
        labelledby: node.getAttribute("aria-labelledby"),
        labelText: document.getElementById(node.getAttribute("aria-labelledby"))?.textContent };
    });
    assert.equal(cg.role, "dialog");
    assert.equal(cg.modal, "true");
    assert.ok(cg.labelledby && cg.labelText, `CG 标题关联缺失：${JSON.stringify(cg)}`);
    console.log("A11Y_COMPONENTS 8/8：topbar/title/titleMenu/dialog/choices/overlay/help/mg/cg");
  } finally {
    await context.close();
  }
});

test("A11Y-09 正文对比度 ≥4.5:1", async () => {
  const { context, page } = await openFresh();
  try {
    const measure = () => page.evaluate(() => {
      const parse = (value) => {
        const m = value.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const parts = m[1].split(",").map((v) => parseFloat(v.trim()));
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
      };
      const composite = (fg, bg) => ({
        r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
        g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
        b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
      });
      const lum = (c) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
      };
      const ratio = (a, b) => {
        const x = lum(a); const y = lum(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const check = (selector, bg, label) => {
        const node = document.querySelector(selector);
        if (!node) return { label, error: "missing" };
        const fg = parse(getComputedStyle(node).color);
        const color = composite(fg, parse(bg));
        return { label, ratio: Math.round(ratio(color, parse(bg)) * 100) / 100 };
      };
      return [
        check("#dialog-text", "rgb(20,18,32)", "对白正文"),
        check(".title-sub", "rgb(90,58,90)", "标题副题"),
        check(".title-en", "rgb(90,58,90)", "标题英文"),
      ];
    });

    const contrast = await measure();
    await page.evaluate(() => window.__game.openOverlay("about"));
    await page.waitForSelector("#overlay:not(.hidden)");
    contrast.push(...await page.evaluate(() => {
      const node = document.querySelector("#overlay-body p");
      const parse = (value) => {
        const m = value.match(/rgba?\(([^)]+)\)/);
        const parts = m[1].split(",").map((v) => parseFloat(v.trim()));
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
      };
      const bg = { r: 20, g: 18, b: 32, a: 1 };
      const fg = parse(getComputedStyle(node).color);
      const c = { r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
        g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
        b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)) };
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const x = lum(c), y = lum(bg);
      return [{ label: "关于页正文", ratio: Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100 }];
    }));

    await page.evaluate(() => {
      window.__game.closeOverlay();
      window.__game.newGame();
      window.__game.gotoNode("d3_xiazhi_minigame");
    });
    await page.waitForSelector(".mg-overlay");
    contrast.push(...await page.evaluate(() => {
      const node = document.querySelector(".mg-hint");
      const parse = (value) => {
        const m = value.match(/rgba?\(([^)]+)\)/);
        const parts = m[1].split(",").map((v) => parseFloat(v.trim()));
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
      };
      const bg = { r: 20, g: 18, b: 32, a: 1 };
      const fg = parse(getComputedStyle(node).color);
      const c = { r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
        g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
        b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)) };
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const x = lum(c), y = lum(bg);
      return [{ label: "小游戏提示", ratio: Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100 }];
    }));

    for (const item of contrast) {
      assert.ok(!item.error, `${item.label} 元素不存在`);
      assert.ok(item.ratio >= 4.5, `${item.label} 对比度 ${item.ratio}:1 < 4.5:1`);
    }
    console.log("A11Y_CONTRAST " + contrast.map((item) => `${item.label} ${item.ratio}`).join("；"));
  } finally {
    await context.close();
  }
});

test("A11Y-10 reduced-motion：动画/过渡关闭且剧情仍可走", async () => {
  const { context, page } = await openFresh({ reducedMotion: "reduce" });
  try {
    const styles = await page.evaluate(() => ({
      bg: getComputedStyle(document.getElementById("bg-layer")).transitionDuration,
      titleButton: getComputedStyle(document.querySelector(".title-menu button")).transitionDuration,
      anim: getComputedStyle(document.querySelector(".title-menu button")).animationName,
    }));
    assert.equal(styles.anim, "none", "按钮动画未关闭");
    assert.ok(styles.bg.split(",").every((value) => parseFloat(value) === 0), `背景过渡未关闭：${styles.bg}`);
    assert.ok(styles.titleButton.split(",").every((value) => parseFloat(value) === 0), `按钮过渡未关闭：${styles.titleButton}`);
    await page.evaluate(() => window.__game.newGame());
    await page.waitForFunction(() => window.__game.state.inGame === true, null, { timeout: 15000 });
    await page.waitForFunction(() => (document.getElementById("dialog-text")?.textContent || "").length > 0,
      null, { timeout: 15000 });
    const flow = await page.evaluate(() => ({
      inGame: window.__game.state.inGame,
      titleHidden: document.getElementById("title-screen").classList.contains("hidden"),
      text: document.getElementById("dialog-text").textContent.trim().slice(0, 20),
    }));
    assert.equal(flow.inGame, true);
    assert.equal(flow.titleHidden, true);
    assert.ok(flow.text.length > 0, "减动效下对白没有出现");
    console.log("A11Y_REDUCED_MOTION ok：transition=0s、animation=none、对白首屏可读");
  } finally {
    await context.close();
  }
});

test("A11Y-11 浮层焦点陷阱：Tab 不逃到背景", async () => {
  const { context, page } = await openFresh();
  try {
    await page.evaluate(() => window.__game.openOverlay("config"));
    await page.waitForSelector("#overlay:not(.hidden)");
    const focusables = await page.evaluate(() => [...document.querySelectorAll("#overlay button, #overlay [href], #overlay input, #overlay select, #overlay [tabindex]:not([tabindex='-1'])")]
      .filter((node) => !node.disabled && node.offsetParent !== null).length);
    assert.ok(focusables > 1, "浮层可聚焦控件不足，无法验证焦点陷阱");
    for (let i = 0; i < focusables + 3; i++) await page.keyboard.press("Tab");
    const escaped = await page.evaluate(() => !document.getElementById("overlay").contains(document.activeElement));
    assert.equal(escaped, false, "Tab 焦点逃出了通用浮层");
    console.log(`A11Y_FOCUS_TRAP ok：${focusables} 个控件循环`);
  } finally {
    await context.close();
  }
});

test("A11Y-12 普通模式下焦点顺序不被 CSS 改变", async () => {
  const { context, page } = await openFresh();
  try {
    const positive = await page.evaluate(() => [...document.querySelectorAll("[tabindex]")]
      .map((node) => Number(node.getAttribute("tabindex")))
      .filter((value) => value > 0));
    assert.deepEqual(positive, [], `存在正 tabindex：${positive.join(",")}`);
    console.log("A11Y_TABINDEX ok：无正 tabindex");
  } finally {
    await context.close();
  }
});
