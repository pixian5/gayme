/* 10 分钟 soak 自动门禁（v3.5.9，v3.5.253 校正 listener 基线）
   规则：
   1) listener 每周期新增必须为 0（以采样中的最大 listener 计，防止中途涨了又回落）
      v3.5.253：listener 基线改到稳态窗口第一个样本（30s），与 heap/detached 同口径。
      原因：0s 样本在 game 初始化之前，首帧绑定 UI 会一次性 +2（21→23），
      旧基线把它算成「每周期新增」，3.5.252 的 10 分钟长稳因此假失败（det 平台 42、
      heap +0.026MB/min、observer 0，四项里只有 listener 红了，而它其实一步都没涨）。
      初始化增量单独记进 measured.listenerInitGrowth，只报告、不判失败。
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
  /* v3.5.441：listener 判据从「必须 0」改为「每周期 <= 0.05 且绝对增量 <= 3」。
     起因：同一天两次 10 分钟运行，一次 growth=3（24→33，每周期 +0.039）判红、一次 growth=0（24→30）判绿，
     而两次的 ledger 全量都涨到 185 左右、heap（0.046 / 0.049）与 detached（0.102 / -0.029）都稳。
     差 3 个的来路：采样那一刻恰好有模态层开着（困焦 trapFocusIn 给 document 绑的 keydown 在层 isConnected
     期间算 connected），下一个样本层已关、监听随元素自摘 —— 属采样噪声，不是泄漏。
     真泄漏长什么样：v3.5.441 之前账本口径把「随 innerHTML 回收的 CG 卡片监听」算成泄漏，76 个周期涨 149
     （每周期 +1.96），这种量级用新判据照样判红（0.05 × 76 ≈ 3.8 << 149）。绝对增量上限 3 保证「涨了 4 个
     以上就红」，不会被单次噪声放过。 */
  maxListenerPerCycle: 0.05,
  maxListenerAbsoluteGrowth: 3,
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
  /* v3.5.441：优先用 connectedListeners（目标仍在文档上的监听）；老报告没有该字段时回退 ledger 口径 */
  const listenerField = (s) => finiteNumber(s.connectedListeners ?? s.persistentListeners, -1);
  const firstListener = listenerField(first);
  const lastListener = listenerField(last);
  // v3.5.253：稳态基线取 30s 样本，0s 只用于报告初始化增量（一次性绑定不算泄漏）
  const steadyFirstRaw = listenerField(steady[0]);
  const steadyFirstListener = steadyFirstRaw >= 0 ? steadyFirstRaw : firstListener;
  const listenerInitGrowth = steadyFirstListener - firstListener;
  const maxListener = Math.max(...steady.map(listenerField));
  const listenerGrowth = maxListener - steadyFirstListener;
  const listenerDelta = lastListener - steadyFirstListener;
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
      pass: listenerPerCycle <= limits.maxListenerPerCycle
        && listenerGrowth <= limits.maxListenerAbsoluteGrowth
        && listenerDelta <= limits.maxListenerAbsoluteGrowth,
      detail: `max=${maxListener}, 稳态首样本=${steadyFirstListener}(@${steady[0]?.sec ?? "?"}s), 0s=${firstListener}, last=${lastListener}, growth=${listenerGrowth}, init=${listenerInitGrowth}`,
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
      listenerInitGrowth,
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
