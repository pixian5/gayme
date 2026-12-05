#!/usr/bin/env bash
# TLS 成本测量：TLS 版本、RTT 数、证书链级数、会话复用、0-RTT、二次连接耗时。
# 只读探测，不改线上；默认在盒子内运行，也可在任意能访问公网的机器运行。
set -uo pipefail

HOST="${TLS_COST_HOST:-8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech}"
SAMPLES="${TLS_COST_SAMPLES:-7}"
TIMEOUT="${TLS_COST_TIMEOUT:-10}"

command -v python3 >/dev/null 2>&1 || { echo "TLS COST | error python3 missing"; exit 1; }
command -v openssl >/dev/null 2>&1 || { echo "TLS COST | error openssl missing"; exit 1; }

python3 - "$HOST" "$SAMPLES" "$TIMEOUT" <<'PY'
# -*- coding: utf-8 -*-
# 只用标准库 + openssl CLI；所有连接串行，避免并发把 RTT 测花。
import base64
import os
import re
import socket
import ssl
import statistics
import subprocess
import sys
import tempfile
import time

HOST = sys.argv[1]
SAMPLES = max(2, int(sys.argv[2]))
TIMEOUT = float(sys.argv[3])
PORT = 443
REQ = f"GET / HTTP/1.1\r\nHost: {HOST}\r\nConnection: close\r\n\r\n".encode()


def ctx13():
    """固定 TLS 1.3，避免服务端/客户端降级到 1.2 影响对比。"""
    c = ssl.create_default_context()
    c.minimum_version = ssl.TLSVersion.TLSv1_3
    c.maximum_version = ssl.TLSVersion.TLSv1_3
    return c


def connect(ip, session=None, group=None, ctx=None):
    """建一条连接并读完响应；返回 TCP/TLS/请求耗时、会话和证书链。"""
    c = ctx or ctx13()
    if group:
        # 强制指定密钥交换组，用来验证 HelloRetryRequest 是否多花一个 RTT。
        c = ctx13()
        c.set_ecdh_curve(group)
    t0 = time.perf_counter()
    raw = socket.create_connection((ip, PORT), timeout=TIMEOUT)
    t1 = time.perf_counter()
    s = c.wrap_socket(raw, server_hostname=HOST, session=session)
    t2 = time.perf_counter()
    s.sendall(REQ)
    body = b""
    while True:
        try:
            chunk = s.recv(65536)
        except ssl.SSLZeroReturnError:
            break
        if not chunk:
            break
        body += chunk
    t3 = time.perf_counter()
    info = {
        "tcp_ms": (t1 - t0) * 1000.0,
        "tls_ms": (t2 - t1) * 1000.0,
        "req_ms": (t3 - t2) * 1000.0,
        "bytes": len(body),
        "reused": s.session_reused,
        "version": s.version() or "NA",
        "cipher": (s.cipher() or ("NA",))[0],
        "session": s.session,
        "chain": list(s.get_unverified_chain()) if hasattr(s, "get_unverified_chain") else [],
    }
    s.close()
    return info


def med(values):
    return statistics.median(values) if values else 0.0


def openssl_chain_lens(ip):
    """Python 没有 get_unverified_chain 时的兜底：从 -showcerts 数证书并算 DER 字节。"""
    try:
        out = subprocess.run(
            ["openssl", "s_client", "-showcerts", "-connect", f"{ip}:{PORT}", "-servername", HOST],
            input=b"", stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=TIMEOUT + 10,
        ).stdout.decode("utf-8", "replace")
        blocks = re.findall(r"-----BEGIN CERTIFICATE-----(.*?)-----END CERTIFICATE-----", out, re.S)
        lens = []
        for block in blocks:
            try:
                lens.append(len(base64.b64decode(re.sub(r"\s+", "", block))))
            except Exception:
                pass
        return lens
    except Exception:
        return []


def resolve_ips():
    ips = []
    for family, _, _, _, sockaddr in socket.getaddrinfo(HOST, PORT, socket.AF_INET, socket.SOCK_STREAM):
        ip = sockaddr[0]
        if ip not in ips:
            ips.append(ip)
    return ips


def openssl_brief(ip):
    """从 openssl -brief 里取实际密钥交换组（Python ssl 不直接暴露）。"""
    try:
        out = subprocess.run(
            ["openssl", "s_client", "-connect", f"{ip}:{PORT}", "-servername", HOST, "-tls1_3", "-brief"],
            input=b"", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=TIMEOUT + 5,
        ).stdout.decode("utf-8", "replace")
        m = re.search(r"(?:Peer|Server) Temp Key:\s*(.+)", out)
        return m.group(1).strip() if m else "NA"
    except Exception:
        return "NA"


def ticket_info(ip):
    """单独做一次带 HTTP 请求的握手拿 session ticket，再读 0-RTT 能力。"""
    ticket = "NA"
    max_early = "NA"
    try:
        with tempfile.TemporaryDirectory() as td:
            sess_file = os.path.join(td, "sess.pem")
            subprocess.run(
                ["openssl", "s_client", "-connect", f"{ip}:{PORT}", "-servername", HOST,
                 "-tls1_3", "-sess_out", sess_file, "-quiet"],
                input=REQ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                timeout=TIMEOUT + 10,
            )
            out = subprocess.run(
                ["openssl", "sess_id", "-in", sess_file, "-noout", "-text"],
                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=5,
            ).stdout.decode("utf-8", "replace")
            m = re.search(r"TLS session ticket lifetime hint:\s*(\d+)", out)
            if m:
                ticket = m.group(1)
            m = re.search(r"Max Early Data:\s*(\d+)", out)
            if m:
                max_early = m.group(1)
    except Exception:
        pass
    return ticket, max_early


def main():
    ips = resolve_ips()
    if not ips:
        print("TLS COST | version NA | rtt NA | chain NA | resumption n | 2nd-conn NAms | save NAms")
        return 1

    ip = ips[0]
    base_ctx = ctx13()
    # 先做一次完整握手拿 session/证书链；之后按“full -> resume”成对交替，
    # 抵消边缘负载随时间漂移造成的假收益。
    first = connect(ip, ctx=base_ctx)
    chain_lens = [len(x) for x in first["chain"]]
    if not chain_lens:
        chain_lens = openssl_chain_lens(ip)
    session = first["session"]
    pairs = []
    for _ in range(SAMPLES):
        full = connect(ip, ctx=base_ctx)
        resumed = connect(ip, session, ctx=base_ctx) if session else full
        pairs.append((full, resumed))
    fulls = [p[0] for p in pairs]
    resumed = [p[1] for p in pairs]
    same_reused = sum(1 for x in resumed if x["reused"])

    # 跨边缘：ticket 是节点本地的，换 IP 后大概率 New；每个其他 IP 测 SAMPLES 次。
    cross = []
    for other in ips[1:]:
        if session:
            cross.extend(connect(other, session, ctx=base_ctx) for _ in range(SAMPLES))
    cross_reused = sum(1 for x in cross if x["reused"])

    # 强制 P-256：若明显快于默认，说明默认发生了 HelloRetryRequest（多一个 RTT）。
    p256 = [connect(ip, group="prime256v1") for _ in range(max(2, SAMPLES // 2 + 1))]

    full_tls = med([x["tls_ms"] for x in fulls])
    resumed_tls = med([x["tls_ms"] for x in resumed]) if resumed else full_tls
    p256_tls = med([x["tls_ms"] for x in p256])
    # 成对差值的中位数：正数才是真省；小于 10ms 视为抖动（实测同档抖动约 ±12ms）。
    save = med([f["tls_ms"] - r["tls_ms"] for f, r in pairs])
    if save < 10.0:
        save = 0.0
    hrr = 1 if (full_tls - p256_tls) > 30.0 else 0
    rtt = 2 if hrr else 1

    group = openssl_brief(ip)
    ticket, max_early = ticket_info(ip)

    version = first["version"].replace("TLSv", "")
    chain_count = len(chain_lens)
    chain_total = sum(chain_lens)
    root_bytes = chain_lens[-1] if len(chain_lens) >= 3 else 0
    # 按当前边缘正文吞吐约 72KB/s 粗算根证书字节的传输成本；仅量级参考。
    root_ms = root_bytes / (72 * 1024) * 1000 if root_bytes else 0.0

    print(
        f"TLS COST | version {version} | rtt {rtt} | chain {chain_count} | "
        f"resumption {'y' if same_reused else 'n'} | 2nd-conn {resumed_tls:.1f}ms | save {save:.1f}ms"
    )
    print(
        f"DETAIL | cipher {first['cipher']} | key {group} | hrr {'y' if hrr else 'n'} | "
        f"0rtt {'y' if max_early not in ('NA', '0') else 'n'} | ticket {ticket}s | "
        f"same-ip {same_reused}/{len(resumed)} | cross-ip {cross_reused}/{len(cross)} | "
        f"chain_bytes {chain_total} ({'+'.join(map(str, chain_lens))}) | "
        f"root_drop {root_bytes}B (~{root_ms:.0f}ms @72KB/s) | "
        f"full_tls {full_tls:.1f}ms | p256_tls {p256_tls:.1f}ms | "
        f"tcp {med([x['tcp_ms'] for x in fulls]):.1f}ms | req {med([x['req_ms'] for x in fulls]):.1f}ms"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
PY
