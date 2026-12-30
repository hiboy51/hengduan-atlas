#!/usr/bin/env python3
"""Debug-only HTTPS update source. Primary and mirror share one loopback listener.

    python3 scripts/android_update_fixture.py init
    python3 scripts/android_update_fixture.py publish --apk path/to/app-debug.apk
    python3 scripts/android_update_fixture.py add
    python3 scripts/android_update_fixture.py publish --channel rc --rc-number 1 --apk path/to/rc-debug.apk
    python3 scripts/android_update_fixture.py serve --rate-kib 2048

Publish again while serving to change either channel. Use --site primary or
--site mirror to stage different revisions. Only the expected APK and feed
paths are served. The fixture stores its own list, independent of production.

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

from android_channels import (
    CHANNELS, LOCAL as BASE, VERSION, add_list_commands, make_body, manage_list, private_lock, sign_feed,
)


ROOT = Path(__file__).resolve().parents[1] / "dist/update-fixture"
APK = re.compile(rf"Hengduan-Atlas-{VERSION}-[1-9][0-9]{{0,9}}\.apk")
CA = Path("res/raw/fixture_ca.pem")
FILES = (CA, "localhost.pem", "localhost.key", "signer.pem", "key.b64")


def openssl(*args):
    return subprocess.check_output(["openssl", *args], stderr=subprocess.PIPE)


def init(renew):
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    (ROOT / "mirror").mkdir(mode=0o700, exist_ok=True)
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
        for site in (ROOT, ROOT / "mirror"):
            for channel in CHANNELS:
                (site / f"{channel}.json").unlink(missing_ok=True)
    print(f"已生成 7 天本机测试证书和独立清单密钥。目录 {ROOT}")


def publish(args):
    sites = {"primary": ROOT, "mirror": ROOT / "mirror"}
    chosen = list(sites.values()) if args.site == "both" else [sites[args.site]]
    private = ROOT / "private"
    with private_lock(private), tempfile.TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp)
        now = time.time_ns() // 1_000_000
        revision = now if args.revision is None else args.revision
        body = make_body(args, stage, private, revision, now // 1000, debug=True)
        feed = sign_feed(body, ROOT / "signer.pem", ROOT / "key.b64")
        index = stage / f"{args.channel}.json"
        index.write_bytes(feed)
        # Duplicate before replacing either feed. Tests can corrupt one copy in isolation.
        files = []
        if body["state"] == "release":
            files.append(stage / body["url"].rsplit("/", 1)[1])
        files.append(index)
        for path in files:
            if len(chosen) == 2:
                duplicate = stage / (path.name + ".copy")
                shutil.copyfile(path, duplicate)
                duplicate.replace(chosen[1] / path.name)
            path.replace(chosen[0] / path.name)
    print(f"本机测试源 {args.site} {index.name} {body['state']} revision={revision} {len(feed)} B")


def route(path):
    match = re.fullmatch(r"/(mirror/)?([^/]+)", path)
    if not match:
        return None
    site = ROOT / (match[1] or "")
    name = match[2]
    if site.is_symlink() or (name not in ("stable.json", "rc.json") and not APK.fullmatch(name)):
        return None
    return site / name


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
        path = route(self.path)
        if not path or not path.is_file() or path.is_symlink():
            return self.reject(404)
        apk = path.suffix == ".apk"
        if not apk and self.server.options.not_found:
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
        print(f"测试源 {BASE}/ 和 {BASE}/mirror/  目录 {ROOT}  监听 127.0.0.1:18443", flush=True)
        server.serve_forever()


def main():
    global ROOT
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=ROOT, help="隔离测试源目录，默认 dist/update-fixture")
    commands = parser.add_subparsers(dest="cmd", required=True)
    add_list_commands(commands)
    setup = commands.add_parser("init")
    setup.add_argument("--renew", action="store_true", help="更换证书和清单密钥，需重新打调试包")
    publish_cmd = commands.add_parser("publish")
    publish_cmd.add_argument("--apk", required=True, type=Path)
    publish_cmd.add_argument("--notes", default="验证覆盖安装和阅读位置恢复。")
    publish_cmd.add_argument("--rc-number", type=int)
    withdraw = commands.add_parser("withdraw")
    withdraw.add_argument("--through-version-code", type=int, required=True)
    for cmd in (publish_cmd, withdraw):
        cmd.add_argument("--channel", choices=CHANNELS, default="stable", required=cmd is withdraw)
        cmd.add_argument("--site", choices=("both", "primary", "mirror"), default="both")
        cmd.add_argument("--revision", type=int, help="模拟指定修订号，默认当前 Unix 毫秒")
    server = commands.add_parser("serve")
    server.add_argument("--not-found", action="store_true", help="清单始终返回 404")
    server.add_argument("--rate-kib", type=int, default=0, help="限制每秒 APK 下载 KiB，0 为不限速")
    server.add_argument("--drop-after-kib", type=int, default=0, help="首次下载传输指定 KiB 后断开")
    server.add_argument("--ignore-range", action="store_true", help="始终返回完整 APK")
    args = parser.parse_args()
    ROOT = args.root.expanduser().absolute()
    try:
        if ROOT.is_symlink() or any((ROOT / name).is_symlink() for name in ("mirror", "res", "res/raw", *FILES)):
            raise ValueError("测试目录、证书和密钥不能是符号链接")
        if args.cmd == "init":
            init(args.renew)
        elif not all((ROOT / name).is_file() for name in FILES):
            raise ValueError("请先运行 init")
        elif args.cmd in ("add", "remove", "list"):
            manage_list(args, ROOT / "private")
        elif args.cmd in ("publish", "withdraw"):
            (ROOT / "mirror").mkdir(mode=0o700, exist_ok=True)
            publish(args)
        elif args.drop_after_kib < 0 or args.rate_kib < 0:
            raise ValueError("速率和中断位置须为非负整数")
        else:
            serve(args)
    except KeyboardInterrupt:
        pass
    except (EOFError, OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
