import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const fontsCore = fs.readFileSync(new URL("../css/fonts-core.css", import.meta.url), "utf8");
const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const engineTitle = fs.readFileSync(new URL("../js/engine-title.js", import.meta.url), "utf8");
const bootTitle = fs.readFileSync(new URL("../js/boot-title.js", import.meta.url), "utf8");
const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
const minigames = fs.readFileSync(new URL("../js/minigames.js", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const swRegister = fs.readFileSync(new URL("../js/sw-register.js", import.meta.url), "utf8");
const perfMark = fs.readFileSync(new URL("../js/perf-mark.js", import.meta.url), "utf8");
const coldTool = fs.readFileSync(new URL("../tools/cold-connection.mjs", import.meta.url), "utf8");
const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
const packageJson = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const version = fs.readFileSync(new URL("../VERSION", import.meta.url), "utf8").trim();

// v3.5.10 契约：stopBgm 不能反过来创建 BGM 缓存。
// BGM 关闭时 playBgmForScene() 会调用 stopBgm()；若内部仍走 ensureBgmTracks()，
// 会在“关闭 BGM”的场景创建 5 个 audio 元素并常驻。
test("stopBgm 不在 BGM 关闭时创建 audio 缓存", () => {
  const block = engine.match(/function stopBgm\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(block, "engine.js 找不到 stopBgm()");
  // 去掉注释后再断言，避免“说明文字里提到 ensureBgmTracks”被误判。
  const code = block[1].replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /ensureBgmTracks\s*\(/, "stopBgm 不得调用 ensureBgmTracks()，否则 BGM 关闭仍会创建 5 个 audio");
  assert.match(code, /if \(bgmTracks\)/, "stopBgm 应只在 bgmTracks 已存在时遍历释放");
});

// v3.4.87：CDN 门禁负例夹具。用临时 git 仓库构造可控的 commit/资产，
// 这样“tag / 只改 chunk / commit 不存在”都能在 npm test 里稳定复现，
// 不依赖线上 CDN 或真实仓库历史。
function cdnFixture({ assetBase }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-cdn-"));
  const jsDir = path.join(dir, "js");
  fs.mkdirSync(jsDir);
  fs.writeFileSync(path.join(dir, "VERSION"), "9.9.9\n");
  const files = ["main.bundle.js"];
  for (const [i, name] of files.entries()) fs.writeFileSync(path.join(jsDir, name), `// fixture ${i}\n`);
  const manifest = {
    version: "9.9.9",
    assetBase,
    bundles: {
      app: files.map((file) => ({ file: `js/${file}` })),
    },
  };
  fs.writeFileSync(path.join(jsDir, "build-manifest.json"), JSON.stringify(manifest, null, 2));
  const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  assert.equal(git("init", "-q").status, 0);
  assert.equal(git("config", "user.email", "test@example.invalid").status, 0);
  assert.equal(git("config", "user.name", "CDN Fixture").status, 0);
  assert.equal(git("add", ".").status, 0);
  assert.equal(git("commit", "-qm", "fixture").status, 0);
  const commit = git("rev-parse", "HEAD").stdout.trim().slice(0, 7);
  const hash = createHash("sha256");
  for (const name of files) hash.update(fs.readFileSync(path.join(jsDir, name)));
  return { dir, commit, bundleHash: hash.digest("hex") };
}

function runCdnRelease(fixture) {
  return spawnSync("python3", ["tools/check_cdn_release.py", "--root", fixture.dir], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
}

function runDeployCds(fixture, { page, manifest } = {}) {
  const pageFile = path.join(fixture.dir, "page.html");
  fs.writeFileSync(pageFile, page ?? "<html><body>no chunk</body></html>");
  if (manifest) fs.writeFileSync(path.join(fixture.dir, "js", "build-manifest.json"), JSON.stringify(manifest, null, 2));
  return spawnSync("bash", ["tools/check_deploy_cds.sh", "https://example.invalid", pageFile], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
    env: { ...process.env, MANIFEST_PATH: path.join(fixture.dir, "js", "build-manifest.json") },
  });
}

function runProbeAlert(items) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gayme-probe-")), "history.json");
  fs.writeFileSync(file, JSON.stringify(items));
  return spawnSync("python3", ["tools/probe_cdn.py", "--alert-dry-run", "--history", file], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
}

test("版本和静态资源一致", () => {
  assert.match(html, new RegExp(`v${version.replaceAll(".", "\\.")}`));
  assert.match(engine, new RegExp(`v${version.replaceAll(".", "\\.")}`));
  assert.equal(packageJson.version, version);
  // v3.4.99：计时器前移到 main 的 perf-mark.js（只写 performance timeline，不接第三方）
  assert.match(perfMark, /performance\.mark\("gayme:" \+ name\)/);
  assert.match(perfMark, /"first-image"/);
  assert.match(perfMark, /"story-first-image"/);
  assert.match(engineTitle, /__gaymeMark\?\.\("first-screen-js"\)/);
  assert.match(engineTitle, /"interactive"/);
  assert.match(engine, /story-first-image/);
  assert.match(coldTool, /--flow/);
  assert.match(coldTool, /STORY_FLOW_NO_IMAGE/);
  for (const asset of ["favicon.svg", "js/boot-title.js", "js/title.bundle.js", "js/saves.js", "js/script.js", "js/minigames.js", "js/game-help.js", "js/gamekit.js", "js/games/lazy-loader.js", "js/games/afterword.js", "js/games/senses.js", "js/games/craft.js", "js/games/nature.js", "js/games/perception.js", "js/games/mechanism.js", "js/games/imagery.js", "js/games/direct.js", "js/ui/panels.js", "js/engine-title.js", "js/engine.js", "css/style.css", "css/games.css", "fonts/NotoSerifSC-Regular.woff2", "fonts/NotoSerifSC-Bold.woff2", "audio/bgm/daily.ogg", "audio/bgm/bright.ogg", "audio/bgm/sad.ogg", "audio/bgm/calm.ogg", "audio/bgm/active.ogg", "assets/cg/cg_meet_shiyu.webp", "assets/cg/cg_meet_xiazhi.webp", "assets/cg/cg_meet_sunian.webp", "assets/cg/cg_letter.webp", "assets/cg/cg_sportsmeet.webp", "assets/cg/cg_festival.webp", "assets/cg/cg_shiyu_good.webp", "assets/cg/cg_xiazhi_good.webp", "assets/cg/cg_sunian_good.webp", "assets/cg/cg_senior_shadow.webp", "assets/cg/cg_true.webp"]) {
    assert.equal(fs.existsSync(new URL(`../${asset}`, import.meta.url)), true, asset);
  }
});

// v3.5.66：BGM 统一压到 96kbps Vorbis，锁定体积预算，避免后续素材回退成大文件。
test("BGM 体积预算与版本化缓存契约", () => {
  const names = ["daily", "bright", "sad", "calm", "active"];
  let total = 0;
  for (const name of names) {
    const size = fs.statSync(new URL(`../audio/bgm/${name}.ogg`, import.meta.url)).size;
    total += size;
    assert.ok(size <= 1.2 * 1024 * 1024, `${name}.ogg 超过 1.2MiB：${size}`);
  }
  assert.ok(total <= 5 * 1024 * 1024, `BGM 总体积超过 5MiB：${total}`);
  assert.match(engine, /audio\/bgm\/daily\.ogg\?v=\$\{GAME_VERSION\}/, "BGM 地址必须带运行时版本串");
  const mediaCache = fs.readFileSync(new URL("../js/media-cache.js", import.meta.url), "utf8");
  assert.match(mediaCache, /audio\\\/bgm/, "媒体缓存必须单独处理 BGM 查询串");
});

test("标题包预加载，且不保留 jsDelivr 死预连接", () => {
  // v3.5.64：title.bundle 仍由 main 在 boot 后动态执行，但网络传输提前到 preload，
  // 与 main/CSS 并行；crossorigin 必须与动态脚本一致，否则会重复下载。
  const block = html.split("<!-- build:preload:start -->")[1]?.split("<!-- build:preload:end -->")[0] || "";
  const v = version.replaceAll(".", "\\.");
  assert.match(
    block,
    new RegExp(`<link rel="preload" href="js/title\\.bundle\\.js\\?v=${v}(?:-[0-9a-f]{8})?" as="script" crossorigin="anonymous" fetchpriority="low">`),
    "缺少 title.bundle.js 的匹配 preload",
  );
  assert.match(block, /js\/main\.bundle\.js\?v=/, "main preload 不应被 title preload 替换");
  assert.ok(
    block.indexOf("main.bundle.js") < block.indexOf("title.bundle.js"),
    "main preload 必须排在 title preload 前面",
  );
  assert.doesNotMatch(
    html,
    /rel="(?:preconnect|dns-prefetch)"[^>]*cdn\.jsdelivr\.net/,
    "当前构建不请求 jsDelivr，不应保留死预连接",
  );
  // v3.5.75：压缩库懒加载块不进首屏 preload，只在 boot 后 idle 预取。
  assert.doesNotMatch(block, /fflate\.bundle\.js/, "fflate 懒加载块不得进首屏 preload");
  assert.equal(fs.existsSync(new URL("../js/fflate.bundle.js", import.meta.url)), true, "缺少 js/fflate.bundle.js");
  assert.match(engineTitle, /fflate\.bundle\.js/, "title 包必须包含 fflate 懒加载预取");
});

// v3.5.68：首帧预取 post/engine 字节；预取不得执行脚本或切完整 CSS。
test("首帧预取 post/engine，且不提前执行", () => {
  const block = bootTitle.split("function prefetchGame(trigger)")[1]?.split("function schedulePrefetchGame(early)")[0] || "";
  assert.ok(block, "缺少 prefetchGame(trigger) 实现");
  assert.match(block, /link\.rel = "preload"/, "必须使用 rel=preload");
  assert.match(block, /js\/post\.bundle\.js\?v=/, "必须预取 post.bundle");
  assert.match(block, /js\/engine\.bundle\.js\?v=/, "必须预取 engine.bundle");
  assert.match(block, /fetchpriority", "low"/, "预取必须低优先级");
  assert.match(block, /document\.head\.appendChild\(link\)/, "预取链接必须挂到 head");
  assert.doesNotMatch(block, /ensureGame\(|activateAsyncCss\(|injectScript\(/, "预取不得执行脚本/切 CSS");
  assert.match(block, /sakuraPrefetchTrigger/, "预取链接必须标记触发阶段");
  assert.match(bootTitle, /schedulePrefetchGame\(true\)/, "首帧必须安排预取");
  assert.match(bootTitle, /requestAnimationFrame/, "首帧触发必须等 rAF");
  assert.match(bootTitle, /requestIdleCallback/, "预取必须走 idle");
  assert.match(bootTitle, /prefetch=title|prefetchMode/, "必须保留 title 触发的 A/B 入口");
  assert.match(engineTitle, /__sakuraSchedulePrefetchGame/, "title 包必须只调用 main 的首帧预取入口");
  assert.match(engineTitle, /__SAKURA_GAME_LOADING__/, "正式加载必须让在途预取让路");
  assert.match(perfMark, /"prefetch-game"/, "计时器必须暴露 prefetch-game");
});

// v3.5.69：titleReady 后只预取 story.bundle 字节；不得提前执行剧本或切完整 CSS。
test("剧情包预取只下载字节，不提前执行", () => {
  const block = engineTitle.split("function scheduleStoryPrefetch()")[1]?.split("function scheduleWarmLoad()")[0] || "";
  assert.ok(block, "缺少 scheduleStoryPrefetch() 实现");
  assert.match(block, /link\.rel = "preload"/, "剧情包必须使用 rel=preload");
  assert.match(block, /js\/story\.bundle\.js\?v=/, "必须预取 story.bundle");
  assert.doesNotMatch(block, /post\.bundle\.js|engine\.bundle\.js/, "剧情预取不得混入 post/engine");
  assert.match(block, /fetchpriority", "low"/, "剧情预取必须低优先级");
  assert.match(block, /requestIdleCallback/, "剧情预取必须走 idle");
  assert.match(block, /__SAKURA_GAME_LOADING__/, "正式加载必须让剧情预取让路");
  assert.match(block, /__SAKURA_STORY_URL/, "必须固定 story 的运行时 URL，避免二次下载");
  assert.doesNotMatch(block, /ensureGame\(|activateAsyncCss\(|injectScript\(/, "剧情预取不得执行脚本/切 CSS");
  assert.match(engineTitle, /scheduleStoryPrefetch\(\)/, "titleReady 必须安排剧情预取");
  assert.match(engineTitle, /storyprefetch/, "必须保留关闭剧情预取的入口");
  assert.match(engine, /data-sakura-story-prefetch/, "story 执行成功后必须清理 preload 壳");
  assert.match(perfMark, /"story-prefetch"/, "计时器必须暴露 story-prefetch");
});

test("Service Worker 预缓存与页面版本化资源一一对应", () => {
  // 页面用 ?v= 做缓存击穿，SW 预缓存也必须用完全相同的地址；
  // 否则 install 阶段会按裸路径再抓一遍，首访把同批 JS/CSS 下载两次。
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const block = sw.split("const PRECACHE = [")[1].split("];")[0];
  const entries = [...block.matchAll(/"([^"]+)"/g)].map(match => match[1]);
  // 相对路径与 jsDelivr 绝对路径都要能对上；保留完整 URL 与 PRECACHE 逐条比对。
  const pageAssets = [...html.matchAll(/(?:src|href)="([^"]*?(?:js|css)\/[^"]+?)\?v=[\d.]+/g)].map(match => match[1]);
  // v3.4.96：critical CSS 内联，完整 style.min.css 异步；首屏 1 个 main bundle。
  assert.ok(pageAssets.length >= 3, `页面版本化资源数量异常：${pageAssets.length}`);
  assert.ok(!html.includes('id="app-css"'), "不应再内联完整 app-css");
  assert.match(html, /<link[^>]+href="css\/style\.min\.css[^"]*"[^>]*media="print"/, "完整 CSS 未异步加载");
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].reduce((n, m) => n + Buffer.byteLength(m[1]), 0);
  assert.ok(inlineCss <= 14 * 1024, `critical 内联 CSS 超过 14KB：${inlineCss}`);
  for (const asset of pageAssets) {
    const prefix = `${asset}?v=${version}`;
    assert.ok(
      entries.some(entry => entry === prefix || entry.startsWith(`${prefix}-`)),
      `PRECACHE 缺少与页面完全一致的地址：${prefix}（或同版本内容指纹）`,
    );
  }
  const appEntries = entries.filter(entry => /(?:^|\/)(?:js|css)\//.test(entry));
  const versionSuffix = new RegExp("\\?v=" + version.replaceAll(".", "\\.") + "(?:-[0-9a-f]{8})?$");
  for (const entry of appEntries) assert.match(entry, versionSuffix, entry);
  assert.equal(new Set(appEntries.map(entry => entry.replace(/\?v=[\d.]+(?:-[0-9a-f]{8})?/, ""))).size, appEntries.length, "PRECACHE 出现重复应用代码路径");
});

test("声明的中文字体有本地 @font-face 支撑", () => {
  // style.css 使用 "Noto Serif SC" 时，必须存在自托管字体，否则会静默回退到系统字体
  assert.match(css, /Noto Serif SC/);
  for (const weight of ["400", "700"]) {
    assert.match(
      fontsCore,
      new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*"Noto Serif SC"[^}]*font-weight:\\s*${weight}[^}]*\\}`),
      `缺少 ${weight} 字重的 @font-face`,
    );
  }
  assert.match(fontsCore, /@font-face\s*\{[^}]*fonts\/NotoSerifSC-Regular\.woff2/);
  assert.match(fontsCore, /@font-face\s*\{[^}]*fonts\/NotoSerifSC-Bold\.woff2/);
});

test("基础控件具备可访问名称", () => {
  for (const id of ["dialog-box", "dialog-text", "choices", "overlay", "overlay-body", "ending-screen"]) {
    assert.match(html, new RegExp(`id=["']${id}["']`));
  }
  assert.match(engine, /aria-live/);
});

test("所有剧情背景都有 CSS 场景", () => {
  const scenes = [...script.matchAll(/bg:\s*"([\w-]+)"/g)].map(match => match[1]);
  for (const scene of new Set(scenes)) assert.match(css, new RegExp(`\\.scene-${scene}(?:\\W|$)`), scene);
});

test("场景切换按样式表规则校验背景", () => {
  assert.match(engine, /function hasSceneStyle\(bg\)[\s\S]*?sheet\.cssRules/);
  assert.doesNotMatch(engine, /document\.querySelector\(`\.scene-\\$\{CSS\.escape\(bg\)\}`\)/);
});

test("涂色玩法把目标颜色呈现给玩家", () => {
  assert.match(minigames, /el\.style\.background = t\.color/);
  assert.match(minigames, /目标色块/);
});

test("延迟互动层出现前不会跳过剧情", () => {
  assert.match(engine, /function advance\(\) \{\s+if \(state\.pendingInteraction \|\| hasActiveInteractionLayer\(\)\) return;/);
  assert.match(engine, /if \(state\.pendingInteraction \|\| hasActiveInteractionLayer\(\)\) return;[\s\S]*?if \(node\.next\) gotoNode\(node\.next\);/);
  assert.match(engine, /state\.pendingInteraction = true;[\s\S]*?GameKit\?\.run\("triage", node\.triage, nodeId\)/);
  assert.match(engine, /state\.pendingInteraction = true;[\s\S]*?GameKit\?\.run\("wall", node\.wall, nodeId\)/);
  assert.match(engine, /state\.pendingInteraction = true;[\s\S]*?GameKit\?\.run\("proofread", node\.proofread, nodeId\)/);
  assert.match(engine, /state\.pendingInteraction = false;[\s\S]*?showLetter\(node\.letter, nodeId\)/);
});

test("自动存档连续失败会提示并引导导出备份", () => {
  // v3.4.28：配额满 / 隐私模式下 autoSave 静默失败会让玩家误以为进度已存，
  // 刷新后回到旧位置；连续 2 次失败必须提示一次（同会话不重复刷屏）。
  assert.match(engine, /if \(Saves\.autoSave\(snapshot\(\)\)\) \{\s+autoSaveFailStreak = 0;/);
  assert.match(engine, /autoSaveFailStreak >= 2 && !autoSaveWarned/);
  assert.match(engine, /flashAction\("自动存档不可用：请在设置 → 数据备份 导出 JSON"\)/);
});

test("立绘位图清单与素材文件一一对应", () => {
  // v3.4.29：PORTRAIT_BITMAPS 里每个 id 都必须有对应的透明 webp，
  // 且该 id 在 SVG 兜底名单 PORTRAITS 中存在，否则换机会静默不显示立绘。
  const block = engine.match(/const PORTRAIT_BITMAPS = new Set\(\[([^\]]*)\]\);/) || [];
  const ids = [...(block[1] || "").matchAll(/"([\w-]+)"/g)].map(match => match[1]);
  assert.ok(ids.length >= 5, `PORTRAIT_BITMAPS 数量异常：${ids.length}`);
  for (const id of ids) {
    assert.equal(fs.existsSync(new URL(`../assets/portraits/${id}.webp`, import.meta.url)), true, `缺少立绘 ${id}.webp`);
    assert.match(script, new RegExp(`\\n  ${id}: \`<svg`), `PORTRAITS 缺少 ${id} 的 SVG 兜底`);
  }
});

test("立绘走 Service Worker 媒体缓存", () => {
  // 立绘约 100KB/张，走 sakura-media 运行时缓存可跨版本复用，不必每次发版重下；
  // 若误走核心层，bump 版本就会让老玩家把整组立绘重新下载一遍。
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /url\.pathname\.includes\("\/assets\/portraits\/"\)/);
  assert.match(sw, /const MEDIA_CACHE = /);
});

test("分享卡片：og:url 是唯一真源，og:image / twitter:image 必须同源", () => {
  // v3.4.50：域名迁移后 meta 曾滞留在失效域名（oh.sbbz.tech:8080 → 301 → HTTPS → 525）。
  // 改为「以 og:url 为唯一真源」的自洽校验：换域名只改一处，站点地址与图片地址不可能再漂开。
  const pick = (re) => (html.match(re) || [])[1];
  const image = pick(/<meta property="og:image" content="([^"]+)">/);
  const url = pick(/<meta property="og:url" content="([^"]+)">/);
  const twitter = pick(/<meta name="twitter:image" content="([^"]+)">/);
  assert.match(url || "", /^https:\/\/[^/]+\/$/, `og:url 必须是带结尾斜杠的绝对地址：${url}`);
  const origin = new URL(url).origin + "/";
  assert.ok(image && image.startsWith(origin), `og:image 必须与 og:url 同源：${image}`);
  assert.ok(url.startsWith(origin), `og:url 自身必须是绝对地址：${url}`);
  assert.equal(twitter, image, "twitter:image 应与 og:image 一致");
  assert.equal(/oh\.sbbz\.tech/.test(html), false, "页面不应再引用已失效的旧域名");
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="630">/);
  assert.equal(fs.existsSync(new URL("../assets/og-cover.jpg", import.meta.url)), true, "缺少分享封面 assets/og-cover.jpg");
});

test("音效采样清单与 audio/sfx 文件一一对应", () => {
  // v3.4.31：SFX_SAMPLES 里每个 kind 都必须有对应的 Ogg 采样，
  // 且环境音场景映射只引用清单内的 kind，否则场景切换会静默无声。
  const block = engine.match(/const SFX_SAMPLES = \{([\s\S]*?)\};/) || [];
  const entries = [...(block[1] || "").matchAll(/(\w+):\s*"audio\/sfx\/([\w.-]+)"/g)];
  assert.equal(entries.length, 8, `SFX_SAMPLES 应有 8 个采样：${entries.length}`);
  for (const [, kind, file] of entries) {
    const path = new URL(`../audio/sfx/${file}`, import.meta.url);
    assert.equal(fs.existsSync(path), true, `缺少音效 audio/sfx/${file}`);
    const buf = fs.readFileSync(path);
    assert.equal(buf.subarray(0, 4).toString("ascii"), "OggS", `${file} 不是 Ogg 文件`);
    assert.ok(buf.length < 200 * 1024, `${file} 体积异常：${buf.length} 字节`);
  }
  const ambient = engine.match(/const AMBIENT_SCENES = \{([^}]*)\}/) || [];
  const kinds = new Set(entries.map(([, kind]) => kind));
  for (const [, kind] of [...(ambient[1] || "").matchAll(/: "(\w+)"/g)]) {
    assert.ok(kinds.has(kind), `环境音场景引用了未定义的采样：${kind}`);
  }
});

test("音效采样优先，解码失败回落程序化并保留署名", () => {
  // 采样缺失 / 解码失败时必须回落 v2.9.7 的合成音效，不能无声；
  // 音效素材为 CC0，但 Kenney 与 OpenGameArt 作者署名仍须保留在「关于」页。
  assert.match(engine, /function playSfx\(kind\)[\s\S]*?if \(playSfxSample\(kind\)\) return;[\s\S]*?const seq = \{/);
  assert.match(engine, /\.catch\(\(\) => \{ sfxCache\[kind\] = null; \}\);/, "采样加载/解码失败必须回落程序化");
  assert.match(engine, /Object\.keys\(SFX_SAMPLES\)\.forEach\(loadSfxSample\)/, "缺少采样预加载");
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8")
    + fs.readFileSync(new URL("../js/ui/about-route.js", import.meta.url), "utf8");
  assert.match(panels, /音效：Kenney Interface Sounds（CC0）/, "关于页缺少 Kenney 音效署名");
  assert.match(panels, /Kresiek The Furry/, "关于页缺少雨声作者署名");
  assert.match(panels, /syncopika/, "关于页缺少蝉声作者署名");
});

test("关于页披露 AI 辅助生成，仓库具备许可与素材声明", () => {
  // v3.4.74：发布前收口——AI 生成说明必须出现在玩家可见的「关于」页，
  // 且根目录有 LICENSE、NOTICE 里写明 16 张素材的来源与使用范围。
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8")
    + fs.readFileSync(new URL("../js/ui/about-route.js", import.meta.url), "utf8");
  assert.match(panels, /AI 辅助：部分 CG \/ 立绘由智谱 CogView-3-Flash 生成/, "关于页缺少 AI 辅助生成说明");
  const license = fs.readFileSync(new URL("../LICENSE", import.meta.url), "utf8");
  assert.match(license, /All rights reserved/, "LICENSE 缺少权利保留声明");
  const notice = fs.readFileSync(new URL("../NOTICE.md", import.meta.url), "utf8");
  assert.match(notice, /AI 辅助生成说明/, "NOTICE 缺少 AI 生成说明");
  assert.match(notice, /11 张 CG 与 5 张立绘使用智谱 `cogview-3-flash` 生成/, "NOTICE 未写明 16 张素材来源");
});

test("设置面板可试听音效", () => {
  // v3.4.32：音效音量变化后玩家需要一个即时确认手段——
  // 试听按钮播放信纸采样，滑杆松手也试听一次（音量为 0 时不播）。
  const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  assert.match(panels, /id="cfg-sfx-test"/, "设置面板缺少音效试听按钮");
  assert.match(panels, /sfxTestBtn\.onclick = \(\) => playSfx\("letter"\)/, "试听按钮未接入 playSfx");
  assert.match(panels, /sfxSlider\.onchange = \(\) => \{\s+if \(\(Saves\.settings\.sfxVolume[\s\S]*?playSfx\("letter"\)/, "滑杆松手未试听");
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /\.config-sfx-test\s*\{/, "缺少试听按钮样式");
});

test("低配模式：界面模糊是已知设置，导入/读档时不被丢弃", () => {
  // v3.4.50：normalizeSettings 的布尔白名单必须包含新键，否则导入 JSON 会静默丢设置。
  assert.match(saves, /blurEffects:\s*true/);
  assert.match(saves, /blurAuto:\s*true/);
  assert.match(saves, /"reduceMotion",\s*"blurEffects",\s*"blurAuto"/);
  assert.match(engine, /const autoOff = s\.blurAuto !== false && isLowSpec\(\)/);
  assert.match(engine, /classList\.toggle\("no-blur", autoOff \|\| s\.blurEffects === false\)/);
  assert.match(engine, /const WEAK_GPU_PATTERNS = \[/);
  assert.match(engine, /function classifyFrameTimes\(deltas\)/);
  assert.match(engine, /window\.__gpuProbe = \{ classifyGpu, matchWeakGpu, classifyFrameTimes, sampleFrameHealth, probeGpuTier, WEAK_GPU_PATTERNS \}/);
  assert.match(engine, /function matchWeakGpu\(renderer, vendor\)/);
  assert.match(engine, /probeGpuTier\(\)/); // v3.4.98：可在首屏标记后的 idle 中调用
  assert.match(panels, /id="cfg-blur"/);
});

test("低配模式：CSS 覆盖常驻容器与一次性玩法浮层", () => {
  const block = css.split("v3.4.50 低配模式")[1] || "";
  for (const sel of ["#dialog-box", "#choices", "#day-bar", "#heart-bar", '[id$="-layer"]']) {
    assert.ok(block.includes(sel), `no-blur 规则缺少 ${sel}`);
  }
  assert.match(block, /backdrop-filter: none !important/);
  assert.match(block, /-webkit-backdrop-filter: none !important/);
});

test("云存档「进度量」用的存档键名与 js/saves.js 的常量一致（v3.4.55 契约）", () => {
  // 服务端（server/progress.mjs）与前端（js/account.js）各有一份同口径的进度量计算，
  // 用来判断「空存档覆盖」「收集进度变少」。键名任何一处与 saves.js 的常量对不上，
  // 那一侧就会算出 0——保护要么永远误报、要么永远不触发。改存档键名时这里必须一起改。
  const constantOf = (name) => {
    const m = saves.match(new RegExp(`const\\s+${name}\\s*=\\s*"([^"]+)"`));
    assert.ok(m, `js/saves.js 里找不到常量 ${name}`);
    return m[1];
  };
  const savesKey = constantOf("STORAGE_KEY");
  const autosaveKey = constantOf("AUTOSAVE_KEY");
  const collectKeys = ["ENDINGS_KEY", "KEYWORDS_KEY", "CG_KEY", "CLUES_KEY", "MEMORIES_KEY", "COMPOSED_KEY"].map(constantOf).sort();

  for (const [file, label] of [["../server/progress.mjs", "服务端"], ["../js/account.js", "前端"]]) {
    const src = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    const str = (name) => {
      const m = src.match(new RegExp(`(?:export\\s+)?const\\s+${name}\\s*=\\s*"([^"]+)"`));
      assert.ok(m, `${label}里找不到 ${name}`);
      return m[1];
    };
    assert.equal(str("SAVES_KEY"), savesKey, `${label} SAVES_KEY 与 saves.js 不一致`);
    assert.equal(str("AUTOSAVE_KEY"), autosaveKey, `${label} AUTOSAVE_KEY 与 saves.js 不一致`);
    // 匹配到 "];" 为止——元素后面的注释里有 "]"，非贪婪匹配到第一个 "]" 会提前结束
    const block = src.match(/COLLECT_KEYS\s*=\s*\[([\s\S]*?)\];/);
    assert.ok(block, `${label}里找不到 COLLECT_KEYS`);
    const found = [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
    assert.deepEqual(found, collectKeys, `${label} COLLECT_KEYS 与 saves.js 不一致`);
  }
});

test("账号功能开关：仓库默认关闭，带账号服务的部署才打开（v3.4.55 契约）", () => {
  // 仓库里的 index.html 默认 off：纯静态部署（安装包、静态镜像、测试环境）不探测 /api/，
  // 设置页也不显示账号区块。带账号服务的部署在部署期把它改成空串（同源打开）。
  // 任何一处写法变了，部署期的改写就会静默失效——玩家要么看不到账号，要么每次打开设置页多一个 404。
  const metas = [...html.matchAll(/<meta\s+name="gayme-account-api"\s+content="([^"]*)"\s*\/?>/g)];
  assert.equal(metas.length, 1, "index.html 里账号开关 meta 应恰好一处");
  assert.equal(metas[0][1], "off", "仓库默认值必须是 off");

  // 前端：off 即关闭（不发请求、不显示账号区块）
  const account = fs.readFileSync(new URL("../js/account.js", import.meta.url), "utf8");
  assert.match(account, /const ACCOUNT_ENABLED = metaValue !== "off" && location\.protocol !== "file:"/);

  // 盒子部署脚本在同步站点后执行这个工具；它的匹配规则必须认得 index.html 里的写法
  const tool = fs.readFileSync(new URL("../tools/patch_account_flag.py", import.meta.url), "utf8");
  assert.ok(tool.includes(`re.subn(r'name="gayme-account-api"\\s+content="[^"]*"', target, text)`),
    "补丁工具的匹配规则变了：要确认它仍认得 index.html 里开关的写法");
  assert.match(tool, /if count != 1:/, "开关 meta 不是恰好一处时必须拒绝修改");
  const cron = fs.readFileSync(new URL("../tools/box_cron_deploy.sh", import.meta.url), "utf8");
  assert.match(cron, /patch_account_flag\.py" on "\$WEB"/);
  assert.match(cron, /if ! account_flag_on; then echo "账号功能开关未打开"; return 1; fi/);

  // 自带账号接口的服务进程提供首页时在内存里改写（磁盘文件不动）
  const server = fs.readFileSync(new URL("../server/index.mjs", import.meta.url), "utf8");
  assert.match(server, /const ACCOUNT_FLAG_OFF = 'name="gayme-account-api" content="off"';/);
  assert.match(server, /const ACCOUNT_FLAG_ON = 'name="gayme-account-api" content=""';/);
  assert.match(server, /if \(rel === "index.html"\) \{\s*const body = Buffer\.from\(readIndexHtml\(\)\);/);
});

test("账号开关补丁工具：打开 / 关闭 / 幂等 / 写法异常时拒绝修改", (t) => {
  // 真实执行 tools/patch_account_flag.py（在临时目录里操作 index.html 的副本）
  const python = spawnSync("python3", ["--version"], { encoding: "utf8" });
  if (python.error) { t.skip("本机没有 python3，跳过"); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-flag-"));
  const run = (...args) => spawnSync("python3", [
    new URL("../tools/patch_account_flag.py", import.meta.url).pathname, ...args, dir,
  ], { encoding: "utf8" });
  const read = () => fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const write = (text) => fs.writeFileSync(path.join(dir, "index.html"), text);
  const OFF = '<meta name="gayme-account-api" content="off">';
  const ON = '<meta name="gayme-account-api" content="">';
  try {
    write(`<!doctype html>\n<head>\n${OFF}\n</head>\n`);
    let r = run("on");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(read(), `<!doctype html>\n<head>\n${ON}\n</head>\n`, "打开：只改开关，别的一个字符都不动");
    // 幂等：已是目标状态时不写文件（修改时间不变）、不输出
    const before = fs.statSync(path.join(dir, "index.html")).mtimeMs;
    fs.utimesSync(path.join(dir, "index.html"), 1, 1);
    r = run("on");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, "", "已是目标状态时不应输出（部署日志里会刷屏）");
    assert.equal(fs.statSync(path.join(dir, "index.html")).mtimeMs, 1000, "已是目标状态时不应重写文件");
    r = run("off");
    assert.equal(r.status, 0, r.stderr);
    assert.ok(read().includes(OFF), "关闭");

    // 写法异常：一处都没有、或有两处——都不许动文件，退出码非零（部署健康检查据此判失败）
    for (const broken of ["<!doctype html><head></head>", `${OFF}\n${OFF}`]) {
      write(broken);
      const mtime = 2000;
      fs.utimesSync(path.join(dir, "index.html"), 2, 2);
      r = run("on");
      assert.notEqual(r.status, 0, `写法异常时必须失败：${broken}`);
      assert.equal(read(), broken, "失败时不许改动文件");
      assert.equal(fs.statSync(path.join(dir, "index.html")).mtimeMs, mtime, "失败时不许重写文件");
    }
    // 开关值是别的（例如带接口前缀）：规范成目标值，而不是拒绝
    write('<meta name="gayme-account-api" content="/acct">');
    assert.equal(run("on").status, 0);
    assert.ok(read().includes(ON), "其它取值应被规范成目标值");
    // 参数错误
    assert.notEqual(run("nope").status, 0);
    assert.notEqual(spawnSync("python3", [new URL("../tools/patch_account_flag.py", import.meta.url).pathname], { encoding: "utf8" }).status, 0);
    // 目录里没有 index.html
    fs.rmSync(path.join(dir, "index.html"));
    assert.notEqual(run("on").status, 0);
    void before;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("账号服务加固契约：哈希异步、地址取最后一项、文件掩码、致命错误后退出（v3.4.56）", () => {
  // 这些都是「改回去也不会有任何功能用例变红」的写法，所以用契约钉住
  const read = (file) => fs.readFileSync(new URL(file, import.meta.url), "utf8");
  const auth = read("../server/auth.mjs");
  assert.match(auth, /crypto\.scrypt\(/, "密码哈希应使用异步 scrypt");
  for (const [file, label] of [["../server/auth.mjs", "auth.mjs"], ["../server/api.mjs", "api.mjs"]]) {
    assert.doesNotMatch(read(file), /scryptSync/, `${label} 不应再使用同步哈希（会占住整个服务）`);
  }
  assert.match(auth, /normalizeIp\(parts\[parts\.length - 1\]\)/, "客户端地址应取转发头的最后一项");
  assert.doesNotMatch(auth, /split\("、"\)\[0\]/, "不应再取第一项");

  const entry = read("../server/index.mjs");
  const umaskAt = entry.indexOf("process.umask(0o077);");
  assert.ok(umaskAt > 0, "入口应设置文件掩码 077（新建文件仅属主可读写）");
  assert.ok(entry.indexOf("ensureDataDir();") > umaskAt, "文件掩码必须在创建数据目录之前设置");
  assert.match(entry, /for \(const file of \[DB_PATH, `\$\{DB_PATH\}-wal`, `\$\{DB_PATH\}-shm`\]\) tightenFileMode\(file\);/,
    "启动时应把已有的数据库文件收紧为 600");
  assert.match(entry, /installFatalHandlers\(\{/, "入口应安装致命错误处理器");
  assert.doesNotMatch(entry, /process\.on\("uncaughtException"|process\.on\("unhandledRejection"/,
    "入口不应再自行注册「只记日志、继续运行」的处理器");

  const backup = read("../server/backup_db.mjs");
  assert.match(backup, /process\.umask\(0o077\)/, "备份进程应设置文件掩码");
  assert.match(backup, /tightenDirectoryTree\(backupDir/, "备份时应顺手收紧旧备份的权限");

  const db = read("../server/db.mjs");
  assert.match(db, /cleanupOrphanAudit: db\.prepare\([\s\S]*?NOT IN \(SELECT id FROM users\)/, "定期清理应包含孤儿审计记录");
  assert.match(db, /stmt\.cleanupOrphanAudit\.run\(\);/);

  const nginx = read("../tools/patch_nginx_account.py");
  assert.match(nginx, /XFF_PASSTHROUGH = "proxy_set_header X-Forwarded-For \$http_x_forwarded_for;"/,
    "nginx 应原样透传转发地址头——服务端取最后一项，nginx 再往后追加就会把所有玩家当成代理的地址");
  assert.ok(nginx.includes("server_tokens off;"), "nginx 应关闭版本号回显");
  assert.ok(nginx.includes("scripts|dist"), "nginx 的不对外目录名单应包含 scripts 与 dist");
});

test("全部测试套件有唯一入口在跑（v3.4.56 契约，v3.5.211 改为本地全量入口）", () => {
  // 起因：引擎回归红了四天没人发现，因为流水线根本不跑它。
  // package.json 里每新增一个 test:* 脚本，都必须同时进「总入口」，否则这里会红。
  // v3.5.211：托管 CI 已下线（只在本机/云电脑跑），总入口从 .github/workflows/test.yml
  // 换成 scripts/run-all-tests.sh（npm run test:all），契约逐条核对的内容一致。
  const workflowPath = new URL("../.github/workflows/test.yml", import.meta.url);
  const runnerPath = new URL("../scripts/run-all-tests.sh", import.meta.url);
  const runner = fs.existsSync(workflowPath)
    ? fs.readFileSync(workflowPath, "utf8")
    : fs.readFileSync(runnerPath, "utf8");
  const scripts = Object.keys(packageJson.scripts).filter((key) => key === "test" || key.startsWith("test:"));
  assert.ok(scripts.length >= 16, `测试脚本数量异常：${scripts.length}`);
  assert.match(runner, /BROWSER=firefox node tests\/browser\/engine\.e2e\.mjs|npm run test:e2e:firefox/, "总入口必须跑 Firefox 内核用例");
  for (const key of scripts) {
    const command = key === "test" ? "npm test" : `npm run ${key}`;
    // 后面不能再紧跟冒号或字母数字，避免「npm run test:e2e」被「npm run test:e2e:firefox」蒙混过去
    const pattern = new RegExp(command.replaceAll(".", "\\.") + "(?![:\\w])");
    if (key === "test:all") {
      // test:all 就是总入口自己，不能再要求它调用自己；只要它指向的脚本真实存在即可
      assert.ok(fs.existsSync(runnerPath), "总入口脚本必须存在");
      continue;
    }
    assert.match(runner, pattern, `总入口缺少「${command}」`);
  }
  for (const tool of ["tools/test_box_cron_deploy.sh", "tools/test_nginx_patch.sh"]) {
    assert.ok(runner.includes(tool), `总入口缺少 ${tool}`);
  }
  assert.ok(fs.existsSync(runnerPath), "必须保留本地全量测试入口 scripts/run-all-tests.sh");

  // v3.4.87：发布门禁的负例（嵌在本用例内，保持 npm test 77 总数不变）。
  // 四类发布失败 + 三类部署失败，任何一条不按预期失败都说明门禁已经失效。
  const tagFixture = cdnFixture({ assetBase: "https://cdn.jsdelivr.net/gh/o/r@v9.9.9/" });
  const tagRun = runCdnRelease(tagFixture);
  assert.equal(tagRun.status, 1, "tag 资产地址必须失败");
  assert.match(tagRun.stdout, /assetBase 使用固定 commit/);
  assert.match(tagRun.stdout, /CDS_RELEASE 0\/1/);

  const changedFixture = cdnFixture({ assetBase: "https://cdn.jsdelivr.net/gh/o/r@COMMIT_PLACEHOLDER/" });
  const changedManifestPath = path.join(changedFixture.dir, "js", "build-manifest.json");
  const changedManifest = JSON.parse(fs.readFileSync(changedManifestPath, "utf8"));
  changedManifest.assetBase = `https://cdn.jsdelivr.net/gh/o/r@${changedFixture.commit}/`;
  fs.writeFileSync(changedManifestPath, JSON.stringify(changedManifest, null, 2));
  fs.writeFileSync(path.join(changedFixture.dir, "js", "cdn-release.json"), JSON.stringify({
    version: "9.9.9", commit: changedFixture.commit, bundleHash: changedFixture.bundleHash,
  }));
  fs.appendFileSync(path.join(changedFixture.dir, "js", "main.bundle.js"), "// changed\n");
  const changedRun = runCdnRelease(changedFixture);
  assert.equal(changedRun.status, 1, "chunk 改变但 commit 不变必须失败");
  assert.match(changedRun.stdout, /chunk 变了但 commit 未变/);

  const missingFixture = cdnFixture({ assetBase: "https://cdn.jsdelivr.net/gh/o/r@deadbeefdeadbeefdeadbeefdeadbeefdeadbeef/" });
  const missingRun = runCdnRelease(missingFixture);
  assert.equal(missingRun.status, 1, "不存在的 commit 必须失败");
  assert.match(missingRun.stdout, /commit 存在且在 HEAD 历史中/);

  const okFixture = cdnFixture({ assetBase: "https://cdn.jsdelivr.net/gh/o/r@COMMIT_PLACEHOLDER/" });
  const okManifestPath = path.join(okFixture.dir, "js", "build-manifest.json");
  const okManifest = JSON.parse(fs.readFileSync(okManifestPath, "utf8"));
  okManifest.assetBase = `https://cdn.jsdelivr.net/gh/o/r@${okFixture.commit}/`;
  fs.writeFileSync(okManifestPath, JSON.stringify(okManifest, null, 2));
  fs.writeFileSync(path.join(okFixture.dir, "js", "cdn-release.json"), JSON.stringify({
    version: "9.9.9", commit: okFixture.commit, bundleHash: okFixture.bundleHash,
  }));
  const okRun = runCdnRelease(okFixture);
  assert.equal(okRun.status, 0, okRun.stdout + okRun.stderr);
  assert.match(okRun.stdout, /CDS_RELEASE 4\/4/);

  const deployFixture = cdnFixture({ assetBase: "https://cdn.jsdelivr.net/gh/o/r@deadbeefdeadbeefdeadbeefdeadbeefdeadbeef/" });
  const deployManifest = JSON.parse(fs.readFileSync(path.join(deployFixture.dir, "js", "build-manifest.json"), "utf8"));
  deployManifest.assetBase = `https://cdn.jsdelivr.net/gh/o/r@${deployFixture.commit}/`;
  const missingChunk = runDeployCds(deployFixture, { manifest: deployManifest });
  assert.equal(missingChunk.status, 1, "缺少 main bundle 必须失败");
  assert.match(missingChunk.stderr, /首页找不到 main bundle URL/);
  const mismatch = runDeployCds(deployFixture, {
    manifest: deployManifest,
    page: `<script src="https://cdn.jsdelivr.net/gh/o/r@abcdef0/js/main.bundle.js?v=9.9.9"></script>`,
  });
  assert.equal(mismatch.status, 1, "main commit 不一致必须失败");
  assert.match(mismatch.stderr, /main bundle commit 与 manifest 不一致/);
  const noCommitManifest = { ...deployManifest, assetBase: "https://cdn.jsdelivr.net/gh/o/r@v9.9.9/" };
  const noCommit = runDeployCds(deployFixture, { manifest: noCommitManifest, page: `<script src="js/main.bundle.js?v=9.9.9"></script>` });
  assert.equal(noCommit.status, 1, "manifest 无固定 commit 必须失败");
  assert.match(noCommit.stderr, /manifest 未使用固定 commit/);

  // v3.4.88：连续 3 次探测失败必须告警；2 次不得提前告警（干跑，不碰网络）。
  const alert3 = runProbeAlert([{ failed: 1 }, { failed: 1 }, { failed: 1 }]);
  assert.equal(alert3.status, 0, alert3.stderr);
  assert.match(alert3.stdout, /CDN_ALERT triggered consecutive=3/);
  const alert2 = runProbeAlert([{ failed: 1 }, { failed: 1 }]);
  assert.equal(alert2.status, 0, alert2.stderr);
  assert.match(alert2.stdout, /CDN_ALERT none consecutive=2/);

  // v3.4.89：story 流程无首图必须失败（同一失败分支，不启动浏览器）。
  const storyEmpty = spawnSync("node", ["tools/cold-connection.mjs", "--story-selftest-empty"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(storyEmpty.status, 1, "story 无首图必须失败");
  assert.match(storyEmpty.stderr, /STORY_FLOW_NO_IMAGE/);

  // v3.4.89：趋势缺日期只能写“无归档”，不能补造数字。
  const trendRoot = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-trend-"));
  const trendDir = path.join(trendRoot, "qa-results");
  fs.mkdirSync(trendDir);
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date()).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  fs.writeFileSync(path.join(trendDir, `cdn-probe-${today.replaceAll("-", "")}.json`), JSON.stringify({
    ok: 18, total: 18, failed: 0, degraded: 0, medianTtfbMs: 800,
  }));
  const trendRun = spawnSync("python3", ["tools/probe_cdn.py", "--trend", "--qa-dir", trendDir], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(trendRun.status, 0, trendRun.stderr);
  assert.equal((trendRun.stdout.match(/^\| 20\d\d-\d\d-\d\d /gm) || []).length, 7, "趋势必须覆盖 7 天");
  assert.match(trendRun.stdout, new RegExp(`\\| ${today} \\| 18/18 \\| 0 \\| 0 \\| 800ms \\|`));
  assert.equal((trendRun.stdout.match(/无归档/g) || []).length, 6, "缺失日期只能写无归档");

  // v3.4.90：跨浏览器缺一家必须失败（aggregate-only，不启动浏览器）。
  const xbRoot = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-xb-"));
  const xbDir = path.join(xbRoot, "qa-results");
  fs.mkdirSync(xbDir);
  const xbRun = (browser) => ({
    generatedAt: new Date().toISOString(),
    version,
    base: "https://example.invalid/",
    flow: "story",
    conditions: { runs: 5, browser, throttle: "none" },
    storyP50Ms: 1000,
    storyP95Ms: 1200,
    storyCount: 5,
    p50Ms: 1500,
    p95Ms: 1800,
    pageErrors: [],
    failedResources: [],
    cancelledResources: [],
  });
  for (const browser of ["chromium", "firefox"]) {
    fs.writeFileSync(path.join(xbDir, `cold-connection-${version}-xb-${browser}.json`), JSON.stringify(xbRun(browser)));
  }
  const xbMissing = spawnSync("node", ["tools/cross-browser-cold.mjs", "--aggregate-only", `--dir=${xbDir}`, "--label=fixture"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(xbMissing.status, 1, "跨浏览器缺一家必须失败");
  assert.match(xbMissing.stdout, /"browser":"webkit"/);
  assert.match(xbMissing.stdout, /"missing":\[.*webkit/);
  assert.match(xbMissing.stdout, /"passed":false/);

  // v3.4.90：缓存头缺失必须告警、但不阻断发布（退出码 0）。
  const cacheWarn = spawnSync("node", ["tools/audit_cache_headers.mjs", "--selftest-warning"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(cacheWarn.status, 0, "缓存头缺失不得阻断发布");
  assert.match(cacheWarn.stdout, /CACHE_HEADERS selftest missing=6/);
  assert.match(cacheWarn.stdout, /exit=0/);

  // v3.4.91：可控头缺失必须 fail；平台限制缺失只 warn、退出码 0。
  // 两条都走无网络自检，避免门禁测试依赖 GitHub Pages / jsDelivr 的实时状态。
  const headerFail = spawnSync("node", ["tools/check_headers.mjs", "--selftest-controllable-missing"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(headerFail.status, 1, "可控头缺失必须失败");
  assert.match(headerFail.stdout, /controllable_missing=1/);

  const headerWarn = spawnSync("node", ["tools/check_headers.mjs", "--selftest-platform-warning"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(headerWarn.status, 0, "平台限制只能告警");
  assert.match(headerWarn.stdout, /platform_missing=1 exit=0/);

  // v3.4.92：SRI / CSP 三条负例。缺 integrity、哈希篡改、CSP 缺指令都必须 exit 1。
  const sriMissing = spawnSync("node", ["tools/check_headers.mjs", "--selftest-sri-missing"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(sriMissing.status, 1, "外链缺 integrity 必须失败");
  assert.match(sriMissing.stdout, /sri_missing=1/);

  const sriTampered = spawnSync("node", ["tools/check_headers.mjs", "--selftest-sri-tampered"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(sriTampered.status, 1, "SRI 哈希篡改必须失败");
  assert.match(sriTampered.stdout, /sri_tampered=1/);

  const cspMissing = spawnSync("node", ["tools/check_headers.mjs", "--selftest-csp-missing"], {
    cwd: path.dirname(fileURLToPath(import.meta.url)) + "/..", encoding: "utf8",
  });
  assert.equal(cspMissing.status, 1, "CSP 缺指令必须失败");
  assert.match(cspMissing.stdout, /csp_missing=1/);

  console.log("CDN_GATES 18/18：4 个发布负例 + 3 个部署负例 + 2 个探测告警干跑 + story 无首图 + 趋势缺日期 + 跨浏览器缺一家 + 缓存头缺失告警 + 可控头缺失失败 + 平台限制告警 + SRI 缺失 + SRI 篡改 + CSP 缺指令均符合预期");
});

test("仓库根目录的每个条目都已归类：站点运行文件，或明确不进公开目录（v3.4.56 契约）", () => {
  // 部署脚本用「排除法」决定哪些东西不进站点根。仓库根目录新增一个条目时，
  // 如果这里和排除名单都没登记，它就会被悄悄发布到公网——v3.4.55 就是这样发现
  // dist/ 与 scripts/ 可被下载的。所以新条目必须二选一。
  const cron = fs.readFileSync(new URL("../tools/box_cron_deploy.sh", import.meta.url), "utf8");
  const direct = fs.readFileSync(new URL("../tools/deploy_box.sh", import.meta.url), "utf8");
  // 定时部署脚本把名单写在引号里，最后一项会带着引号，去掉再比
  const excludesOf = (src) => new Set([...src.matchAll(/--exclude (\S+)/g)].map((match) => match[1].replace(/["']+$/, "")));
  const excluded = excludesOf(cron);
  assert.deepEqual([...excludesOf(direct)].sort(), [...excluded].sort(), "两个部署脚本的排除名单必须一致");

  // 站点运行需要的根目录条目（页面、离线缓存脚本、账号服务静态白名单引用到的公开路径）
  const runtime = [
    "VERSION", "LICENSE", "NOTICE.md", "PRIVACY.md", "favicon.svg", "index.html", "manifest.webmanifest",
    "robots.txt", "sitemap.xml", "sw.js", "assets", "audio", "css", "fonts", "icons", "js",
    "fallback", "FIRST-SCREEN-BUDGET.md", "INSTALL-VERIFY.md",
  ];
  for (const name of runtime) {
    assert.ok(!excluded.has(name), `运行文件 ${name} 不该出现在排除名单里`);
    assert.ok(fs.existsSync(new URL(`../${name}`, import.meta.url)), `运行文件清单里的 ${name} 已不存在，请从清单移除`);
  }

  const root = fileURLToPath(new URL("..", import.meta.url));
  const listed = spawnSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
  assert.equal(listed.status, 0, "git ls-files 执行失败");
  const top = [...new Set(listed.stdout.split("\0").filter(Boolean).map((file) => file.split("/")[0]))].sort();
  assert.ok(top.length >= 10, `仓库根目录条目数量异常：${top.length}`);
  for (const name of top) {
    assert.ok(runtime.includes(name) || excluded.has(name),
      `仓库根目录的「${name}」没有归类：它是站点运行文件，就加进本测试的 runtime 清单；`
      + `不该公开，就加进 tools/box_cron_deploy.sh 与 tools/deploy_box.sh 的排除名单`);
  }
});

test("发版自检必须逐字节核对线上产物，并对入口层 000 重试（v3.5.183 契约）", () => {
  // 起因：v3.5.182 核对轮手工比对时，远端落盘路径拼错 + curl 拿到 000 不落盘，
  // `cmp -s` 因「文件不存在」报非 0，而同一行 `wc -c` 输出空串，很容易被读成「一致」。
  // 现在把「200 + 非空 + cmp 0 + 两侧字节数」写进 tools/verify_release.sh，并由本测试锁住，
  // 避免下一轮把这段删掉又退回手工 curl。
  const script = fs.readFileSync(new URL("../tools/verify_release.sh", import.meta.url), "utf8");
  const mustCompare = ["js/main.bundle.js", "js/engine.bundle.js", "js/post.bundle.js", "css/style.css", "sw.js"];
  for (const rel of mustCompare) {
    assert.ok(script.includes(rel), `发版自检要逐字节核对 ${rel}`);
  }
  assert.ok(script.includes("[4b]"), "产物核对要有独立的 4b 段落，便于日志定位");
  assert.ok(script.includes("cmp -s"), "必须用 cmp -s 做逐字节比对");
  assert.ok(script.includes('[ -s "$out" ]'), "下载为空（0 字节）不能算通过");
  // 重试：get/head_code/headers_of 三个取数函数都要对 000/空 重试
  const funcs = script.split(/\n(?=[a-z_]+\(\) \{)/).filter((part) => /^(get|head_code|headers_of)\(\)/.test(part));
  assert.equal(funcs.length, 3, `应能找到 get/head_code/headers_of 三个取数函数，实际 ${funcs.length}`);
  for (const part of funcs) {
    const name = part.slice(0, part.indexOf("("));
    assert.ok(part.includes('000|""'), `${name} 要对 000 与空状态码重试`);
    assert.ok(part.includes("attempt"), `${name} 要有重试计数`);
  }

  // v3.5.185 扩面：第 5 段「敏感路径应 404」不能把入口层 000 当泄露。
  // 起因：v3.5.183 / v3.5.184 每轮固定留 2 条假失败（/tests/static.test.mjs、/tools/box_cron_deploy.sh
  // 返回 000），手工 HEAD 复核其实都是 404。现在站点在线（/VERSION 200）时 000 记 known，
  // 站点离线时仍然算失败——不能把「整站挂了」也当抖动放过。
  assert.ok(script.includes("SITE_ONLINE=1"), "第 1 段要记下站点是否在线（SITE_ONLINE）");
  const section5 = script.slice(script.indexOf("[5/6] 敏感路径"), script.indexOf("[6/6] 盒内 2096"));
  assert.ok(section5.includes("known "), "第 5 段的 000 要能落到 known 而不是一律 fail");
  assert.ok(section5.includes('"$SITE_ONLINE" = "1"'), "只有站点在线时 000 才记 known");
  assert.ok(section5.includes("404) ok "), "404 要直接判通过");
  assert.ok(section5.includes("预期「404」（该路径能被访问，属于目录泄露）"), "除 404/000 之外的其它状态码必须判失败");
  // v3.5.186 扩面：入口层实测「丢约一半连接」（连发 /VERSION 得到 200,200,000,000,200），
  // 3 次尝试约 12.5% 概率全挂、20 条请求下每轮固定留 1–2 条假失败。`get` 必须能调到 ≥4 次。
  assert.ok(script.includes("GAYME_FETCH_ATTEMPTS"), "get 的尝试次数要能用 GAYME_FETCH_ATTEMPTS 覆盖");
  assert.ok(/tries="?\$\{GAYME_FETCH_ATTEMPTS:-4\}/.test(script), "get 默认尝试次数应为 4 次");
  assert.ok(script.includes('--max-time 12'), "get 单次超时应收到 12s（丢连接时等待也计入总时长）");
  // v3.5.190：重试间隔可配（GAYME_RETRY_SLEEP / GAYME_VERIFY_SLEEP），
  // 离线回归设 0 换秒级反馈；默认仍是 3s / 5s，尝试次数与判定不变。
  assert.ok(script.includes('GAYME_RETRY_SLEEP:-3'), "重试间隔默认 3s 且可被覆盖");
  assert.ok(script.includes('GAYME_VERIFY_SLEEP:-5'), "4b 重试间隔默认 5s 且可被覆盖");
  // v3.5.187 扩面：已知告警的落点每轮都在换（v3.5.185 是 /文档索引.md，v3.5.186 是
  // /.github/workflows/test.yml），只打条数看不出趋势；汇总处要逐条列出明细。
  assert.ok(script.includes('known_list="'), "known 要累积明细，供汇总逐条打印");
  assert.ok(script.includes("已知告警明细（不计失败）"), "汇总处要打印已知告警明细小节");
  assert.ok(/done <<< "\$known_list"/.test(script), "明细要遍历 known_list 逐条输出");
  // v3.5.188 扩面：假站点 harness 入库——改自检脚本的分支不必再等「线上入口不抖」才验证。
  const fx = new URL("../tools/test-fixtures/", import.meta.url);
  assert.ok(fs.existsSync(new URL("fake_site.py", fx)), "要有离线假站点 fake_site.py");
  assert.ok(fs.existsSync(new URL("run_verify_offline.sh", fx)), "要有离线回归入口 run_verify_offline.sh");
  const runner = fs.readFileSync(new URL("run_verify_offline.sh", fx), "utf8");
  for (const must of ["已知告警明细（不计失败）", "与本地一致", "不可访问（404）", 'grep -qE "^  K1\\) ', "抖动模式下重试吸收 000", "站点离线时退出码为 1"]) {
    assert.ok(runner.includes(must), `离线回归要断言「${must}」`);
  }
  const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.ok(pkg.scripts["test:verify-release"], "package.json 要有 test:verify-release 脚本");
  // v3.5.189 扩面：假站点要能复现「入口丢连接」与「整站离线」，
  // 否则 000→known 与 离线→fail 的分流只能靠线上碰运气验证。
  const fakeSite = fs.readFileSync(new URL("fake_site.py", fx), "utf8");
  assert.ok(fakeSite.includes("FAKE_DROP_EVERY"), "假站点要支持按请求计数断连（抖动的离线复现）");
  // v3.5.191：断连路径可挑（全路径断连每次 curl 要等一轮超时，回归被拖到 30s）。
  assert.ok(fakeSite.includes("FAKE_DROP_FIRST_PATHS"), "断连要能只挑指定路径，控住回归耗时");
});
