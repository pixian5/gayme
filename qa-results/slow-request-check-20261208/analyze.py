#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""慢请求检查证据复算脚本（只读，不改线上/产品代码）。

输入均为本目录原始日志/采样：
- account-24h.txt：sakura-account 24 小时日志
- direct.csv：北京直连（curl --noproxy '*'）10 次 × 7 路径
- web-last5000.txt：sakura-web 最近 5000 行访问日志（含少量 error 行）
- edge-ttfb.tsv / probe-history.tsv / wake.txt：盒内历史探针
- real-boot.json：真实 Chromium 首屏采样

输出：
- analysis.txt：人读摘要
- summary.json：机器可读结论
"""
import csv
import json
import re
import statistics
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def pct(values, p):
    """线性插值分位数；空列表返回 None。"""
    if not values:
        return None
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    pos = (len(ordered) - 1) * p
    low = int(pos)
    high = min(low + 1, len(ordered) - 1)
    frac = pos - low
    return ordered[low] * (1 - frac) + ordered[high] * frac


def ms(value):
    return None if value is None else round(value, 1)


def parse_account():
    """解析账号日志：[ISO] METHOD path status Nms。"""
    pattern = re.compile(r"^\[([^\]]+)\] (\S+) (\S+) (\d{3}) (\d+)ms$")
    rows = []
    for line in (ROOT / "account-24h.txt").read_text(errors="replace").splitlines():
        match = pattern.match(line.strip())
        if match:
            rows.append({
                "time": match.group(1),
                "method": match.group(2),
                "path": match.group(3),
                "status": int(match.group(4)),
                "ms": int(match.group(5)),
            })
    durations = [row["ms"] for row in rows]
    endpoints = []
    for key in sorted({(row["method"], row["path"]) for row in rows}):
        subset = [row["ms"] for row in rows if (row["method"], row["path"]) == key]
        endpoints.append({
            "method": key[0],
            "path": key[1],
            "count": len(subset),
            "p50": ms(statistics.median(subset)),
            "p95": ms(pct(subset, 0.95)),
            "max": max(subset),
        })
    top = sorted(rows, key=lambda row: row["ms"], reverse=True)[:10]
    return {
        "count": len(rows),
        "timeRange": [rows[0]["time"], rows[-1]["time"]] if rows else None,
        "status": dict(Counter(row["status"] for row in rows)),
        "methods": dict(Counter(row["method"] for row in rows)),
        "latencyMs": {
            "p50": ms(statistics.median(durations)),
            "p95": ms(pct(durations, 0.95)),
            "p99": ms(pct(durations, 0.99)),
            "max": max(durations),
            "mean": ms(statistics.mean(durations)),
        },
        "thresholds": {
            "gte500": sum(1 for value in durations if value >= 500),
            "gte100": sum(1 for value in durations if value >= 100),
            "gte50": sum(1 for value in durations if value >= 50),
            "gte10": sum(1 for value in durations if value >= 10),
        },
        "top": top,
        "endpoints": endpoints,
    }


def parse_direct():
    """解析北京直连采样；tls 列是 time_appconnect 累计值，不是 TLS 增量。"""
    rows = []
    with (ROOT / "direct.csv").open() as handle:
        for row in csv.DictReader(handle):
            rows.append({
                "path": row["path"],
                "code": int(row["code"]),
                "dns": float(row["dns"]),
                "connect": float(row["connect"]),
                "tls": float(row["tls"]),
                "ttfb": float(row["ttfb"]),
                "total": float(row["total"]),
                "bytes": int(row["bytes"]),
            })
    paths = []
    for path in sorted({row["path"] for row in rows}):
        subset = [row for row in rows if row["path"] == path]
        paths.append({
            "path": path,
            "count": len(subset),
            "code": dict(Counter(row["code"] for row in subset)),
            "dnsP50": round(statistics.median(row["dns"] for row in subset), 3),
            "connectP50": round(statistics.median(row["connect"] for row in subset), 3),
            "appconnectP50": round(statistics.median(row["tls"] for row in subset), 3),
            "tlsDeltaP50": round(statistics.median(row["tls"] - row["connect"] for row in subset), 3),
            "ttfbP50": round(statistics.median(row["ttfb"] for row in subset), 3),
            "ttfbP95": round(pct([row["ttfb"] for row in subset], 0.95), 3),
            "totalP50": round(statistics.median(row["total"] for row in subset), 3),
            "totalP95": round(pct([row["total"] for row in subset], 0.95), 3),
            "bytes": subset[0]["bytes"],
        })
    return {"count": len(rows), "paths": paths}


def parse_edge():
    """盒内历史边缘 TTFB（从盒子测公网域名，含边缘/链路）。"""
    rows = []
    with (ROOT / "edge-ttfb.tsv").open() as handle:
        for row in csv.DictReader(handle, delimiter="\t"):
            rows.append({
                "time": row["time"],
                "dns": float(row["dns_ms"]),
                "tcp": float(row["tcp_ms"]),
                "tls": float(row["tls_ms"]),
                "ttfb": float(row["ttfb_ms"]),
                "total": float(row["total_ms"]),
            })
    def stats(key):
        values = [row[key] for row in rows]
        return {"p50": ms(statistics.median(values)), "p95": ms(pct(values, 0.95)), "max": ms(max(values))}
    top = sorted(rows, key=lambda row: row["ttfb"], reverse=True)[:15]
    return {
        "count": len(rows),
        "timeRange": [rows[0]["time"], rows[-1]["time"]],
        "dns": stats("dns"),
        "tcp": stats("tcp"),
        "tls": stats("tls"),
        "ttfb": stats("ttfb"),
        "total": stats("total"),
        "top": top,
    }


def parse_probe():
    rows = []
    with (ROOT / "probe-history.tsv").open() as handle:
        for row in csv.DictReader(handle, delimiter="\t"):
            try:
                rows.append({"time": row["time"], "ttfb": float(row["ttfb_ms"]), "result": row["result"]})
            except (TypeError, ValueError):
                continue
    values = [row["ttfb"] for row in rows]
    return {
        "count": len(rows),
        "p50": ms(statistics.median(values)),
        "p95": ms(pct(values, 0.95)),
        "max": ms(max(values)),
        "results": dict(Counter(row["result"] for row in rows)),
        "last": rows[-5:],
    }


def parse_wake():
    values = []
    for line in (ROOT / "wake.txt").read_text(errors="replace").splitlines():
        parts = line.split("\t")
        if len(parts) >= 4 and parts[1] == "200":
            try:
                values.append(float(parts[2]) * 1000)
            except ValueError:
                pass
    return {
        "count": len(values),
        "p50ms": round(statistics.median(values), 2) if values else None,
        "p95ms": round(pct(values, 0.95), 2) if values else None,
        "maxms": round(max(values), 2) if values else None,
    }


def parse_web():
    """解析 nginx access；error/warn 行不计入状态分布。

    原始 web-last5000.txt 含客户端 IP，不入库；仓库只保留脱敏后的
    web-summary.json。原始文件存在时优先从原始日志复算。
    """
    source = ROOT / "web-last5000.txt"
    if not source.exists():
        return json.loads((ROOT / "web-summary.json").read_text())
    pattern = re.compile(
        r'^(\S+) - \S+ \[([^]]+)\] "([^"]*)" (\d{3}) (\d+|-) "([^"]*)" "([^"]*)"'
    )
    rows = []
    for line in source.read_text(errors="replace").splitlines():
        match = pattern.match(line.strip())
        if not match:
            continue
        request = match.group(3).split()
        rows.append({
            "time": match.group(2),
            "method": request[0] if request else "",
            "path": request[1] if len(request) > 1 else "",
            "status": int(match.group(4)),
            "bytes": int(match.group(5)) if match.group(5).isdigit() else 0,
        })
    paths = Counter((row["method"], row["path"]) for row in rows)
    largest = sorted(rows, key=lambda row: row["bytes"], reverse=True)[:10]
    return {
        "accessRows": len(rows),
        "timeRange": [rows[0]["time"], rows[-1]["time"]] if rows else None,
        "status": dict(Counter(row["status"] for row in rows)),
        "topPaths": [{"method": key[0], "path": key[1], "count": count} for key, count in paths.most_common(12)],
        "largest": largest,
        "serverErrors": [row for row in rows if row["status"] >= 500],
    }


def parse_real_boot():
    text = (ROOT / "real-boot.json").read_text(errors="replace")
    end = text.rfind("\n}")
    data = json.loads(text[:end + 2])
    resources = []
    for item in sorted(data.get("resources", []), key=lambda row: row.get("start", 0)):
        resources.append({
            "name": item.get("name", "").split("/")[-1],
            "start": round(item.get("start", 0), 1),
            "duration": round(item.get("duration", 0), 1),
            "transfer": item.get("transfer"),
        })
    return {
        "ttfb": round(data.get("ttfb", 0), 1),
        "html": round(data.get("html", 0), 1),
        "js": round(data.get("js", 0), 1),
        "lcp": round(data.get("lcp", 0), 1),
        "bootHidden": round(data.get("bootHidden", 0), 1),
        "resourceCount": data.get("resourceCount"),
        "resources": resources,
    }


def main():
    account = parse_account()
    direct = parse_direct()
    edge = parse_edge()
    probe = parse_probe()
    wake = parse_wake()
    web = parse_web()
    boot = parse_real_boot()

    summary = {
        "version": "3.5.63",
        "build": "3.5.63-15e15631",
        "verdict": "NO_APP_SLOW_REQUEST",
        "bottleneckLayer": "trans-pacific-network + instabox-edge",
        "account": account,
        "beijingDirect": direct,
        "boxEdgeHistory": edge,
        "boxProbe": probe,
        "boxWake": wake,
        "webRecent": web,
        "realBoot": boot,
    }
    (ROOT / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n")

    lines = [
        "SLOW REQUEST SUMMARY | v3.5.63",
        f"account | n={account['count']} | p50={account['latencyMs']['p50']}ms | p95={account['latencyMs']['p95']}ms | p99={account['latencyMs']['p99']}ms | max={account['latencyMs']['max']}ms | gte500={account['thresholds']['gte500']}",
        "account status | " + " ".join(f"{key}={value}" for key, value in sorted(account["status"].items())),
        f"account slowest | {account['top'][0]['time']} {account['top'][0]['method']} {account['top'][0]['path']} {account['top'][0]['status']} {account['top'][0]['ms']}ms",
        "beijing direct | " + " | ".join(
            f"{row['path']} ttfb={row['ttfbP50']}s total={row['totalP50']}s" for row in direct["paths"]
        ),
        f"box edge | n={edge['count']} | tcp={edge['tcp']['p50']}ms | tls={edge['tls']['p50']}ms | ttfb p50={edge['ttfb']['p50']}ms p95={edge['ttfb']['p95']}ms max={edge['ttfb']['max']}ms | total p50={edge['total']['p50']}ms p95={edge['total']['p95']}ms",
        f"box probe | n={probe['count']} | ttfb p50={probe['p50']}ms p95={probe['p95']}ms max={probe['max']}ms | {probe['results']}",
        f"box wake | n={wake['count']} | p50={wake['p50ms']}ms p95={wake['p95ms']}ms max={wake['maxms']}ms",
        f"web recent | n={web['accessRows']} | status={web['status']}",
        f"real boot | ttfb={boot['ttfb']}ms js={boot['js']}ms lcp={boot['lcp']}ms bootHidden={boot['bootHidden']}ms resources={boot['resourceCount']}",
        "real boot resources | " + " | ".join(
            f"{row['name']} start={row['start']} dur={row['duration']}" for row in boot["resources"]
        ),
    ]
    (ROOT / "analysis.txt").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
