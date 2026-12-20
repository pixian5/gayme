#!/usr/bin/env python3
"""离线假站点：只为 tools/verify_release.sh 的回归测试而生。

为什么需要它：v3.5.183–v3.5.187 给自检脚本加了 [4b] 逐字节核对、000 重试、known 明细等分支，
每加一段都靠「真线上跑一轮」验证，既慢又要看入口脸色（随机丢连接）。有了这个假站点，
本地 2 秒内就能把整轮自检跑完，专门用来测脚本本身的分支。

设计要点：
- 只暴露白名单路径（首页 / VERSION / health / js / css / sw.js），其余一律 404——
  敏感路径（server/、tests/、tools/、docs/、经验/、文档索引.md）因此在假站点上也是 404，
  正好走「404 通过」这一支。
- 响应头带 X-Frame-Options 与 CSP frame-ancestors 'self'，与线上 nginx 一致；
  头名用 HTTP/2 风格小写，脚本里对此已有 tolower 处理。
- /api/health 现读仓库 VERSION，字段与线上账号服务同形（ok / database / version）。
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# 白名单：路径前缀 → 本地文件相对路径（与线上产物同构）
EXACT = {
    "/": "index.html",
    "/index.html": "index.html",
    "/sw.js": "sw.js",
    "/VERSION": "VERSION",
}
PREFIX = ("/js/", "/css/")

# 仓库里真实存在、但线上必须 404 的路径（部署只发布产物，不发布源码与文档）
SENSITIVE = (
    "/server/", "/tests/", "/tools/", "/docs/", "/经验/", "/.github/",
    "/文档索引.md", "/README.md", "/package.json",
)


def version():
    with open(os.path.join(ROOT, "VERSION"), encoding="utf-8") as fh:
        return fh.read().strip()


# 抖动模式：FAKE_DROP_EVERY=N 表示「每隔 N 个请求直接断连（不返回任何字节）」，
# 用来离线复现线上入口层丢连接（curl 得到 000），验证脚本的重试与 000→known 分流。
# 默认 0 = 不抖。
DROP_EVERY = int(os.environ.get("FAKE_DROP_EVERY", "0") or 0)
# 假绿模式：FAKE_EMPTY_ONCE=/js/main.bundle.js 表示该路径第一次请求回 200 但 0 字节，
# 之后恢复正常。用来验证 4b 的「非空」护栏——200 但空体绝不能被读成「与本地一致」。
EMPTY_ONCE = os.environ.get("FAKE_EMPTY_ONCE", "")
# FAKE_EMPTY_ALWAYS=/js/main.bundle.js：该路径每次请求都回 200 + 0 字节（永不恢复），
# 用来证明 4b 的护栏在重试耗尽后一定判失败，而不是把空体读成「一致」。
EMPTY_ALWAYS = os.environ.get("FAKE_EMPTY_ALWAYS", "")
# FAKE_DROP_FIRST=1：每个路径的「第一次」请求断连，之后正常。
# 与 FAKE_DROP_EVERY 相比：确定性更好、耗时更短（每条路径只需重试一次），
# 且照样逐一验证每个取数点的重试，不会因为随机丢得多把整轮拖到几分钟。
DROP_FIRST = os.environ.get("FAKE_DROP_FIRST", "") == "1"
# 只让指定路径首请求断连（逗号分隔）；留空表示全部路径。
# 起因：全路径断连虽覆盖最全，但每次断连 curl 要等一轮超时，离线回归被拖到 30s；
# 只挑「首段版本 + 4b 里最大的产物」两条，就足以证明 000 会被重试吸收。
DROP_FIRST_PATHS = [p.strip() for p in os.environ.get("FAKE_DROP_FIRST_PATHS", "").split(",") if p.strip()]
_first_seen = set()
_emptied = {"done": False}
_seen = {"n": 0}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _log_message(self, *_args):  # 静音：回归测试不需要访问日志
        pass

    def _send(self, code, body=b"", ctype="text/html; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Content-Security-Policy", "frame-ancestors 'self'")
        self.end_headers()
        if body:
            self.wfile.write(body)

    def _resolve(self, path):
        if path.startswith(SENSITIVE):
            return None
        rel = EXACT.get(path)
        if rel is None and path.startswith(PREFIX):
            rel = path.lstrip("/")
        if rel is None:
            return None
        full = os.path.join(ROOT, rel)
        return full if os.path.isfile(full) else None

    def _serve(self, write_body):
        path = self.path.split("?", 1)[0]
        if path == "/api/health":
            body = json.dumps(
                {"ok": True, "service": "gayme-account", "version": version(), "database": "ok"},
                ensure_ascii=False,
            ).encode()
            self._send(200, body if write_body else b"", "application/json; charset=utf-8")
            return
        full = self._resolve(path)
        if full is None:
            self._send(404, b"not found" if write_body else b"")
            return
        with open(full, "rb") as fh:
            body = fh.read()
        if full.endswith("index.html"):
            # 线上账号开关是同源（content 为空）；仓库里为了本地不带账号写成 off。
            # 4b 只比对 js/css/sw 的字节，改写 index.html 不影响它。
            body = body.replace(b'name="gayme-account-api" content="off"',
                                b'name="gayme-account-api" content=""')
        ctype = "application/javascript; charset=utf-8"
        if full.endswith(".css"):
            ctype = "text/css; charset=utf-8"
        elif full.endswith(".html"):
            ctype = "text/html; charset=utf-8"
        self._send(200, body if write_body else b"", ctype)

    def _maybe_empty(self, path):
        """假绿模式：命中路径的首次请求返回 200 + 0 字节。"""
        if EMPTY_ALWAYS and path == EMPTY_ALWAYS:
            pass  # 永不恢复：每次都是空体
        elif not EMPTY_ONCE or _emptied["done"] or path != EMPTY_ONCE:
            return False
        else:
            _emptied["done"] = True
        self.send_response(200)
        self.send_header("Content-Type", "application/javascript; charset=utf-8")
        self.send_header("Content-Length", "0")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Content-Security-Policy", "frame-ancestors 'self'")
        self.end_headers()
        return True

    def _maybe_drop(self, path=""):
        """抖动模式下断连：关闭 socket 且不回任何响应，curl 会得到 000。"""
        if DROP_FIRST:
            if DROP_FIRST_PATHS and path not in DROP_FIRST_PATHS:
                return False
            if path in _first_seen:
                return False
            _first_seen.add(path)
            try:
                self.close_connection = True
                self.connection.close()
            except Exception:
                pass
            return True
        if DROP_EVERY <= 0:
            return False
        _seen["n"] += 1
        if _seen["n"] % DROP_EVERY == 0:
            try:
                self.close_connection = True
                self.connection.close()
            except Exception:
                pass
            return True
        return False

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if not self._maybe_drop(path) and not self._maybe_empty(path):
            self._serve(True)

    def do_HEAD(self):
        if not self._maybe_drop(self.path.split("?", 1)[0]):
            self._serve(False)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(srv.server_address[1], flush=True)  # 第一行回传端口，供 shell 读取
    srv.serve_forever()


if __name__ == "__main__":
    main()
