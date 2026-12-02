/* 存档兼容矩阵（内部技术测试）
 * 输入：qa-results/save-compat/fixtures/v3.4.70/73/76/78.json
 * 做法：把旧版真实 localStorage 注入当前版本，重载后走「继续游戏」和槽位 1 读档，
 *       核对 nodeId、变量、循环数、flags、缺失 settings 的默认值。
 * 运行：PLAYWRIGHT_BROWSERS_PATH=... BASE_URL=http://127.0.0.1:8100/ \
 *       node qa-results/save-compat/verify.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { loadFixtures, ROOT, runFixture } from "./matrix.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8100/";
const fixtures = loadFixtures();
const results = [];
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

for (const fixture of fixtures) {
  const result = await runFixture({ browser, baseUrl: BASE, fixture });
  results.push(result);
  console.log(`FIXTURE ${result.version} ${result.passed}/${result.total} ${
    result.checks.filter((c) => !c.pass).map((c) => `${c.id}:${c.detail}`).join(" | ") || "PASS"
  }`);
}
await browser.close();

const versionPassed = results.filter((r) => r.passed === r.total).length;
const summary = {
  base: BASE,
  versions: results.length,
  versionPassed,
  checksPassed: results.reduce((sum, r) => sum + r.passed, 0),
  checksTotal: results.reduce((sum, r) => sum + r.total, 0),
  results,
};
fs.writeFileSync(
  path.join(ROOT, "qa-results", "save-compat", "latest.json"),
  JSON.stringify(summary, null, 2) + "\n",
);
console.log("SUMMARY " + JSON.stringify({
  versions: summary.versions,
  versionPassed,
  checksPassed: summary.checksPassed,
  checksTotal: summary.checksTotal,
}));
process.exit(versionPassed === results.length ? 0 : 1);
