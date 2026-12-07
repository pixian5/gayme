import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const fflateSource = readFileSync(new URL("../js/fflate.js", import.meta.url), "utf8");
const codecSource = readFileSync(new URL("../js/save-codec.js", import.meta.url), "utf8");
const sandbox = { window: {}, console, TextDecoder, TextEncoder };
vm.createContext(sandbox);
vm.runInContext(fflateSource, sandbox);
vm.runInContext(codecSource, sandbox);
const codec = sandbox.window.SavesCodec;

test("小文本不压缩，保持旧数据兼容", () => {
  const raw = JSON.stringify({ slots: [{ nodeId: "prologue_1", text: "短" }] });
  assert.equal(codec.encode(raw), raw);
  assert.equal(codec.decode(raw), raw);
});

test("6 MiB 级 JSON 压缩后低于 localStorage 5 MiB 配额，解压逐字节一致", () => {
  const slots = Array.from({ length: 9 }, (_, i) => ({
    slot: i, nodeId: `prologue_${i + 1}`,
    history: Array.from({ length: 200 }, (_, j) => ({
      speaker: j % 2 ? "诗雨" : "旁白", text: "樱花落在信纸上，她把那天的风也一起折了进去。".repeat(170),
      nodeId: `prologue_${i + 1}`, ts: 1700000000000 + j,
    })),
  }));
  const raw = JSON.stringify({ schemaVersion: 3, slots });
  assert.ok(raw.length > 6 * 1024 * 1024, `raw=${raw.length}`);
  const stored = codec.encode(raw);
  assert.ok(stored.startsWith("ZL1:"), "应识别为压缩值");
  assert.ok(stored.length < 5 * 1024 * 1024, `stored=${stored.length}`);
  assert.equal(codec.decode(stored), raw);
});

test("损坏的压缩值原样返回，交给上层 JSON 校验兜底", () => {
  const broken = "ZL1:not-a-valid-payload";
  assert.equal(codec.decode(broken), broken);
});
