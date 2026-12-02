#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CDN chunk 发布一致性硬校验（v3.4.86）。

背景：v3.4.85 把首屏 JS 放到 jsDelivr 的固定 commit 上。jsDelivr 的 `@v3.4.85`
是可变 tag，不能作为静态资产地址；只移动 tag、不换 commit 会让 CDN 继续返回旧
chunk，而 manifest 看起来“版本已升”。本脚本把这件事变成发布前硬门禁：

1. assetBase 必须带 7–40 位十六进制 commit，禁止 `@vX.Y.Z` / 分支名；
2. commit 必须存在且是 HEAD 的祖先（防止写了未来/不存在的提交）；
3. 工作区 4 个 JS（vendor + 3 app chunk）必须与 commit 中的同名文件逐字节一致；
4. 与 js/cdn-release.json 的上次发布记录对比：
   - chunk 变了但 commit 没变 → 失败（典型“只移 tag”）；
   - 版本号变了但 commit 没变 → 失败；
   - commit 变了 → 通过。

用法：
    python3 tools/check_cdn_release.py
    python3 tools/check_cdn_release.py --print-commit
退出码：0 通过；1 不一致；2 配置/环境错误。
"""

import hashlib
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "js" / "build-manifest.json"
RECORD = ROOT / "js" / "cdn-release.json"
HEX_RE = re.compile(r"^[0-9a-f]{7,40}$")


def run_git(*args):
    return subprocess.run(
        ["git", *args], cwd=ROOT, text=True, capture_output=True, check=False
    )


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def bundle_files(manifest):
    files = [manifest["bundles"]["vendor"]["file"]]
    files.extend(chunk["file"] for chunk in manifest["bundles"]["app"])
    return files


def main():
    if not MANIFEST.exists():
        print("CDS_RELEASE 0/4：缺少 js/build-manifest.json", file=sys.stderr)
        return 2
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    base = manifest.get("assetBase") or ""
    match = re.search(r"@([^/]+)/?$", base)
    commit = match.group(1) if match else ""

    checks = []

    def check(name, ok, detail=""):
        checks.append((name, bool(ok), detail))

    check("assetBase 使用固定 commit", bool(HEX_RE.match(commit)), commit or "(空)")
    if not HEX_RE.match(commit):
        print(f"CDS_RELEASE 0/{len(checks)}：assetBase 不是固定 commit（{base or '相对路径'}）")
        for name, ok, detail in checks:
            print(f"  {'通过' if ok else '失败'}: {name}（{detail}）")
        return 1

    exists = run_git("cat-file", "-e", f"{commit}^{{commit}}").returncode == 0
    ancestor = exists and run_git("merge-base", "--is-ancestor", commit, "HEAD").returncode == 0
    check("commit 存在且在 HEAD 历史中", exists and ancestor, commit)

    content_ok = True
    content_detail = []
    for rel in bundle_files(manifest):
        work = ROOT / rel
        if not work.exists():
            content_ok = False
            content_detail.append(f"{rel}:工作区缺失")
            continue
        blob = run_git("show", f"{commit}:{rel}")
        if blob.returncode != 0:
            content_ok = False
            content_detail.append(f"{rel}:commit 中缺失")
            continue
        if sha256(work.read_bytes()) != sha256(blob.stdout.encode("utf-8")):
            content_ok = False
            content_detail.append(f"{rel}:内容不一致")
    check("工作区 chunk 与 commit 逐字节一致", content_ok, "；".join(content_detail) or "4 个 JS")

    record_ok = True
    record_detail = "无上次记录（首次）"
    if RECORD.exists():
        try:
            record = json.loads(RECORD.read_text(encoding="utf-8"))
        except Exception as exc:
            record_ok = False
            record_detail = f"记录损坏：{exc}"
        else:
            old_commit = str(record.get("commit", ""))
            old_version = str(record.get("version", ""))
            old_hash = str(record.get("bundleHash", ""))
            current_hash = sha256(
                b"".join((ROOT / rel).read_bytes() for rel in bundle_files(manifest))
            )
            changed = old_hash != current_hash
            same_commit = old_commit == commit
            if changed and same_commit:
                record_ok = False
                record_detail = f"chunk 变了但 commit 未变（{commit}）"
            elif old_version != version and same_commit:
                record_ok = False
                record_detail = f"版本 {old_version}→{version} 但 commit 未变（{commit}）"
            else:
                record_detail = (
                    f"上次 {old_version}@{old_commit[:7]} → "
                    f"本次 {version}@{commit[:7]}，chunk {'已变' if changed else '未变'}"
                )
    check("与上次发布记录对比（禁止只移 tag）", record_ok, record_detail)

    passed = sum(1 for _, ok, _ in checks if ok)
    print(f"CDS_RELEASE {passed}/{len(checks)}")
    for name, ok, detail in checks:
        print(f"  {'通过' if ok else '失败'}: {name}（{detail}）")
    if len(sys.argv) > 1 and sys.argv[1] == "--print-commit" and passed == len(checks):
        print(f"COMMIT={commit}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(main())
