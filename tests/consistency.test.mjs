import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

/* v2.8.0 新增：版本号与脚本加载的一致性契约，避免发布时漏改版本或漏引脚本 */

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const packageJson = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const version = fs.readFileSync(new URL("../VERSION", import.meta.url), "utf8").trim();
const scriptCtx = { console, window: {} };
vm.createContext(scriptCtx);
vm.runInContext(
  fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8") + "\nthis.__SCRIPT = SCRIPT;",
  scriptCtx,
);
const SCRIPT = scriptCtx.__SCRIPT;

// v3.5.180：lazy-csp.e2e.mjs 拆成入口 runner + 共享 harness + 4 个用例文件；
// 后面所有契约检查统一读合并源码（顺序与入口 import 顺序一致），逐条用例文案仍不得丢。
const LAZY_CSP_FILES = [
  "lazy-csp.e2e.mjs",
  "lazy-csp-helpers.mjs",
  "lazy-csp-load.e2e.mjs",
  "lazy-csp-gap.e2e.mjs",
  "lazy-csp-hedge.e2e.mjs",
  "lazy-csp-gamekit.e2e.mjs",
];
const LAZY_CSP_SOURCE = LAZY_CSP_FILES
  .map((name) => fs.readFileSync(new URL(`./browser/${name}`, import.meta.url), "utf8"))
  .join("\n");

test("版本号在 VERSION / index.html / package.json 三处一致", () => {
  assert.match(version, /^\d+\.\d+\.\d+$/, "VERSION 必须是 x.y.z 格式");
  assert.equal(packageJson.version, version, "package.json 版本与 VERSION 不一致");

  // 资源版本参数（css 与全部脚本）：?v=x.y.z
  // 只校验 js/css 资源；内联 CSS 的字体 URL 保持 3.4.51（字体由 SW 预热，不参与应用版本）。
  const assetVersions = [...html.matchAll(/(?:src|href)="(?:https?:\/\/[^"]+\/)?(?:js|css)\/[^"]*?\?v=(\d+\.\d+\.\d+)/g)].map(match => match[1]);
  // v3.4.84：首屏已压到 2 个 JS 包（preload + script 共 4 处 ?v=）；不再要求 16 个独立资源。
  assert.ok(assetVersions.length >= 2, `index.html 的 ?v= 版本参数过少（${assetVersions.length}）`);
  for (const found of new Set(assetVersions)) {
    assert.equal(found, version, `index.html 中 ?v=${found} 与 VERSION(${version}) 不一致`);
  }

  // 标题页版本展示
  assert.match(html, new RegExp(`v${version.replaceAll(".", "\\.")} · Demo`), "标题页版本号未同步");

  // engine.js 头注释含当前版本行（v3.4.8 契约：文档先行时防止 VERSION 落后漂移）
  const engineHead = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8").split("*/")[0];
  assert.match(engineHead, new RegExp(`v${version.replaceAll(".", "\\.")}：`), "engine.js 头注释缺少当前版本行（先 bump 再写说明）");

  // 更新日志首条 = 当前版本（v3.4.10 契约：关于页展示的 changelog 不许过期）
  const engineFull = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  const changelogHead = engineFull.match(/GAME_CHANGELOG = \[\s*\{ ver: "([\d.]+)"/);
  assert.ok(changelogHead, "engine.js 缺少 GAME_CHANGELOG 常量");
  assert.equal(changelogHead[1], version, `更新日志首条 v${changelogHead[1]} 与 VERSION(${version}) 不一致——bump 后请在 GAME_CHANGELOG 追加`);
});

test("js 源脚本按首屏/后置分包，engine 在 title 之后加载", () => {
  // v3.4.96：首屏只发 1 个 main bundle（vendor + app）；源文件不再逐个出现在 index 的 <script src>。
  // 本地相对路径与 jsDelivr 绝对路径都归一化成 js/... 再比对。
  const normalize = (src) => {
    if (!src.startsWith("http")) return src;
    const marker = src.indexOf("/js/");
    return marker >= 0 ? src.slice(marker + 1) : src;
  };
  const loaded = [...html.matchAll(/<script[^>]*src="([^"?]+)/g)].map(match => normalize(match[1]));
  const rootFiles = fs.readdirSync(new URL("../js", import.meta.url))
    .filter(name => name.endsWith(".js") && !name.endsWith(".bundle.js") && !/^app\.chunk\d+\.js$/.test(name))
    .map(name => `js/${name}`);
  const gameFiles = fs.readdirSync(new URL("../js/games", import.meta.url))
    .filter(name => name.endsWith(".js") && name !== "lazy-loader.js")
    .map(name => `js/games/${name}`);

  const lazyLoader = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  const manifest = JSON.parse(fs.readFileSync(new URL("../js/build-manifest.json", import.meta.url), "utf8"));
  const storyChunk = Array.isArray(manifest.bundles.story) ? manifest.bundles.story[0] : manifest.bundles.story;
  const postChunk = Array.isArray(manifest.bundles.post) ? manifest.bundles.post[0] : manifest.bundles.post;
  const engineChunk = Array.isArray(manifest.bundles.engine) ? manifest.bundles.engine[0] : manifest.bundles.engine;
  const titleChunk = Array.isArray(manifest.bundles.title) ? manifest.bundles.title[0] : manifest.bundles.title;
  const fflateChunk = Array.isArray(manifest.bundles.fflate) ? manifest.bundles.fflate[0] : manifest.bundles.fflate;
  const packagedSources = new Set([
    ...manifest.bundles.app.flatMap(chunk => chunk.sourceFiles || []),
    ...(titleChunk ? titleChunk.sourceFiles || [] : []),
    ...(fflateChunk ? fflateChunk.sourceFiles || [] : []),
    ...(postChunk ? postChunk.sourceFiles || [] : []),
    ...(engineChunk ? engineChunk.sourceFiles || [] : []),
    ...(storyChunk ? storyChunk.sourceFiles || [] : []),
  ]);
  // v3.4.98：账号模块从 main 移出，由 sw-register 在打开设置页时按需加载。
  const lazyRootFiles = new Set(["js/account.js"]);
  const swRegister = fs.readFileSync(new URL("../js/sw-register.js", import.meta.url), "utf8");
  for (const file of rootFiles) {
    if (lazyRootFiles.has(file)) {
      assert.match(swRegister, /js\/account\.js/, `${file} 是懒加载模块，但 sw-register 没有加载入口`);
      continue;
    }
    assert.ok(packagedSources.has(file), `${file} 未打进 vendor/app chunk`);
  }
  for (const file of gameFiles) {
    assert.ok(!loaded.includes(file), `${file} 不应首屏直接加载`);
    assert.ok(lazyLoader.includes(`"${file}"`), `${file} 不在 lazy-loader 清单`);
  }
  assert.ok(loaded.includes("js/main.bundle.js"), "main bundle 未在 index 加载");
  assert.equal(loaded[loaded.length - 1], "js/main.bundle.js", "main bundle 必须最后同步加载");
  const appChunks = manifest.bundles.app;
  assert.deepEqual(appChunks.map(chunk => chunk.file), ["js/main.bundle.js"], "v3.4.96 只允许一个 main bundle");
  assert.ok(appChunks[0].sourceFiles.includes("js/boot-title.js"), "main bundle 缺少 boot-title 引导");
  assert.ok(!appChunks[0].sourceFiles.includes("js/engine-title.js"), "标题完整逻辑不应回到首屏 main bundle");
  assert.ok(!appChunks[0].sourceFiles.includes("js/engine.js"), "完整 engine 不应回到 main bundle");
  assert.ok(titleChunk, "manifest 缺少 bundles.title");
  assert.ok(titleChunk.sourceFiles.includes("js/engine-title.js"), "title bundle 必须包含 engine-title");
  assert.ok(titleChunk.sourceFiles.includes("js/saves-title.js"), "title bundle 必须包含 saves-title");
  // v3.5.75：压缩库独立成懒加载块，title 只留编解码器；post 继续复用同一份。
  assert.ok(!titleChunk.sourceFiles.includes("js/fflate.js"), "title bundle 不应再内联 fflate");
  assert.ok(titleChunk.sourceFiles.includes("js/save-codec.js"), "title bundle 必须独占 save-codec");
  assert.ok(fflateChunk && fflateChunk.sourceFiles.includes("js/fflate.js"), "fflate 必须独立成懒加载块");
  assert.ok(!loaded.includes("js/fflate.bundle.js"), "fflate.bundle 不得同步加载");
  assert.ok(!postChunk.sourceFiles.includes("js/fflate.js"), "post bundle 不应重复打包 fflate");
  assert.ok(!postChunk.sourceFiles.includes("js/save-codec.js"), "post bundle 不应重复打包 save-codec");
  assert.ok(engineChunk && engineChunk.sourceFiles.includes("js/engine.js"), "engine bundle 必须包含 engine.js");
  assert.ok(engineChunk && engineChunk.sourceFiles.includes("js/games/lazy-loader.js"), "engine bundle 缺少 lazy-loader");
  assert.ok(postChunk && postChunk.sourceFiles.includes("js/sw-register.js"), "post bundle 必须包含 sw-register.js");
  for (const chunk of appChunks) {
    assert.ok(chunk.brBytes <= 180 * 1024, `${chunk.file} br 超过 180KB`);
  }
  // v3.4.97：SCRIPT 数据进入 story lazy chunk，主包只保留空对象与注入器。
  assert.ok(postChunk, "manifest 缺少 bundles.post");
  assert.ok(postChunk.brBytes <= 60 * 1024, "post chunk br 超过 60KB");
  assert.ok(storyChunk, "manifest 缺少 bundles.story");
  assert.ok(storyChunk.sourceFiles.includes("js/script.js"), "story chunk 缺少 js/script.js");
  assert.ok(storyChunk.brBytes <= 100 * 1024, "story chunk br 超过 100KB");
  assert.ok(!packagedSources.has("js/ui/about-route.js"), "关于页路由模块不应打进 main/story");
});

test("free letter 回信分支的 memory 必须为字符串 id（v3.3.0 契约）", () => {
  // 引擎 showLetter 只支持字符串 memory id（Saves.saveMemory 严格 === 比较）；
  // 对象格式 { id, text } 会导致记忆永远无法解锁。此前 4 组 matchings 曾用对象格式。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const bad = [...script.matchAll(/\{ id: "[^"]*", keywords: \[[^\]]*\]\s*,([^}]*?)memory: \{/g)];
  assert.deepEqual(
    bad.map((m) => m[0].slice(0, 60)),
    [],
    "letter matchings 中出现对象格式 memory（应改为字符串 id）"
  );
});
test("SCRIPT 内 memory id 全局唯一（v3.3.4 契约：对象 + 字符串全覆盖）", () => {
  // v3.3.2 修复：7 组分支互斥记忆共用 id，saveMemory 按 id 去重导致后解锁分支的记忆
  // 被吞（图鉴永远缺分支记忆）。契约：同一 memory id 只能出现一次。
  // v3.3.4 补强：此前只匹配对象格式 memory，漏掉 inbox / perspective / letter 的字符串
  // memory；实测又发现 2 组 inbox 分支互斥记忆（诗雨·凌晨 / 夏织·教练）共用 id，同类问题。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const objectIds = [...script.matchAll(/memory: \{[^}]*?id: "([^"]+)"/g)].map((m) => m[1]);
  const stringIds = [...script.matchAll(/(?<![_\w])memory: "([^"]+)"/g)].map((m) => m[1]);
  const ids = [...objectIds, ...stringIds];
  assert.ok(ids.length >= 130, `memory 字段数量异常（${ids.length}）`);
  const seen = new Set();
  const dups = new Set();
  for (const id of ids) {
    if (seen.has(id)) dups.add(id);
    seen.add(id);
  }
  assert.deepEqual(
    [...dups],
    [],
    `存在重复 memory id（会吞掉后解锁的分支记忆）：${[...dups].join("、")}`
  );
});

test("每张 CG 至少有一个解锁点（v3.3.3 契约）", () => {
  // v3.3.3 修复：cg_festival「学园祭之夜」写了但从未有节点 cg_unlock 引用，
  // 玩家永远无法解锁。契约：CGS 中每张 CG 必须有至少一个 cg_unlock 引用。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const cgIds = [...script.matchAll(/id: "(cg_[a-z_]+)", title:/g)].map((m) => m[1]);
  assert.ok(cgIds.length >= 10, `CGS 数量异常（${cgIds.length}）`);
  const unlocked = new Set([...script.matchAll(/cg_unlock: "(cg_[a-z_]+)"/g)].map((m) => m[1]));
  const missing = cgIds.filter((id) => !unlocked.has(id));
  assert.deepEqual(missing, [], `存在无解锁点的 CG（玩家永远拿不到）：${missing.join("、")}`);
});

test("requires_memory 引用的记忆 id 必须存在于数据源（v3.3.4 契约）", () => {
  // 静态 memory 对象 id ∪ 字符串 memory（perspective / 回信）必须覆盖全部 requires_memory。
  // v3.3.4 修正：字符串 memory 的正则若不加左界，会把 `requires_memory: "..."` 本身也匹配进来，
  // 导致本契约恒真（自证）。用 (?<![_\w]) 排除前缀词，断言才有效。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const objIds = new Set([...script.matchAll(/memory: \{ [^}]*?id: "([^"]+)"/g)].map((m) => m[1]));
  const strIds = new Set([...script.matchAll(/(?<![_\w])memory: "([^"]+)"/g)].map((m) => m[1]));
  const all = new Set([...objIds, ...strIds]);
  const reqs = new Set([...script.matchAll(/requires_memory: "([^"]+)"/g)].map((m) => m[1]));
  const missing = [...reqs].filter((id) => !all.has(id));
  assert.deepEqual(missing, [], `requires_memory 引用不存在的记忆：${missing.join("、")}`);
});

test("剧情 personality 维度均在画像白名单内（v3.3.4 契约）", () => {
  // saves.js 的 PERSONALITY_DIMS / PERSONALITY_LABELS 定义画像完整 8 维度；
  // 剧情只能写这些维度，否则画像面板会出现游离维度、以英文键名显示（v3.3.4 已补齐映射）。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
  const dims = JSON.parse(saves.match(/const PERSONALITY_DIMS = (\[[^\]]+\])/)[1]);
  const used = new Set();
  for (const m of script.matchAll(/personality: \{([^}]*)\}/g)) {
    for (const k of m[1].matchAll(/([a-z]+):/g)) used.add(k[1]);
  }
  const unknown = [...used].filter((d) => !dims.includes(d));
  assert.deepEqual(unknown, [], `personality 出现白名单外维度：${unknown.join("、")}`);
  // 每个白名单维度都要有中文标签，否则画像条形会显示英文
  const labelsBlock = saves.match(/const PERSONALITY_LABELS = \{([\s\S]*?)\};/)[1];
  const noLabel = dims.filter((d) => !new RegExp(`\\b${d}:`).test(labelsBlock));
  assert.deepEqual(noLabel, [], `PERSONALITY_LABELS 缺少维度标签：${noLabel.join("、")}`);
});

test("引擎引用的 settings 键必须都在 DEFAULT_SETTINGS 中（v3.3.5 契约）", () => {
  // v3.3.5 修复：playSfx 判断了根本不存在的 settings.sfx（恒假、形同虚设）。
  // 契约：engine.js 中所有 Saves.settings.<key> 引用都必须是 DEFAULT_SETTINGS 的已知键。
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  const saves = fs.readFileSync(new URL("../js/saves.js", import.meta.url), "utf8");
  const block = saves.match(/const DEFAULT_SETTINGS = Object\.freeze\(\{([\s\S]*?)\}\)/)[1];
  const known = new Set([...block.matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map((m) => m[1]));
  assert.ok(known.size >= 5, `DEFAULT_SETTINGS 解析异常（${known.size}）`);
  const used = new Set([...engine.matchAll(/Saves\.settings\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
  const unknown = [...used].filter((k) => !known.has(k));
  assert.deepEqual(unknown, [], `engine.js 引用了未定义的 settings 键：${unknown.join("、")}`);
});

test("每个字符串 memory 都配有 memoryTitle（v3.3.7 契约）", () => {
  // v3.3.7：inbox / letter / perspective 的字符串 memory 此前无 title，图鉴卡片显示 id。
  // 契约：script.js 中每个字符串 memory（排除 requires_memory）都要有对应 memoryTitle，
  // 由引擎在 saveMemory 时传入，保证图鉴显示友好标题。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const memories = [...script.matchAll(/(?<![_\w])memory: "([^"]+)"/g)].map((m) => m[1]);
  const titles = [...script.matchAll(/memoryTitle: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(memories.length >= 15, `字符串 memory 数量异常（${memories.length}）`);
  assert.equal(memories.length, titles.length,
    `字符串 memory 数(${memories.length}) 与 memoryTitle 数(${titles.length}) 不一致——有记忆缺图鉴标题`);
  const seen = new Set();
  const dups = titles.filter((t) => (seen.has(t) ? true : (seen.add(t), false)));
  assert.deepEqual(dups, [], `memoryTitle 重复：${dups.join("、")}`);
});

test("loopText 数组结构规范（v3.3.7 契约）", () => {
  // 多周目文本 loopText 至少 2 段（初周 + 至少一个既视感变体），字符串成对不成孤；
  // 引擎按 idx = min(loopCount, len-1) 取文本，段数不足会退化成始终显示原句。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const arrays = [...script.matchAll(/loopText: \[([\s\S]*?)\]/g)].map((m) => m[1]);
  assert.ok(arrays.length >= 45, `loopText 节点数量异常（${arrays.length}）`);
  const bad = [];
  for (const body of arrays) {
    const quotes = (body.match(/"/g) || []).length;
    if (quotes % 2 !== 0) bad.push("引号不成对");
    else if (quotes / 2 < 2) bad.push(`仅 ${quotes / 2} 段`);
  }
  assert.deepEqual(bad, [], `loopText 结构异常：${bad.join("、")}`);
});

test("每个玩法都有 GAME_HELP 说明（v3.4.16 契约）", () => {
  const help = fs.readFileSync(new URL("../js/game-help.js", import.meta.url), "utf8");
  const gamesDir = new URL("../js/games/", import.meta.url);
  const registered = new Set();
  for (const f of fs.readdirSync(gamesDir)) {
    if (!f.endsWith(".js")) continue;
    for (const m of fs.readFileSync(new URL(f, gamesDir), "utf8").matchAll(/register\("([\w-]+)"/g)) {
      registered.add(m[1]);
    }
  }
  const missing = [...registered].filter((t) => !new RegExp(`\\b${t}:\\s*\\{\\s*how:`).test(help));
  assert.deepEqual(missing, [], `以下玩法缺少说明（how/goal）：${missing.join("、")}`);
  assert.ok(registered.size >= 85, `注册玩法数异常（${registered.size}）`);
  // v3.4.19：带确认按钮（*-confirm / *-submit 类）的玩法，说明必须含 last 收尾行
  const helpSrc = help;
  const noLast = [];
  for (const f of fs.readdirSync(gamesDir)) {
    if (!f.endsWith(".js")) continue;
    const gsrc = fs.readFileSync(new URL(f, gamesDir), "utf8");
    for (const m of gsrc.matchAll(/register\("([\w-]+)"[\s\S]{0,6000}?class="[\w-]*-confirm/g)) {
      const hm = helpSrc.match(new RegExp(m[1] + ": \\{[^}]*\\}"));
      if (hm && !hm[0].includes("last:")) noLast.push(m[1]);
    }
  }
  assert.deepEqual([...new Set(noLast)], [], `以下带确认按钮的玩法说明缺 last 收尾行：${[...new Set(noLast)].join("、")}`);
});

test("视角切换的门槛记忆都存在（v3.4.20 契约）", () => {
  // perspective.requiresMemoryId 必须指向一个真实定义的记忆 id，否则 👁 按钮永不出现
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const defs = new Set([...script.matchAll(/memory: "([^"]+)"/g)].map((m) => m[1]));
  for (const m of script.matchAll(/memory: \{[^}]*?id: "([^"]+)"/g)) defs.add(m[1]);
  const nodeIds = [...script.matchAll(/^  (\w+): \{/gm)].map((m) => m[1]);
  const bad = [];
  // 支持单值字符串与数组两种写法（v3.4.23：互斥分支记忆任一解锁即可）
  for (const m of script.matchAll(/requiresMemoryId: (\[[^\]]*\]|"[^"]+")/g)) {
    const raw = m[1];
    const ids = raw.startsWith("[") ? [...raw.matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [raw.replace(/"/g, "")];
    for (const id of ids) if (!defs.has(id)) bad.push(id);
  }
  assert.deepEqual([...new Set(bad)], [], `视角门槛记忆不存在：${bad.join("、")}`);
  assert.ok(nodeIds.length >= 440, `节点数异常（${nodeIds.length}）`);
});

test("真人试玩必须覆盖夏织线 treat 支（v3.5.122 契约）", () => {
  // 来历：v3.5.78–v3.5.120 条件门 else 支全失效，五画像里却没有一条走夏织线，
  // 所以「第 5 日先治脚 → 第 6 日医务室」这条最容易被选到的分支从没被真人点过。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const ALL = \[[^\]]*"xiazhi"/, "试玩画像清单必须含 xiazhi（夏织线）");
  assert.match(src, /persona === "xiazhi"/, "缺少夏织画像的选择偏好");
  assert.match(src, /stats\.xiazhiTreat = true/, "夏织画像必须记录「走 treat 支」");
  assert.match(src, /assert\.ok\(by\.xiazhi\.xiazhiTreat/, "缺少 treat 支覆盖断言（删掉等于回到没覆盖）");
});

test("真人试玩必须覆盖诗雨的三个 else 支（v3.5.123 契约）", () => {
  // 来历：诗雨的 wait/study/her 与夏织 treat 同期冻结（条件门 else 支失效），
  // 默认画像分别走 read/write/me，等于只验了 then 支。逆选画像专门走另一条。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const ALL = \[[^\]]*"reverse"/, "试玩画像清单必须含 reverse（逆选）");
  assert.match(src, /persona === "reverse"/, "缺少逆选画像的选择偏好");
  assert.match(src, /stats\.syWait = true/);
  assert.match(src, /stats\.syStudy = true/);
  assert.match(src, /stats\.syHer = true/);
  assert.match(src, /assert\.ok\(by\.reverse\.syWait && by\.reverse\.syStudy && by\.reverse\.syHer/,
    "缺少诗雨三条 else 支的覆盖断言");
  assert.match(src, /assert\.equal\(by\.reverse\.endingId, "shiyu_good"/,
    "逆选画像必须锁「自己签名 → GOOD」这条 sy4_gate else 支");
});

test("真人试玩必须覆盖苏念的 leave/web/hold 与挂墙 NORMAL（v3.5.124 契约）", () => {
  // 来历：苏念三个中段选择默认取第一项（read / expo / loose），
  // 和诗雨一样只验了 then 支。两条画像分头走：一条 hold → BAD，一条 loose+web → sn4_wall → NORMAL。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const ALL = \[[^\]]*"sunan"/, "试玩画像清单必须含 sunan（苏念逆选）");
  assert.match(src, /const ALL = \[[^\]]*"sunan_web"/, "试玩画像清单必须含 sunan_web（苏念挂墙）");
  assert.match(src, /persona === "sunan" \|\| persona === "sunan_web"/, "缺少苏念画像的选择偏好");
  for (const m of ["snLeave", "snWeb", "snHold", "snLoose"]) {
    assert.match(src, new RegExp(`stats\\.${m} = true`), `苏念画像缺少 ${m} 覆盖标记`);
  }
  assert.match(src, /assert\.equal\(by\.sunan\.endingId, "sunian_bad"/, "hold 支必须断言落到苏念 BAD");
  assert.match(src, /visited\.has\("sn4_wall"\)/, "挂墙画像必须断言经过 sn4_wall（web 支的 NORMAL 入口）");
  assert.match(src, /assert\.equal\(by\.sunan_web\.endingId, "sunian_normal"/, "loose+web 必须断言落到苏念 NORMAL");
});

test("真人试玩必须覆盖夏织的 train/her/bench 三条 else 支（v3.5.125 契约）", () => {
  // 来历：xiazhi 画像走 treat / me / run，夏织的另外三条（练完这组 / 自己签 / 报替补）
  // 与诗雨、苏念的 else 支同期冻结，没有一条画像整局走过。xiazhi_rev 三处都取后一项。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const ALL = \[[^\]]*"xiazhi_rev"/, "试玩画像清单必须含 xiazhi_rev（夏织逆选）");
  assert.match(src, /persona === "xiazhi_rev"/, "缺少夏织逆选画像的选择偏好");
  for (const m of ["xzTrain", "xzHer", "xzBench"]) {
    assert.match(src, new RegExp(`stats\\.${m} = true`), `夏织逆选画像缺少 ${m} 覆盖标记`);
  }
  for (const node of ["xz_minigame", "xz2_1_train", "xz3_3_her", "xz4_2_bench", "xz_11_good_train"]) {
    assert.match(src, new RegExp(`visited\\.has\\("${node}"\\)`), `缺少必经节点断言 ${node}`);
  }
  assert.match(src, /assert\.equal\(by\.xiazhi_rev\.endingId, "xiazhi_good"/, "逆选 + GOOD 必须断言落到夏织 GOOD");
});

test("真人试玩必须覆盖诗雨 BAD 全程（v3.5.142 契约）", () => {
  // 来历：诗雨的 BAD 链（sy_10_bad → sy4_bad_gate → sy_11_bad → shiyu_bad）此前只有
  // story-graph 的静态可达断言；lazy 走 NORMAL、reverse 走 GOOD，没有一条画像把
  // 「也许她真的该消失一次」真点下去，签名的两种落点与雨天缺席都没被整局走过。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const ALL = \[[^\]]*"shiyu_bad"/, "试玩画像清单必须含 shiyu_bad（诗雨 BAD）");
  assert.match(src, /persona === "shiyu_bad"/, "缺少诗雨 BAD 画像的选择偏好");
  assert.match(src, /stats\.syBad = true/, "诗雨 BAD 画像必须记录「选消失」");
  assert.match(src, /visited\.has\("sy_10_bad"\) && .*visited\.has\("sy_11_bad"\)/,
    "诗雨 BAD 画像必须断言经过 sy_10_bad 与 sy_11_bad");
  assert.match(src, /assert\.equal\(by\.shiyu_bad\.endingId, "shiyu_bad"/,
    "最终选消失必须断言落到诗雨 BAD");
});

test("结局选择不得再写死的路线 flag（v3.5.127 契约）", () => {
  // 来历：flag_sy_route / flag_xz_route 用 add 写字符串（undefined + "good" 会拼成 "0good"），
  // 全库没有任何读取方，结局完全由 next / xz_final 决定；v3.5.127 删掉 6 处写入。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  assert.ok(!script.includes("flag_sy_route"), "script.js 不应再写 flag_sy_route（无读取方的死变量）");
  assert.ok(!script.includes("flag_xz_route"), "script.js 不应再写 flag_xz_route（无读取方的死变量）");
  assert.match(script, /xz_final: "good"/, "夏织结局仍应由 xz_final 决定（别把判定也删了）");
});

test("所有 add 值必须是数字，不得写字符串（v3.5.128 契约）", () => {
  // 来历：flag_sy_route / flag_xz_route 用 add 写 "good"，undefined + "good" 会拼成 "0good"，
  // 存档静默留下垃圾值。add 只该做数值累加（affection 等），分支判定用 set / next。
  const src = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const blocks = [];
  const re = /add:\s*\{/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length - 1;
    const start = i;
    let depth = 0;
    for (; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}") {
        depth--;
        if (depth === 0) { blocks.push(src.slice(start, i + 1)); break; }
      }
    }
  }
  assert.ok(blocks.length > 100, `只抽到 ${blocks.length} 个 add 块，抽取逻辑可能失效`);
  const offenders = blocks.filter((b) => /:\s*["']/.test(b));
  assert.equal(offenders.length, 0,
    `add 里出现字符串值（会拼成 0good 一类的垃圾存档）：${offenders.slice(0, 3).join(" | ")}`);
  assert.ok(!src.includes("add: {}"), "空 add 块应删掉，别留在剧本里");
});


test("运行时 applyAdd 必须拦住非数字并告警（v3.5.129 契约）", () => {
  // 103 条静态契约只能扫剧本；旧存档/第三方脚本仍可能把字符串塞进 add，
  // 引擎侧必须再做一次数字校验，并顺手把非数字旧值按 0 起算。
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  const body = engine.slice(engine.indexOf("function applyAdd(add)"), engine.indexOf("function applySet(set)"));
  assert.match(body, /Number\.isFinite\(inc\)/, "applyAdd 必须校验增量是有限数字");
  assert.match(body, /console\.warn/, "applyAdd 遇到非数字必须告警");
  assert.match(body, /typeof cur === "number" && Number\.isFinite\(cur\)/, "旧值不是数字时应按 0 起算");
});


test("每个 set 键必须至少被读取一次（v3.5.133 契约）", () => {
  // 来历：v3.5.127 只删了两个用 add 写字符串的路线 flag；剧本里还有一批 set: { flag_x: true }，
  // 全库没有任何读取方——既不是 if.flag，也没有被 engine/panels 取值。写进去只增存档体积。
  // 契约：每个 set 键的出现次数必须大于写入次数（至少有一次读取），否则就是死状态。
  const script = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const runtime = script + "\n"
    + fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8") + "\n"
    + fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");
  const writes = new Map();
  const re = /set:\s*\{/g;
  let m;
  while ((m = re.exec(script))) {
    let i = m.index + m[0].length - 1;
    const start = i;
    let depth = 0;
    for (; i < script.length; i++) {
      if (script[i] === "{") depth++;
      else if (script[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    const body = script.slice(start, i + 1);
    // 只取顶层键：affection 这种嵌套对象不展开，避免把 shiyu 当成 set 键
    let d = 0;
    let cur = "";
    for (let j = 1; j < body.length - 1; j++) {
      const c = body[j];
      if (c === "{") d++;
      else if (c === "}") d--;
      if (d === 0) {
        if (c === ":") {
          const key = cur.trim();
          if (/^[A-Za-z_$][\w$]*$/.test(key)) writes.set(key, (writes.get(key) || 0) + 1);
          cur = "";
        } else if (c === ",") cur = "";
        else cur += c;
      }
    }
  }
  assert.ok(writes.size >= 10, `只抽到 ${writes.size} 个 set 键，抽取逻辑可能失效`);
  const dead = [];
  for (const [key, n] of writes) {
    const count = (runtime.match(new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
    if (count <= n) dead.push(`${key}（写 ${n} 次、总出现 ${count} 次）`);
  }
  assert.deepEqual(dead, [], `set 写入后从未被读取的死键：${dead.join("、")}`);
});


test("三线关键选择的好感上限必须正好 10（v3.5.134 契约）", () => {
  // 来历：v3.5.132 结局屏显示「心动 N / 10」，但 v3.5.133 前的实际最优路线
  // 只有诗雨 7、夏织 3、苏念 2——GOOD 结局写着 3 / 10，等于告诉玩家「你没走对」。
  // 契约：每条线关键选择的最大好感之和正好 10；只调关键选择，不动结局判定。
  const ROUTE_CHOICES = {
    shiyu: ["sy_choice_a", "sy2_choice_b", "sy3_choice_c", "sy_choice_1"],
    xiazhi: ["xz_choice_a", "xz2_choice_b", "xz3_choice_c", "xz_choice_1"],
    sunian: ["sn_choice_a", "sn2_choice_b", "sn3_choice_c"],
  };
  for (const [heroine, nodes] of Object.entries(ROUTE_CHOICES)) {
    let sum = 0;
    for (const id of nodes) {
      const opts = SCRIPT[id]?.choice?.options || [];
      assert.ok(opts.length >= 2, `${id} 应是多选项选择`);
      sum += Math.max(...opts.map((o) => o.add?.affection?.[heroine] || 0));
    }
    assert.equal(sum, 10, `${heroine} 线关键选择的好感上限应为 10，实际 ${sum}`);
  }
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(engine, /const val = Math\.min\(AFFECTION_MAX, Math\.max\(0,/, "结局屏必须截断好感溢出");
  assert.match(engine, /const shown = Math\.min\(AFFECTION_MAX, Math\.max\(0, h\.val\)\)/, "心跳条也必须截断溢出");
});


test("三线推荐路径的最终好感必须为 10（v3.5.135 契约）", () => {
  // 来历：v3.5.134 把关键选择的「各节点最大值」补到 10，但诗雨的 GOOD 路径不能选
  // sy3_choice_c 的「我替你交」（+2，会走 NORMAL），只能选「你自己签」（原 +1），
  // 于是 GOOD 结局最多 9 / 10。把「自己签」补到 +2，并锁住每条推荐路径的实际总和。
  const BEST_PATHS = {
    shiyu: [["sy_choice_a", 0], ["sy2_choice_b", 0], ["sy3_choice_c", 1], ["sy_choice_1", 0]],
    xiazhi: [["xz_choice_a", 0], ["xz2_choice_b", 1], ["xz3_choice_c", 1], ["xz_choice_1", 0]],
    sunian: [["sn_choice_a", 0], ["sn2_choice_b", 0], ["sn3_choice_c", 0]],
    };
  for (const [heroine, path] of Object.entries(BEST_PATHS)) {
    let sum = 0;
    for (const [id, index] of path) {
      const opt = SCRIPT[id]?.choice?.options?.[index];
      assert.ok(opt, `${id} 缺少第 ${index} 个选项`);
      sum += opt.add?.affection?.[heroine] || 0;
    }
    assert.equal(sum, 10, `${heroine} 线推荐路径的好感应为 10，实际 ${sum}`);
  }
  // 诗雨「自己签」与「我替你交」同分：前者走 GOOD、后者走 NORMAL，不该用好感惩罚正确选择。
  const c = SCRIPT.sy3_choice_c.choice.options;
  assert.equal(c[0].add?.affection?.shiyu, 2, "诗雨「我替你交」应为 2");
  assert.equal(c[1].add?.affection?.shiyu, 2, "诗雨「你自己签」应为 2（GOOD 路径要能拿满）");
});

test("浏览器用例上限统一走 test-timeouts.mjs（v3.5.144 契约）", () => {
  // 来历：41 处 test() 的 timeout 直接写 60s/90s/120s/150s/180s/240s/300s/600s/900s，
  // 要调一次全局上限就得逐个找；而且容易把「用例上限」和「单个 waitForFunction 等待」
  // 混在一起。此契约只锁 test() 的第二参数，页面内等待仍可写自己的毫秒值。
  const files = fs.readdirSync(new URL("./browser", import.meta.url))
    .filter((name) => name.endsWith(".e2e.mjs"));
  assert.ok(files.length >= 26, "浏览器 e2e 清单异常，至少应有 26 个");
  for (const name of files) {
    const src = fs.readFileSync(new URL(`./browser/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /^test\(.*\{ timeout: [0-9_]+ \}/m,
      `${name} 还有写死的用例上限，请改用 TEST_TIMEOUT.*`);
  }
  const helper = fs.readFileSync(new URL("./browser/test-timeouts.mjs", import.meta.url), "utf8");
  for (const key of ["m1: 60_000", "m1_5: 90_000", "m2: 120_000", "m2_5: 150_000",
    "m3: 180_000", "m4: 240_000", "m5: 300_000", "m10: 600_000", "m15: 900_000"]) {
    assert.match(helper, new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      `test-timeouts.mjs 缺常量 ${key}`);
  }
});

test("持久化推进改为等节点变化，不再固定 sleep（v3.5.146 契约）", () => {
  // 来历：advance() 每个节点固定等 260ms，95 个节点约 25s；机器一慢还得再加。
  // 改成「点击跳过打字 → 等 isTyping 落回 false → 点击推进 → 等 currentNode 真变化」，
  // 保留两次真实 DOM 点击，只把盲等换成事件驱动；防止以后为了稳又退回固定 sleep。
  const src = fs.readFileSync(new URL("./browser/persistence.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /!window\.__game\.state\.isTyping/, "必须等打字状态结束");
  assert.match(src, /window\.__game\.state\.currentNode !== prev/, "必须等节点真正变化");
  assert.doesNotMatch(src, /await page\.waitForTimeout\(260\)/, "不得退回固定 260ms 盲等");
  assert.match(src, /document\.getElementById\("dialog-box"\)/, "推进仍要走真实对话框点击");
});

test("结局无残留浮层断言与快通日志语义（v3.5.147 契约）", () => {
  // 来历：全量回归日志里的「未自动收尾的浮层：echo-layer，dream-layer」其实是
  // 快通画像碰到的兜底触发记录，skipMinigame 当时已把这些层收掉；旧版补断言实测
  // fast 结局时 layerNames 为空，并不存在结局残留。日志标签会误导排障，改成
  // 「快通兜底浮层（已收尾）」；v3.5.241 起兜底留证对所有画像生效，文案泛化为「兜底浮层（已收尾）」，
  // 契约只锁「已收尾」这个语义（skipMinigame 已把层收掉），不锁画像前缀。
  // 同时每画像都断言结局时没有残留浮层。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /stats\.endingLayers = s\.layerNames/, "playtest 必须记录结局时的浮层");
  assert.match(src, /assert\.deepEqual\(r\.endingLayers, \[\]/, "结局必须断言无残留浮层");
  assert.match(src, /兜底浮层（已收尾）/, "兜底日志要标明已收尾");
  assert.doesNotMatch(src, /未自动收尾的浮层/, "不得再保留误导性的「未自动收尾」标签");
});

test("全图走查的节点下限与标题不再写死旧数字（v3.5.148 契约）", () => {
  // 来历：graph.e2e 标题写死「441 节点」、实际已 637；断言只要求 >400，
  // 一次删掉 200 个节点也能通过。标题要去掉数字，下限用 MIN_NODES 锁当前基线。
  const src = fs.readFileSync(new URL("./browser/graph.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /const MIN_NODES = 637/, "graph 走查必须锁当前节点下限");
  assert.match(src, /ids\.length >= MIN_NODES/, "断言必须用 MIN_NODES，不能退回 >400");
  assert.doesNotMatch(src, /，441 节点/, "标题不得再写死 441");
  assert.doesNotMatch(src, /ids\.length > 400/, "不得退回宽松的 >400");
});

test("跨内核启动参数只允许有一份（v3.5.149 契约）", () => {
  // 来历：Firefox 可执行文件回退顺序被复制到 engine/graph/lazy-csp/title-prefetch 四处，
  // playtest 没抄，还无条件把 Chromium 的 --no-sandbox 传给 Firefox——
  // `BROWSER=firefox npm run test:play` 这条写在用法注释里的入口实际跑不起来。
  const dir = new URL("./browser/", import.meta.url);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mjs"));
  const shared = fs.readFileSync(new URL("./browser/browser-paths.mjs", import.meta.url), "utf8");
  assert.match(shared, /export function browserLaunchOptions\(/, "统一入口必须留在 browser-paths");
  assert.match(shared, /export function findFirefoxPath\(/, "Firefox 回退顺序只允许有一份");

  // 五个跨内核入口必须都走统一函数；它们也不得自己塞 Chromium 参数（会漏给 Firefox）。
  // 只跑 Chromium 的 e2e 仍可直接传参，这里不干涉。
  for (const name of ["engine.e2e.mjs", "graph.e2e.mjs", "lazy-csp-helpers.mjs", "title-prefetch.e2e.mjs", "playtest.e2e.mjs"]) {
    const src = fs.readFileSync(new URL(`./browser/${name}`, import.meta.url), "utf8");
    assert.match(src, /browserLaunchOptions\(engineName/, `${name} 必须用 browserLaunchOptions(engineName)`);
    assert.doesNotMatch(src, /"--disable-dev-shm-usage"/, `${name} 的 Chromium 参数必须交给 browserLaunchOptions`);
  }

  // 任何人不得再复制一份 Firefox 路径解析。
  for (const name of files) {
    if (name === "browser-paths.mjs") continue;
    const src = fs.readFileSync(new URL(`./browser/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /function findFirefoxExecutable\(/, `${name} 不得复制 Firefox 路径解析`);
  }
});

test("玩法 chunk 加载失败必须重试并在彻底失败后跳过（v3.5.150 契约）", () => {
  // 来历：线上静态托管偶发 503，lazy-loader 原来一次失败只 flashHint，不重试也不推进，
  // 玩家永远停在那个玩法节点（线上整局试玩卡在 d3_spectrum）。
  const loader = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(loader, /const RETRY_DELAYS = \[/, "懒加载必须保留退避重试");
  assert.match(loader, /url\.searchParams\.set\("retry"/, "重试要带 retry 参数，绕开失败的缓存条目");
  assert.match(loader, /function skipBrokenNode\(/, "彻底失败后必须能跳过这一小段");
  assert.match(loader, /cspViolations\.length > violationsBefore/, "CSP 拦截不该重试");
  assert.match(loader, /已跳过这一小段/, "跳过时要有明确提示");

  const kit = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  assert.match(kit, /flashHint, attachHelpBar, jumpNext, host/, "GameKit 必须外露 jumpNext 给懒加载兜底");

  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /懒加载 chunk 偶发 503/, "必须有用例覆盖偶发 503 后重试成功");
  assert.match(e2e, /懒加载 chunk 持续失败/, "必须有用例覆盖持续失败后跳过不卡死");
});

test("玩法 chunk 失败必须可读（v3.5.151 契约）", () => {
  // v3.5.150 加了重试与跳过，但线上是否真发生过 503 只能靠“试玩卡住”倒推。
  // 现在失败要落到 __GAME_LAZY__.failures、重试数落到 retried，且试玩日志要报出来。
  const loader = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(loader, /const failures = \[\];/, "必须有 failures 记录");
  assert.match(loader, /const retried = \{ total: 0, byModule: \{\} \};/, "必须有 retried 计数");
  assert.match(loader, /function recordFailure\(/, "最终失败要统一走 recordFailure 落记录");
  assert.match(loader, /failures\.push\(Object\.assign\(\{/, "记录要带模块/节点/原因/是否跳过/重试次数");
  assert.match(loader, /retried\.byModule\[name\] = /, "重试要按模块计数");

  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /chunk失败 \$\{/, "试玩日志必须报出 chunk 失败数");
  assert.match(play, /lazy\.retried\?\.total/, "试玩日志必须报出重试次数");

  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /result\.failures\[0\]\.retries, 2/, "降级用例必须核对记录里的重试次数");
});

test("挂着不返回的 chunk 必须有看护（v3.5.152 契约）", () => {
  // 重试只能处理“请求失败”；请求挂住时 Promise 不落地，占位 handler 什么都不做，
  // 玩家面对空屏。必须有“慢提示 + 超时跳过”，且超时后迟到的模块不能再开浮层。
  const loader = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(loader, /const WATCHDOG = Object\.assign\(\{ slow: 8000, giveUp: 45000 \}/,
    "看护时长要显式写在这里，且可被 __GAME_LAZY_TIMEOUTS__ 覆盖");
  assert.match(loader, /正在加载，网络慢时会多等一会儿/, "慢网要先给一句反馈");
  assert.match(loader, /giveUpTimer = setTimeout\(/, "必须有超时兜底");
  assert.match(loader, /timeout: true, waitedMs: WATCHDOG\.giveUp/, "超时要记成 timeout 而不是普通失败");
  assert.match(loader, /if \(settled\) return;\s*\n\s*settled = true;\s*\n\s*clearWatchdogs\(\);/, "成功后必须清掉看护计时器");
  assert.match(loader, /已经超时跳过时，模块又回来了也不能再开浮层/, "超时后迟到模块不能再开浮层");

  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /懒加载 chunk 挂住不返回/, "必须有用例覆盖“挂住不返回”");
  assert.match(e2e, /__GAME_LAZY_TIMEOUTS__/, "用例要把看护时长压到毫秒级");
});

test("开局脚本加载必须有退避重试（v3.5.153 契约）", () => {
  // v3.5.150~152 把玩法 chunk 的重试/跳过/看护补齐了，但开局最要紧的两包还是裸加载：
  // 剧本包一次 503 只弹一句提示、让玩家自己再点；标题壳的 engine/post/fflate 更是一次
  // 失败就 reject。这里锁住“同口径重试”，防止回退成裸 injectScript。
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(engine, /const STORY_RETRY_DELAYS = \[300, 900\];/, "剧本重试退避要显式写在这里");
  assert.match(engine, /window\.__STORY_LOAD__ = storyLoadStats;/, "剧本加载次数要可读");
  assert.match(engine, /function loadStoryOnce\(attempt, timeoutMs\)/, "单次加载要独立成函数，便于重试与看护");
  assert.match(engine, /searchParams\.set\("retry", String\(attempt\)\)/, "重试要带 retry=N 绕开失败缓存");
  assert.match(engine, /storyLoadPromise = null;\s*\n\s*throw lastError/, "全部失败后要清 promise，让再点能重来");
  assert.match(engine, /剧本加载失败，请检查网络后点一次继续/, "提示必须告诉玩家怎么继续");

  const title = fs.readFileSync(new URL("../js/engine-title.js", import.meta.url), "utf8");
  assert.match(title, /var SCRIPT_RETRY_DELAYS = \[300, 900\];/, "标题壳三个脚本也要同一套退避");
  assert.match(title, /window\.__SCRIPT_LOAD__ =/, "脚本加载次数要可读");
  assert.match(title, /function injectScriptOnce\(url, datasetKey, attempt, timeoutMs\)/, "单次注入要独立成函数，便于重试与看护");
  assert.match(title, /fflatePromise = injectScript\(/, "fflate 必须走同一条重试路径");

  const lazy = LAZY_CSP_SOURCE;
  assert.match(lazy, /剧本包偶发 503/, "必须有用例覆盖剧本包偶发 503 后重试成功");
  assert.match(lazy, /剧本包持续 503/, "必须有用例覆盖剧本包持续失败后停下并允许再点重来");
  const titleE2e = fs.readFileSync(new URL("./browser/title-prefetch.e2e.mjs", import.meta.url), "utf8");
  assert.match(titleE2e, /engine\.bundle 偶发 503 也要重试后进游戏/, "必须有用例覆盖标题壳脚本重试");
});

test("剧本包必须有自己的看护（v3.5.154 契约）", () => {
  // v3.5.153 把重试补齐了，但重试只能接住 reject：请求挂着时 script 既不 onload
  // 也不 onerror，loadStory 停在第一次 await，玩家点了按钮什么都不发生。
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(engine, /const STORY_WATCHDOG = Object\.assign\(\{ slow: 8000, attempt: 20000, giveUp: 45000 \}/,
    "看护三段要显式写在这里，且可被 __STORY_TIMEOUTS__ 覆盖");
  assert.match(engine, /剧本资源正在加载，网络慢时会多等一会儿/, "慢网必须先给一句反馈");
  assert.match(engine, /storyLoadStats\.timeouts \+= 1/, "超时要单独计数，别混进普通失败");
  assert.match(engine, /if \(timedOut\) return;   \/\/ 已经按超时收手/, "超时后迟到的脚本不能再算成功");
  assert.match(engine, /const deadline = Date\.now\(\) \+ STORY_WATCHDOG\.giveUp;/,
    "要有整体预算，避免三次尝试各等满单次上限");

  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /剧本包挂住不返回/, "必须有用例覆盖剧本包挂住");
  assert.match(e2e, /__STORY_TIMEOUTS__/, "用例要把看护压到毫秒级");
});

test("标题壳脚本必须有自己的看护（v3.5.155 契约）", () => {
  // v3.5.153 加了重试，但重试只接得住 reject：engine.bundle 挂着时 script 既不
  // onload 也不 onerror，点击后标题页永远停在「正在展开信笺…」。
  const title = fs.readFileSync(new URL("../js/engine-title.js", import.meta.url), "utf8");
  assert.match(title, /var SCRIPT_WATCHDOG = Object\.assign\(\{ slow: 8000, attempt: 20000, giveUp: 45000 \}/,
    "看护三段要显式写在这里，且可被 __SCRIPT_TIMEOUTS__ 覆盖");
  assert.match(title, /游戏资源正在加载，网络慢时会多等一会儿/, "慢网必须先给一句反馈");
  assert.match(title, /scriptLoadStats\.timeouts \+= 1/, "超时要单独计数");
  assert.match(title, /if \(timedOut\) return;   \/\/ 已经按超时收手/, "超时后迟到的脚本不能再算成功");
  assert.match(title, /var deadline = Date\.now\(\) \+ SCRIPT_WATCHDOG\.giveUp;/, "要有整体预算");
  assert.match(title, /请检查网络后点一次重试/, "失败文案要告诉玩家再点一次就行");

  const e2e = fs.readFileSync(new URL("./browser/title-prefetch.e2e.mjs", import.meta.url), "utf8");
  assert.match(e2e, /engine\.bundle 挂住不返回/, "必须有用例覆盖标题壳脚本挂住");
  assert.match(e2e, /__SCRIPT_TIMEOUTS__/, "用例要把看护压到毫秒级");
});

test("剧本与脚本看护要进试玩日志（v3.5.156 契约）", () => {
  // 三轮容错改动（3.5.153 重试 / 3.5.154 剧本看护 / 3.5.155 脚本看护）之后，
  // 线上是否真触发过超时不该再靠“感觉没卡”判断——每个画像都要报出来。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /window\.__STORY_LOAD__ \|\| \{\}/, "必须读剧本加载计数");
  assert.match(play, /window\.__SCRIPT_LOAD__ \|\| \{\}/, "必须读标题壳脚本加载计数");
  assert.match(play, /storyTimeouts: story\.timeouts \|\| 0/, "要读剧本超时次数");
  assert.match(play, /scriptTimeouts: scripts\.timeouts \|\| 0/, "要读脚本超时次数");
  assert.match(play, /剧本加载 \$\{r\.chunk\?\.storyAttempts \|\| 0\} 次/, "日志必须报出剧本加载次数");
  assert.match(play, /超时 \$\{r\.chunk\?\.storyTimeouts \|\| 0\}/, "日志必须报出剧本超时");
});

test("标题包必须有重试与看护（v3.5.157 契约）", () => {
  // 加载链第一包最裸：原来一次 onerror 只 flash 一句、不重试；挂住时连 onerror
  // 都没有，点击后永远停在「正在展开信笺…」。
  const boot = fs.readFileSync(new URL("../js/boot-title.js", import.meta.url), "utf8");
  assert.match(boot, /var BOOT_RETRY_DELAYS = \[300, 900\];/, "标题包要有退避重试");
  assert.match(boot, /var BOOT_WATCHDOG = Object\.assign\(\{ slow: 8000, attempt: 20000, giveUp: 45000 \}/,
    "看护三段要显式写在这里，且可被 __BOOT_TIMEOUTS__ 覆盖");
  assert.match(boot, /searchParams\.set\("retry", String\(attempt\)\)/, "重试要带 retry=N 绕开失败缓存");
  assert.match(boot, /bootLoadStats\.timeouts \+= 1/, "超时要单独计数");
  assert.match(boot, /标题资源正在加载，网络慢时会多等一会儿/, "慢网必须先给一句反馈");
  assert.match(boot, /if \(timedOut\) return;/, "超时后迟到的脚本不能再算成功");
  assert.match(boot, /titlePromise = null;   \/\/ 清掉单例，点一次能重来/, "失败要清单例，再点能重来");
  assert.match(boot, /请检查网络后点一次重试/, "失败文案要告诉玩家再点一次");

  const e2e = fs.readFileSync(new URL("./browser/title-prefetch.e2e.mjs", import.meta.url), "utf8");
  assert.match(e2e, /title\.bundle 偶发 503/, "必须有用例覆盖标题包偶发 503");
  assert.match(e2e, /title\.bundle 挂住不返回/, "必须有用例覆盖标题包挂住");
  assert.match(e2e, /__BOOT_TIMEOUTS__/, "用例要把看护压到毫秒级");
});

test("挂住类 e2e 必须能自己收尾（v3.5.158 契约）", () => {
  // v3.5.157 实测：Firefox 下 503 用例断言失败 → context.close() 没执行 →
  // 「挂住」用例那条永不 fulfill 的 route 悬着 → 进程吊了 20 多分钟。
  // 规矩：e2e 里出现 hang 型 route 的文件，收尾必须走 close-guard（先摘路由、再限时关闭）；
  // 用例本身不得自己 launch/close，避免断言失败时漏掉 finally。
  const guard = fs.readFileSync(new URL("./browser/close-guard.mjs", import.meta.url), "utf8");
  assert.match(guard, /behavior: "ignoreErrors"/, "收尾要先摘路由且不等挂起的 handler");
  assert.match(guard, /export const CLOSE_DEADLINE = 5_000;/, "关闭动作要有死线");
  assert.match(guard, /timer\.unref\?\.\(\)/, "死线计时器不能把进程留住");

  const titleE2e = fs.readFileSync(new URL("./browser/title-prefetch.e2e.mjs", import.meta.url), "utf8");
  assert.match(titleE2e, /import \{ closePageQuietly \} from "\.\/close-guard\.mjs";/, "title-prefetch 要接 close-guard");
  assert.match(titleE2e, /await closePageQuietly\(page, context, browser\)/, "finally 里必须调 closePageQuietly");
  assert.doesNotMatch(titleE2e, /await context\.close\(\);/, "用例不能再自己关上下文（失败时会漏）");
  const titleTests = titleE2e.match(/^test\(`/gm) || [];
  const titleWrapped = titleE2e.match(/\}, \(\) => withPage\(async \(page\) => \{/g) || [];
  assert.equal(titleWrapped.length, titleTests.length,
    `每条用例都要走 withPage：用例 ${titleTests.length}、包装 ${titleWrapped.length}`);

  const lazyE2e = LAZY_CSP_SOURCE;
  assert.match(lazyE2e, /import \{ closePageQuietly \} from "\.\/close-guard\.mjs";/, "lazy-csp 要接 close-guard");
  assert.match(lazyE2e, /await closePageQuietly\(app\?\.page, app\?\.context, browser\)/, "withApp 要用 close-guard 收尾");
});

test("标题包加载指标要进试玩日志（v3.5.159 契约）", () => {
  // v3.5.157 给标题包补了重试与看护，但它是唯一不进 [play] 行的加载环节：
  // 它挂住时玩家连标题页都进不去，而整局试玩照跑，事后完全看不出这一局重试过几次。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /window\.__BOOT_LOAD__ \|\| \{\}/, "必须读标题包加载计数");
  assert.match(play, /bootAttempts: boot\.attempts \|\| 0/, "要记标题包尝试次数");
  assert.match(play, /bootFailures: boot\.failures \|\| 0/, "要记标题包失败次数");
  assert.match(play, /bootTimeouts: boot\.timeouts \|\| 0/, "要记标题包超时次数");
  assert.match(play, /标题加载 \$\{r\.chunk\?\.bootAttempts \|\| 0\} 次/, "日志必须报出标题包加载次数");
  assert.match(play, /超时 \$\{r\.chunk\?\.bootTimeouts \|\| 0\}/, "日志必须报出标题包超时");
  // 只记录不判红：正常局面恒为 1/0/0，异常要能看见但不能把整轮回归判死。
  assert.doesNotMatch(play, /assert[^\n]*bootFailures/, "标题包失败次数不得作为断言条件");
});

test("试玩回归失败也要自己收尾并留证（v3.5.160 契约）", () => {
  // 2026-12-15 线上全量回归：careful/explore 批次里一个 draw 选项被 constellation 浮层截住，
  // 报错只有 locator 超时；且失败后 context 没关，node 进程吊住不退出，整轮时间被吃掉。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /import \{ closePageQuietly \} from "\.\/close-guard\.mjs";/, "试玩要接 close-guard");
  assert.match(play, /} finally \{\n\s+\/\/ v3\.5\.160/, "runOne 必须在 finally 里收尾");
  assert.match(play, /await closePageQuietly\(page, ctx, null\)/, "只关上下文，browser 是共用的");
  assert.doesNotMatch(play, /await ctx\.close\(\);/, "不能再在末尾手动关上下文（失败时会漏）");
  // 选项被截住时必须先取证：当前节点 / 命中元素 / 还挂着的玩法浮层
  assert.match(play, /async function dumpChoiceIntercept\(page\)/, "缺少选项点击取证函数");
  assert.match(play, /document\.elementFromPoint\(cx, cy\)/, "取证要看命中元素");
  assert.match(play, /选项点击被拦截 text=/, "报错要带上选项文本与节点");
});

test("卡在玩法节点先分清在加载还是真卡死（v3.5.161 契约）", () => {
  // 3.5.160 线上全量回归：sunan 卡在 d3_rubbing，26 秒 / 浮层 0 / 对白 0 / 控制台 0 错误，
  // 同一批的 sunan_web 却正常开了 85 个浮层。差别只有「那一刻玩法包还没回来」——
  // 玩法节点既不建浮层也不出对白，屏幕本来就是空的，被判成死循环是误判。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /pending: \(\) => \[\.\.\.loadPromises\.keys\(\)\]\.filter\(\(name\) => !loaded\.has\(name\)\)/,
    "lazy-loader 必须暴露正在加载中的模块");
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /lazyPending = window\.__GAME_LAZY__\?\.pending\?\.\(\) \|\| \[\]/, "快照要读加载中的模块");
  assert.match(play, /if \(s\.lazyPending\.length\) \{/, "待加载时必须走等待分支");
  assert.match(play, /Date\.now\(\) - stats\.loadingSince < 50000/, "等待必须有上限，不能无限等");
  assert.match(play, /stats\.stuckPending = s\.lazyPending\.slice\(\)/, "卡住时要记下当时没回来的包");
  assert.match(play, /卡住时的加载：pending=/, "日志要报出卡住时的加载状态");
  assert.match(play, /卡住时的界面：node=/, "日志要报出卡住时的对话框与浮层状态");
});

test("玩法包没回来时点对白不能把玩法节点点过去（v3.5.162 契约）", () => {
  // 通用玩法分发不隐藏对话框（隐藏本来是 createShell 干的）：玩法包没回来的那几秒，
  // 对话框还停在上一节点的文字上，玩家习惯性再点一下就走 advance() → gotoNode(node.next)，
  // 整个玩法被静默跳过（实测 d2_dreamweave 一下点成 d3_tarot，包回来后 dreamweave-layer 叠在 tarot-layer 上）。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /function holdUiForPendingLoad\(\)/, "占位期要有「收住界面」");
  assert.match(lazy, /dialog\?\.classList\.add\("hidden"\)/, "占位期要藏对话框");
  assert.match(lazy, /state\.pendingInteraction = true/, "占位期要挂起推进");
  assert.match(lazy, /const dialogWasHidden = holdUiForPendingLoad\(\);/, "占位 handler 一进来就要收住界面");
  assert.match(lazy, /function nodeChangedSince\(nodeId, entrySeq\)/, "要有「节点已换走」判定");
  assert.match(lazy, /if \(nodeChangedSince\(nodeId, entrySeq\)\) \{/, "迟到 / 超时前要看节点是否还在");
  assert.match(lazy, /releaseUiAfterPendingLoad\(dialogWasHidden\);\n\s+\/\/ 此时真实 handler/, "交还真实 handler 前先把界面恢复原样");
  assert.match(lazy, /staleOpens\.push\(/, "放弃迟到开层要单独记账");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包没回来时点对白不会把玩法节点点过去/, "要有加载间隙点击的回归用例");
});

test("返回标题时的迟到包不能在标题页开浮层（v3.5.163 契约）", () => {
  // 3.5.162 的 nodeChangedSince 写的是 `!!current && current !== nodeId`：
  // backToTitle 把 currentNode 置 null，null 被当成「没变」→ 包回来后照着旧 nodeId
  // 在标题页上开出了 dreamweave-layer（实测）。现在只要引擎状态在就严格比对 currentNode。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /if \(state\.currentNode !== nodeId\) return true;/, "「已换走」要严格比对 currentNode（null 也算换走）");
  assert.doesNotMatch(lazy, /!!current && current !== nodeId/, "不能再把 null 当成「没变」");
  // 节点已换走时不能再动对话框：新节点 / 标题页已经自己设好显隐
  const staleThen = lazy.match(/if \(nodeChangedSince\(nodeId, entrySeq\)\) \{\n\s+\/\/ 不动界面[^\n]*\n\s+staleOpens\.push[\s\S]*?return;\n\s+\}/);
  assert.ok(staleThen, "stale 分支要先记 staleOpens 再 return");
  assert.ok(!/nodeChangedSince\(nodeId, entrySeq\)\) \{\s*releaseUiAfterPendingLoad/.test(lazy), "stale 分支不能放开对话框");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包没回来时返回标题，包回来不能在标题页开浮层/, "要有返回标题的回归用例");
});

test("试玩回归一条失败不能吞掉后续批次也不能吊住进程（v3.5.164 契约）", () => {
  // 3.5.163 线上全量：careful 在 page.goto 等 load 上偶发 30 秒超时 → Promise.all 立刻 reject →
  // 抛错跳过 browser.close() → node 进程吊到外层 timeout 才被杀，后续三条画像没跑。
  const src = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(src, /Promise\.allSettled\(batch\.map\(runOne\)\)/, "每批要用 allSettled 收集成败");
  assert.doesNotMatch(src, /Promise\.all\(batch\.map\(runOne\)\)/, "不能用 Promise.all：一条失败会吞掉后面所有批次");
  assert.match(src, /const batchFailures = \[\];/, "失败要收集进 batchFailures");
  assert.match(src, /\} finally \{\n\s+\/\/[^\n]*\n\s+await browser\.close\(\);/, "browser.close() 必须在 finally 里");
  assert.match(src, /assert\.equal\(batchFailures\.length, 0/, "结尾要统一断言 batchFailures 为空");
  assert.match(src, /page\.goto\(BASE_URL, \{ waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT\.goto \}\)/, "goto 不能等 load：改等 domcontentloaded，上限走 PAGE_TIMEOUT.goto");
  assert.match(src, /window\.__game, null, \{ timeout: PAGE_TIMEOUT\.engineReady \}\)/, "引擎就绪等待放宽到 30 秒，上限走 PAGE_TIMEOUT.engineReady");
});

test("玩法包没回来时读档到同一节点不能叠出两个浮层（v3.5.165 契约）", () => {
  // 只比 state.currentNode 拦不住「读档 restoring 回同一节点」：currentNode 当然还是它，
  // 上一次占位以为「没换走」照常开层，新一次进入也开一次 → 实测两个 dreamweave-layer。
  const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(engine, /state\.nodeEnterSeq = \(state\.nodeEnterSeq \|\| 0\) \+ 1;/, "每次真进节点都要把 nodeEnterSeq +1");
  assert.match(engine, /state\.currentNode = nodeId;\n\s+state\.pendingInteraction = false;\n(?:\s*\/\/[^\n]*\n){1,3}\s+state\.nodeEnterSeq = /, "nodeEnterSeq 要在 gotoNode 真进节点处递增（含 restoring）");
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /const entrySeq = window\.__game\?\.state\?\.nodeEnterSeq;/, "占位进入时要记下节点序号");
  assert.match(lazy, /return entrySeq !== undefined && entrySeq !== null && state\.nodeEnterSeq !== entrySeq;/, "序号对不上也算「已换走」");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包没回来时读档到同一节点不能叠出两个浮层/, "要有读档回同一节点的回归用例");
});

test("迟到的加载提示不能弹在标题页或别的节点上（v3.5.166 契约）", () => {
  // 8 秒看护 slowTimer 原来只看 settled：返回标题（currentNode=null）或读档换节点后照样弹
  // 「玩法资源正在加载，网络慢时会多等一会儿」（探针实测标题页 inGame=false 时仍收到）。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  const slowBlock = lazy.match(/slowTimer = setTimeout\(\(\) => \{[\s\S]*?\}, WATCHDOG\.slow\);/);
  assert.ok(slowBlock, "要有 8 秒慢提示看护");
  assert.match(slowBlock[0], /if \(nodeChangedSince\(nodeId, entrySeq\)\) return;/, "慢提示前也要看节点是否已换走");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上/, "要有迟到的提示的回归用例");
});

test("加载间隙要有看得见的「玩法准备中…」提示条，且不能算互动层（v3.5.167 契约）", () => {
  // v3.5.162 占位期藏了对话框后，玩法包慢时屏幕是纯空白，直到 8 秒慢提示才有一句话。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /const WAIT_TIP = \{[\s\S]*?id: "lazy-wait-tip",[\s\S]*?text: "玩法准备中…",[\s\S]*?\};/, "要有独立的提示条配置（id 不以 -layer 结尾、文案「玩法准备中…」）");
  assert.match(lazy, /tipTimer = setTimeout\(\(\) => \{[\s\S]*?tipEl = showWaitTip\(\{ nodeId, entrySeq \}\);\s*\}, WAIT_TIP\.delay\);/, "占位要延迟挂出提示条");
  assert.match(lazy, /if \(tipEl\) \{ hideWaitTip\(tipEl\); tipEl = null; \}/, "收尾（包回来 / 超时 / 失败）要收起提示条");
  assert.match(lazy, /if \(nodeChangedSince\(owner\.nodeId, owner\.entrySeq\)\) hideWaitTip\(tip\);/s, "占位没 settle 但节点已换走时，看门狗要把提示条收走");
  // 提示条不能带 class 属性：engine 的 hasActiveInteractionLayer 与试玩的浮层统计都按 class/id 以 -layer 结尾认互动层
  assert.doesNotMatch(lazy.match(/const tip = document\.createElement\("div"\);[\s\S]*?tip\.textContent/)[0], /className\s*=/, "提示条不能设 class（避免被当成 -layer 互动层）");
  assert.match(lazy, /waitTip: \{ id: WAIT_TIP\.id, text: WAIT_TIP\.text, delay: WAIT_TIP\.delay \}/, "__GAME_LAZY__ 要暴露 waitTip 供测试与排查读取");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包慢回来时，加载间隙要有「玩法准备中…」提示条，包回来就收起/, "要有提示条出现与收起的回归用例");
  assert.match(e2e, /玩法包挂住时返回标题或读档换节点，提示条要跟着收走/, "要有提示条在换节点后收走的回归用例");
});

test("结果面板的退出出口要按本次匹配的分支 next 跳（v3.5.168 契约）", () => {
  // finish() 的 matched.next 有时与节点默认 next 不同（剧本 18 处）；结果面板上按 Esc / 点跳过 / 自动兜底
  // 原来一律 jumpNext(nodeId, undefined) → 默认 next，刚匹配到的分支被丢掉。
  const gk = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  assert.match(gk, /let resultSettled = false;\s*\n\s*let resultNext;/, "createShell 要记下是否结算过、以及本次分支 next");
  assert.match(gk, /function exitNode\(\) \{\s*\n\s*cleanup\(\);\s*\n\s*jumpNext\(nodeId, resultSettled \? resultNext : undefined\);/, "exitNode：结算过按 resultNext，没结算按默认 next");
  assert.match(gk, /resultSettled = true;[^\n]*\n\s*resultNext = matched\.next;/, "finish 要记住 matched.next");
  // 五处出口都走 exitNode，不许再各写各的 jumpNext(nodeId, undefined)
  const shellBody = gk.slice(gk.indexOf("function createShell"), gk.indexOf("function showReading"));
  assert.equal((shellBody.match(/exitNode\(\);/g) || []).length, 5, "Esc / 跳过 / 快通 / 自动兜底 / 结果面板继续 五处出口都走 exitNode()");
  // 只查真正的调用行（注释里提到旧写法不算）
  assert.doesNotMatch(shellBody, /^\s*jumpNext\(nodeId, undefined\);/m, "出口不许再直接 jumpNext(nodeId, undefined)");
  assert.doesNotMatch(shellBody, /^\s*jumpNext\(nodeId, matched\.next\);/m, "结果面板「继续」也不单独写，统一走 exitNode()");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /结果面板上的退出出口要按本次匹配的分支 next 跳，不能落回默认 next/, "要有结果面板退出按分支 next 的回归用例");
});

test("挂死超时后要作废这次载入，让同模块的后续玩法节点换 URL 重来（v3.5.169 契约）", () => {
  // 挂着不返回的 import 既不 resolve 也不 reject，原来 loadPromises 里永远留着它：超时跳过之后，
  // 再进同模块玩法节点拿到的仍是那条永挂 Promise → 又等 45 秒再被跳过，一个模块一局报废。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /const hungRetries = \{\};[\s\S]*?const loadTokens = new Map\(\);/, "要有超时作废基数与载入令牌");
  assert.match(lazy, /function invalidateHungModule\(name\) \{[\s\S]*?token\.cancelled = true;[\s\S]*?loadPromises\.delete\(name\);[\s\S]*?hungRetries\[name\] = \(hungRetries\[name\] \|\| 0\) \+ 1;/, "作废：令牌 cancelled + 摘缓存项 + 作废基数 +1");
  const giveUp = lazy.match(/giveUpTimer = setTimeout\(\(\) => \{[\s\S]*?\}, WATCHDOG\.giveUp\);/);
  assert.ok(giveUp, "要有超时兜底看护");
  const inv = giveUp[0].indexOf("invalidateHungModule(moduleName);");
  const skip = giveUp[0].indexOf("skipBrokenNode(nodeId)");
  assert.ok(inv > 0, "超时兜底里要作废挂住的载入");
  assert.ok(inv < skip, "作废必须发生在 skipBrokenNode 之前——跳过会同步进下一节点，下一节点可能就是同模块玩法，占位会立刻 loadModule");
  assert.match(lazy, /const base = hungRetries\[name\] \|\| 0;/, "importModule 要从作废基数起算 URL 序号");
  assert.match(lazy, /if \(attemptNo > 0\) url\.searchParams\.set\("retry", String\(attemptNo\)\);/, "首次正常载入不带 retry，作废/重试后带 retry=N 换 URL");
  assert.match(lazy, /if \(loadPromises\.get\(name\) === p\) loadPromises\.delete\(name\);/, "旧请求晚到 reject 只能清自己那一条，不能误删新一轮缓存项");
  assert.match(lazy, /if \(token\?\.cancelled\) throw lastError \|\| new Error\(`\$\{name\} 载入已作废`\);/, "已作废的旧重试循环不许再后台重试");
  assert.match(lazy, /hungRetries,\n/, "__GAME_LAZY__ 要暴露 hungRetries 供测试与排查读取");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包挂死超时后，同模块的后续玩法节点要能换 URL 重新加载并照常开层/, "要有挂死后同模块恢复的回归用例");
});

test("慢提示时刻要发换 URL 的对冲请求，先回来就照常开层（v3.5.170 契约）", () => {
  // 挂住 >45s 时看护链只能跳过整段玩法（ constellation 等内容对玩家就是丢了）；慢到慢提示那一刻
  // 并行发一条换 URL 的请求，若只是连接半死，新 URL 往往很快回来，就能照常开层。
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /const hedged = \{ total: 0, succeeded: 0, byModule: \{\} \};/, "要有对冲请求计数");
  assert.match(lazy, /function hedgeModule\(name\) \{[\s\S]*?const seq = \(hungRetries\[name\] \|\| 0\) \+ RETRY_DELAYS\.length \+ 1 \+ hedgeSeq;/, "对冲序号不能与正常重试的 retry=1/2 撞键");
  // v3.5.171：对冲成功要走「当前这轮 loadModule 的闸门」放行——不能只喊自己那个占位（过期对冲迟到成功时当前占位会卡死）
  assert.match(lazy, /return importModuleOnce\(name, seq\)\.then\(\(\) => \{[\s\S]*?hedged\.succeeded \+= 1;[\s\S]*?if \(typeof token\.releaseGate === "function"\) token\.releaseGate\(true\);[\s\S]*?loadPromises\.set\(name, Promise\.resolve\(true\)\);/, "对冲成功要记成功数、兑现当前令牌闸门并把缓存项换成已兑现");
  assert.match(lazy, /const gate = new Promise\(\(resolve\) => \{ token\.releaseGate = resolve; \}\);/, "loadModule 每轮载入要建闸门");
  assert.match(lazy, /Promise\.race\(\[Promise\.all\(\[ensureGamesCss\(\), importModule\(name, token\)\]\)\.then\(\(\) => true\), gate\]\)/, "loadModule 内部要让原请求与闸门赛跑");
  const slow = lazy.match(/slowTimer = setTimeout\(\(\) => \{[\s\S]*?\}, WATCHDOG\.slow\);/);
  assert.ok(slow, "要有慢提示看护");
  assert.match(slow[0], /if \(hedgeDone \|\| loaded\.has\(moduleName\)\) return;[\s\S]*?hedgeDone = true;[\s\S]*?hedgeModule\(moduleName\);/, "慢提示回调要发对冲（节点已换走时前面已 return，不发）；每个占位只发一次");
  assert.match(lazy, /\/\/ v3\.5\.170：loadModule 内部已把原请求与对冲闸门赛跑[^\n]*\n\s*loadModule\(moduleName\)\.then\(\(\) => \{/, "占位回到直接等 loadModule（闸门兑现即走成功路径）");
  assert.doesNotMatch(lazy, /hedgeResolve|hedgePromise/, "占位不再自建对冲 Promise（v3.5.170 首版写法会让过期对冲救不到当前占位）");
  assert.match(lazy, /hedged,\n/, "__GAME_LAZY__ 要暴露 hedged 供测试与排查读取");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法包挂住到慢提示时，要并行发换 URL 的对冲请求，先回来就照常开层/, "要有对冲加载的回归用例");
  assert.match(e2e, /过期的对冲请求迟到成功，也要放行当前占位立刻开层/, "要有过期对冲迟到成功放行当前占位的回归用例（v3.5.171）");
});

test("试玩的等加载预算按节点重置，不跨节点累计（v3.5.171 契约）", () => {
  // 两个同模块玩法节点背靠背超时（d2_dreamweave → d3_tarot）时 pending 一刻没空过；原来 loadingSince
  // 不重置，50 秒总预算被第一段 45 秒吃掉大半，第二段才等几秒就被判「卡在 d3_tarot」（3.5.170 线上 sunan 误报）。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /if \(!stats\.loadingSince \|\| stats\.loadingNode !== s\.node\) \{\s*\n\s*closeLoadingRun\(\);[^\n]*\n\s*stats\.loadingSince = Date\.now\(\);\s*\n\s*stats\.loadingNode = s\.node;/, "进入新节点的等加载时先把上一段结算掉，再把 loadingSince 重置并把 loadingNode 记成当前节点");
  assert.match(play, /closeLoadingRun = \(\) => \{[\s\S]*?stats\.loadingSince = 0; stats\.loadingNode = null;/, "离开等待 / 切节点时要清 loadingSince 与 loadingNode");
  assert.match(play, /\} else \{\s*\n\s*closeLoadingRun\(\);\s*\n\s*\}/, "pending 清空时走 closeLoadingRun 结算并清 loadingNode");
  // 同时锁住 3.5.171 的闸门修复：占位不再自建对冲 Promise，对冲成功兑现当前令牌闸门
  const lazy = fs.readFileSync(new URL("../js/games/lazy-loader.js", import.meta.url), "utf8");
  assert.match(lazy, /if \(typeof token\.releaseGate === "function"\) token\.releaseGate\(true\);/, "对冲成功要兑现当前令牌闸门（v3.5.171）");
});

test("玩法结算后要收走说明栏、跳过按钮并停掉兜底计时器（v3.5.172 契约）", () => {
  // finish() 之后结果面板出现，但说明栏（含「跳过这个玩法」）仍挂在 DOM 上，60s 停留提醒与 180s
  // 自动跳过计时器也没停；读结果时会被提示去跳过，3 分钟后被「已自动跳过」直接关掉。
  const gk = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  const shell = gk.slice(gk.indexOf("function createShell"), gk.indexOf("function showReading"));
  assert.match(gk, /let helpBar = attachHelpBar\(kind, helpData, \(\) => \{/, "说明栏引用要可置空（结算时收走）");
  assert.match(gk, /const kitTimeouts = \(typeof window !== "undefined" && window\.__GAME_KIT_TIMEOUTS__\) \|\| \{\};/, "超时参数可由 __GAME_KIT_TIMEOUTS__ 覆盖（仅 e2e）");
  const fin = shell.match(/function finish\(result\) \{[\s\S]*?\n    \}\n/);
  assert.ok(fin, "要有 finish()");
  assert.match(fin[0], /clearTimeout\(nudgeTimer\);\s*\n\s*clearTimeout\(autoSkipTimer\);\s*\n\s*fastCancel\?\.\(\);\s*\n\s*helpBar\?\.remove\(\);\s*\n\s*helpBar = null;/, "finish 要停掉停留提醒 / 自动跳过 / 快通计时器，并收走说明栏（含跳过按钮）");
  assert.match(fin[0], /layer\.querySelector\(`\.\$\{prefix\}-reading-close`\)\?\.focus\?\.\(\{ preventScroll: true \}\);/, "结果出现后焦点要落到「继续」按钮");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /玩法结算后要收走说明栏与跳过按钮，并停掉停留提醒和自动跳过计时器/, "要有结果结算清理的回归用例（v3.5.172）");
});

test("试玩的等加载诊断要按节点记拍数与真实耗时（v3.5.173 契约）", () => {
  // v3.5.172 线上受盒子抖动影响出现过「等加载 792 拍」却看不出卡在哪个节点、几段等待；
  // 现试玩按节点累计拍数与真实毫秒，写进 [play] 行（N 拍（M 段：node A 拍/Xs））与卡住取证。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /loadingWait: 0, loadingByNode: \{\}, loadingOrder: \[\], loadingMsByNode: \{\}, loadingRuns: 0, loadingSince: 0, loadingNode: null,/, "stats 要初始化按节点等加载账本");
  assert.match(play, /const closeLoadingRun = \(\) => \{[\s\S]*?stats\.loadingMsByNode\[stats\.loadingNode\] = \(stats\.loadingMsByNode\[stats\.loadingNode\] \|\| 0\) \+ ms;[\s\S]*?stats\.loadingRuns \+= 1;/, "结束时要把真实耗时累加到节点并记段数");
  assert.match(play, /closeLoadingRun\(\);        \/\/ 上一段（别的节点）先结算耗时\s*\n\s*stats\.loadingSince = Date\.now\(\);/, "换节点等加载前先结算上一段");
  assert.match(play, /if \(!stats\.loadingOrder\.includes\(s\.node\)\) stats\.loadingOrder\.push\(s\.node\);\s*\n\s*\}\s*\n\s*stats\.loadingWait \+= 1;\s*\n\s*stats\.loadingByNode\[s\.node\] = \(stats\.loadingByNode\[s\.node\] \|\| 0\) \+ 1;/, "每个等待拍要记到当前节点并保序");
  assert.match(play, /function formatLoadingBreakdown\(r\) \{[\s\S]*?`\$\{node\} \$\{ticks\} 拍\/\$\{\(ms \/ 1000\)\.toFixed\(1\)\}s`/, "要按节点格式化为「N 拍/Xs」");
  assert.match(play, /等加载 \$\{r\.loadingWait\} 拍\$\{formatLoadingBreakdown\(r\)\}/, "[play] 行要带上按节点分布");
  assert.match(play, /stats\.stuckLoading = stats\.loadingSince\s*\n\s*\? \{ node: stats\.loadingNode, waitedMs: Date\.now\(\) - stats\.loadingSince, ticks: stats\.loadingByNode\[stats\.loadingNode\] \|\| 0, pending: s\.lazyPending\.slice\(\) \}/, "等满预算落进卡死判定时要留下等加载节点/耗时/拍数");
  assert.match(play, /卡住时的等加载：node=\$\{r\.stuckLoading\.node\} waited=\$\{r\.stuckLoading\.waitedMs\}ms ticks=\$\{r\.stuckLoading\.ticks\}/, "卡住取证要打印等加载行");
});

test("试玩的页面导航与引擎就绪等待上限收进 test-timeouts.mjs（v3.5.174 契约）", () => {
  // 来历：playtest 的 page.goto 60000 与 waitForFunction 30000 直接写在调用处，
  // 线上盒子抖动要调 goto 上限时得翻调用处，还容易和 TEST_TIMEOUT 用例上限混着改。
  const helper = fs.readFileSync(new URL("./browser/test-timeouts.mjs", import.meta.url), "utf8");
  assert.match(helper, /export const PAGE_TIMEOUT = \{\s*\n\s*goto: 60_000,\s*\n\s*engineReady: 30_000,\s*\n\};/, "test-timeouts.mjs 要导出 PAGE_TIMEOUT.goto=60000 / engineReady=30000");
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /import \{ TEST_TIMEOUT, PAGE_TIMEOUT \} from "\.\/test-timeouts\.mjs";/, "playtest 要引入 PAGE_TIMEOUT");
  assert.match(play, /page\.goto\(BASE_URL, \{ waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT\.goto \}\)/, "goto 要用 PAGE_TIMEOUT.goto");
  assert.match(play, /window\.__game, null, \{ timeout: PAGE_TIMEOUT\.engineReady \}\)/, "引擎就绪等待要用 PAGE_TIMEOUT.engineReady");
  assert.doesNotMatch(play, /page\.goto\([^\n]*timeout: 60000/, "playtest 不能再在 goto 调用里写死 60000");
  assert.doesNotMatch(play, /window\.__game, null, \{ timeout: 30000 \}\)/, "playtest 不能再在引擎就绪等待里写死 30000");
});

test("玩法结果面板要补齐读屏语义，焦点落到「继续」时能念出结算文案（v3.5.175 契约）", () => {
  // 结算后焦点落在「继续」按钮上，原来读屏只念「继续 按钮」，听不到刚结算出的标题与说明；
  // 结果面板原是无语义 div。现 showReading 给面板 role=group（外层玩法层已是 dialog，不嵌套）、
  // 标题/正文各挂唯一 id 并由面板 aria-labelledby/describedby 关联，「继续」再用 aria-describedby
  // 指向标题与正文。刻意不挂实时状态语义：动态插入的实时区初始内容常不播报，还会与焦点朗读重复。
  const gk = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  const show = gk.slice(gk.indexOf("let readingSerial = 0;"), gk.indexOf("/* ---------- 进度文案"));
  assert.match(show, /let readingSerial = 0;\s*\n\s*function showReading/, "要有只增的 readingSerial 给每次结果面板发唯一 id");
  assert.match(show, /const uid = `\$\{prefix\}-reading-\$\{\+\+readingSerial\}`;/, "id 要带 prefix 与递增序号");
  assert.match(show, /reading\.setAttribute\("role", "group"\);/, "结果面板用 role=group（不在 dialog 里再嵌套 dialog）");
  assert.match(show, /reading\.setAttribute\("aria-labelledby", titleId\);/, "面板 aria-labelledby 要指向标题 id");
  assert.match(show, /reading\.setAttribute\("aria-describedby", textId\);/, "面板 aria-describedby 要指向正文 id");
  assert.match(show, /class="\$\{prefix\}-reading-title" id="\$\{titleId\}"/, "标题要挂唯一 id");
  assert.match(show, /class="\$\{prefix\}-reading-text" id="\$\{textId\}"/, "正文要挂唯一 id");
  assert.match(show, /class="\$\{prefix\}-reading-close" type="button" aria-describedby="\$\{titleId\} \$\{textId\}"/, "「继续」按钮要用 aria-describedby 指向标题与正文");
  assert.doesNotMatch(show, /setAttribute\("role", "dialog"\)/, "结果面板不许再声明 role=dialog（外层玩法层已经是 dialog）");
  assert.doesNotMatch(show, /setAttribute\("role", "status"\)|aria-live/, "结果面板刻意不挂实时状态语义（初始内容常不播报且与焦点朗读重复）");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /结果面板应为 role=group（不在 dialog 里再嵌套 dialog）/, "lazy-csp 要断言结果面板的读屏语义（v3.5.175）");
  assert.match(e2e, /「继续」按钮的 aria-describedby 要同时指向标题与正文 id/, "lazy-csp 要断言「继续」按钮的 aria-describedby");
});

test("试玩全量验收要按画像自动重开入口类失败（v3.5.176 契约）", () => {
  // 线上盒子 / 隧道入口层间歇不可用：全量 11 画像一轮常有一半卡在 page.goto 60s 超时，
  // 上一轮（07:16）只能人工逐画像复跑补齐。现 playtest 只对「页面还没打开」的导航类失败
  // （goto / 引擎就绪）整画像重开，默认最多重开 2 次（PLAY_RETRIES 可调，0 关）；
  // 进页后的卡住 / 控制台报错 / 断言失败不是 navFailure，照旧立刻抛出判红，不能被重试掩盖。
  const play = fs.readFileSync(new URL("./browser/playtest.e2e.mjs", import.meta.url), "utf8");
  assert.match(play, /const PERSONA_RETRIES = Number\.isFinite\(Number\(process\.env\.PLAY_RETRIES\)\)\s*\n\s*\? Math\.max\(0, Math\.floor\(Number\(process\.env\.PLAY_RETRIES\)\)\) : 2;/,
    "要有 PLAY_RETRIES（默认 2，0 关闭）控制逐画像重开上限");
  const navSlice = play.slice(play.indexOf("    try {\n      await page.goto(BASE_URL"), play.indexOf("const r = await runPersona(page, persona);"));
  assert.match(navSlice, /await page\.goto\(BASE_URL[^\n]*\n\s*await page\.waitForFunction\([^\n]*\n\s*\} catch \(e\) \{\s*\n\s*e\.navFailure = true;\s*\n\s*throw e;\s*\n\s*\}/,
    "只有 goto 与引擎就绪这两步包进 try/catch 并标 navFailure");
  assert.match(play, /const runOnce = async \(persona\) => \{/, "原来的单次执行拆成 runOnce");
  assert.match(play, /if \(!e\?\.navFailure \|\| attempt > PERSONA_RETRIES\) throw e;/, "runOne 只重试 navFailure 且不超过上限，其余立刻抛出");
  assert.match(play, /console\.log\(`\[play\] 重试 \$\{persona\}：第 \$\{attempt\} 次没打开页面（\$\{reason\}）→ 第 \$\{attempt \+ 1\}\/\$\{PERSONA_RETRIES \+ 1\} 次尝试`\);/,
    "每次重开要打印 [play] 重试行（画像、第几次、原因、上限）");
  assert.match(play, /if \(personaRetries\.size\) \{\s*\n\s*console\.log\(`\[play\] 逐画像重试：\$\{\[\.\.\.personaRetries\]\.map\(\(\[p, rec\]\) => `\$\{p\} 重开 \$\{rec\.attempts - 1\} 次`\)\.join\("，"\)\}`\);/,
    "跑完要汇总逐画像重开次数");
  assert.doesNotMatch(play, /navFailure = true[\s\S]{0,80}(stuckAt|endingId|errors)/, "产品类失败不能被标成 navFailure");
});

test("玩法浮层退出后要把焦点交还给新节点（v3.5.177 契约）", () => {
  // 结果面板「继续」/「跳过这个玩法」/Esc 关掉浮层时，原焦点按钮随 cleanup 被移除，focus 落回 body；
  // 现 gamekit exitNode 跳完新节点后请宿主 focusNodeContent 补位：对白/信件/结局落 #dialog-text，
  // 选项/玩法层先等节点自己的 rAF，仍悬空再兜底找首个可见可操作元素；焦点没悬空时不抢其它控件。
  const gk = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  assert.match(gk, /focusNodeContent: null,\s*\/\/ v3\.5\.177/, "宿主桥要有 focusNodeContent 注入位");
  assert.match(gk, /function exitNode\(\) \{\s*\n\s*cleanup\(\);\s*\n\s*jumpNext\(nodeId, resultSettled \? resultNext : undefined\);\s*\n\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*host\.focusNodeContent\?\.\(\);/, "exitNode 要在 cleanup + jumpNext 之后调用 host.focusNodeContent");
  const eng = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  const fnStart = eng.indexOf("function focusNodeContent()");
  assert.ok(fnStart > 0, "engine 要有 focusNodeContent");
  const fn = eng.slice(fnStart, eng.indexOf("function gotoNode(nodeId"));
  assert.match(fn, /active === document\.body/, "只在焦点落回 body 时才补位");
  assert.match(fn, /if \(!el\.dialogBox \|\| el\.dialogBox\.classList\.contains\("hidden"\)\) return false;/, "对话框隐藏时不碰对白文本");
  assert.match(fn, /el\.dialogText\.focus\(\{ preventScroll: true \}\);/, "对话框可见时焦点交给 #dialog-text");
  assert.match(fn, /requestAnimationFrame\(\(\) => \{\s*\n\s*if \(!lost\(\)\) return;/, "隐藏对话框的节点等一帧，不抢节点自己 rAF 落好的焦点");
  assert.match(eng, /attachHost\(\{ gotoNode, applyAdd, updateHeartBar, flashHint, escapeHtml, focusNodeContent,/, "引擎启动时要把 focusNodeContent 注入 GameKit 宿主桥");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /结果面板「继续」跳回对白节点后焦点应落在 #dialog-text/, "lazy-csp 要断言继续后焦点落到 #dialog-text");
  assert.match(e2e, /选项节点的焦点应落在首个选项按钮上（不被对白兜底抢走）/, "lazy-csp 要断言选项节点焦点仍落首个选项");
  assert.match(e2e, /「跳过这个玩法」跳回对白节点后焦点也应落在 #dialog-text/, "lazy-csp 要断言跳过也交还焦点");
});

test("单独跑构建脚本也要保留资源指纹，不能退回裸版本号（v3.5.178 契约）", () => {
  const build = fs.readFileSync(new URL("../tools/build_bundles.py", import.meta.url), "utf8");
  const fp = fs.readFileSync(new URL("../tools/asset_fingerprint.py", import.meta.url), "utf8");
  const bump = fs.readFileSync(new URL("../tools/bump_version.py", import.meta.url), "utf8");
  // build_bundles 结尾默认自动调用 asset_fingerprint.py --apply-only，且必须在 gen_sri 之后
  assert.match(build, /if not os\.environ\.get\("GAYME_SKIP_FINGERPRINT"\):/, "build_bundles 结尾要默认自动重算指纹");
  assert.match(build, /"asset_fingerprint\.py"\), "--apply-only"\]/, "build_bundles 要以 --apply-only 调 asset_fingerprint");
  assert.match(build, /^import sys$/m, "build_bundles 要导入 sys（调用 asset_fingerprint 用）");
  assert.ok(build.indexOf("GAYME_SKIP_FINGERPRINT") > build.lastIndexOf("gen_sri.mjs"), "自动指纹要排在 gen_sri 之后");
  // asset_fingerprint 拆出 apply_fingerprint()；默认先构建（带 GAYME_SKIP_FINGERPRINT=1 防重复），--apply-only 只写指纹
  assert.match(fp, /def apply_fingerprint\(\):/, "asset_fingerprint 要拆出 apply_fingerprint()");
  assert.match(fp, /if "--apply-only" not in sys\.argv\[1:\]:[\s\S]*?GAYME_SKIP_FINGERPRINT="1"/, "asset_fingerprint 默认构建要带 GAYME_SKIP_FINGERPRINT=1");
  assert.match(fp, /if __name__ == "__main__":\n    main\(\)/, "asset_fingerprint 入口保持 main()");
  // bump_version 结尾仍走 asset_fingerprint.py（不传 --apply-only，由它先重建再算指纹）
  assert.match(bump, /"asset_fingerprint\.py"\)\]/, "bump_version 结尾仍要调用 asset_fingerprint.py");
  assert.ok(!/"asset_fingerprint\.py"\s*,\s*"--apply-only"/.test(bump), "bump_version 不应跳过重建");
  // 提交态 index.html 的 js/css 资源 URL 必须带 `<VERSION>-<8位指纹>`
  assert.match(html, new RegExp(`\\?v=${version.replaceAll(".", "\\.")}-[0-9a-f]{8}`), "index.html 的资源 URL 要带内容指纹");
});

test("同一 kind 的玩法浮层还挂着时，重复 createShell 要先收掉旧层再建新层（v3.5.179 契约）", () => {
  const gk = fs.readFileSync(new URL("../js/gamekit.js", import.meta.url), "utf8");
  const shell = gk.slice(gk.indexOf("function createShell"), gk.indexOf("function showReading"));
  // createShell 开头先查同 kind 旧层：调它挂载的 __gkCleanup（幂等 cleanup）或至少移除，并留 warn
  assert.match(shell, /const stale = document\.getElementById\(`\$\{kind\}-layer`\);/, "createShell 开头要查同 kind 的旧层");
  assert.ok(shell.indexOf("const stale =") < shell.indexOf("document.createElement(\"div\")"), "查旧层要排在建新层之前");
  assert.match(shell, /if \(typeof stale\.__gkCleanup === "function"\) stale\.__gkCleanup\(\);/, "旧层要调用它挂载的 cleanup");
  assert.match(shell, /console\.warn\("\[GameKit\] 同一 kind 的浮层还挂着，已先收掉旧层再重建:", kind\);/, "兜底去重要留 warn 便于排查");
  assert.match(shell, /layer\.__gkCleanup = cleanup;/, "cleanup 要挂到 layer.__gkCleanup 上");
  const e2e = LAZY_CSP_SOURCE;
  assert.match(e2e, /重复 createShell 后只能留一层/, "lazy-csp 要断言重复 createShell 只剩一层");
  assert.match(e2e, /DUPLICATE_SHELL ok/, "lazy-csp 要打印 DUPLICATE_SHELL 结果行");
});

test("lazy-csp 拆成 shared harness + 4 个用例文件，入口与 22 条用例不丢（v3.5.180 契约）", () => {
  // 来历：原单文件 1,639 行 / 22 条用例，修改或单跑一条都要翻整份文件；
  // v3.5.180 按 load / gap / hedge / gamekit 拆开，入口 lazy-csp.e2e.mjs 只负责按顺序 import，
  // 旧命令 `node tests/browser/lazy-csp.e2e.mjs` 与 --test-name-pattern 单跑方式保持不变。
  const runner = fs.readFileSync(new URL("./browser/lazy-csp.e2e.mjs", import.meta.url), "utf8");
  const order = [
    "lazy-csp-load.e2e.mjs",
    "lazy-csp-gap.e2e.mjs",
    "lazy-csp-hedge.e2e.mjs",
    "lazy-csp-gamekit.e2e.mjs",
  ];
  const imports = [...runner.matchAll(/^import "\.\/([^"]+)";$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, order, "入口要按 load → gap → hedge → gamekit 顺序 import 四个用例文件");
  assert.doesNotMatch(runner, /^\s*test\(/m, "入口不应再放用例本体");
  const helper = fs.readFileSync(new URL("./browser/lazy-csp-helpers.mjs", import.meta.url), "utf8");
  assert.match(helper, /export async function withApp\(fn\)/, "共享 harness 要导出 withApp");
  assert.match(helper, /export const ROUTES = \[/, "共享 harness 要导出 ROUTES");
  assert.match(helper, /export const engineName = /, "共享 harness 要导出 engineName");
  assert.match(helper, /browserLaunchOptions\(engineName/, "共享 harness 必须走 browserLaunchOptions(engineName)");
  assert.match(helper, /await closePageQuietly\(app\?\.page, app\?\.context, browser\)/, "withApp 要保留 close-guard 收尾");
  let total = 0;
  const combined = [];
  for (const name of order) {
    const src = fs.readFileSync(new URL(`./browser/${name}`, import.meta.url), "utf8");
    assert.match(src, /import \{ [^}]+ \} from "\.\/lazy-csp-helpers\.mjs";/, `${name} 要复用 shared harness`);
    assert.doesNotMatch(src, /function withApp\(|const ROUTES = \[|const engineName = /, `${name} 不能复制 harness 定义`);
    const count = (src.match(/^test\(`/gm) || []).length;
    assert.ok(count > 0, `${name} 至少要有 1 条用例`);
    total += count;
    combined.push(src);
  }
  assert.equal(total, 22, `四个拆分文件合计应保留 22 条用例，实际 ${total}`);
  const all = combined.join("\n");
  assert.ok(all.includes("DUPLICATE_SHELL ok"), "v3.5.179 重复 createShell 用例要留在拆分后的文件里");
  assert.ok(all.includes("LAZY_STALE_HEDGE_GATE ok"), "过期对冲用例不能在拆分中丢失");
});

test("docs/ 与 经验/ 下的文档必须被文档索引收录，索引与 README 的文档链接不能指向不存在的文件（v3.5.181 契约，v3.5.182 扩到 经验/）", () => {
  // 来历：2026-12-11 前后几轮写完「当前开发进度 / 下一步待实现 / 测试」文档后没回填索引，
  // 另有 409 验证与 `部署待办-3.5.10到3.5.14.md` 一直漏收；索引里还可能有改名后残留的断链。
  // 规约二写着「写了文档必须同步更新本索引」，所以这里把它变成可执行契约：
  // ① docs/ 顶层每个 .md 都要在 文档索引.md 里以真实链接 `](docs/<文件名>)` 出现；
  // ② 文档索引.md 与 README.md 里出现的 `](docs/....md)` 必须能在磁盘上找到。
  const docsDir = new URL("../docs/", import.meta.url);
  const files = fs.readdirSync(docsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".md"))
    .map((d) => d.name);
  const indexPath = new URL("../文档索引.md", import.meta.url);
  const readmePath = new URL("../README.md", import.meta.url);
  const indexText = fs.readFileSync(indexPath, "utf8");
  const readmeText = fs.readFileSync(readmePath, "utf8");

  const linksOf = (text) => {
    const out = new Set();
    for (const m of text.matchAll(/\]\((docs\/[^)#\s]+)\)/g)) {
      // 允许 #锚点与 URL 编码（空格、中文括号等），统一解码回真实文件名
      out.add(decodeURIComponent(m[1]));
    }
    return out;
  };
  const indexLinks = linksOf(indexText);
  const readmeLinks = linksOf(readmeText);

  const missingInIndex = files.filter((name) => !indexLinks.has(`docs/${name}`));
  assert.deepEqual(missingInIndex, [], `这些文档写了但没进 文档索引.md：\n  ${missingInIndex.join("\n  ")}`);

  const brokenIndex = [...indexLinks].filter((rel) => !fs.existsSync(new URL(`../${rel}`, import.meta.url)));
  assert.deepEqual(brokenIndex, [], `文档索引.md 里指向不存在的文件：\n  ${brokenIndex.join("\n  ")}`);
  const brokenReadme = [...readmeLinks].filter((rel) => !fs.existsSync(new URL(`../${rel}`, import.meta.url)));
  assert.deepEqual(brokenReadme, [], `README.md 里指向不存在的文档：\n  ${brokenReadme.join("\n  ")}`);

  // v3.5.182 扩面：根目录「经验/」是按类别沉淀的避坑结论，索引里同样是手写表格，
  // 新写一篇经验文件忘了登记照样会漏（本轮实测漏了 3 篇：内存泄漏 / 账号与云存档 / Fallback 镜像）。
  const expDir = new URL("../经验/", import.meta.url);
  const expFiles = fs.readdirSync(expDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".md"))
    .map((d) => d.name);
  const expLinks = new Set();
  for (const m of indexText.matchAll(/\]\((经验\/[^)#\s]+\.md)\)/g)) expLinks.add(decodeURIComponent(m[1]));
  const missingExp = expFiles.filter((name) => !expLinks.has(`经验/${name}`));
  assert.deepEqual(missingExp, [], `这些经验文件写了但没进 文档索引.md：\n  ${missingExp.join("\n  ")}`);
  const brokenExp = [...expLinks].filter((rel) => !fs.existsSync(new URL(`../${rel}`, import.meta.url)));
  assert.deepEqual(brokenExp, [], `文档索引.md 里指向不存在的经验文件：\n  ${brokenExp.join("\n  ")}`);
});

test("剧情文本的「」成对闭合（v3.5.192 契约）", () => {
  // 起因：route_senior_1 的 loopText 第二行是半句台词，句尾停在「这次，你没有去，还漏了收尾的 」——
  // 二周目读者会看到一句断掉的话和半个引号。这类截断肉眼很难扫出来，用配对计数兜住。
  const src = fs.readFileSync(new URL("../js/script.js", import.meta.url), "utf8");
  const lines = src.split("\n");
  const unbalanced = [];
  lines.forEach((line, i) => {
    const open = (line.match(/「/g) || []).length;
    const close = (line.match(/」/g) || []).length;
    if (open !== close) unbalanced.push(`${i + 1}: ${line.trim().slice(0, 40)}`);
  });
  assert.deepEqual(unbalanced, [], `剧本里有未闭合的「」：\n${unbalanced.join("\n")}`);
});

test("自动播放停留按字数折算（v3.5.208 契约）", () => {
  // 起因：autoAdvanceDelay 之前不存在，自动播放固定等 settings.autoDelay（默认 1200ms）就跳句；
  // 320×480 最长节点 417 字、正文溢出 767px，只停 1.2s 玩家读不到底部。这里锁住公式与调用点，
  // 防止后续改回「固定延迟」。
  const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(src, /const AUTO_READ_MS_PER_CHAR = 55;/, "按字数折算的常量必须存在");
  assert.match(src, /function autoAdvanceDelay\(textLength, baseDelay\)/, "autoAdvanceDelay 纯函数必须存在");
  assert.match(src, /chars \* AUTO_READ_MS_PER_CHAR/, "公式必须使用每字阅读时间");
  // v3.5.210 起排程收进 scheduleAutoAdvance 并按页均分，公式仍是 autoDelay + 字数×55ms
  assert.match(src, /autoAdvanceDelay\(\(node\.text \|\| ""\)\.length, Saves\.settings\.autoDelay\) \/ pages/, "自动播放必须走折算后的时长（按页均分）");
  assert.doesNotMatch(src, /state\.autoTimer = setTimeout\(\(\) => \{\s*if \(state\.pendingInteraction \|\| hasActiveInteractionLayer\(\)\) return;\s*if \(node\.next\) gotoNode\(node\.next\);\s*\}, Saves\.settings\.autoDelay\);/, "不得退回固定 autoDelay");
});

test("窄屏/矮屏心条压成徽章且不压立绘头部（v3.5.209 契约）", () => {
  // 起因：320×480 上 #heart-bar 是 160×80 竖卡（min-width:160px + 三行名字/进度条），
  // 正好落在右侧立绘五官上。修法是窄屏/矮屏改成单行徽章 + 立绘降高，这里锁住四条规则防回退。
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  assert.match(css, /#heart-bar \.heart-track \{ display: none; \}/, "窄屏/矮屏必须隐藏进度条（竖卡变徽章）");
  assert.match(css, /#heart-bar \{ flex-direction: row; min-width: 0;/, "窄屏/矮屏心条必须横排且取消 160/220px 最小宽");
  assert.match(css, /\.char-sprite \{ height: 70%; \}/, "窄屏立绘必须降到 70% 让开 HUD");
  assert.match(css, /\.char-sprite \{ height: 76%; \}/, "横屏立绘必须降到 76% 让开 HUD");
});

test("长对白先翻页再推进（v3.5.210 契约）", () => {
  // 起因：320×480 正文上限 42vh 会滚动，长节点（417 字）打字时贴底跟随、打完停在文末，
  // 原来点一下就 gotoNode(next)，前面大段永远读不到。这里锁住翻页函数与四个调用点。
  const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(src, /function dialogScrollPage\(\)/, "dialogScrollPage 必须存在");
  // v3.5.329：正文可选中后，click 开头多了一道「刚选完字就不推进」的守卫，
  // 这里把守卫放进可选组，仍然要求「跳字 / 翻页 / 推进」三者顺序不变（守卫本身由
  // tests/text-selectable.test.mjs 单钉，且要求它在最前）。
  assert.match(src, /el\.dialogBox\.addEventListener\("click", \(\) => \{\s*(?:if \(dialogSelectionJustMade\(\)\) return;\s*)?if \(state\.isTyping\) skipTyping\(\);\s*else if \(state\.inGame && !dialogScrollPage\(\)\) advance\(\);/, "鼠标/触控点击必须先翻页再推进");
  assert.match(src, /else if \(!dialogScrollPage\(\)\) advance\(\);/, "空格/回车必须先翻页再推进");
  assert.match(src, /if \(dialogScrollPage\(\)\) \{ scheduleAutoAdvance\(node\); return; \}/, "自动播放必须先翻页再推进");
  assert.match(src, /dialogRewindIfOverflow\(\);/, "打字结束必须回到文首，不能停在文末");
  // v3.5.213：溢出提示升级为「▼ 下翻 p/total」，这里改判提示由 updateDialogScrollHint 统一产出
  assert.match(src, /function updateDialogScrollHint\(\)/, "提示刷新必须走 updateDialogScrollHint");
  // v3.5.288：只有一屏余量（total === 2）时不报页码——132 个节点「一屏就能看完」却写着「1/2」，
  // 点一下其实已经到底。三屏以上才报 p/total，一屏余量只说「▼ 下翻」。
  assert.match(src, /el\.clickHint\.textContent = info\.total >= 3 \? `▼ 下翻 \$\{info\.page\}\/\$\{info\.total\}` : "▼ 下翻";/, "溢出时必须提示页码，但只有一屏余量时不报 p/total");
  assert.match(src, /el\.clickHint\.textContent = "▼"/, "到底必须回到「▼」");
});

test("长对白滚动提示与键盘翻页（v3.5.211 契约）", () => {
  // 起因：提示只在打字结束与点击翻页时更新，玩家用手指/滚轮滑到底后仍显示「▼ 下翻」，
  // 且桌面端没有翻页快捷键。这里锁住滚动监听、上下翻函数与键位。
  const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(src, /el\.dialogText\.addEventListener\("scroll", updateDialogScrollHint, \{ passive: true \}\);/, "正文滚动必须同步底部提示");
  assert.match(src, /function dialogScrollBack\(\)/, "必须支持向上翻页");
  assert.match(src, /e\.key === "PageDown" \|\| e\.key === "ArrowDown"/, "PageDown/↓ 必须翻页");
  assert.match(src, /e\.key === "PageUp" \|\| e\.key === "ArrowUp"/, "PageUp/↑ 必须回翻");
});

test("翻页提示带页码且让出末行（v3.5.213 契约）", () => {
  // 起因：320×480 上 145 个长节点要翻页、25 个要 4 页以上（最深 6 页），提示只有「▼ 下翻」，
  // 玩家不知道还要点几次；且提示条与正文末行重叠（320×480 七个节点压 18×5px，844×390 五个节点）。
  // 这里锁住三件事：页码由 dialogPageInfo 推算、提示模板带 p/total、正文上限与提示位置让出底部 padding。
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(src, /function dialogPageInfo\(\)/, "必须有 dialogPageInfo 统一算页码");
  // v3.5.286：页数不再按固定 0.82 屏步长推算——那样末页可能只多露 28px（不到一行），
  // 点了像没反应（320 档 350 个溢出节点里 71 个如此）。改为 steps = ceil(over / cap)、
  // size = over / steps，把溢出量等分：每页新增量相同且必然 ≥ cap/2。
  assert.match(src, /function dialogPageMetrics\(t\)/, "必须有 dialogPageMetrics 统一算步长与页数");
  assert.match(src, /const steps = Math\.max\(1, Math\.ceil\(over \/ cap\)\);/, "页数必须按 0.82 屏上限向上取整");
  assert.match(src, /size: over \/ steps/, "步长必须把溢出量等分（末页不得只剩半行）");
  assert.match(src, /const total = m\.steps \+ 1;/, "总页数 = 翻页次数 + 1");
  assert.match(src, /\$\{info\.page\}\/\$\{info\.total\}/, "提示文本必须带「当前页/总页数」");
  assert.match(src, /if \(!info \|\| info\.atEnd \|\| info\.total <= 1\)/, "翻到底/无溢出必须回到「▼」");
  // 正文上限不能超过框内可用高度，否则会压进 padding 区盖住提示
  assert.match(css, /#dialog-text \{ font-size: calc\(18px \* var\(--ui-scale, 1\)\); max-height: calc\(56vh - 52px\)/, "矮屏正文上限必须按框高推算");
  assert.match(css, /#dialog-text \{ font-size: calc\(17px \* var\(--ui-scale, 1\)\); max-height: calc\(52vh - 52px\)/, "窄屏正文上限必须按框高推算");
  assert.match(css, /#dialog-box \{ max-height: 56vh; padding: 16px 26px 30px; \}/, "矮屏底部 padding 必须给提示留位");
  assert.match(css, /#click-hint \{ bottom: 4px; right: 14px; font-size: 12px; \}/, "窄屏提示必须压扁下移进 padding 区");
});

test("迷你玩法手机可操作（v3.5.214 契约）", () => {
  // 起因：running 玩法只监听 keydown，箭头元素没有 click/touch 监听，手机玩家点不动，
  // 只能跳过或等 10s 超时。这里锁住「两个可点按钮 + hit 共用判定 + 键盘仍在」。
  const src = fs.readFileSync(new URL("../js/minigames.js", import.meta.url), "utf8");
  assert.match(src, /pad\.className = "mg-run-pad"/, "必须有可点的按钮容器");
  assert.match(src, /btnLeft\.dataset\.dir = "ArrowLeft"/, "左按钮必须带 ArrowLeft 方向");
  assert.match(src, /btnRight\.dataset\.dir = "ArrowRight"/, "右按钮必须带 ArrowRight 方向");
  assert.match(src, /btnLeft\.addEventListener\("click", onTap\)/, "左按钮必须绑 click（手机路径）");
  assert.match(src, /btnRight\.addEventListener\("click", onTap\)/, "右按钮必须绑 click（手机路径）");
  assert.match(src, /function hit\(dir\)/, "点击与键盘必须共用 hit 判定");
  assert.match(src, /document\.addEventListener\("keydown", onKey\)/, "键盘方向键必须保留");
  // 错按要立刻把连击清零显示出来，不能等 180ms 换向
  assert.match(src, /function renderCombo\(\)/, "连击文本必须能单独刷新");
  assert.ok(/combo = 0;\s*\/\/[^\n]*\n\s*renderCombo\(\);/.test(src), "错按后必须立刻重绘 combo");
  // 跳过键在 stage 内的流式一行，且触摸目标 >= 40
  assert.match(src, /min-height: 40px; margin: 0 0 10px auto;/, "跳过键必须流式在顶部并满足 40px 触摸目标");
});

test("写作玩法错字反馈（v3.5.215 契约）", () => {
  // 起因：.mg-poem .err 样式存在但 render() 从不产出 err span，打错字界面毫无反应。
  const src = fs.readFileSync(new URL("../js/minigames.js", import.meta.url), "utf8");
  assert.match(src, /class="err"/, "render 必须能产出错字 span");
  assert.match(src, /let errAt = -1;/, "必须有错字位置状态");
  assert.match(src, /typed\.length > n && n < target\.length/, "错字判定必须看 typed 是否超出正确前缀");
  assert.match(src, /字打错了/, "分数行必须提示哪里错了");
  assert.match(src, /scrollIntoView\(\{ block: "center"/, "聚焦后必须把输入框滚进可视区（软键盘遮挡）");
});

test("三人同框窄屏站位（v3.5.212 契约）", () => {
  // 起因：320×480 三人同框（d4_noon_2 等 4 个节点）各 60% 宽，右角色把中间角色整张脸盖住。
  // 这里锁住「引擎写人数 + 窄屏三人一套更窄的站位」，防止退回 60%。
  const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
  const src = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
  assert.match(src, /el\.charLayer\.dataset\.count = String\(chars\.length\);/, "引擎必须把同框人数写到 data-count");
  assert.match(css, /#char-layer\[data-count="3"\] \.char-sprite \{ width: 50%; \}/, "三人同框必须收窄到 50%");
  assert.match(css, /#char-layer\[data-count="3"\] \.char-sprite\.pos-center \{ left: 27%; \}/, "三人同框中间角色必须收进 27%");
});
