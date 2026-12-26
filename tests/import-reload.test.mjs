// v3.5.373 契约：导入备份后，引擎内存里的跨局镜像必须重载
// 背景：importData 只是把 localStorage 整份换成备份，引擎内存里的 exploredNodes / playCount /
//   loopCount 还是本机的旧值。实测（真浏览器）：导入一份含 30 个已探节点的备份后，
//   ① 统计面板仍写「剧情进度 1 / 637」；
//   ② 再走 25 个新节点触发 flushExploredNodes，内存旧镜像 + 新节点被整份写回，
//      备份里那 30 个节点全部消失（x_fake_* 一个不剩）——跨设备迁移等于白导。
//   与 v3.5.370「清空所有数据被内存镜像写回」是同一类错：**落盘前内存必须与存储对齐**。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");

const at = engine.indexOf("Saves.setImportHandler");
assert.ok(at > 0, "要有导入回调");

test("导入回调重载跨局镜像（exploredNodes / playCount / loopCount）", () => {
  const block = engine.slice(at, at + 1400);
  assert.match(block, /state\.exploredNodes = Saves\.getFlag\("exploredNodes", \{\}\)/, "必须重载已探节点累计");
  assert.match(block, /state\.playCount = Saves\.getFlag\("playCount", 0\)/, "必须重载周目数");
  assert.match(block, /state\.loopCount = Saves\.getFlag\("loopCount", 0\)/, "必须重载循环数");
  assert.match(block, /exploredDirty = 0/, "脏计数要清，否则第一次落盘就把备份值混上新旧差");
  assert.match(block, /state\.visitedNodes = \{\}/, "本周目进度交给 currentSession 恢复，内存不能留着本机旧值");
});

test("顺序：先重载再 backToTitle（backToTitle 开头会 flushExploredNodes(true)）", () => {
  const block = engine.slice(at, at + 1400);
  const reloadAt = block.indexOf('state.exploredNodes = Saves.getFlag');
  const backAt = block.indexOf("backToTitle()");
  assert.ok(reloadAt > 0 && backAt > 0, "两段都要在");
  assert.ok(reloadAt < backAt, "重载必须早于 backToTitle，否则回标题时又把旧镜像写回存储");
});
