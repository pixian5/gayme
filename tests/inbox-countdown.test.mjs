import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

test("限时消息倒计时按墙钟推进（v3.5.341）", () => {
  const i = src.indexOf("const deadlineAt = Date.now() + remaining;");
  assert.ok(i > 0, "应记录绝对截止时刻");
  const body = src.slice(i, i + 2200);
  assert.ok(/remaining = deadlineAt - Date\.now\(\);/.test(body), "每次 tick 用墙钟反推剩余");
  assert.ok(!/remaining -= 1000/.test(body), "不能再按 tick 固定递减（后台节流会送时间）");
  assert.ok(/document\.addEventListener\("visibilitychange"/.test(body), "切回前台要补对一次表");
  assert.ok(/document\.removeEventListener\("visibilitychange"/.test(body), "卡片关闭要摘掉监听，别泄",
  );
});

test("倒计时超时仍走既有的过期闭环（v3.5.341 未破坏 v3.3.6/v3.5.333/v3.5.334）", () => {
  const i = src.indexOf("const deadlineAt = Date.now() + remaining;");
  const body = src.slice(i, i + 2200);
  assert.ok(/Saves\.markInboxExpired\(msg\.id\)/.test(body), "超时要标过期");
  assert.ok(/layer\.remove\(\)/.test(body), "超时要关卡片");
  assert.ok(/flashAction\("消息超时未回复/.test(body), "超时要给提示（v3.5.356 起动作回执走 flashAction 抢占）");
  // 只给真有 deadline 的消息建 timer（v3.5.333）
  assert.ok(/if \(msg\.deadline > 0\) \{/.test(src), "无时限消息不建 timer");
});
