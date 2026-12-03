#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""首屏构建（v3.4.96）：critical CSS 内联 + 1 个 main bundle + 异步 style.css，全部 minify。

为什么要拆 chunk：
- v3.4.84 把 app 合成 607KB 源/169KB gzip 的单响应体，平台边缘单响应体只有
  5–10KB/s，一次拖 16–30s；拆成 3 个 ≤60KB（br）chunk 后，每个 chunk 独立缓存，
  避免一个长响应体把整页拖住。
- v3.4.96：为压到 3 个请求（HTML + main bundle + 异步 style.css），vendor 与 app
  合并为单个 main.bundle.js；核心字体移出首屏，首次交互/idle 后再加载。
- minify 用 esbuild（devDependency）；brotli 体积用 Python brotli 计算并写进 manifest。
  jsDelivr 会对 .js 自动协商 br；InstaBox 回滚时仍走 nginx gzip。

构建顺序：
    python3 tools/build_bundles.py
    python3 tools/bump_version.py 3.4.86   # 先 build，再 fingerprint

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
    "js/saves.js",
    "js/lifecycle.js",
    "js/minigames.js",
    "js/game-help.js",
    "js/media-cache.js",
    "js/gamekit.js",
    "js/ui/panels.js",
    "js/account.js",
    "js/sw-register.js",
]
MAIN_CHUNK = "js/main.bundle.js"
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
                "--keep-names",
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
    """按 SCRIPT 顶层节点边界拆成 A/B 两段；engine 单独一段。"""
    rel = "js/script.js"
    lines = read_source(rel).splitlines(keepends=True)
    try:
        start = next(i for i, line in enumerate(lines) if line.startswith("const SCRIPT = {"))
        end = next(i for i in range(start + 1, len(lines)) if lines[i].strip() == "};")
    except StopIteration as exc:
        raise SystemExit("js/script.js 找不到 const SCRIPT = { ... };") from exc
    entries = [
        i for i in range(start + 1, end)
        if re.match(r"^  [A-Za-z0-9_]+: *\{", lines[i])
    ]
    if len(entries) <= SCRIPT_SPLIT_NODES:
        raise SystemExit(f"SCRIPT 顶层节点不足：{len(entries)}")
    split_line = entries[SCRIPT_SPLIT_NODES]

    prefix = "".join(lines[:start]) + "const SCRIPT_PART_A = {\n"
    part_a = "".join(lines[start + 1:split_line])
    part_b = "const SCRIPT_PART_B = {\n" + "".join(lines[split_line:end]) + "};\n"
    merge = "const SCRIPT = Object.assign({}, SCRIPT_PART_A, SCRIPT_PART_B);\n"
    suffix = "".join(lines[end + 1:])
    lazy = read_source("js/games/lazy-loader.js")
    engine = read_source("js/engine.js")

    # v3.4.96：单包顺序 = 前段 SCRIPT + 后段 SCRIPT + 合并语句 + 入口函数 + lazy-loader + engine。
    # engine 必须最后执行，它内部会初始化页面；lazy-loader 在 engine 之前注册按需模块。
    combined = (
        prefix + part_a + "};\n"
        + part_b + merge + suffix + "\n" + lazy + "\n" + engine
    )
    return (
        combined,
        [f"{rel}（全部 SCRIPT 节点 + 入口函数）", "js/games/lazy-loader.js", "js/engine.js"],
        [rel, "js/games/lazy-loader.js", "js/engine.js"],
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
    app_source, app_sources, app_source_files = split_script()
    main_source = (
        "/* js/main.bundle.js · 由 tools/build_bundles.py 生成；v"
        + VERSION + "；勿手改 */\n"
        + "\n;\n".join(read_source(s) for s in VENDOR)
        + "\n;\n" + app_source
    )
    raw, br, _ = minify_to(main_source, MAIN_CHUNK)
    if br > MAIN_BR_LIMIT:
        raise SystemExit(f"{MAIN_CHUNK} br 超限：{br} > {MAIN_BR_LIMIT}")
    main_url = asset_url(MAIN_CHUNK)
    all_urls = [main_url]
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
    html = replace_block(
        html,
        "preload",
        "\n".join(
            f'<link rel="preload" href="{u}" as="script" crossorigin="anonymous" fetchpriority="high">'
            for u in all_urls
        ),
    )
    html = replace_block(
        html,
        "scripts",
        "\n".join(
            f'<script defer src="{u}" crossorigin="anonymous"></script>'
            for u in all_urls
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
        "firstScreenRequests": 3,  # HTML + main bundle + 异步 style.css；字体非首屏
        "assetBase": ASSET_BASE or None,
        "note": "HTML + 1 个 main bundle + 异步 style.css；critical CSS 内联；核心/分片字体与 Bold 均非首屏",
        "bundles": {
            "app": [{
                "file": MAIN_CHUNK,
                "url": main_url,
                "sources": app_sources + [f"vendor:{s}" for s in VENDOR],
                "sourceFiles": app_source_files + VENDOR,
                "bytes": raw,
                "brBytes": br,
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

    print(
        f"构建完成 v{VERSION}：{MAIN_CHUNK} br={br}；"
        + f"首屏关键请求 3（HTML + main + style.css，字体非首屏）；maxParallel={MAX_PARALLEL}")
    print(f"assetBase={ASSET_BASE or '(relative)'}")


if __name__ == "__main__":
    main()
