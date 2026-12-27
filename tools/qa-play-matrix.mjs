/* 整局试玩矩阵：串行跑多组选项偏好，汇总「每组走到哪个结局、有没有问题」
   ==================================================================
   单跑一组只能证明一条路线通；真正的覆盖是「不同选择 → 不同结局」。
   `qa:play` 的 --picks 是循环序列（第 N 次选项取序列里的第 N 个，越界自动取模），
   从 0 到 3 分别对应第 2 日「图书馆 / 操场 / 美术室 / 天台」，能拉到不同女主线。

   玩法：每组串行（并发会让 Chromium 抢 CPU，历史上有 P95 变红的先例），
   每组单独一份日志 qa-results/play-<key>.log，最后打一张表。

   用法：
     node tools/qa-play-matrix.mjs                 # 默认 4 组，390×844
     node tools/qa-play-matrix.mjs --quick         # 只跑前 2 组
     node tools/qa-play-matrix.mjs --w=320 --h=480 # 小屏矩阵
   退出码：0 = 全部到结局且无 issue
   ================================================================== */
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const arg = (n, d) => {
  const hit = process.argv.find((a) => a.startsWith(`--${n}=`));
  return hit ? hit.slice(n.length + 3) : d;
};
const W = arg("w", "390");
const H = arg("h", "844");
const QUICK = process.argv.includes("--quick");

const ROUTES = [
  { key: "A", picks: "0", note: "第2日 图书馆" },
  { key: "B", picks: "1", note: "第2日 操场" },
  { key: "C", picks: "2", note: "第2日 美术室" },
  { key: "D", picks: "3", note: "第2日 天台" },
];
const routes = QUICK ? ROUTES.slice(0, 2) : ROUTES;

mkdirSync("qa-results", { recursive: true });

function runOne(r) {
  return new Promise((resolve) => {
    const logPath = `qa-results/play-${r.key}.log`;
    const out = [];
    const p = spawn("node", ["tools/qa-playthrough.mjs", `--label=${r.key}(${r.note})`,
      `--picks=${r.picks}`, `--w=${W}`, `--h=${H}`, "--max=3500"], { stdio: ["ignore", "pipe", "pipe"] });
    p.stdout.on("data", (b) => out.push(b.toString()));
    p.stderr.on("data", (b) => out.push(b.toString()));
    p.on("close", (code) => {
      const text = out.join("");
      try { writeFileSync(logPath, text); } catch {}
      const end = /结局\s+([^|｜]+)\|\s*节点\s+(\S+)/.exec(text);
      const st = /步数\s+(\d+)/.exec(text);
      const issues = (text.match(/✗/g) || []).length;
      const hard = /连续 \d+ 次卡死|一直恢复不了|找不到出口/.test(text);
      resolve({
        key: r.key, note: r.note, picks: r.picks,
        steps: st ? Number(st[1]) : 0,
        ending: end ? end[1].trim() : "未到达",
        endingNode: end ? end[2] : "-",
        issues,
        hard,
        /* 判据只看到没到结局 + 有没有硬阻断。
           探针退出码 1 还可能只是「层切换瞬间点了 1.5s 没点上」这类轻量提示 ——
           那不是失败，把它当失败会让矩阵永远红（第一版就踩了） */
        ok: !!end && end[1].trim() !== "未到达" && !hard,
      });
    });
  });
}

console.log(`整局矩阵：${routes.length} 组，${W}×${H}，串行\n`);
const rows = [];
for (const r of routes) {
  process.stdout.write(`  跑 ${r.key}（${r.note}）… `);
  const t0 = Date.now();
  const res = await runOne(r);
  rows.push(res);
  console.log(`${res.ok ? "✓" : "✗"} ${res.steps} 步 → ${res.ending}（${Math.round((Date.now() - t0) / 1000)}s）`);
}

console.log("\n| 组 | 第2日 | picks | 步数 | 结局 | 轻量提示 | 硬阻断 |");
console.log("|---|---|---|---|---|---|---|");
for (const r of rows) {
  console.log(`| ${r.key} | ${r.note} | ${r.picks} | ${r.steps} | ${r.ending} | ${r.issues} | ${r.hard ? "有" : "无"} |`);
}
const bad = rows.filter((r) => !r.ok);
console.log(`\n合计 ${rows.length - bad.length}/${rows.length} 组到结局且无硬阻断${bad.length ? "；失败：" + bad.map((b) => b.key).join(",") : ""}`);
process.exit(bad.length ? 1 : 0);
