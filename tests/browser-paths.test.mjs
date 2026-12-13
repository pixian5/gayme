/* 浏览器路径解析契约（v3.5.143）
   —— 这台机器与盒子的 Playwright revision 经常和预装浏览器对不上；以前每个 e2e 各写一份
      硬编码 chromium-1169，版本一换就全红。此契约锁三件事：
      1) PLAYWRIGHT_BROWSERS_PATH 下按 chromium-<数字> 从新到旧找真实 chrome；
      2) 显式 GAYME_CHROMIUM 指向不存在的路径时不得返回它，必须继续扫描；
      3) 找不到时返回空串，让 Playwright 自己报缺失，不伪造路径。 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { findChromiumPath, resetChromiumPathCache } from "./browser/browser-paths.mjs";

test("浏览器路径：按 revision 从新到旧扫描，坏掉的显式路径不采（v3.5.143 契约）", async () => {
  const root = await mkdtemp(join(tmpdir(), "gayme-browser-paths-"));
  const oldEnv = {
    PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH,
    GAYME_CHROMIUM: process.env.GAYME_CHROMIUM,
    CHROME_PATH: process.env.CHROME_PATH,
  };
  try {
    for (const [rev, dirName] of [[42, "chrome-linux"], [79, "chrome-linux64"]]) {
      const dir = join(root, `chromium-${rev}`, dirName);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, "chrome"), "", "utf8");
    }
    process.env.PLAYWRIGHT_BROWSERS_PATH = root;
    delete process.env.GAYME_CHROMIUM;
    delete process.env.CHROME_PATH;
    resetChromiumPathCache();
    assert.equal(findChromiumPath(), join(root, "chromium-79", "chrome-linux64", "chrome"),
      "应按数字版本选 79，而不是字符串排序或旧 42");

    process.env.GAYME_CHROMIUM = join(root, "does-not-exist");
    resetChromiumPathCache();
    assert.equal(findChromiumPath(), join(root, "chromium-79", "chrome-linux64", "chrome"),
      "显式路径不存在时必须回退扫描，不能把坏路径交给 Playwright");
  } finally {
    for (const [key, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    resetChromiumPathCache();
    await rm(root, { recursive: true, force: true });
  }
});
