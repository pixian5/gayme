#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""静态资源构建指纹（v3.4.83）。

目的：把 index.html / sw.js 里的 `?v=x.y.z` 升级为 `?v=x.y.z-<8位内容hash>`。
- 版本号仍由 VERSION 提供，方便 /VERSION、SW 更新提示和关于页展示；
- 后缀是 js/ 与 css/ 全部文件内容的 SHA-256 前 8 位；任一应用资源变化都会换指纹，
  避免“版本号没变、immutable 缓存却命中旧文件”的经典事故；
- 只改 js/ 与 css/ 条目，字体条目 `?v=3.4.51` 等保持不动（@font-face URL 不变）。

v3.5.178：拆出 `apply_fingerprint()` 并新增 `--apply-only`（只重算并写入指纹、不重建）。
`build_bundles.py` 结尾在未设置 GAYME_SKIP_FINGERPRINT 时会自动调用 `--apply-only`，
这样单独跑 build_bundles.py 也会保留 `<版本>-<8位内容指纹>`，不再把 index.html / sw.js
的 `?v=` 退回裸版本；`bump_version.py` 发起的构建带 GAYME_SKIP_FINGERPRINT=1，由 bump
结尾统一算一次指纹，口径与顺序不变。

用法：
    python3 tools/asset_fingerprint.py
    python3 tools/asset_fingerprint.py --apply-only   # 只重算指纹，不重建（v3.5.178）
    python3 tools/bump_version.py 3.4.84   # bump 结尾会自动调用本工具（先重建再算指纹）
"""

import hashlib
import os
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
APP_DIRS = ("js", "css")


def collect_app_files():
    files = []
    for dirname in APP_DIRS:
        base = ROOT / dirname
        if not base.exists():
            continue
        for path in sorted(base.rglob("*")):
            if path.is_file() and path.suffix in (".js", ".css"):
                files.append(path)
    return files


def build_hash(files):
    digest = hashlib.sha256()
    for path in files:
        rel = path.relative_to(ROOT).as_posix()
        digest.update(rel.encode("utf-8"))
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()[:8]


def apply_fingerprint():
    """v3.5.178：按当前 js/css 内容重算指纹并写回 index.html / sw.js，再刷新 SRI。"""
    if not re.match(r"^\d+\.\d+\.\d+$", VERSION):
        raise SystemExit(f"VERSION 不是 x.y.z：{VERSION}")
    files = collect_app_files()
    if not files:
        raise SystemExit("没有找到 js/ 或 css/ 文件")
    fingerprint = build_hash(files)
    suffix = f"{VERSION}-{fingerprint}"

    html_path = ROOT / "index.html"
    html = html_path.read_text(encoding="utf-8")
    # 只改 js/css 资源；内联 CSS 里的字体 URL 保持原版本（字体由 SW DEFERRED_PRECACHE 预热）。
    # 支持相对路径与 jsDelivr 绝对路径（v3.4.85 静态源切换后）：
    #   js/app.bundle.js?v=... / https://cdn.jsdelivr.net/.../js/app.bundle.js?v=...
    html, n_html = re.subn(
        r'((?:src|href)="(?:https?://[^"]+/)?(?:js|css)/[^"]*?\?v=)\d+\.\d+\.\d+(?:-[0-9a-f]{8})?',
        rf"\g<1>{suffix}",
        html,
    )
    html_path.write_text(html, encoding="utf-8")

    sw_path = ROOT / "sw.js"
    sw = sw_path.read_text(encoding="utf-8")
    sw, n_sw = re.subn(
        r'"((?:https?://[^"]+/)?(?:js|css)/[^"]+)\?v=\d+\.\d+\.\d+(?:-[0-9a-f]{8})?"',
        lambda m: f'"{m.group(1)}?v={suffix}"',
        sw,
    )
    # v3.4.96：fonts-core / fonts-extra 由 sw-register.js 用 `?v=<VERSION>` 插入，
    # 必须与 SW PRECACHE 完全一致；这里把刚写上的内容指纹还原为纯版本号。
    sw = re.sub(
        r'(css/fonts-(?:core|extra)\.css\?v=)\d+\.\d+\.\d+(?:-[0-9a-f]{8})?',
        rf"\g<1>{VERSION}",
        sw,
    )
    sw_path.write_text(sw, encoding="utf-8")

    # v3.4.92：指纹改完 ?v= 后再跑一次 SRI。build_bundles 里已跑过一次，
    # 这里再跑是因为指纹会重写 HTML/SW 的查询串；哈希值本身不变，但必须让
    # integrity.json 与最终的 index.html 标签逐字对得上。
    subprocess.run(["node", str(ROOT / "tools/gen_sri.mjs")], cwd=ROOT, check=True)

    print(
        f"构建指纹 {suffix}（{len(files)} 个 js/css 文件；"
        f"index.html {n_html} 处、sw.js {n_sw} 处已同步）"
    )


def main():
    # v3.5.178：--apply-only 只重算指纹不重建，供 build_bundles.py 结尾自动调用。
    if "--apply-only" not in sys.argv[1:]:
        # v3.4.84：指纹前先生成 vendor/app 两包与内联 CSS；保证哈希覆盖真正发布的文件。
        # v3.5.178：带 GAYME_SKIP_FINGERPRINT=1，避免 build_bundles 结尾再调一次 --apply-only。
        env = dict(os.environ, GAYME_SKIP_FINGERPRINT="1")
        subprocess.run(
            [sys.executable, str(ROOT / "tools" / "build_bundles.py")], check=True, env=env
        )
    apply_fingerprint()


if __name__ == "__main__":
    main()
