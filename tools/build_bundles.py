#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""首屏构建：CSS 内联 + JS 合并为 vendor / app 两包（v3.4.84）。

为什么：
- v3.4.83 复测发现失败轮里 13 个 h2 流会被平台边缘一起拖到 6–8s，1KB 文件也慢；
  首屏并发流越少，越不容易触发这种流级排队。
- 目标：HTML + vendor + app = 3 个首屏关键请求；字体由 font-display:swap 与 SW 后台预热，
  图片没有 <img>，不额外抢首屏。

构建顺序：
1. 按固定顺序把源文件拼成 js/vendor.bundle.js 与 js/app.bundle.js（engine 必须最后）；
2. 把 css/style.css 内联进 index.html 的 build:css 标记；
3. 把 index.html 的 build:scripts 标记替换成两个 defer script；
4. 生成 js/build-manifest.json，供测试核对“源文件都在包里、engine 最后”。

用法：
    python3 tools/build_bundles.py
    python3 tools/bump_version.py 3.4.85   # 结尾会调用 asset_fingerprint，后者会先调用本工具
"""

import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
MAX_PARALLEL = 4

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
APP = [
    "js/script.js",
    "js/games/lazy-loader.js",
    "js/engine.js",
]


def read_source(rel):
    path = ROOT / rel
    if not path.exists():
        raise SystemExit(f"缺少源文件：{rel}")
    text = path.read_text(encoding="utf-8")
    if not text.endswith("\n"):
        text += "\n"
    return text


def make_bundle(rel, sources):
    parts = [
        f"/* {rel} · 由 tools/build_bundles.py 生成，勿手改；v{VERSION}；"
        f"源：{', '.join(sources)} */\n",
    ]
    for source in sources:
        parts.append(f"\n/* ===== {source} ===== */\n")
        parts.append(read_source(source))
        parts.append("\n;\n")
    (ROOT / rel).write_text("".join(parts), encoding="utf-8")
    return rel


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


def main():
    vendor_file = make_bundle("js/vendor.bundle.js", VENDOR)
    app_file = make_bundle("js/app.bundle.js", APP)

    css = read_source("css/style.css")
    if "</style" in css.lower():
        raise SystemExit("css/style.css 含 </style>，不能安全内联")
    inline_css = f'<style id="app-css">\n/* 由 tools/build_bundles.py 从 css/style.css 内联；v{VERSION} */\n{css}</style>'

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = replace_block(html, "css", inline_css)
    html = replace_block(
        html,
        "scripts",
        "\n".join(
            [
                f'<script defer src="{vendor_file}?v={VERSION}"></script>',
                "<!-- v3.4.84：engine.js 在 app.bundle.js 内且保持最后；勿把 engine 拆到 vendor 前面 -->",
                f'<script defer src="{app_file}?v={VERSION}"></script>',
            ]
        ),
    )
    html = replace_block(
        html,
        "preload",
        "\n".join(
            [
                f'<link rel="preload" href="{vendor_file}?v={VERSION}" as="script" fetchpriority="high">',
                f'<link rel="preload" href="{app_file}?v={VERSION}" as="script" fetchpriority="high">',
            ]
        ),
    )
    (ROOT / "index.html").write_text(html, encoding="utf-8")

    manifest = {
        "version": VERSION,
        "maxParallel": MAX_PARALLEL,
        "firstScreenRequests": 3,
        "note": "HTML + vendor + app；CSS 内联；字体/图标由 SW activate 后预热",
        "bundles": {
            "vendor": {"file": vendor_file, "sources": VENDOR},
            "app": {"file": app_file, "sources": APP},
        },
    }
    (ROOT / "js/build-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"构建完成 v{VERSION}：{vendor_file}（{len(VENDOR)} 源）+ {app_file}（{len(APP)} 源）；"
        f"CSS 内联；首屏关键请求 3；maxParallel={MAX_PARALLEL}"
    )


if __name__ == "__main__":
    main()
