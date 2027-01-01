/* ========================================
   v3.5.469 契约：回信卡里的长无空格串把滚动区撑出横向溢出

   现象（320×480@130%）：收件箱重开已回复消息的「你的回复」、超时消息的「你写了一半」草稿，
   只要含长 URL / 连续英文（玩家自由输入最多 160 字），文本块 scrollWidth 实测 1350 >
   clientWidth 255，.inbox-reply-scroll 1353/258，整行横向溢出被裁/可横滑。
   修法：.inbox-reply-card 设 overflow-wrap:anywhere + word-break:break-word（继承给卡内全部文本）。
   同时把 v3.5.467/468 临时探针验证出的 qa-clip 盲区固化：有内容态造数、844×390 视口、
   面板子态、#overlay-body 整体横溢判据、排除有意省略号。
   ======================================== */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const style = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
const minCss = fs.readFileSync(path.join(ROOT, "css/style.min.css"), "utf8");
const panels = fs.readFileSync(path.join(ROOT, "js/ui/panels.js"), "utf8");
const qaClip = fs.readFileSync(path.join(ROOT, "tools/qa-clip.mjs"), "utf8");

test("① .inbox-reply-card 必须允许长串折断（源样式 + 压缩样式都在）", () => {
  const m = /\.inbox-reply-card\s*\{([^}]*)\}/.exec(style);
  assert.ok(m, "css/style.css 缺少 .inbox-reply-card 规则");
  const body = m[1];
  assert.match(body, /overflow-wrap:\s*anywhere/, "必须 overflow-wrap:anywhere（继承给卡内所有文本）");
  assert.match(body, /word-break:\s*break-word/, "需要 word-break:break-word 兼容旧内核");
  assert.match(minCss, /\.inbox-reply-card\{[^}]*overflow-wrap:anywhere[^}]*\}/, "style.min.css 未重建");
});

test("② 回信卡两处玩家输入表面（你的回复 / 未寄出草稿）都在 card 内且会被继承折行", () => {
  assert.match(panels, /card\.className = "inbox-reply-card"/, "回信卡容器类名应保留");
  assert.match(panels, /class="inbox-reply-scroll"/, "滚动区类名应保留");
  assert.ok(!/class="inbox-reply-scroll"[^>]*style="[^"]*white-space:\s*nowrap/.test(panels), "滚动区不能 nowrap");
  assert.match(panels, /你的回复：/, "已回复消息应展示玩家回复");
  assert.match(panels, /你写了一半（没能寄出）：/, "超时消息应展示残留草稿");
  assert.match(panels, /scrollArea\.appendChild\(replyShow\)/, "回复内容应挂在卡内滚动区");
  assert.match(panels, /scrollArea\.appendChild\(mine\)/, "残留草稿应挂在卡内滚动区");
});

test("③ qa-clip 已固化有内容态造数、844×390 档位与面板子态，不再只扫空面板", () => {
  assert.match(qaClip, /\[844,\s*390\]/, "视口应包含 844×390 横屏");
  assert.match(qaClip, /CG_IDS/, "应从剧本提取 CG id 造有内容态");
  assert.match(qaClip, /KW_IDS/, "应从剧本提取关键词 id 造有内容态");
  assert.match(qaClip, /saveLetterDraft|saveLetter\(/, "应造回响/草稿等历史内容态");
  assert.match(qaClip, /版本更新展开/, "关于页应扫展开子态");
  assert.match(qaClip, /三段展开/, "关键词应扫展开子态");
  assert.match(qaClip, /回响·旧版本展开/, "历史应扫回响及旧版本展开子态");
  assert.match(qaClip, /·滚到底/, "长面板应滚到底再扫");
});

test("④ qa-clip 判据覆盖面板整体横向溢出，并排除有意省略号", () => {
  assert.match(qaClip, /body\.scrollWidth > body\.clientWidth \+ 1/, "必须检测 #overlay-body 整体横向溢出");
  assert.match(qaClip, /面板整体横向溢出/, "命中应有可读标签");
  assert.match(qaClip, /textOverflow === "ellipsis" && cs\.whiteSpace === "nowrap"/, "单行省略号应排除，避免收件箱预览假红");
});
