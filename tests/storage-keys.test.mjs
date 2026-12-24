import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

/* v3.5.322 新增：本地存储键覆盖契约。
 *
 * 起因：「清空所有存档与图鉴」用的是 js/saves.js 里的 GAME_STORAGE_KEYS 清单，
 * 而游戏里还有别处直接读写的 sakura* 键（js/gamekit.js 的 sakura_help_seen_v1 /
 * sakura_gesture_demo_v1）。这两把键从没登记进清单，实测清空后仍留在 localStorage：
 * 玩家重置后第一次进玩法不再弹「怎么玩」说明、也不再出手势示意，看起来像没清干净。
 *
 * 本契约扫描 js/ 全部源码，任何以 sakura 开头的本地存储键都必须出现在
 * GAME_STORAGE_KEYS（或 META_KEY）里；清单里也不允许出现没人引用的死键。
 * 以后新增玩法随手写一把键却忘了登记，这里会直接打红。 */

const ROOT = new URL("..", import.meta.url);
const ROOT_DIR = fileURLToPath(ROOT);
const SAVES_SRC = fs.readFileSync(new URL("js/saves.js", ROOT), "utf8");

/** 递归收集 js/ 下的源码文件（跳过打包产物与旧备份） */
function collectSources(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      out.push(...collectSources(p));
      continue;
    }
    if (!entry.name.endsWith(".js")) continue;
    if (entry.name.includes(".bundle.") || entry.name.includes(".min.")) continue;
    out.push(p);
  }
  return out;
}

const JS_DIR = path.join(ROOT_DIR, "js");
const SOURCES = collectSources(JS_DIR).map((file) => ({
  file: path.relative(ROOT_DIR, file),
  src: fs.readFileSync(file, "utf8"),
}));

/* 提取 GAME_STORAGE_KEYS 的成员变量名，再回到源码里解析这些常量对应的字面量值 */
function parseKeyList() {
  const m = SAVES_SRC.match(/const GAME_STORAGE_KEYS = \[([\s\S]*?)\];/);
  assert.ok(m, "js/saves.js 里必须找得到 GAME_STORAGE_KEYS 清单");
  return m[1]
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const KEY_CONST = new Map();
for (const m of SAVES_SRC.matchAll(/const\s+(\w+_KEY)\s*=\s*"([^"]+)"/g)) {
  KEY_CONST.set(m[1], m[2]);
}

const LISTED_NAMES = parseKeyList();
const LISTED_VALUES = LISTED_NAMES.map((name) => {
  if (!KEY_CONST.has(name)) return null;
  return KEY_CONST.get(name);
});

test("GAME_STORAGE_KEYS 里每个常量都有定义", () => {
  const undef = LISTED_NAMES.filter((n) => !KEY_CONST.has(n));
  assert.deepEqual(undef, [], `清单里这些名字在 js/saves.js 没有对应常量定义：${undef.join(", ")}`);
});

test("GAME_STORAGE_KEYS 里没有重复键", () => {
  const dup = LISTED_VALUES.filter((v, i) => v !== null && LISTED_VALUES.indexOf(v) !== i);
  assert.deepEqual(dup, [], `清单里出现重复键：${[...new Set(dup)].join(", ")}`);
});

test("源码里所有 sakura* 本地存储键都在清理清单里", () => {
  // META_KEY 由 clearAll 单独补，不算漏
  const allowed = new Set([...LISTED_VALUES.filter(Boolean), KEY_CONST.get("META_KEY")]);
  const offenders = [];
  for (const { file, src } of SOURCES) {
    const literal = /localStorage\.(?:getItem|setItem|removeItem)\(\s*["'](sakura[^"']*)["']/g;
    for (const m of src.matchAll(literal)) {
      if (!allowed.has(m[1])) offenders.push(`${file}: 字面量 ${m[1]}`);
    }
    const constDef = /const\s+(\w+_KEY)\s*=\s*"(sakura[^"]*)"/g;
    for (const m of src.matchAll(constDef)) {
      if (!allowed.has(m[2])) offenders.push(`${file}: ${m[1]} = ${m[2]}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `这些本地存储键不会被「清空所有存档与图鉴」清掉，必须登记进 js/saves.js 的 GAME_STORAGE_KEYS：\n${offenders.join("\n")}`,
  );
});

test("清理清单里没有没人引用的死键", () => {
  const referenced = new Set();
  for (const { src } of SOURCES) {
    for (const m of src.matchAll(/"(sakura[^"]*)"/g)) referenced.add(m[1]);
  }
  const dead = LISTED_VALUES.filter((v) => v && !referenced.has(v));
  assert.deepEqual(dead, [], `清单里这些键在源码中没有任何引用：${dead.join(", ")}`);
});
