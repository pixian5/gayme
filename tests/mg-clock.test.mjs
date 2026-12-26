/* v3.5.377：三处限时玩法必须按墙钟计时，不能靠 setInterval 数拍子。
   真实缺陷（红绿对照实测 qa-results/tmp-mg-clock.mjs、tmp-mg-clock2.mjs，把墙钟前拨 = 玩家切后台很久）：
     ① minigames.startTimer（写作 15s / 跑步 10s / 配对 5s）
        修复前 15s →(拨 17s)→ 仍 15s、玩法不结束；修复后 15s →(拨 8s)→ 07s，拨 17s 时玩法结束
     ② perception collect 集字（d3_collect，剧本 12s）
        修复前 12s →(拨 18s)→ 仍 12s、不结算；修复后 12→3 秒，18s 时已结算出结果面板
     ③ direct silence 沉默（d4_silence，8s）
        修复前 8 →(拨 26s)→ 仍 8、卡片不关；修复后 8→2，26s 时卡片关闭
   契约：记录绝对截止时刻，每 tick 用 Date.now() 反推剩余；切回前台先对一次表。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/** 截取 [from, to) 之间的源码；找不到锚点直接失败，避免「位置漂移后静默通过」 */
function slice(src, from, to, label) {
  const a = src.indexOf(from);
  assert.ok(a > -1, `${label}：找不到起点 ${from}`);
  const b = to ? src.indexOf(to, a) : -1;
  assert.ok(!to || b > a, `${label}：找不到终点 ${to}`);
  return to ? src.slice(a, b) : src.slice(a);
}

test("minigames 的倒计时按墙钟推进，且切回前台会对表", () => {
  const src = read("js/minigames.js");
  const block = slice(src, "function startTimer(timerEl, totalSec, onTick, onEnd)", "/* ======", "startTimer");
  assert.match(block, /Date\.now\(\)\s*\+\s*totalSec\s*\*\s*1000/, "必须记录绝对截止时刻 endsAt");
  assert.match(block, /Math\.ceil\(\(endsAt\s*-\s*Date\.now\(\)\)\s*\/\s*1000\)/, "每 tick 必须用墙钟反推剩余");
  assert.ok(!/remain\s*--/.test(block), "退回到 `remain--` 数拍子写法 —— 后台节流会白送时间（v3.5.377 修的缺陷）");
  assert.match(block, /addEventListener\("visibilitychange", onVisible\)/, "缺少切回前台对表");
  assert.match(block, /removeEventListener\("visibilitychange", onVisible\)/, "结束时要摘掉监听，不能泄");
});

test("collect 集字玩法用墙钟对表，不再用 setTimeout 兜时限", () => {
  const src = read("js/games/perception.js");
  const block = slice(src, 'register("collect"', 'register("focus"', "collect");
  assert.ok(!/setTimeout\(\s*\(\)\s*=>\s*finishGame\(\)/.test(block),
    "退回到 `setTimeout(finishGame, duration)` —— 后台节流会让限时白送（v3.5.377 修的缺陷）");
  assert.match(block, /endsAt\s*=\s*Date\.now\(\)\s*\+\s*duration/, "开始时要记绝对截止时刻");
  assert.match(block, /Math\.ceil\(left\s*\/\s*1000\)/, "每 tick 必须用墙钟反推剩余秒数");
  assert.match(block, /addEventListener\("visibilitychange", onVisible\)/, "缺少切回前台对表");
  const tick = slice(block, "function tickClock()", "function onVisible()", "tickClock");
  assert.match(tick, /if\s*\(\s*left\s*<=\s*0\s*\)\s*finishGame\(\)/, "墙钟归零必须当场结算");
});

test("silence 沉默玩法用墙钟对表，不再是 timeLeft--", () => {
  const src = read("js/games/direct.js");
  const block = slice(src, "const duration = Math.max(2, silence.duration || 8)", "/* ======", "silence");
  assert.ok(!/timeLeft\s*--/.test(block), "退回到 `timeLeft--` 数拍子写法 —— 沉默分支等于白拿时间");
  assert.match(block, /let endsAt = Date\.now\(\)\s*\+\s*duration\s*\*\s*1000/, "必须记录绝对截止时刻");
  assert.match(block, /timeLeft\s*=\s*Math\.max\(0,\s*Math\.ceil\(\(endsAt\s*-\s*Date\.now\(\)\)\s*\/\s*1000\)\)/, "每 tick 必须用墙钟反推剩余");
  assert.match(block, /addEventListener\("visibilitychange", onVisible\)/, "缺少切回前台对表");
  assert.match(block, /function stopClock\(\)/, "需要幂等的定时器收尾（结算/层被清掉两条路径共用）");
});
