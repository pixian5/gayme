/* v3.5.378：限时玩法的说明与标签必须读得清（文字对比度契约）。
   动机：项目此前只有「重叠普查 tools/qa-overlap.mjs」与「字号普查」，**没有任何对比度判据**，
   而玩法层是半透明浮层压立绘 + 随机亮色块，最容易出「字压在自己差不多的底上」。
   本轮新增普查工具 tools/qa-contrast.mjs（WCAG 口径：前景取 computed color，背景把文字设
   透明后逐元素截图中位色），首次跑出 4 处真实不达标：
     · div.mg-hint  4.31（12px，说明句压玩法层底）           → THEME.dim 0.55→0.68，实测 6.18
     · span.todo    2.71（34px，待打出诗句 alpha 0.35）       → 0.35→0.5，实测 3.99
     · div.mg-target 1.04 / 1.12 / 2.06（浅粉字压随机亮色框）→ 文字垫 .mg-tag 深色胶囊，实测 6+
   工具跑完 6 个场景（标题/对话/跑步/写作/涂色/设置）136 个元素全部达标。
   这里把三条修法钉成契约，防止后续调色把它们退回去。 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const src = read("js/minigames.js");

/** 取 rgba() 里的 alpha，找不到返回 null */
function alphaOf(block) {
  const m = block.match(/rgba\([^)]*?,\s*([\d.]+)\s*\)/);
  return m ? Number(m[1]) : null;
}

test("THEME.dim 的 alpha 不低于 0.68（玩法说明句 12px，需过 4.5）", () => {
  const theme = src.slice(src.indexOf("const THEME = {"), src.indexOf("};", src.indexOf("const THEME = {")));
  const dimLine = theme.split("\n").find((l) => /dim:\s*"rgba/.test(l));
  assert.ok(dimLine, "THEME.dim 应当仍是 rgba 形式（实色也要同步调亮）");
  const a = alphaOf(dimLine);
  assert.ok(a !== null, `THEME.dim 取不到 alpha：${dimLine.trim()}`);
  assert.ok(a >= 0.68, `THEME.dim alpha=${a} < 0.68，玩法说明会掉到 4.5 以下（实测 0.55 时 4.31）`);
});

test("待打出的诗句 .todo 的 alpha 不低于 0.5（34px 大字需过 3.0）", () => {
  const i = src.indexOf(".mg-poem .todo {");
  assert.ok(i > -1, "找不到 .mg-poem .todo 规则");
  const a = alphaOf(src.slice(i, src.indexOf("}", i)));
  assert.ok(a !== null, ".mg-poem .todo 取不到 alpha");
  assert.ok(a >= 0.5, `.mg-poem .todo alpha=${a} < 0.5，待打诗句会掉到 3.0 以下（实测 0.35 时 2.71）`);
});

test("涂色目标框的文字垫在深色胶囊上，不能直接压随机亮色", () => {
  assert.ok(/\.mg-target \.mg-tag\s*\{/.test(src), ".mg-target .mg-tag 样式应存在");
  const tag = src.slice(src.indexOf(".mg-target .mg-tag {"), src.indexOf("}", src.indexOf(".mg-target .mg-tag {")));
  const bg = tag.match(/background:\s*rgba\(20,\s*18,\s*32,\s*([\d.]+)\)/);
  assert.ok(bg, ".mg-tag 应当用深色 rgba(20,18,32,…) 底，别改成亮色");
  assert.ok(Number(bg[1]) >= 0.7, `.mg-tag 底 alpha=${bg[1]} < 0.7，亮色框上会重新掉到 4.5 以下`);

  // 渲染时必须真的把文字包进胶囊：目标框底色是内联随机色，直接 textContent 会压上去
  const render = src.slice(src.indexOf('el.className = "mg-target";'), src.indexOf("targetRow.appendChild(el)"));
  assert.ok(/className = "mg-tag"/.test(render), "渲染目标框时应创建 .mg-tag 包住「目标 N」");
  assert.ok(!/el\.textContent = "目标 /.test(render), "不要再直接把「目标 N」写进 mg-target（会压到亮色底上）");
});

/* v3.5.379：图鉴卡右上角「新」角标（9~10px 白字）原来压 #ff5050 只有 3.22:1，
   同族四个白字角标（#inbox-badge / #moments-badge / .gal-new / .gal-badge / .moment-new）
   统一改深玫红 #d81e3c → 5.06:1。这里钉住底色，防止谁再「调亮一点」。 */
test("白字角标底色必须足够深（#ff5050 只有 3.22:1，9~10px 白字需 4.5）", () => {
  const css = read("css/style.css");
  // 逐个取规则体（不跨 } ），断言这些白字角标的 background 不是 #ff5050
  const body = (sel) => {
    const re = new RegExp(sel.replace(/\./g, "\\.") + "\\s*\\{([^}]*)\\}");
    const m = css.match(re);
    assert.ok(m, `css 里找不到 ${sel} 规则`);
    return m[1];
  };
  // 只看 background 的取值，别把注释里的历史色号算进去
  const bgOf = (sel) => {
    const m = body(sel).match(/background:\s*([^;]+);/);
    assert.ok(m, `${sel} 找不到 background 声明`);
    return m[1].trim();
  };
  for (const sel of [".gal-new", ".gal-badge", ".moment-new"]) {
    const bg = bgOf(sel);
    assert.ok(!/^#ff5050$/i.test(bg), `${sel} 的 background 不许回到 #ff5050（白字只有 3.22:1），现在是 ${bg}`);
    assert.ok(/^#d81e3c$/i.test(bg), `${sel} 的 background 应为深玫红 #d81e3c（5.06:1），现在是 ${bg}`);
    assert.ok(/#fff/i.test(body(sel)), `${sel} 的文字色应当仍是白色（这次只加深底，不动字）`);
  }
  // top-bar 的两个数字角标是同一条共享规则
  const shared = css.match(/#inbox-badge[^{]*\{([^}]*)\}/);
  assert.ok(shared, "找不到 #inbox-badge 规则");
  const sharedBg = (shared[1].match(/background:\s*([^;]+);/) || [])[1] || "";
  assert.ok(!/^#ff5050$/i.test(sharedBg.trim()), `#inbox-badge / #moments-badge 的 background 不许回到 #ff5050，现在是 ${sharedBg.trim()}`);
});

test("对比度普查工具在位且覆盖六个场景", () => {
  const p = join(ROOT, "tools/qa-contrast.mjs");
  assert.ok(existsSync(p), "tools/qa-contrast.mjs 必须存在（这是唯一的对比度判据）");
  const tool = readFileSync(p, "utf8");
  for (const scene of ["title", "dialog", "minigame", "panels"]) {
    assert.ok(tool.includes(`needScene("${scene}")`), `工具应保留 ${scene} 场景`);
  }
  // 三个限时玩法都要扫（只扫跑步会漏掉写作的诗句与涂色的目标框）
  for (const node of ["d3_xiazhi_minigame", "d4_shiyu_minigame", "d4_sunian_minigame"]) {
    assert.ok(tool.includes(node), `工具应扫到 ${node}`);
  }
  // v3.5.379：必须限定「活动层」——扫全页会把被遮罩盖住的标题页/对话页元素也收进来，
  // 而 clip 截到的是上层内容，凭空算出 2.42 这种假失败（实测「关于」按钮的裁图是一张 CG 缩略图）
  assert.ok(/pickRoot/.test(tool), "工具应当按活动层（.mg-overlay / #overlay）限定扫描范围");
  // 12 个真实面板都要扫（v3.5.467：原清单里的 settings/memory 是无效 overlay key，设置面板只量到 2 个字，
  // 真正的 config/save/history/gallery/about 从未扫过；只扫设置等于没测：存档/图鉴/关键词/流程图/统计/朋友圈/收件箱字更多）
  for (const panel of ["config", "save", "load", "history", "gallery", "about", "keywords", "cg", "flowchart", "stats", "moments", "inbox"]) {
    assert.ok(tool.includes(`"${panel}"`), `面板场景应包含 ${panel}`);
  }
  // 必须有「有内容态」夹具：空面板只测到「？？？」，测不到真实卡片上的名称 + 描述
  assert.ok(/unlockCG/.test(tool) && /unlockKeyword/.test(tool), "面板场景应先用剧本里的解锁点造出有内容态");

  // 藏文字的方式必须是 text-fill-color：visibility:hidden 会连 ::before/::after 的背景一起藏，
  // 把「粉底深字」按钮误判成 1.05（本轮踩过）
  assert.ok(/webkit-text-fill-color/.test(tool), "藏文字应用 -webkit-text-fill-color，不能用 visibility:hidden");
  assert.ok(!/style\.visibility = "hidden"/.test(tool), "不要再用 visibility:hidden 藏文字");
});
