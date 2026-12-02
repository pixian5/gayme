#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""jsDelivr 三个 app chunk 可达性探测（v3.4.86）。

对 manifest 里的 3 个 app chunk，各做 3 轮 HEAD + GET（共 18 次），记录
HTTP 状态与 TTFB（请求发出到首字节）。只做告警，不阻断发版。

用法：
    python3 tools/probe_cdn.py
    python3 tools/probe_cdn.py --json qa-results/cdn-probe.json
退出码：0 永远（配置错误也返回 0，只有 --strict 才非零）。
"""

import argparse
import json
import pathlib
import statistics
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "js" / "build-manifest.json"
QA_RESULTS = ROOT / "qa-results"
ROUNDS = 3
TIMEOUT = 8
RETENTION_DAYS = 7


def request(url, method):
    req = urllib.request.Request(url, method=method, headers={"Cache-Control": "no-cache"})
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            ttfb = (time.perf_counter() - start) * 1000
            if method == "GET":
                resp.read(1)
            return {"status": resp.status, "ttfbMs": round(ttfb, 1)}
    except Exception as exc:
        return {"status": 0, "ttfbMs": None, "error": str(exc)[:160]}


def probe(url, method):
    result = request(url, method)
    # v3.4.87：部分边缘节点对 HEAD 回 405/超时，但 GET 正常。
    # HEAD 失败时降级为 GET 重试一次，并标记 degraded 供验收统计。
    if method == "HEAD" and result["status"] != 200:
        fallback = request(url, "GET")
        if fallback["status"] == 200:
            fallback["degraded"] = True
            fallback["fallback"] = "GET"
            fallback["headError"] = result.get("error") or f"HTTP {result['status']}"
            return fallback
    return result


def cleanup_old_results(retention_days):
    """只清理历史 cdn-probe-*.json；latest 永远保留。"""
    cutoff = time.time() - retention_days * 86400
    removed = []
    for path in QA_RESULTS.glob("cdn-probe-*.json"):
        if path.name == "cdn-probe-latest.json":
            continue
        try:
            if path.stat().st_mtime < cutoff:
                path.unlink()
                removed.append(path.name)
        except OSError:
            pass
    return removed


def parse_args():
    parser = argparse.ArgumentParser(description="jsDelivr 三个 app chunk 可达性探测")
    parser.add_argument("--json", default="", help="结果输出路径")
    parser.add_argument("--strict", action="store_true", help="有失败时返回 1")
    return parser.parse_args()


def main():
    args = parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    chunks = manifest["bundles"]["app"]
    results = []
    for chunk in chunks:
        url = f"{manifest['assetBase'].rstrip('/')}/{chunk['file']}?v={manifest['version']}"
        for round_no in range(1, ROUNDS + 1):
            for method in ("HEAD", "GET"):
                item = probe(url, method)
                item.update({"file": chunk["file"], "round": round_no, "method": method, "url": url})
                results.append(item)
    ok = [r for r in results if r["status"] == 200 and r["ttfbMs"] is not None]
    med = round(statistics.median([r["ttfbMs"] for r in ok]), 1) if ok else None
    by_file = {}
    for chunk in chunks:
        vals = [r["ttfbMs"] for r in ok if r["file"] == chunk["file"]]
        by_file[chunk["file"]] = round(statistics.median(vals), 1) if vals else None
    degraded = [r for r in ok if r.get("degraded")]
    summary = {
        "total": len(results),
        "ok": len(ok),
        "failed": len(results) - len(ok),
        "degraded": len(degraded),
        "timeoutSeconds": TIMEOUT,
        "retentionDays": RETENTION_DAYS,
        "medianTtfbMs": med,
        "byFileMedianTtfbMs": by_file,
        "results": results,
    }
    print(f"CDN_PROBE {len(ok)}/{len(results)} 可达；TTFB 中位 {med if med is not None else 'N/A'}ms；HEAD 降级 GET {len(degraded)} 次")
    for name, value in by_file.items():
        print(f"  {name}: {value if value is not None else 'N/A'}ms")
    if args.json:
        out = pathlib.Path(args.json)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        removed = cleanup_old_results(RETENTION_DAYS)
        if removed:
            print(f"  清理超过 {RETENTION_DAYS} 天的探测历史：{len(removed)} 个")
    return 1 if args.strict and (len(ok) != len(results) or degraded) else 0


if __name__ == "__main__":
    raise SystemExit(main())
