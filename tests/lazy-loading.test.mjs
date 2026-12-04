import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const loader = read("js/games/lazy-loader.js");
const index = read("index.html");
const sw = read("sw.js");
const version = read("VERSION").trim();

const gameFiles = ["afterword", "senses", "craft", "nature", "perception", "mechanism", "imagery", "direct"];

test("玩法按需加载清单与首屏资源契约", () => {
  // 1) loader 的 type → file 映射必须覆盖每个 games/*.js 里的 register("type")
  const blocks = [...loader.matchAll(/(\w+):\s*\{\s*file:\s*"([^"]+)",\s*types:\s*\[([^\]]+)\]/g)];
  const mapped = new Map();
  for (const [, name, file, typesRaw] of blocks) {
    const types = [...typesRaw.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    for (const type of types) {
      assert.ok(!mapped.has(type), `玩法类型重复登记: ${type}`);
      mapped.set(type, file);
    }
    assert.equal(file, `js/games/${name}.js`, `${name} 的模块路径不一致`);
  }
  assert.equal(blocks.length, gameFiles.length, "loader 模块数不是 8");
  for (const name of gameFiles) {
    const source = read(`js/games/${name}.js`);
    const registered = [...source.matchAll(/register\("([^"]+)"/g)].map((m) => m[1]);
    assert.ok(registered.length > 0, `${name} 没有任何 register()`);
    for (const type of registered) {
      assert.equal(mapped.get(type), `js/games/${name}.js`, `${type} 未映射到 ${name}.js`);
    }
  }

  // 2) 首屏不再直接加载玩法模块与 games.css，只加载 loader
  for (const name of gameFiles) {
    assert.ok(!index.includes(`js/games/${name}.js?v=`), `index 仍在首屏加载 ${name}.js`);
  }
  assert.ok(!index.includes("css/games.css"), "index 仍在首屏加载 games.css");
  // v3.4.96：lazy-loader 已打进唯一 main.bundle.js，不再作为独立首屏 script。
  const manifest = JSON.parse(read("js/build-manifest.json"));
  assert.ok(index.includes("js/main.bundle.js?v="), "index 缺少 main bundle");
  assert.ok(
    manifest.bundles.engine?.some((chunk) => chunk.sourceFiles?.includes("js/games/lazy-loader.js")),
    "engine bundle 缺少 lazy-loader",
  );

  // 3) 按需资源必须仍可离线：app bundle、8 个模块与 games.css/字体分片 CSS 全部在 SW 预缓存
  const block = sw.split("const PRECACHE = [")[1].split("];")[0];
  const entries = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const asset of [
    "js/main.bundle.js",
    "css/games.css", "css/fonts-extra.css", ...gameFiles.map((n) => `js/games/${n}.js`),
  ]) {
    const prefix = `${asset}?v=${version}`;
    assert.ok(
      entries.some((entry) => entry.includes(prefix) || entry.includes(`${prefix}-`)),
      `PRECACHE 缺少按需资源: ${prefix}（或同版本内容指纹）`,
    );
  }
});
