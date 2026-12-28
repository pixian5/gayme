import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

function replyHead() {
  const i = panels.indexOf("function showInboxReply(");
  assert.ok(i > 0, "应能找到 showInboxReply");
  return panels.slice(i, i + 1400);
}

test("切到另一条消息前先移除旧回信层，旧倒计时不会删掉新卡（v3.5.345）", () => {
  const head = replyHead();
  const rm = head.indexOf("layer.remove();");
  const clear = head.indexOf('layer.innerHTML = "";');
  assert.ok(rm > 0, "复用前必须先移除旧层（走包装过的 remove 才会清 timer 与 visibilitychange 监听）");
  assert.ok(clear > 0, "仍要清空内容");
  assert.ok(rm < clear, "顺序：先 remove 旧层，再清空/重建");
  assert.ok(/layer = null;/.test(head), "移除后要把引用置空，避免继续往已摘除的节点上挂卡");
  // 不能出现「只清 DOM 不清定时器」的老写法（即 remove 必须在 innerHTML 之前出现一次）
  assert.ok(head.lastIndexOf("layer.remove();", clear) > 0 || rm < clear, "旧写法（只 innerHTML）不允许");
});

test("回信卡既有行为未被破坏（v3.5.204 关面板 / v3.5.341 墙钟 / v3.5.344 长提示）", () => {
  const head = replyHead();
  assert.ok(/closeOverlay\(\)/.test(head), "v3.5.204：打开回信卡前要先关收件箱面板，否则卡被压在下面");
  assert.ok(/const deadlineAt = Date\.now\(\) \+ remaining;/.test(panels), "v3.5.341 的墙钟倒计时还在");
  assert.ok(/if \(timer\) clearInterval\(timer\);/.test(panels), "关闭时清定时器仍在");
  assert.ok(/document\.addEventListener\("visibilitychange", onVisible\)/.test(panels), "切回前台对表仍在");
  // v3.5.413：措辞改为「写过的字还在这条里，下一轮循环还会再来」（原「写过的内容…点开可复制」）
  assert.ok(/消息超时未回复 · 写过的[内文字]还在这条里/.test(panels), "v3.5.342/344 的超时提示仍在");
  assert.ok(/下一轮循环还会再来/.test(panels), "v3.5.413：提示要说明可跨周目重试");
});
