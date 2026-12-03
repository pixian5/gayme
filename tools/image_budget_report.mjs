/* v3.4.96：CG / 立绘响应式图片预算报告
   口径：原图字节 vs 390px 视口（DPR2）实际会选中的 800w CG / 768w 立绘 AVIF 字节。
   同时给出 480/800/1600 与 384/768/1536 变体大小，方便核对是否真的“按视口裁尺寸”。
*/
import { readdir, stat, writeFile, mkdir } from "node:fs/promises";
import { join, parse } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const VERSION = (await (await import("node:fs/promises")).readFile(join(ROOT, "VERSION"), "utf8")).trim();
const groups = [
  { dir: "assets/cg", mobile: 800, widths: [480, 800, 1600] },
  { dir: "assets/portraits", mobile: 475, widths: [237, 356, 475] },
];
const rows = [];
for (const g of groups) {
  const dir = join(ROOT, g.dir);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".webp") && !/-\d+\.webp$/.test(f))) {
    const base = parse(f).name;
    const original = (await stat(join(dir, f))).size;
    const avifMobile = (await stat(join(dir, `${base}-${g.mobile}.avif`))).size;
    const webpMobile = (await stat(join(dir, `${base}-${g.mobile}.webp`))).size;
    const variants = {};
    for (const w of g.widths) {
      variants[`avif${w}`] = (await stat(join(dir, `${base}-${w}.avif`))).size;
      variants[`webp${w}`] = (await stat(join(dir, `${base}-${w}.webp`))).size;
    }
    rows.push({ file: `${g.dir}/${f}`, original, mobile: { width: g.mobile, avif: avifMobile, webp: webpMobile }, savingPct: Number(((1 - avifMobile / original) * 100).toFixed(1)), variants });
  }
}
rows.sort((a, b) => b.original - a.original);
const result = {
  version: VERSION,
  generatedAt: new Date().toISOString(),
  method: "mobile 390px viewport / DPR2；CG 选 800w，立绘选 475w；AVIF 为实际首选格式",
  totalOriginal: rows.reduce((n, r) => n + r.original, 0),
  totalMobileAvif: rows.reduce((n, r) => n + r.mobile.avif, 0),
  top10: rows.slice(0, 10),
  all: rows,
};
await mkdir(join(ROOT, "qa-results"), { recursive: true });
await writeFile(join(ROOT, "qa-results", `image-budget-${VERSION}.json`), JSON.stringify(result, null, 2) + "\n");
console.log(`images=${rows.length} original=${result.totalOriginal} mobileAvif=${result.totalMobileAvif}`);
for (const [i, r] of result.top10.entries()) console.log(`${i + 1}\t${r.file}\t${r.original}\t${r.mobile.avif}\t${r.savingPct}%`);
