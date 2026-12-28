import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const panels = fs.readFileSync(new URL("../js/ui/panels.js", import.meta.url), "utf8");

test("限时消息自动超时关闭后焦点回到收件箱入口（v3.5.342）", () => {
  const i = panels.lastIndexOf("Saves.markInboxExpired(msg.id)");
  assert.ok(i > 0, "应有超时分⽀");
  const body = panels.slice(Math.max(0, i - 200), i + 1600);
  /* v3.5.359：焦点归还逻辑抽成了 focusInboxOpener()（窄屏顶栏「消息」按钮是 display:none，
     直接 focus 会静默失败，改为按可见性回退），这里不再直接出现 #btn-inbox —— 断言改为
     「调用了回退函数」，真正 focus 的判据在下面的 helper 处各断一次。 */
  assert.ok(/focusInboxOpener\(\)/.test(body), "焦点应交给统一的收件箱入口回退");
  const helperAt = panels.indexOf("function focusInboxOpener()");
  assert.ok(helperAt > 0, "应有 focusInboxOpener 实现");
  const helper = panels.slice(helperAt, helperAt + 700);
  assert.ok(/btn-inbox/.test(helper), "焦点首选收件箱按钮");
  assert.ok(/\.focus\(/.test(helper), "要真的 focus");
  // 顺序：先关卡片再送焦点（焦点元素被移除后浏览器会把焦点扔回 body，必须之后补）
  assert.ok(body.indexOf("layer.remove();") < body.indexOf("focusInboxOpener()"), "先移除卡片再补焦点");
  // 只在焦点确实悬空时才抢，别覆盖玩家已经放好的焦点
  assert.ok(/document\.activeElement === document\.body/.test(body), "焦点没悬空就不抢");
  // 提示要告诉玩家草稿还在（v3.5.413 起措辞改为「写过的字还在这条里」，并补上「下一轮循环还会再来」）
  assert.ok(/写过的[内文字]还在这条里/.test(body), "提示应告知草稿保留");
  assert.ok(/下一轮循环/.test(body), "v3.5.413：提示还要说明跨周目可再回（否则 v3.5.412 的修复被文案抵消）");
});

test("超时闭环的既有行为未被破坏（v3.5.342 未动 v3.3.6/v3.5.334/v3.5.341）", () => {
  const i = panels.lastIndexOf("Saves.markInboxExpired(msg.id)");
  const body = panels.slice(Math.max(0, i - 200), i + 1600);
  assert.ok(/clearInterval\(timer\)/.test(body), "要先停表");
  assert.ok(/layer\.remove\(\)/.test(body), "要关卡片");
  assert.ok(/deadlineAt - Date\.now\(\)/.test(panels), "v3.5.341 的墙钟计时还在");
});
