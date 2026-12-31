/* v3.5.459 契约：导出文件名里的日期必须是「本地日期」，不能是 UTC 日期。
   背景：设置面板「导出存档」与账号「导出账号数据」两处文件名原来都是
   `new Date().toISOString().slice(0, 10)` —— toISOString() 走 UTC。东八区
   00:00–08:00 导出时，文件名会写成「昨天」（实测 2027-01-01 05:09 CST 导出得到
   2026-12-31）。文件名是玩家唯一能看到的日期凭据，写错日期会被当成「旧备份」。
   本契约锁四件事：
     ① Saves 提供 localDateStamp()，用本地 getFullYear/getMonth/getDate 拼 YYYY-MM-DD；
     ② 行为：在 Asia/Shanghai 下，本地 2027-01-01 05:00（UTC 还是 12-31）必须得到 2027-01-01；
     ③ 两处导出文件名都改走 Saves.localDateStamp()；
     ④ js/ 源码里不再有 toISOString().slice(0, 10) 这种「UTC 当本地日期」的写法。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const savesSrc = readFileSync(join(ROOT, "js/saves.js"), "utf8");
const panelsSrc = readFileSync(join(ROOT, "js/ui/panels.js"), "utf8");
const accountSrc = readFileSync(join(ROOT, "js/account.js"), "utf8");

/** 从 saves.js 里把 localDateStamp 的方法源码抠出来，改写成可独立求值的函数表达式 */
function extractStampFn() {
  const m = savesSrc.match(/localDateStamp\(d = new Date\(\)\) \{[\s\S]*?\n  \},/);
  assert.ok(m, "js/saves.js 里找不到 localDateStamp(d = new Date()) 方法");
  const body = m[0].replace(/,$/, "");
  return `(function ${body.replace(/^localDateStamp/, "localDateStamp")})`;
}

test("① Saves.localDateStamp 用本地年月日拼 YYYY-MM-DD，不碰 toISOString", () => {
  const chunk = extractStampFn();
  assert.match(chunk, /getFullYear\(\)/, "必须取本地年份 getFullYear()");
  assert.match(chunk, /getMonth\(\) \+ 1/, "必须取本地月份 getMonth() + 1");
  assert.match(chunk, /getDate\(\)/, "必须取本地日 getDate()");
  assert.doesNotMatch(chunk, /toISOString/, "不许用 toISOString（UTC）");
});

test("② 行为：Asia/Shanghai 凌晨 05:00 得到本地当天，而不是 UTC 的昨天", () => {
  const fnSrc = extractStampFn();
  const script = `const f = ${fnSrc};
    const d = new Date(2027, 0, 1, 5, 0, 0);           // 本地 2027-01-01 05:00
    process.stdout.write(JSON.stringify({ stamp: f(d), utc: d.toISOString().slice(0, 10), pad: f(new Date(2027, 8, 9)), def: f() }));`;
  const out = JSON.parse(execFileSync(process.execPath, ["-e", script], {
    env: { ...process.env, TZ: "Asia/Shanghai" },
  }).toString());
  assert.equal(out.utc, "2026-12-31", "前置：该时刻 UTC 日期应仍是昨天（否则本用例没测到点子上）");
  assert.equal(out.stamp, "2027-01-01", "本地日期应为 2027-01-01，而不是 UTC 的 2026-12-31");
  assert.equal(out.pad, "2027-09-09", "月/日必须补零到两位");
  assert.match(out.def, /^\d{4}-\d{2}-\d{2}$/, "不传参要能以当前时间为默认值");
});

test("③ 存档导出与账号导出的文件名都走 Saves.localDateStamp()", () => {
  assert.match(panelsSrc, /link\.download = `sakura-letters-backup-\$\{Saves\.localDateStamp\(\)\}\.json`;/,
    "设置面板「导出存档」的文件名要改用 Saves.localDateStamp()");
  assert.match(accountSrc, /link\.download = `sakura-account-\$\{state\.me\.username\}-\$\{Saves\.localDateStamp\(\)\}\.json`;/,
    "账号「导出账号数据」的文件名要改用 Saves.localDateStamp()");
});

test("④ js/ 源码里不再有 toISOString().slice(0, 10) 当本地日期", () => {
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!name.endsWith(".js") || name.endsWith(".bundle.js") || name === "fflate.js") continue;
      const src = readFileSync(p, "utf8");
      if (/toISOString\(\)\s*\.\s*slice\(0,\s*10\)/.test(src)) hits.push(p.slice(ROOT.length));
    }
  };
  walk(join(ROOT, "js"));
  assert.deepEqual(hits, [], `仍有把 UTC 日期当本地日期用的文件：${hits.join(", ")}`);
});
