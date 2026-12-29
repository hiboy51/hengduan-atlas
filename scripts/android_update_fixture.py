#!/usr/bin/env python3
"""Local Android debug update source. Only serves stable.json and new.apk on loopback.

    python3 scripts/android_update_fixture.py init
    python3 scripts/android_update_fixture.py publish --apk path/to/app-debug.apk
    python3 scripts/android_update_fixture.py serve --rate-kib 2048

Compile the debug client with https://localhost:18443/stable.json, key.b64 and
res/raw/fixture_ca.pem. After rotating the fixture, rebuild the debug client.
"""

import argparse
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
import secrets
import shutil
import ssl
import subprocess
import tempfile
import threading
import time

from android_update import build_feed, describe, tool


ROOT = Path(__file__).resolve().parents[1] / "dist/update-fixture"
BASE = "https://localhost:18443"
CA = Path("res/raw/fixture_ca.pem")
FILES = (CA, "localhost.pem", "localhost.key", "signer.pem", "key.b64")


def openssl(*args):
    return subprocess.check_output(["openssl", *args], stderr=subprocess.PIPE)


def init(renew):
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    if not renew and all((ROOT / name).is_file() for name in FILES):
        print("保留现有测试源", ROOT)
        return
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        root = Path(temp)
        (root / CA.parent).mkdir(parents=True)
        openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "7",
                "-subj", "/CN=Atlas local debug CA", "-keyout", root / "ca.key", "-out", root / CA,
                "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
                "-addext", "keyUsage=critical,keyCertSign,cRLSign",
                "-addext", "subjectKeyIdentifier=hash")
        openssl("req", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=localhost",
                "-keyout", root / "localhost.key", "-out", root / "localhost.csr")
        extensions = root / "extensions"
        extensions.write_text("subjectAltName=DNS:localhost\nbasicConstraints=critical,CA:FALSE\n"
                              "subjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid:always\n"
                              "extendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature,keyEncipherment\n")
        openssl("x509", "-req", "-in", root / "localhost.csr", "-CA", root / CA, "-CAkey", root / "ca.key",
                "-set_serial", "0x" + secrets.token_hex(16), "-days", "7", "-extfile", extensions,
                "-out", root / "localhost.pem")
        openssl("verify", "-x509_strict", "-CAfile", root / CA, "-verify_hostname", "localhost", root / "localhost.pem")
        openssl("genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048", "-out", root / "signer.pem")
        pub = openssl("pkey", "-in", root / "signer.pem", "-pubout", "-outform", "DER")
        (root / "key.b64").write_bytes(base64.b64encode(pub))
        (ROOT / CA.parent).mkdir(parents=True, exist_ok=True)
        for name in FILES:
            (root / name).replace(ROOT / name)
        (ROOT / "stable.json").unlink(missing_ok=True)
    print(f"已生成 7 天本机测试证书和独立清单密钥。目录 {ROOT}")


def publish(apk, notes):
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        staged = Path(temp) / "new.apk"
        shutil.copyfile(apk, staged)
        signer = tool("apksigner", None)
        info = describe(staged, tool("aapt2", None), signer)
        if info["applicationId"] != "com.hengduan.atlas.debug":
            raise ValueError("只接受 com.hengduan.atlas.debug")
        certs = subprocess.check_output([signer, "verify", "--print-certs", staged], text=True)
        if not re.search(r"^Signer #1 certificate DN: .*CN=Android Debug(?:,|$)", certs, re.M):
            raise ValueError("只接受 Android Debug 证书签名的调试包")
        now = time.time_ns() // 1_000_000
        feed = build_feed(staged, info, BASE + "/new.apk", notes, now, now // 1000, 7, ROOT / "signer.pem", None)
        index = Path(temp) / "stable.json"
        index.write_bytes(feed)
        staged.replace(ROOT / staged.name)
        index.replace(ROOT / index.name)
    print(f"本机测试源 {BASE}/stable.json  {info['versionName']} ({info['versionCode']})  {len(feed)} B")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print(self.log_date_time_string(), fmt % args, flush=True)

    def reject(self, status, size=None):
        self.send_response(status)
        if size is not None:
            self.send_header("Content-Range", f"bytes */{size}")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self):
        self.do_GET(head=True)

    def do_GET(self, head=False):
        apk = self.path == "/new.apk"
        if not apk and (self.path != "/stable.json" or self.server.options.not_found):
            return self.reject(404)
        path = ROOT / ("new.apk" if apk else "stable.json")
        if not path.is_file() or path.is_symlink():
            return self.reject(404)
        with path.open("rb") as stream:
            size = os.fstat(stream.fileno()).st_size
            start, end = 0, size - 1
            partial = apk and "Range" in self.headers and not self.server.options.ignore_range
            if partial:
                match = re.fullmatch(r"bytes=(\d{1,16})-(\d{0,16})", self.headers["Range"])
                if not match:
                    return self.reject(416, size)
                start = int(match[1])
                if match[2]:
                    end = min(end, int(match[2]))
                if start > end:
                    return self.reject(416, size)
            self.send_response(206 if partial else 200)
            if partial:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            if apk:
                self.send_header("Accept-Ranges", "none" if self.server.options.ignore_range else "bytes")
            self.send_header("Content-Type", "application/vnd.android.package-archive" if apk else "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            if head:
                return
            stream.seek(start)
            rate = self.server.options.rate_kib * 1024 if apk else 0
            drop = 0
            if apk:
                with self.server.lock:
                    drop = self.server.options.drop_after_kib * 1024
                    self.server.options.drop_after_kib = 0
            count, began = 0, time.monotonic()
            remaining = end - start + 1
            try:
                while remaining:
                    chunk = stream.read(min(remaining, 64 * 1024, drop - count if drop else remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    count += len(chunk)
                    remaining -= len(chunk)
                    if rate:
                        time.sleep(max(0, began + count / rate - time.monotonic()))
            except (ConnectionError, ssl.SSLError):
                pass
            self.log_message("%s offset=%d bytes=%d %s", self.path, start, count, "interrupted" if remaining else "done")


def serve(args):
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(ROOT / "localhost.pem", ROOT / "localhost.key")
    with ThreadingHTTPServer(("127.0.0.1", 18443), Handler) as server:
        server.socket = tls.wrap_socket(server.socket, server_side=True)
        server.lock = threading.Lock()
        server.options = args
        print(f"测试源 {BASE}/stable.json  监听 127.0.0.1:18443", flush=True)
        server.serve_forever()


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="cmd", required=True)
    setup = commands.add_parser("init")
    setup.add_argument("--renew", action="store_true", help="更换证书和清单密钥，需重新打调试包")
    publish_cmd = commands.add_parser("publish")
    publish_cmd.add_argument("--apk", required=True, type=Path)
    publish_cmd.add_argument("--notes", default="验证覆盖安装和阅读位置恢复。")
    server = commands.add_parser("serve")
    server.add_argument("--not-found", action="store_true", help="清单始终返回 404")
    server.add_argument("--rate-kib", type=int, default=0, help="限制每秒 APK 下载 KiB，0 为不限速")
    server.add_argument("--drop-after-kib", type=int, default=0, help="首次下载传输指定 KiB 后断开")
    server.add_argument("--ignore-range", action="store_true", help="始终返回完整 APK")
    args = parser.parse_args()
    try:
        if ROOT.is_symlink():
            raise ValueError("测试目录不能是符号链接")
        if args.cmd == "init":
            init(args.renew)
        elif not all((ROOT / name).is_file() for name in FILES):
            raise ValueError("请先运行 init")
        elif args.cmd == "publish":
            publish(args.apk, args.notes)
        elif args.drop_after_kib < 0 or args.rate_kib < 0:
            raise ValueError("速率和中断位置须为非负整数")
        else:
            serve(args)
    except KeyboardInterrupt:
        pass
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
