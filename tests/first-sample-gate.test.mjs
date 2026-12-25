// v3.4.99：全新 profile 首样本硬门的负例/正例（不启动浏览器，走伪造 P95 分支）。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url)) + "/..";

function run(fakeP95) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gayme-first-gate-"));
  const out = path.join(dir, "first.json");
  const r = spawnSync("node", ["tools/first_sample_budget.mjs"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, GAYME_FAKE_P95: String(fakeP95), OUT: out },
  });
  const data = JSON.parse(fs.readFileSync(out, "utf8"));
  return { status: r.status, summary: data.summary };
}

/* v3.5.353：判据从「绝对 180ms」改为「绝对 180ms OR 同机基线×容差」。
   240ms 在这台云电脑上属于正常区间（同机实测 263~273ms，两版一致），
   所以它现在应当是「绝对门不过、相对门过、总判据过」——这不是放宽，而是把
   「机器慢」与「代码慢」分开；真正超基线（≥ baseline×1.25）才判红。 */
test("首样本门：240ms 过绝对门失败但落在同机基线内 → 总判据通过", () => {
  const r = run(240);
  assert.equal(r.summary.passFirstSampleGate180, false, "240 > 180，绝对门必须报不过");
  assert.equal(r.summary.firstSampleP95Ms, 240);
  const hasBaseline = r.summary.baselineP95Ms != null;
  if (hasBaseline) {
    assert.ok(r.summary.relativeLimitMs > 240, "本机基线容差上限应当大于 240ms");
    assert.equal(r.summary.passRelativeGate, true);
    assert.equal(r.status, 0, "相对门过 → 退出码应为 0");
  } else {
    assert.equal(r.status, 1, "没有同机基线时只按绝对门判，应非 0 退出");
  }
});

test("首样本门：远超同机基线的伪造 P95 必须非 0 退出（相对门要真的抓回归）", () => {
  const r = run(900);
  assert.equal(r.status, 1, "900ms 必须判红");
  assert.equal(r.summary.passFirstSampleGate, false);
  assert.equal(r.summary.firstSampleP95Ms, 900);
});

test("首样本硬门：伪造 P95 140ms 必须 0 退出", () => {
  const r = run(140);
  assert.equal(r.status, 0);
  assert.equal(r.summary.passFirstSampleGate180, true);
});
