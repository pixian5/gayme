/* ========================================
   v3.5.441 契约：npm scripts 里的浏览器检查工具必须走统一的 Chromium 路径解析
   —— 背景：这台机器只装了 chromium-1169，而 Playwright 自己锁的 revision 是 1248。
      chromium.launch({ executablePath: process.env.GAYME_CHROMIUM }) 在变量没设时等于
      「executablePath: undefined」→ 交回 Playwright 默认查找 → 直接报
      「Executable doesn't exist at .../chromium_headless_shell-1248/...」。
      于是 check-trueend-paths（真结局三条线可达性）、soak_10m/soak_30m（长稳门禁）、
      check-afterword-run（后日谈五个玩法）、check-game-timers（计时器抢面板）、
      check-progress-counter（跨局进度累计）这些检查长期「一跑就崩」，等于门禁瞎掉，
      而 npm test / defects 全绿 —— 没人发现。
      修法：统一改用 tests/browser/browser-paths.mjs 的 chromiumLaunchOptions()，
      它在 GAYME_CHROMIUM 未设时扫描 ms-playwright 目录取已安装的 chromium-*。
      这组断言锁「做法」，防止以后新写检查工具又抄一行 executablePath: process.env.*。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const pkg = JSON.parse(read("package.json"));

/* 从 npm scripts 里提取所有 "node tools/xxx.mjs" 引用的工具（门禁实际会跑到的那批） */
function toolFilesFromScripts() {
  const names = new Set();
  for (const cmd of Object.values(pkg.scripts)) {
    const re = /node\s+(tools\/[\w.\-/]+\.mjs)/g;
    let m;
    while ((m = re.exec(cmd))) names.add(m[1]);
  }
  return [...names].sort();
}

test("npm scripts 引用的浏览器工具都存在", () => {
  const missing = toolFilesFromScripts().filter((p) => !fs.existsSync(path.join(ROOT, p)));
  assert.deepEqual(missing, [], `脚本引用了不存在的文件：${missing.join(", ")}`);
});

test("scripts 里的工具用 chromium.launch 时必须走 chromiumLaunchOptions()", () => {
  const bad = [];
  for (const rel of toolFilesFromScripts()) {
    const src = read(rel);
    if (!src.includes("chromium.launch(")) continue;
    if (!src.includes("chromiumLaunchOptions")) bad.push(rel);
  }
  assert.deepEqual(
    bad,
    [],
    `以下工具裸调 chromium.launch()（变量没设时会找不到浏览器，检查会静默失效）：\n  ${bad.join("\n  ")}`,
  );
});

test("scripts 里的工具不许把 GAYME_CHROMIUM 直接当 executablePath（未设时等于 undefined）", () => {
  /* 只看真实代码行：注释里解释「旧写法是 executablePath: process.env.GAYME_CHROMIUM」是正常的历史说明 */
  const isComment = (line) => {
    const t = line.trim();
    return t.startsWith("//") || t.startsWith("*") || t.startsWith("/*");
  };
  const bad = [];
  for (const rel of toolFilesFromScripts()) {
    const hit = read(rel)
      .split("\n")
      .filter((line) => !isComment(line))
      .some((line) => /executablePath:\s*process\.env\.GAYME_CHROMIUM/.test(line));
    if (hit) bad.push(rel);
  }
  assert.deepEqual(bad, [], `以下工具仍在直接用 process.env.GAYME_CHROMIUM：\n  ${bad.join("\n  ")}`);
});

test("v3.5.441 新增的四条检查入口都在 scripts 里（真结局/计时器/后日谈/跨局进度）", () => {
  const expect = {
    "qa:trueend": "tools/check-trueend-paths.mjs",
    "qa:timers": "tools/check-game-timers.mjs",
    "qa:afterword": "tools/check-afterword-run.mjs",
    "qa:progress": "tools/check-progress-counter.mjs",
  };
  for (const [name, file] of Object.entries(expect)) {
    assert.ok(pkg.scripts[name], `缺脚本 ${name}`);
    assert.ok(pkg.scripts[name].includes(file), `${name} 应调用 ${file}`);
  }
});
