// 复测 Chromium localStorage 单 origin 配额：写入后立即删除，不污染站点数据。
import { chromium } from "playwright";
const base = "https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage();
await page.goto(base, { waitUntil: "domcontentloaded" });
const result = await page.evaluate(() => [4, 5, 5.5, 6].map((mib) => {
  const key = "quota_probe_tmp";
  const chars = Math.floor(mib * 1024 * 1024);
  try {
    localStorage.setItem(key, "x".repeat(chars));
    const stored = localStorage.getItem(key)?.length ?? 0;
    localStorage.removeItem(key);
    return { mib, ok: true, chars: stored };
  } catch (e) {
    try { localStorage.removeItem(key); } catch (_) {}
    return { mib, ok: false, name: e.name, message: e.message };
  }
}));
console.log(JSON.stringify(result, null, 2));
await browser.close();
