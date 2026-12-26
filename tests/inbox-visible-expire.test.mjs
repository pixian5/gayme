/* v3.5.376：限时消息的「切回前台对表」必须能结算超时，不能只更新秒数。
   真实缺陷（红绿对照实测，qa-results/tmp-inbox-visible.mjs）：
     - 修复前 onVisible 里只写 `if (remaining > 0) updateCountdown()`，
       墙钟早已越过 deadline 时这一支**什么都不做**，只能干等 setInterval；
     - 把 interval 清掉（模拟移动端切后台定时器被冻结）+ 墙钟前移 35s + 派发 visibilitychange：
       修复前 cardAfterRemove=false / expired=false / hint=""（卡片停在 28s，还能回复已过期消息）；
       修复后 cardAfterRemove=true / expired=true / hint 正确。
   契约：超时结算要抽成幂等函数，interval 与 visibilitychange 两条路径都调它。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "js/ui/panels.js"), "utf8");

/** 取 showInboxReply 里倒计时那一段（从 deadlineAt 到监听注册） */
function countdownBlock() {
  const start = SRC.indexOf("const deadlineAt = Date.now() + remaining;");
  assert.ok(start > 0, "找不到倒计时的 deadlineAt 定义");
  const end = SRC.indexOf('document.addEventListener("visibilitychange", onVisible);', start);
  assert.ok(end > start, "找不到 visibilitychange 注册");
  return SRC.slice(start, end);
}

test("超时结算抽成幂等函数 expireNow，interval 与 visibilitychange 共用", () => {
  const block = countdownBlock();
  assert.match(block, /function expireNow\(\)\s*\{/, "缺少 expireNow 函数");
  assert.match(block, /if \(expiredDone\) return;/, "expireNow 必须幂等（两条路径都会触发）");
  // 两条路径都要调它
  const tickCall = block.indexOf("if (remaining <= 0) expireNow();");
  assert.ok(tickCall > 0, "setInterval tick 没有调用 expireNow");
  const visBlock = block.slice(block.indexOf("const onVisible = () => {"));
  assert.ok(visBlock.includes("expireNow()"), "切回前台（onVisible）没有结算超时 —— 这正是 v3.5.376 修的缺陷");
});

test("切回前台不能只处理「还来得及」那一支", () => {
  const block = countdownBlock();
  const visBlock = block.slice(block.indexOf("const onVisible = () => {"));
  // 反模式：只写 remaining > 0 就 updateCountdown，过期分支什么都不做
  assert.ok(!/if\s*\(\s*remaining\s*>\s*0\s*\)\s*updateCountdown\(\)\s*;\s*\n\s*\}\s*;/.test(visBlock),
    "onVisible 退回到「只更新秒数、过期不结算」的旧写法");
});
