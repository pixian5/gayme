/* v3.5.9：10 分钟 soak 自动门禁回归。
   用 3.5.9 本地 10 分钟真实数据验证通过路径，再逐条注入四类失败，
   确保 listener / observer / heap / detached 任一越界都会非零退出且指出规则。
   运行：npm run test:soak-gate */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { evaluateSoakGate, formatSoakGate } from "../tools/soak_gate.mjs";

const FIXTURE = new URL("../qa-results/soak-3.5.9-local-10m-30s.json", import.meta.url);
const RAW = JSON.parse(readFileSync(FIXTURE, "utf8"));
const clone = () => structuredClone(RAW);

test("3.5.9 本地 10 分钟 soak 通过四项门禁", () => {
  const result = evaluateSoakGate(RAW);
  assert.equal(result.pass, true);
  assert.equal(result.samples, 21);
  assert.equal(result.cycles, 83);
  assert.ok(result.measured.listenerPerCycle <= 0);
  assert.equal(result.measured.activeObserversMax, 0);
  assert.ok(result.measured.heapSteadySlopeMBPerMin < 0.1);
  assert.ok(result.measured.detachedSteadySlopeNodesPerMin < 1);
  assert.match(formatSoakGate(result), /SOAK_GATE PASS/);
  assert.match(formatSoakGate(result), /listener 每周期新增=\+0\.000/);
});

test("listener 每周期 +1 必须失败并指出 listener", () => {
  const data = clone();
  data.samples.forEach((sample, index) => {
    sample.persistentListeners = 19 + (index > 0 ? 1 : 0);
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.ok(result.failures.some((item) => item.key === "listener"));
  assert.match(formatSoakGate(result), /SOAK_GATE_FAILED .*listener/);
});

test("active observer = 1 必须失败并指出 observer", () => {
  const data = clone();
  data.samples[5].activeObservers = 1;
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.ok(result.failures.some((item) => item.key === "observer"));
});

test("heap 稳态 0.2MB/min 必须失败并指出 heap", () => {
  const data = clone();
  data.samples.forEach((sample) => {
    sample.heapMB = 2 + 0.2 * (sample.sec / 60);
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.ok(result.failures.some((item) => item.key === "heap"));
});

test("detached 稳态 2 节点/min 必须失败并指出 detached", () => {
  const data = clone();
  data.samples.forEach((sample) => {
    sample.detached = 10 + 2 * (sample.sec / 60);
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.ok(result.failures.some((item) => item.key === "detached"));
});

test("样本不足时按输入错误失败，不误判通过", () => {
  const data = clone();
  data.samples = data.samples.slice(0, 2);
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.match(result.dataError, /样本不足/);
});

test("CLI 任一条失败必须 exit 1 并打印失败规则", () => {
  const dir = mkdtempSync(join(tmpdir(), "soak-gate-"));
  const file = join(dir, "negative.json");
  const data = clone();
  data.samples.forEach((sample, index) => {
    sample.persistentListeners = 19 + (index > 0 ? 1 : 0);
  });
  writeFileSync(file, JSON.stringify(data));
  const cli = fileURLToPath(new URL("../tools/soak_gate.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [cli, file], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /SOAK_GATE_FAILED .*listener/);
  rmSync(dir, { recursive: true, force: true });
});
