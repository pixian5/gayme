// v3.5.450 契约：触控普查与整局试玩探针必须支持 `--scale`（界面字号倍数），
// 且触控普查必须按「触摸设备」建浏览器上下文。
//
// 背景：40px 触控底线那条 CSS 挂在 `@media (pointer: coarse)`（css/style.css v3.5.350）。
// 桌面 Chromium 默认 pointer:fine —— 用「无触摸」上下文跑 844×390 手机横屏档时，
// 整块规则不生效，`.inbox-later`（29px + 透明 ::after 扩到 40px）会被误报「按钮高 < 36」。
// 本轮实测确认这是探针口径问题（加 hasTouch:true 后 3 条全部转绿），不是游戏缺陷。
// 同理，字号放大（130%）会同时改变布局高度与按钮尺寸，此前所有触控/整局普查都只在 100% 跑过，
// 必须能读 `--scale` 才能把那档纳入常规门禁。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tap = fs.readFileSync(path.join(ROOT, "tools/qa-tap-target.mjs"), "utf8");
const play = fs.readFileSync(path.join(ROOT, "tools/qa-playthrough.mjs"), "utf8");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

test("触控普查必须按触摸设备建上下文（否则 pointer:coarse 规则不生效，全是假阳性）", () => {
  const m = tap.match(/browser\.newContext\(([\s\S]{0,400}?)\);/);
  assert.ok(m, "qa-tap-target.mjs 找不到 newContext 调用");
  assert.ok(/hasTouch:\s*true/.test(m[1]),
    "触控普查的浏览器上下文缺 hasTouch:true —— 桌面 pointer:fine 下 @media (pointer:coarse) 整块不生效，40px 触控底线测不到");
});

test("两个探针都要能读 --scale，并能把字号写进 localStorage", () => {
  for (const [name, src] of [["qa-tap-target.mjs", tap], ["qa-playthrough.mjs", play]]) {
    assert.ok(/--scale=/.test(src), `${name} 不支持 --scale —— 130% 档无法纳入普查`);
    assert.ok(/sakura_letters_settings_v2/.test(src), `${name} 没有把 fontScale 写进设置项，reload 后字号不会生效`);
  }
});

test("package.json 必须提供 130% 触控普查入口，防止脚本被悄悄删掉", () => {
  assert.equal(pkg.scripts["qa:tap:130"], "node tools/qa-tap-target.mjs --w=320 --h=480 --scale=1.3");
  assert.equal(pkg.scripts["qa:tap:130:wide"], "node tools/qa-tap-target.mjs --w=844 --h=390 --scale=1.3");
});
