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
import re
import statistics
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "js" / "build-manifest.json"
QA_RESULTS = ROOT / "qa-results"
HISTORY = QA_RESULTS / "cdn-probe-history.json"
TREND = QA_RESULTS / "cdn-probe-trend.md"
TZ = ZoneInfo("Asia/Shanghai")
ROUNDS = 3
TIMEOUT = 8
RETENTION_DAYS = 7
ARCHIVE_RE = re.compile(r"cdn-probe-(\d{8})\.json$")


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


def local_today():
    return datetime.now(TZ).date()


def archive_name(day=None):
    return f"cdn-probe-{(day or local_today()).strftime('%Y%m%d')}.json"


def load_json(path, fallback):
    try:
        return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except Exception:
        return fallback


def consecutive_failures(items):
    """从历史末尾往前数连续失败轮数；failed>0 即失败。"""
    count = 0
    for item in reversed(items):
        failed = item.get("failed", item.get("ok", 0) == 0 and 1 or 0)
        if failed:
            count += 1
        else:
            break
    return count


def alert_text(items):
    n = consecutive_failures(items)
    if n >= 3:
        return f"CDN_ALERT triggered consecutive={n} threshold=3（仅告警，不自动切换）"
    return f"CDN_ALERT none consecutive={n} threshold=3"


def cleanup_old_results(retention_days):
    """按日归档保留 retention_days 天；latest / history / trend 永远保留。"""
    cutoff_day = local_today() - timedelta(days=retention_days - 1)
    cutoff_ts = time.time() - retention_days * 86400
    removed = []
    for path in QA_RESULTS.glob("cdn-probe-*.json"):
        name = path.name
        if name in ("cdn-probe-latest.json", "cdn-probe-history.json"):
            continue
        match = ARCHIVE_RE.match(name)
        try:
            if match:
                day = datetime.strptime(match.group(1), "%Y%m%d").date()
                if day < cutoff_day:
                    path.unlink()
                    removed.append(name)
            elif path.stat().st_mtime < cutoff_ts:
                path.unlink()
                removed.append(name)
        except OSError:
            pass
    return removed


def archive_summary(summary):
    path = QA_RESULTS / archive_name()
    payload = dict(summary)
    payload["archiveDate"] = local_today().isoformat()
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


def append_history(summary):
    history = load_json(HISTORY, [])
    if not isinstance(history, list):
        history = []
    history.append({
        "at": datetime.now(TZ).isoformat(timespec="seconds"),
        "total": summary["total"],
        "ok": summary["ok"],
        "failed": summary["failed"],
        "degraded": summary["degraded"],
        "medianTtfbMs": summary["medianTtfbMs"],
    })
    history = history[-30:]
    HISTORY.write_text(json.dumps(history, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return history


def trend_rows(days=RETENTION_DAYS):
    today = local_today()
    rows = []
    for offset in range(days - 1, -1, -1):
        day = today - timedelta(days=offset)
        path = QA_RESULTS / archive_name(day)
        data = load_json(path, None) if path.exists() else None
        rows.append({
            "date": day.isoformat(),
            "ok": data.get("ok") if data else None,
            "total": data.get("total") if data else None,
            "failed": data.get("failed") if data else None,
            "degraded": data.get("degraded") if data else None,
            "medianTtfbMs": data.get("medianTtfbMs") if data else None,
        })
    return rows


def write_trend(rows):
    lines = [
        f"# CDN 探测 {len(rows)} 天趋势（截至 {local_today().isoformat()}，Asia/Shanghai）",
        "",
        "| 日期 | 可达 | 失败 | 降级 | TTFB 中位 |",
        "|---|---:|---:|---:|---:|",
    ]
    for row in rows:
        if row["ok"] is None:
            lines.append(f"| {row['date']} | — | — | — | 无归档 |")
        else:
            lines.append(
                f"| {row['date']} | {row['ok']}/{row['total']} | {row['failed']} | "
                f"{row['degraded']} | {row['medianTtfbMs']}ms |"
            )
    lines.append("")
    lines.append("> 归档文件：`qa-results/cdn-probe-YYYYMMDD.json`；保留 7 天，缺失日期不补造。")
    text = "\n".join(lines)
    TREND.write_text(text + "\n", encoding="utf-8")
    return text


def parse_args():
    parser = argparse.ArgumentParser(description="jsDelivr 三个 app chunk 可达性探测")
    parser.add_argument("--json", default="", help="latest 结果输出路径")
    parser.add_argument("--strict", action="store_true", help="有失败或降级时返回 1")
    parser.add_argument("--trend", action="store_true", help="只输出 7 天趋势表，不发请求")
    parser.add_argument("--alert-dry-run", action="store_true", help="只评估历史告警，不发请求")
    parser.add_argument("--history", default="", help="告警干跑使用的历史 JSON 路径")
    parser.add_argument("--qa-dir", default="", help="覆盖 qa-results 目录（仅测试夹具用，默认仓库 qa-results）")
    return parser.parse_args()


def main():
    args = parse_args()
    if args.qa_dir:
        global QA_RESULTS, HISTORY, TREND
        QA_RESULTS = pathlib.Path(args.qa_dir)
        QA_RESULTS.mkdir(parents=True, exist_ok=True)
        HISTORY = QA_RESULTS / "cdn-probe-history.json"
        TREND = QA_RESULTS / "cdn-probe-trend.md"
    if args.trend:
        text = write_trend(trend_rows())
        print(text)
        return 0
    if args.alert_dry_run:
        history = load_json(args.history or HISTORY, [])
        if not isinstance(history, list):
            history = []
        print(alert_text(history))
        return 0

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
        "generatedAt": datetime.now(TZ).isoformat(timespec="seconds"),
        "archiveDate": local_today().isoformat(),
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
    archive_summary(summary)
    history = append_history(summary)
    write_trend(trend_rows())
    removed = cleanup_old_results(RETENTION_DAYS)
    if removed:
        print(f"  清理超过 {RETENTION_DAYS} 天的探测历史：{len(removed)} 个")
    print("  " + alert_text(history))
    return 1 if args.strict and (len(ok) != len(results) or degraded) else 0


if __name__ == "__main__":
    raise SystemExit(main())
