#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""首屏构建（v3.5.64）：critical CSS 内联 + 1 个 main bundle + 异步 style.css + title 预加载。

为什么要拆 chunk：
- v3.4.84 把 app 合成 607KB 源/169KB gzip 的单响应体，平台边缘单响应体只有
  5–10KB/s，一次拖 16–30s；拆成 3 个 ≤60KB（br）chunk 后，每个 chunk 独立缓存，
  避免一个长响应体把整页拖住。
- v3.4.96：为压到 3 个请求（HTML + main bundle + 异步 style.css），vendor 与 app
  合并为单个 main.bundle.js；核心字体移出首屏，首次交互/idle 后再加载。
- v3.5.64：title.bundle 仍在 boot 后动态执行，但用 preload 提前与 main/CSS 并行下载；
  首屏网络请求变为 4 个，标题页可交互不再等 main 执行后才开始传 16KB。
- v3.5.70：fflate/save-codec 只留在 title.bundle；post.bundle 复用 title 已挂到
  window 的同一份 codec，避免进游戏时重复下载、解析压缩库。
- minify 用 esbuild（devDependency）；brotli 体积用 Python brotli 计算并写进 manifest。
  jsDelivr 会对 .js 自动协商 br；InstaBox 回滚时仍走 nginx gzip。

构建顺序：
    python3 tools/bump_version.py 3.4.86   # 写版本号 → 构建 → 重算指纹（一条命令完成）
    python3 tools/build_bundles.py         # v3.5.178 起结尾会自动重算 `?v=<版本>-<指纹>`，
                                           # 单独重建不再把 index.html / sw.js 退回裸版本

静态源切换：
    ASSET_BASE="https://cdn.jsdelivr.net/gh/pixian5/gayme@v3.4.85" \
      python3 tools/build_bundles.py
    不带 ASSET_BASE = 相对路径（InstaBox 本地回滚用）。
"""

import json
import os
import pathlib
import re
import subprocess
import sys

import brotli  # Python brotli；仅构建期使用

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
MAX_PARALLEL = 2
SCRIPT_SPLIT_NODES = 210
BR_LIMIT = 60 * 1024
MAIN_BR_LIMIT = 180 * 1024

ESBUILD = ROOT / "node_modules" / ".bin" / "esbuild"
ASSET_BASE = (os.environ.get("ASSET_BASE") or "").rstrip("/")
if ASSET_BASE:
    ASSET_BASE += "/"

VENDOR = [
    "js/perf-mark.js",
    "js/boot-title.js",
]
# v3.5.13：标题页完整逻辑单独成包，首屏只留 boot-title 引导；
# 标题模块在 first-screen-js 之后加载，避免主包解析标题壳/设置/入口动作。
# v3.5.74：fflate 改为树摇子集（只保留 zlibSync/unzlibSync/strToU8/strFromU8，
# 32.7KB → 10.9KB）。重新生成命令：
#   esbuild entry.mjs --bundle --minify --charset=utf8 --format=iife \
#     --global-name=fflate --outfile=js/fflate.js
# 其中 entry.mjs 仅 `export { zlibSync, unzlibSync, strToU8, strFromU8 } from "fflate/esm/browser.js"`。
# v3.5.75：fflate 独立成懒加载块，title 在 boot 后用 idle 预取；title 只留 save-codec。
TITLE_VENDOR = [
    "js/save-codec.js",
    "js/saves-title.js",
    "js/engine-title.js",
]
# v3.5.70：fflate 与 save-codec 只由 title.bundle 持有；post.bundle 在 title
# 之后加载，直接复用 window.SavesCodec/fflate，避免进游戏时再下载/解析一份压缩库。
# v3.4.99：首屏关键路径只留标题页/引擎本身；浮层 UI、SW 注册、小游戏与玩法说明
# 在 first-screen-js 之后异步加载，不参与首样本解析/编译。
POST_VENDOR = [
    "js/saves.js",
    "js/lifecycle.js",
    "js/media-cache.js",
    "js/sw-register.js",
    "js/minigames.js",
    "js/game-help.js",
    # v3.5.404：滚动区两端渐隐的公共实现，必须排在 panels / gamekit 之前
    "js/ui/scroll-fade.js",
    "js/ui/panels.js",
    "js/gamekit.js",
]
# v3.5.13：完整引擎单独成包，标题可交互后（load + 900ms）或首次点击才加载。
ENGINE_VENDOR = [
    "js/games/lazy-loader.js",
    "js/engine.js",
]
MAIN_CHUNK = "js/main.bundle.js"
POST_CHUNK = "js/post.bundle.js"
TITLE_CHUNK = "js/title.bundle.js"
FFLATE_CHUNK = "js/fflate.bundle.js"
ENGINE_CHUNK = "js/engine.bundle.js"
STORY_CHUNK = "js/story.bundle.js"
GAME_CHUNKS = [
    "afterword", "senses", "craft", "nature",
    "perception", "mechanism", "imagery", "direct",
]


def read_source(rel):
    path = ROOT / rel
    if not path.exists():
        raise SystemExit(f"缺少源文件：{rel}")
    text = path.read_text(encoding="utf-8")
    if not text.endswith("\n"):
        text += "\n"
    return text


def asset_url(rel, query=True):
    url = f"{ASSET_BASE}{rel}" if ASSET_BASE else rel
    return f"{url}?v={VERSION}" if query else url


def minify_to(text, name):
    """用 esbuild 压缩，返回 (raw bytes, brotli bytes)；同时写最终 .js。"""
    if not ESBUILD.exists():
        raise SystemExit(
            "缺少 esbuild；先执行 npm install（devDependency esbuild），再跑构建。"
        )
    out = ROOT / name
    tmp = ROOT / f".{name.replace('/', '_')}.src.js"
    tmp.write_text(text, encoding="utf-8")
    try:
        subprocess.run(
            [
                str(ESBUILD),
                str(tmp),
                "--minify",
                "--charset=utf8",
                "--log-level=error",
                f"--outfile={out}",
            ],
            check=True,
        )
    finally:
        tmp.unlink(missing_ok=True)
    raw = out.read_bytes()
    br = brotli.compress(raw, quality=11)
    return len(raw), len(br), br


def split_script():
    """v3.4.97：把 357KB 的 SCRIPT 剧本数据拆成独立 story chunk。

    main 只保留角色/图鉴/关键词等元数据与入口函数；SCRIPT 先声明为空对象，
    由 story.bundle.js 在进入游戏/读档时注入。标题页、关于页、结局图鉴、
    CG 图鉴都不需要 SCRIPT，因此首屏不必解析剧本。
    """
    rel = "js/script.js"
    lines = read_source(rel).splitlines(keepends=True)
    try:
        start = next(i for i, line in enumerate(lines) if line.startswith("const SCRIPT = {"))
        end = next(i for i in range(start + 1, len(lines)) if lines[i].strip() == "};")
    except StopIteration as exc:
        raise SystemExit("js/script.js 找不到 const SCRIPT = { ... };") from exc

    prefix = "".join(lines[:start])
    story_body = "".join(lines[start:end + 1])
    suffix = "".join(lines[end + 1:])
    lazy = read_source("js/games/lazy-loader.js")
    engine = read_source("js/engine.js")

    # v3.4.99：角色/立绘 SVG/图鉴/关键词/朋友圈元数据（约 73KB 源）也移出 main，
    # 和 post 一起在 first-screen 后加载；标题页只留入口函数与 engine。
    meta = (
        prefix
        + "\n/* v3.4.99：元数据在 post 独立执行，engine 通过 window 读取 */\n"
        + "window.CHARACTERS = CHARACTERS;\n"
        + "window.PORTRAITS = PORTRAITS;\n"
        + "window.KEYWORDS = KEYWORDS;\n"
        + "window.CGS = CGS;\n"
        + "window.MOMENTS = MOMENTS;\n"
    )
    # main：空 SCRIPT 占位 + 注入器 + 入口函数 + lazy-loader + engine。
    core = (
        "let SCRIPT = Object.create(null);\n"
        + "window.__setSakuraScript = function (data) {\n"
        + "  SCRIPT = data;\n"
        + "  window.SCRIPT = data;\n"
        + "};\n"
        + suffix
    )
    # v3.5.13：main 只留 SCRIPT 占位/入口函数；lazy-loader 与 engine 在 engine.bundle。
    combined = (
        "/* main 不含剧本/元数据；SCRIPT 由 story，元数据由 post 进入游戏时注入 */\n"
        + core
    )
    story_source = (
        "/* js/story.bundle.js · 剧本数据包（v"
        + VERSION + "）；由 build_bundles.py 生成，勿手改 */\n"
        + "(function () {\n"
        + story_body
        + "\nwindow.__SAKURA_STORY__ = SCRIPT;\n"
        + "window.__setSakuraScript(SCRIPT);\n"
        + "})();\n"
    )
    return (
        combined,
        meta,
        story_source,
        [f"{rel}（入口函数）"],
        [f"{rel}（入口函数）"],
    )


def replace_block(html, name, body):
    pattern = re.compile(
        rf"<!-- build:{re.escape(name)}:start -->.*?<!-- build:{re.escape(name)}:end -->",
        re.S,
    )
    if not pattern.search(html):
        raise SystemExit(f"index.html 缺少 build:{name} 标记")
    return pattern.sub(
        f"<!-- build:{name}:start -->\n{body}\n<!-- build:{name}:end -->",
        html,
        count=1,
    )


def update_sw(urls):
    sw_path = ROOT / "sw.js"
    sw = sw_path.read_text(encoding="utf-8")
    start = sw.index("const PRECACHE = [")
    end = sw.index("];", start) + 2
    entries = [
        '"./"',
        '"index.html"',
        '"manifest.webmanifest"',
        '"favicon.svg"',
        f'"css/style.min.css?v={VERSION}"',
        f'"css/fonts-core.css?v={VERSION}"',
        f'"css/games.css?v={VERSION}"',
        f'"css/fonts-extra.css?v={VERSION}"',
    ]
    entries += [f'"{u}"' for u in urls]
    entries += [f'"js/games/{name}.js?v={VERSION}"' for name in GAME_CHUNKS]
    block = "const PRECACHE = [\n  " + ",\n  ".join(entries) + ",\n];"
    sw_path.write_text(sw[:start] + block + sw[end:], encoding="utf-8")


def main():
    app_source, meta_source, story_source, app_sources, app_source_files = split_script()
    main_source = (
        "/* js/main.bundle.js · 由 tools/build_bundles.py 生成；v"
        + VERSION + "；勿手改 */\n"
        + "try{performance.mark('gayme:main-start')}catch(e){}\n"
        # v3.4.97：资源基址从 main 自身 URL 推导，不在 bundle 里写死 CDN 地址。
        # 这样同一份 main/story 字节既能用于相对部署，也能由 index 指向固定 commit 的 CDN；
        # check_cdn_release 才能拿发布 commit 的 bundle 与工作区逐字节比对。
        + "try{var __s=document.currentScript,__u=__s&&__s.src?new URL(__s.src,location.href).href:'';"
        + "window.__SAKURA_ASSET_BASE=__u?__u.replace(/js\\/main\\.bundle\\.js(?:\\?.*)?$/,''):'';}catch(e){window.__SAKURA_ASSET_BASE='';}\n"
        + "\n;\n".join(read_source(s) for s in VENDOR)
        + "\n;\n" + app_source
    )
    raw, br, _ = minify_to(main_source, MAIN_CHUNK)
    if br > MAIN_BR_LIMIT:
        raise SystemExit(f"{MAIN_CHUNK} br 超限：{br} > {MAIN_BR_LIMIT}")
    title_source = (
        "/* js/title.bundle.js · 首屏后加载的标题页逻辑（v"
        + VERSION + "）；由 build_bundles.py 生成，勿手改 */\n"
        + "\n;\n".join(read_source(s) for s in TITLE_VENDOR)
    )
    title_raw, title_br, _ = minify_to(title_source, TITLE_CHUNK)
    # v3.5.75：压缩库独立成块，title 在 boot 完成后 idle 预取；不进首屏 preload。
    fflate_source = (
        "/* js/fflate.bundle.js · 存档压缩库懒加载块（v"
        + VERSION + "）；由 build_bundles.py 生成，勿手改 */\n"
        + read_source("js/fflate.js")
    )
    fflate_raw, fflate_br, _ = minify_to(fflate_source, FFLATE_CHUNK)
    engine_source = (
        "/* js/engine.bundle.js · 标题可交互后加载的完整引擎（v"
        + VERSION + "）；由 build_bundles.py 生成，勿手改 */\n"
        + "\n;\n".join(read_source(s) for s in ENGINE_VENDOR)
    )
    engine_raw, engine_br, _ = minify_to(engine_source, ENGINE_CHUNK)
    post_source = (
        "/* js/post.bundle.js · 首屏后加载的元数据 / 浮层 UI / SW / 小游戏（v"
        + VERSION + "）；由 build_bundles.py 生成，勿手改 */\n"
        + meta_source
        + "\n;\n".join(read_source(s) for s in POST_VENDOR)
        + "\n;window.__SAKURA_POST_READY__ = true;\n"
    )
    post_raw, post_br, _ = minify_to(post_source, POST_CHUNK)
    story_raw, story_br, _ = minify_to(story_source, STORY_CHUNK)
    if story_br > 100 * 1024:
        raise SystemExit(f"{STORY_CHUNK} br 超限：{story_br} > 100KB")
    main_url = asset_url(MAIN_CHUNK)
    story_url = asset_url(STORY_CHUNK)
    route_url = asset_url("js/ui/about-route.js")
    post_url = asset_url(POST_CHUNK)
    title_url = asset_url(TITLE_CHUNK)
    fflate_url = asset_url(FFLATE_CHUNK)
    engine_url = asset_url(ENGINE_CHUNK)
    all_urls = [main_url, post_url, title_url, fflate_url, engine_url, story_url, route_url]
    # style.css 只作源码；发布物用 esbuild 压缩后的 style.min.css，省首屏 CSS 字节。
    css_out = ROOT / "css/style.min.css"
    subprocess.run(
        [str(ESBUILD), str(ROOT / "css/style.css"), "--minify", "--charset=utf8",
         f"--outfile={css_out}", "--log-level=error"],
        check=True,
    )
    style_url = f"css/style.min.css?v={VERSION}"

    # v3.4.96：critical CSS（boot/title）已静态内联在 index.html；完整 style.css 异步加载。
    # 不用 onload= 内联事件（CSP 禁止），由 sw-register.js 在 defer 执行时把 media 切回 all。
    async_css = (
        f'<link rel="preload" href="{style_url}" as="style">\n'
        f'<link rel="stylesheet" href="{style_url}" media="print" data-async-css>\n'
        f'<noscript><link rel="stylesheet" href="{style_url}"></noscript>'
    )

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = replace_block(html, "css", async_css)
    # v3.5.64：标题包提前预下载。它仍由 main 在 boot 后动态插入执行，preload 只负责
    # 把 16KB 网络传输与 main/CSS 并行，不改变执行时机；crossorigin 必须与动态脚本的
    # crossOrigin="anonymous" 一致，否则浏览器会把同一 URL 当成两种请求重复下载。
    # v3.5.65：title preload 用 low 优先级，避免 16KB 标题包抢 main/CSS 的首屏带宽；
    # A/B 实测 low 比默认 auto 的 bootHidden 中位数更早，titleReady 基本不变。
    preloads = [
        f'<link rel="preload" href="{main_url}" as="script" crossorigin="anonymous" fetchpriority="high">',
        f'<link rel="preload" href="{title_url}" as="script" crossorigin="anonymous" fetchpriority="low">',
    ]
    html = replace_block(html, "preload", "\n".join(preloads))
    html = replace_block(
        html,
        "scripts",
        "\n".join(
            f'<script defer src="{u}" crossorigin="anonymous"></script>'
            for u in [main_url]
        ),
    )
    if ASSET_BASE:
        origin = re.match(r"^(https?://[^/]+)", ASSET_BASE).group(1)
        html = html.replace(
            '<link rel="preconnect" href="/">',
            f'<link rel="preconnect" href="{origin}" crossorigin>\n<link rel="dns-prefetch" href="{origin}">',
            1,
        )
    (ROOT / "index.html").write_text(html, encoding="utf-8")

    update_sw(all_urls)

    manifest = {
        "version": VERSION,
        "maxParallel": MAX_PARALLEL,
        "firstScreenRequests": 4,  # HTML + main bundle + 异步 style.css + 预加载 title bundle
        "assetBase": ASSET_BASE or None,
        "note": "HTML + 1 个 main bundle + 异步 style.css；title 由 preload 提前下载、仍在 boot 后执行；fflate 在 boot 后 idle 预取；post/engine 在首屏脚本边界后异步加载；剧本 story 进入游戏时加载；critical CSS 内联；核心/分片字体与 Bold 均非首屏",
        "bundles": {
            "app": [{
                "file": MAIN_CHUNK,
                "url": main_url,
                "sources": app_sources + [f"vendor:{s}" for s in VENDOR],
                "sourceFiles": app_source_files + VENDOR,
                "bytes": raw,
                "brBytes": br,
            }],
            "post": [{
                "file": POST_CHUNK,
                "url": post_url,
                "sources": ["js/script.js（角色/立绘/图鉴/关键词/朋友圈元数据）"] + [f"vendor:{s}" for s in POST_VENDOR],
                "sourceFiles": ["js/script.js"] + POST_VENDOR,
                "bytes": post_raw,
                "brBytes": post_br,
            }],
            "title": [{
                "file": TITLE_CHUNK,
                "url": title_url,
                "sources": [f"vendor:{s}" for s in TITLE_VENDOR],
                "sourceFiles": TITLE_VENDOR,
                "bytes": title_raw,
                "brBytes": title_br,
            }],
            "fflate": [{
                "file": FFLATE_CHUNK,
                "url": fflate_url,
                "sources": ["vendor:js/fflate.js"],
                "sourceFiles": ["js/fflate.js"],
                "bytes": fflate_raw,
                "brBytes": fflate_br,
            }],
            "engine": [{
                "file": ENGINE_CHUNK,
                "url": engine_url,
                "sources": [f"vendor:{s}" for s in ENGINE_VENDOR],
                "sourceFiles": ENGINE_VENDOR,
                "bytes": engine_raw,
                "brBytes": engine_br,
            }],
            "story": [{
                "file": STORY_CHUNK,
                "url": story_url,
                "sources": ["js/script.js（SCRIPT 剧本节点）"],
                "sourceFiles": ["js/script.js"],
                "bytes": story_raw,
                "brBytes": story_br,
            }],
        },
    }
    (ROOT / "js/build-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    # v3.4.92：构建产物换文件后必须重算 SRI；放在最后，保证 hash 覆盖的是刚写出的 bundle。
    subprocess.run(["node", str(ROOT / "tools/gen_sri.mjs")], cwd=ROOT, check=True)
    # v3.4.96：清理旧 vendor/app/chunk，避免被指纹和部署带回去。
    for old in ("js/vendor.bundle.js", "js/app.bundle.js", "js/app.chunk0.js", "js/app.chunk1.js", "js/app.chunk2.js"):
        (ROOT / old).unlink(missing_ok=True)

    # v3.5.178：单独 build 也自动重算内容指纹（asset_fingerprint.py --apply-only），
    # 不再把 index.html / sw.js 的 ?v= 退回裸版本（避免发布后命中 immutable 旧缓存）。
    # bump_version.py 发起的构建带 GAYME_SKIP_FINGERPRINT=1，由 bump 结尾统一算一次。
    if not os.environ.get("GAYME_SKIP_FINGERPRINT"):
        subprocess.run(
            [sys.executable, str(ROOT / "tools" / "asset_fingerprint.py"), "--apply-only"],
            cwd=ROOT, check=True,
        )

    print(
        f"构建完成 v{VERSION}：{MAIN_CHUNK} br={br}；"
        + f"首屏关键请求 4（HTML + main + style.css + 预加载 title）；title br={title_br}、post br={post_br}、engine br={engine_br} 首屏后执行；maxParallel={MAX_PARALLEL}")
    print(f"assetBase={ASSET_BASE or '(relative)'}")


if __name__ == "__main__":
    main()
