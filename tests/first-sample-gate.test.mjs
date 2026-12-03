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

test("首样本硬门：伪造 P95 240ms 必须非 0 退出", () => {
  const r = run(240);
  assert.equal(r.status, 1);
  assert.equal(r.summary.passFirstSampleGate180, false);
  assert.equal(r.summary.firstSampleP95Ms, 240);
});

test("首样本硬门：伪造 P95 140ms 必须 0 退出", () => {
  const r = run(140);
  assert.equal(r.status, 0);
  assert.equal(r.summary.passFirstSampleGate180, true);
});
