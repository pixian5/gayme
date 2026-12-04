/* 10 分钟 soak 自动门禁（v3.5.9）
   规则：
   1) listener 每周期新增必须为 0（以采样中的最大 listener 计，防止中途涨了又回落）
   2) active observer 最大必须为 0
   3) heap 稳态斜率必须 < 0.1 MB/min
   4) detached 稳态斜率必须 < 1 节点/min

   稳态口径：去掉第一个 0s 样本（首轮模块初始化），从 30s 起做线性回归。
   用法：
     node tools/soak_gate.mjs qa-results/soak-3.5.9-local-10m-30s.json
   退出码：通过 0，任一规则失败 1，输入不合法 2。
*/
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DEFAULT_THRESHOLDS = Object.freeze({
  maxListenerPerCycle: 0,
  maxActiveObservers: 0,
  maxHeapSteadySlopeMBPerMin: 0.1,
  maxDetachedSteadySlopeNodesPerMin: 1,
});

function finiteNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function linearSlope(points) {
  const n = points.length;
  if (n < 2) return 0;
  const mx = points.reduce((sum, [x]) => sum + x, 0) / n;
  const my = points.reduce((sum, [, y]) => sum + y, 0) / n;
  let num = 0;
  let den = 0;
  for (const [x, y] of points) {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  }
  return den ? num / den : 0;
}

function failResult(message, extra = {}) {
  return {
    pass: false,
    dataError: message,
    measured: {},
    checks: [],
    failures: [],
    ...extra,
  };
}

/**
 * 对 `{ samples, cycles, version, base }` 形式的 soak 数据做门禁判定。
 * 也兼容 `{ summary: { cycles }, samples }`。
 */
export function evaluateSoakGate(payload, thresholds = {}) {
  const limits = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const samples = Array.isArray(payload?.samples) ? payload.samples : [];
  const cycles = finiteNumber(payload?.cycles ?? payload?.summary?.cycles, 0);

  if (samples.length < 3) {
    return failResult(`样本不足：需要至少 3 个样本，实际 ${samples.length}`);
  }
  if (cycles <= 0) {
    return failResult(`周期数无效：${cycles}`);
  }

  const steady = samples.slice(1); // 去掉 0s 首轮预热
  const first = samples[0];
  const last = samples[samples.length - 1];
  const firstListener = finiteNumber(first.persistentListeners, -1);
  const lastListener = finiteNumber(last.persistentListeners, -1);
  const maxListener = Math.max(...samples.map((s) => finiteNumber(s.persistentListeners, -1)));
  const listenerGrowth = maxListener - firstListener;
  const listenerDelta = lastListener - firstListener;
  const listenerPerCycle = listenerGrowth / cycles;
  const maxActiveObservers = Math.max(...samples.map((s) => finiteNumber(s.activeObservers, -1)));
  const maxActiveDetachedObservers = Math.max(...samples.map((s) => finiteNumber(s.activeDetachedObservers, -1)));

  const heapSteadySlope = linearSlope(steady.map((s) => [finiteNumber(s.sec) / 60, finiteNumber(s.heapMB)]));
  const detachedSteadySlope = linearSlope(steady.map((s) => [finiteNumber(s.sec) / 60, finiteNumber(s.detached)]));

  const checks = [
    {
      key: "listener",
      label: "listener 每周期新增",
      actual: listenerPerCycle,
      unit: "/周期",
      comparator: "<=",
      limit: limits.maxListenerPerCycle,
      pass: listenerGrowth <= limits.maxListenerPerCycle && listenerDelta <= limits.maxListenerPerCycle,
      detail: `max=${maxListener}, first=${firstListener}, last=${lastListener}, growth=${listenerGrowth}`,
    },
    {
      key: "observer",
      label: "active observer 最大值",
      actual: maxActiveObservers,
      unit: "",
      comparator: "<=",
      limit: limits.maxActiveObservers,
      pass: maxActiveObservers <= limits.maxActiveObservers,
      detail: `activeDetached max=${maxActiveDetachedObservers}`,
    },
    {
      key: "heap",
      label: "heap 稳态斜率",
      actual: heapSteadySlope,
      unit: "MB/min",
      comparator: "<",
      limit: limits.maxHeapSteadySlopeMBPerMin,
      pass: heapSteadySlope < limits.maxHeapSteadySlopeMBPerMin,
      detail: `steady=${steady[0]?.sec ?? "?"}–${last.sec}s`,
    },
    {
      key: "detached",
      label: "detached 稳态斜率",
      actual: detachedSteadySlope,
      unit: "节点/min",
      comparator: "<",
      limit: limits.maxDetachedSteadySlopeNodesPerMin,
      pass: detachedSteadySlope < limits.maxDetachedSteadySlopeNodesPerMin,
      detail: `steady=${steady[0]?.sec ?? "?"}–${last.sec}s`,
    },
  ];
  const failures = checks.filter((c) => !c.pass);

  return {
    pass: failures.length === 0,
    dataError: "",
    version: String(payload?.version || payload?.summary?.version || ""),
    base: String(payload?.base || payload?.summary?.base || ""),
    samples: samples.length,
    cycles,
    warmupSkippedSec: finiteNumber(first.sec, 0),
    measured: {
      listenerPerCycle,
      listenerGrowth,
      listenerDelta,
      maxListener,
      activeObserversMax: maxActiveObservers,
      activeDetachedObserversMax: maxActiveDetachedObservers,
      heapSteadySlopeMBPerMin: heapSteadySlope,
      detachedSteadySlopeNodesPerMin: detachedSteadySlope,
    },
    checks,
    failures,
  };
}

function formatNumber(value, digits = 3) {
  if (!Number.isFinite(value)) return String(value);
  return `${value >= 0 ? "+" : ""}${value.toFixed(digits)}`;
}

export function formatSoakGate(result) {
  if (result.dataError) {
    return `SOAK_GATE FAIL (input)\n  ${result.dataError}`;
  }
  const lines = [
    `SOAK_GATE ${result.pass ? "PASS" : "FAIL"} version=${result.version || "?"} samples=${result.samples} cycles=${result.cycles}`,
  ];
  for (const c of result.checks) {
    const mark = c.pass ? "PASS" : "FAIL";
    const actual = c.key === "observer"
      ? String(c.actual)
      : `${formatNumber(c.actual)}${c.unit ? ` ${c.unit}` : ""}`;
    lines.push(`  ${mark} ${c.label}=${actual} (要求 ${c.comparator}${c.limit}; ${c.detail})`);
  }
  if (result.failures.length) {
    lines.push(`SOAK_GATE_FAILED ${result.failures.map((c) => c.key).join(",")}`);
  }
  return lines.join("\n");
}

function main() {
  const file = process.argv[2] || process.env.SOAK_JSON;
  if (!file) {
    console.error("用法：node tools/soak_gate.mjs <soak-json>");
    process.exitCode = 2;
    return;
  }
  let payload;
  try {
    payload = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`SOAK_GATE FAIL (input)\n  无法读取 ${file}: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  const result = evaluateSoakGate(payload);
  console.log(formatSoakGate(result));
  process.exitCode = result.pass ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
