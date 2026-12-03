/* v3.4.96：为 CG / 立绘生成 AVIF + 响应式 WebP 变体。
   - CG 1600×960：480 / 800 / 1600 三档；立绘 1536 高：384 / 768 / 1536 三档。
   - AVIF 使用 quality 52、effort 4；WebP 使用 quality 78、effort 5；立绘保留 alpha。
   - 原图保留，作为最保守的 WebP/PNG 回退。
   运行：node tools/generate_image_variants.mjs
*/
import sharp from "sharp";
import { readdir, stat } from "node:fs/promises";
import { join, parse } from "node:path";

const ROOT = new URL("../", import.meta.url).pathname;
const GROUPS = [
  { dir: "assets/cg", widths: [480, 800, 1600], alpha: false },
  { dir: "assets/portraits", widths: [237, 356, 475], alpha: true },
];

for (const group of GROUPS) {
  const dir = join(ROOT, group.dir);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".webp") && !/-\d+\.webp$/.test(f));
  for (const file of files) {
    const src = join(dir, file);
    const base = parse(file).name;
    const meta = await sharp(src).metadata();
    for (const width of group.widths) {
      const height = Math.round((meta.height / meta.width) * width);
      const common = sharp(src).resize({ width, height, fit: "inside", withoutEnlargement: true });
      const avif = join(dir, `${base}-${width}.avif`);
      const webp = join(dir, `${base}-${width}.webp`);
      await common.clone().avif({ quality: 52, effort: 4, chromaSubsampling: "4:2:0" }).toFile(avif);
      await common.clone().webp({ quality: 78, effort: 5, alphaQuality: 80 }).toFile(webp);
    }
    const orig = (await stat(src)).size;
    const mobileAvif = (await stat(join(dir, `${base}-${group.widths[1]}.avif`))).size;
    console.log(`${group.dir}/${file}\t${orig}\t${mobileAvif}\t${(100 - mobileAvif / orig * 100).toFixed(1)}%`);
  }
}
