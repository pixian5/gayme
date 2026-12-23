/* 正文末行门禁 e2e（v3.5.315）：把「正文末行被裁 / 末行孤字 / 对话框越界」接进本地全量回归。
   用法：npm run test:tail

   为什么单独一个文件、而不是塞进 render-sweep：
   render-sweep 每节点只等 60ms 就量（它关心的是「有没有东西」），
   而末行判据必须等打字机把整句打完、并且正文框高度定型（completeTyping → snapDialogLineBox）
   才能量得准。实测把「等打完」搬进 render-sweep，单档从 100s 涨到 16 分钟以上，
   而它一次要跑 637×2 节点 —— 门禁不能这么贵。
   所以这里直接以子进程方式跑既有专项工具 tools/games-text-tail-audit.mjs（自带分档与判据），
   两档各约 2 分钟，合计 4 分钟左右。

   v3.5.315 一并修掉工具自身的两个假阳性/假阴性（详见该文件注释）：
   ① 原来固定等 90ms，量到的是打字中的半截句（误报 ORPHAN tail="像有"）；
   ② 矮屏档 #dialog-text 是 max-height + overflow-y:auto，可滚动被当成「被裁」，
      一次报出 452 个假 CLIP —— 现在区分 scrollable，只记 needsScroll 不判红。
*/
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41798;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".webmanifest": "application/manifest+json", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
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
const BASE = `http://127.0.0.1:${PORT}/`;

test.after(async () => {
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
});

function runAudit(vw, vh, scale) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["tools/games-text-tail-audit.mjs"], {
      cwd: ROOT,
      env: { ...process.env, BASE, VW: String(vw), VH: String(vh), SCALE: String(scale) },
    });
    let out = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { out += d; });
    child.on("close", (code) => resolve({ code, out }));
  });
}

function parseSummary(out) {
  const m = out.match(/nodes=(\d+) texted=(\d+) clip=(\d+) orphan=(\d+) box=(\d+) needsScroll=(\d+) skip=(\d+)/);
  if (!m) return null;
  return {
    nodes: +m[1], texted: +m[2], clip: +m[3],
    orphan: +m[4], box: +m[5], needsScroll: +m[6], skip: +m[7],
  };
}

test("正文末行门禁：320×480@1.3 与 844×390@1.3 两档都必须 0 裁切", async () => {
  const report = [];
  for (const [vw, vh, scale] of [[320, 480, 1.3], [844, 390, 1.3]]) {
    const { code, out } = await runAudit(vw, vh, scale);
    const s = parseSummary(out);
    console.log(`  [${vw}x${vh}@${scale}] exit=${code} ${s ? JSON.stringify(s) : out.slice(-400)}`);
    assert.ok(s, `${vw}x${vh}@${scale}：没有解析到审计汇总行，工具可能崩了\n${out.slice(-800)}`);
    // 覆盖面兜底：637 个节点里应当有 500 个以上真的有正文
    // （另外约 120 个是 if/choice/letter/玩法等纯流程节点，本来就不写正文）
    assert.ok(s.texted >= 500, `${vw}x${vh}@${scale}：只审计到 ${s.texted} 个有正文的节点，覆盖不足`);
    assert.equal(s.clip, 0, `${vw}x${vh}@${scale}：有 ${s.clip} 个节点正文被裁`);
    assert.equal(s.orphan, 0, `${vw}x${vh}@${scale}：有 ${s.orphan} 个节点末行只剩孤字`);
    assert.equal(s.box, 0, `${vw}x${vh}@${scale}：有 ${s.box} 个节点对话框越出视口`);
    assert.equal(code, 0, `${vw}x${vh}@${scale}：工具退出码 ${code}`);
    report.push({ viewport: `${vw}x${vh}`, ...s });
  }
  console.log(JSON.stringify(report));
});
