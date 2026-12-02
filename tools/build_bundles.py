#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""首屏构建（v3.4.85）：CSS 内联 + vendor + 3 个 app chunk，全部 minify。

为什么要拆 chunk：
- v3.4.84 把 app 合成 607KB 源/169KB gzip 的单响应体，平台边缘单响应体只有
  5–10KB/s，一次拖 16–30s；拆成 3 个 ≤60KB（br）chunk 后，每个 chunk 独立缓存，
  避免一个长响应体把整页拖住。
- 仍保留 vendor 单独一包（9 个基础模块）；app 源按 SCRIPT 节点边界拆成两段，
  engine 单独一段，共 3 个 app chunk。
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
MAX_PARALLEL = 4
SCRIPT_SPLIT_NODES = 210
BR_LIMIT = 60 * 1024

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
APP_CHUNKS = [
    "js/app.chunk0.js",
    "js/app.chunk1.js",
    "js/app.chunk2.js",
]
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

    chunk0 = prefix + part_a + "};\n"
    chunk1 = part_b + merge + suffix + "\n" + lazy
    return [
        (APP_CHUNKS[0], chunk0, [f"{rel}（前 {SCRIPT_SPLIT_NODES} 个 SCRIPT 节点）"], [rel]),
        (APP_CHUNKS[1], chunk1, [f"{rel}（其余 SCRIPT 节点 + 入口函数）", "js/games/lazy-loader.js"], [rel, "js/games/lazy-loader.js"]),
        (APP_CHUNKS[2], engine, ["js/engine.js"], ["js/engine.js"]),
    ]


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
        f'"css/games.css?v={VERSION}"',
    ]
    entries += [f'"{u}"' for u in urls]
    entries += [f'"js/games/{name}.js?v={VERSION}"' for name in GAME_CHUNKS]
    block = "const PRECACHE = [\n  " + ",\n  ".join(entries) + ",\n];"
    sw_path.write_text(sw[:start] + block + sw[end:], encoding="utf-8")


def main():
    vendor_raw, vendor_br, _ = minify_to(
        "/* js/vendor.bundle.js · 由 tools/build_bundles.py 生成；v"
        + VERSION + "；勿手改 */\n"
        + "\n;\n".join(read_source(s) for s in VENDOR),
        "js/vendor.bundle.js",
    )
    if vendor_br > BR_LIMIT:
        raise SystemExit(f"vendor br 超限：{vendor_br}")

    chunks = []
    for name, source, sources, source_files in split_script():
        raw, br, _ = minify_to(source, name)
        if br > BR_LIMIT:
            raise SystemExit(f"{name} br 超限：{br} > {BR_LIMIT}")
        chunks.append({
            "file": name,
            "sources": sources,
            "sourceFiles": source_files,
            "bytes": raw,
            "brBytes": br,
        })
    app_urls = [asset_url(c["file"]) for c in chunks]
    vendor_url = asset_url("js/vendor.bundle.js")
    all_urls = [vendor_url] + app_urls

    css = read_source("css/style.css")
    if "</style" in css.lower():
        raise SystemExit("css/style.css 含 </style>，不能安全内联")
    inline_css = (
        f'<style id="app-css">\n/* 由 tools/build_bundles.py 从 css/style.css 内联；v{VERSION} */\n'
        f"{css}</style>"
    )

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = replace_block(html, "css", inline_css)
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
        "firstScreenRequests": 1 + len(all_urls),
        "assetBase": ASSET_BASE or None,
        "note": "HTML + vendor + 3 个 app chunk；CSS 内联；字体/图标由 SW activate 后预热",
        "bundles": {
            "vendor": {
                "file": "js/vendor.bundle.js",
                "url": vendor_url,
                "sources": VENDOR,
                "bytes": vendor_raw,
                "brBytes": vendor_br,
            },
            "app": chunks,
        },
    }
    (ROOT / "js/build-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    # v3.4.92：构建产物换文件后必须重算 SRI；放在最后，保证 hash 覆盖的是刚写出的 bundle。
    subprocess.run(["node", str(ROOT / "tools/gen_sri.mjs")], cwd=ROOT, check=True)
    # 旧 v3.4.84 单包不再发布，避免被指纹和部署带回去
    (ROOT / "js/app.bundle.js").unlink(missing_ok=True)

    print(
        f"构建完成 v{VERSION}：vendor br={vendor_br}；"
        + "；".join(f"{c['file']} br={c['brBytes']}" for c in chunks)
        + f"；首屏关键请求 {1 + len(all_urls)}；maxParallel={MAX_PARALLEL}")
    print(f"assetBase={ASSET_BASE or '(relative)'}")


if __name__ == "__main__":
    main()
