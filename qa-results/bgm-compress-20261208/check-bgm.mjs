/* v3.5.66 BGM 压缩验收脚本
   1) 启动本地静态服务器（与线上相同的相对路径 /audio/bgm/*.ogg）
   2) 先塞一条旧的无版本 BGM 缓存，再调用 MediaCache.warm(带 ?v= 的 5 首)
      断言旧键被清理、新键保留版本串
   3) 逐首真正 decode + play，断言时长与播放进度，排除“文件存在但解码坏”
   用法：node qa-results/bgm-compress-20261208/check-bgm.mjs
*/
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 41799;
const OUT = join(ROOT, "qa-results/bgm-compress-20261208/result.json");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".ogg": "audio/ogg",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  try {
    const data = await readFile(join(ROOT, decodeURIComponent(path)));
    res.writeHead(200, {
      "content-type": MIME[extname(path)] || "application/octet-stream",
      "content-length": data.length,
      "cache-control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

const localChromium = process.env.CHROME_PATH || process.env.GAYME_CHROMIUM || [
  "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome",
].find((path) => existsSync(path));
const browser = await chromium.launch({
  ...(localChromium ? { executablePath: localChromium } : {}),
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

let result;
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.MediaCache && !!document.querySelector('meta[name="gayme-version"]'));
  const version = await page.evaluate(() => document.querySelector('meta[name="gayme-version"]').content);

  const media = await page.evaluate(async (ver) => {
    const names = ["daily", "bright", "sad", "calm", "active"];
    const paths = names.map((name) => `audio/bgm/${name}.ogg?v=${ver}`);
    const listKeys = async () => {
      const cache = await caches.open(MediaCache.CACHE_NAME);
      return (await cache.keys()).map((req) => {
        const url = new URL(req.url);
        return url.pathname + url.search;
      });
    };

    // 模拟 3.5.65 及更早版本留下的无版本键
    await MediaCache.put("audio/bgm/calm.ogg");
    const before = await listKeys();
    const warm = await MediaCache.warm(paths);
    const after = await listKeys();
    const bgmAfter = after.filter((path) => path.includes("/audio/bgm/"));
    const legacyGone = !bgmAfter.includes("/audio/bgm/calm.ogg");
    const versionedCount = bgmAfter.filter((path) => path.endsWith(`?v=${ver}`)).length;

    // 逐首真实加载并播放 800ms；只读元数据不足以证明可播。
    // 另用 decodeAudioData 取完整解码时长：HTMLAudio 的 duration 在 Ogg 上
    // 可能先给出按码率估算的短值，不能单独作为“文件完整”的证据。
    const tracks = [];
    const audioCtx = new AudioContext();
    for (const [index, name] of names.entries()) {
      const raw = await (await fetch(paths[index])).arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(raw.slice(0));
      const item = await new Promise((resolve) => {
        const audio = new Audio(paths[index]);
        audio.volume = 0;
        audio.preload = "metadata";
        let settled = false;
        const done = (extra = {}) => {
          if (settled) return;
          settled = true;
          try { audio.pause(); } catch {}
          resolve({ name, error: audio.error?.code ?? null, duration: Number(audio.duration || 0),
            decodeDuration: Number(decoded.duration || 0), ...extra });
        };
        audio.onerror = () => done({ played: false });
        audio.onloadedmetadata = async () => {
          try {
            await audio.play();
            setTimeout(() => done({ played: audio.currentTime > 0.1, currentTime: Number(audio.currentTime || 0) }), 800);
          } catch (e) {
            done({ played: false, playError: String(e?.name || e) });
          }
        };
        setTimeout(() => done({ played: false, timeout: true }), 12000);
      });
      tracks.push(item);
    }
    await audioCtx.close();

    return { version: ver, before, after, bgmAfter, warm, legacyGone, versionedCount, tracks,
      allDecoded: tracks.every((track) => track.decodeDuration > 60 && track.error === null),
      allPlayed: tracks.every((track) => track.played === true) };
  }, version);

  result = {
    generatedAt: new Date().toISOString(),
    version,
    pageErrors: errors,
    ...media,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!result.warm || result.warm.ok !== 5 || !result.legacyGone || result.versionedCount !== 5
      || !result.allDecoded || !result.allPlayed || errors.length) {
    throw new Error("BGM 验收失败");
  }
} finally {
  await browser.close();
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}

await writeFile(OUT, JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(`结果已写入 ${OUT}`);
