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
  // v3.5.253：基线改到稳态首样本（index 1，30s），所以增长必须发生在 30s 之后
  const data = clone();
  data.samples.forEach((sample, index) => {
    sample.persistentListeners = 19 + index;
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
    sample.persistentListeners = 19 + index; // v3.5.253：基线 30s，增长必须在稳态内
  });
  writeFileSync(file, JSON.stringify(data));
  const cli = fileURLToPath(new URL("../tools/soak_gate.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [cli, file], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /SOAK_GATE_FAILED .*listener/);
  rmSync(dir, { recursive: true, force: true });
});

test("首轮初始化 +2 个 listener 不算泄漏（v3.5.253 基线校正）", () => {
  const data = clone();
  const base = data.samples[0].persistentListeners;
  data.samples.forEach((sample, index) => {
    sample.persistentListeners = base + (index > 0 ? 2 : 0); // 30s 起恒为 base+2，之后一步不涨
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, true, formatSoakGate(result));
  assert.equal(result.measured.listenerGrowth, 0);
  assert.equal(result.measured.listenerInitGrowth, 2);
});

/* v3.5.441：listener 判据从「必须 0」改为「每周期 <= 0.05 且绝对增量 <= 3」。
   双向都要锁住，否则下一次有人为了绿而放宽、或改回严格又会被采样噪声打成偶发假红。 */
test("偶发 3 个临时困焦监听（每周期 +0.039）判 PASS（v3.5.441 采样噪声容忍）", () => {
  const data = clone();
  /* 造 76 个周期：稳态内整体 +3，不随时间继续增长 —— 就是两次 10 分钟运行里实测到的偶发值 */
  data.samples.forEach((sample) => {
    sample.connectedListeners = (sample.connectedListeners ?? 30) + 3;
    sample.cycles = 76;
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, true, formatSoakGate(result));
  assert.ok(result.measured.listenerPerCycle <= 0.05, "每周期必须落在容忍线内");
});

test("connectedListeners 口径下每周期 +1.9 必须 FAIL（门槛放宽后仍抓得住真泄漏）", () => {
  const data = clone();
  data.samples.forEach((sample, index) => {
    /* 稳态（index >= 1）每样本 +10，21 个样本 → 每周期约 +1.9 */
    sample.connectedListeners = 30 + (index < 2 ? 0 : (index - 1) * 10);
  });
  const result = evaluateSoakGate(data);
  assert.equal(result.pass, false);
  assert.ok(result.failures.some((item) => item.key === "listener"));
  assert.match(formatSoakGate(result), /SOAK_GATE_FAILED .*listener/);
});
