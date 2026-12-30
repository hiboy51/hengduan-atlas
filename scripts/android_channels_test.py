"""Offline v2 signing and loopback fixture tests. No network, devices, real keys or project build.

Run python3 -B scripts/android_channels_test.py with OpenSSL, Android SDK 36 and a JDK.
"""

import base64
from contextlib import redirect_stdout
import hashlib
import io
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from zipfile import ZipFile

import android_apk
import android_channels as channels
import android_update
import android_update_fixture as fixture


HERE = Path(__file__).resolve().parent
SDK = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or
           Path.home() / "Library/Android/sdk")
CODE = secrets.token_hex(16)
DIGEST = hashlib.sha256(("com.hengduan.atlas/rc/v1:" + CODE).encode("utf-8")).hexdigest()


def run(*args, **kwargs):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kwargs).stdout


def cli(script, *args, stdin="", success=True):
    result = subprocess.run([sys.executable, "-B", HERE / script, *args], text=True,
                            input=stdin, capture_output=True)
    if CODE in (result.stdout + result.stderr).lower():
        raise AssertionError("Device code was printed")
    if success != (result.returncode == 0):
        raise AssertionError(result.stderr or result.stdout)
    return result.stdout


def package(root, app, public=None):
    """Minimal signed SDK fixture, with temporary strings in DEX for release checks."""
    sdk = SDK / "platforms/android-36/android.jar"
    content = '<application android:hasCode="false"/>'
    resources = []
    if public:
        content = """
            <uses-permission android:name="android.permission.INTERNET"/>
            <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>
            <application android:label="@string/app_name">
              <activity android:name="atlas.mobile.AtlasActivity" android:exported="true">
                <intent-filter>
                  <action android:name="android.intent.action.MAIN"/>
                  <category android:name="android.intent.category.LAUNCHER"/>
                </intent-filter>
              </activity>
            </application>"""
        values = root / "res/values"
        values.mkdir(parents=True)
        (values / "strings.xml").write_text('<resources><string name="app_name">穿行横断</string></resources>')
        resources.append(root / "compiled.zip")
        run(android_update.tool("aapt2", None), "compile", "--dir", root / "res", "-o", *resources)
        java = root / "AtlasActivity.java"
        java.write_text('package atlas.mobile; public class AtlasActivity extends android.app.Activity {'
                        f' public static final String key = "{public.read_text()}";'
                        ' public static final String first = "https://test.gicp.fun/android/stable.json";'
                        ' public static final String second = "https://github.com/hiboy51/hengduan-atlas/'
                        'releases/download/android-updates-v2/stable.json"; }')
        run(Path(os.environ["JAVA_HOME"]) / "bin/javac", "--release", "8", "-cp", sdk, "-d", root, java)
        run(android_update.tool("d8", None), "--min-api", "29", "--lib", sdk, "--output", root,
            root / "atlas/mobile/AtlasActivity.class")
    manifest = root / "AndroidManifest.xml"
    manifest.write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android" '
                        f'package="{app}" android:versionCode="8" android:versionName="0.1.10">'
                        '<uses-sdk android:minSdkVersion="29" android:targetSdkVersion="36"/>'
                        f'{content}</manifest>')
    apk = root / f"{app}.apk"
    run(android_update.tool("aapt2", None), "link", "--manifest", manifest, "-I",
        sdk, "-o", root / "unsigned.apk", *resources)
    if public:
        with ZipFile(root / "unsigned.apk", "a") as archive:
            archive.write(root / "classes.dex", "classes.dex")
    run(android_update.tool("apksigner", None), "sign", "--key", root / "apk.pk8",
        "--cert", root / "apk.crt", "--out", apk, root / "unsigned.apk")
    return apk


def decode(raw):
    envelope = json.loads(raw)
    assert list(envelope) == ["payload", "signature"] and len(raw) <= 10240
    assert len(base64.b64decode(envelope["signature"], validate=True)) == 256
    payload = base64.b64decode(envelope["payload"], validate=True)
    if CODE.encode() in payload.lower():
        raise AssertionError("Plaintext in signed payload")
    return json.loads(payload)


def response(root, path, *, offset=None, drop=0):
    """Exercise BaseHTTPRequestHandler on byte streams without opening a socket."""
    request = Mock()
    header = "" if offset is None else f"Range: bytes={offset}-\r\n"
    request.makefile.return_value = io.BytesIO(f"GET {path} HTTP/1.0\r\n{header}\r\n".encode())
    stream = io.BytesIO()
    request.sendall.side_effect = stream.write
    options = SimpleNamespace(not_found=False, ignore_range=False, rate_kib=0, drop_after_kib=drop)
    server = SimpleNamespace(options=options, lock=threading.Lock())
    with patch.object(fixture, "ROOT", root), redirect_stdout(io.StringIO()):
        fixture.Handler(request, ("127.0.0.1", 0), server)
    return stream.getvalue().split(b"\r\n\r\n", 1)


class PrivatePaths(unittest.TestCase):
    def test_repository_markers(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            marker = root / ".git"
            private = root / ".config" / "android-channels"
            (marker / "gk").mkdir(parents=True)
            channels.outside_repository(private)
            self.assertRaises(ValueError, channels.outside_repository, marker / "keys")
            subprocess.run(["git", "init", "-q", str(root)], check=True)
            self.assertRaises(ValueError, channels.outside_repository, private)
            link = root.parent / (root.name + "-link")
            link.symlink_to(root, target_is_directory=True)
            try:
                self.assertRaises(ValueError, channels.outside_repository, link / "private")
            finally:
                link.unlink()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".git").write_text("gitdir: ../worktree\n")
            self.assertRaises(ValueError, channels.outside_repository, root / "private")


class Channels(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("JAVA_HOME", "/Applications/Android Studio.app/Contents/jbr/Contents/Home")
        temporary = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temporary.cleanup)
        root = cls.root = Path(temporary.name)
        run("openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
            "-subj", "/CN=Android Debug", "-keyout", root / "apk.pem", "-out", root / "apk.crt")
        run("openssl", "pkcs8", "-topk8", "-nocrypt", "-outform", "DER", "-in", root / "apk.pem",
            "-out", root / "apk.pk8")
        cls.cert = hashlib.sha256(run("openssl", "x509", "-in", root / "apk.crt", "-outform", "DER")).hexdigest()
        cls.debug = package(root, android_update.APP + ".debug")
        cls.key, cls.password, cls.public = root / "feed.pem", root / "password", root / "key.b64"
        cls.password.write_text(secrets.token_hex(24))
        cls.password.chmod(0o600)
        run("openssl", "genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048",
            "-aes-256-cbc", "-pass", f"file:{cls.password}", "-out", cls.key)
        cls.public.write_bytes(base64.b64encode(run("openssl", "pkey", "-in", cls.key,
                                                  "-passin", f"file:{cls.password}", "-pubout", "-outform", "DER")))
        cls.apk = package(root, android_update.APP, cls.public)

    def setUp(self):
        self.work = Path(tempfile.mkdtemp(dir=self.root))
        self.private = self.work / "private"

    def manage(self, *args, **kwargs):
        return cli("android_channels.py", "--private-dir", self.private, *args, **kwargs)

    def test_allowlist(self):
        for invalid in ("", " ", CODE[:-1], CODE + "0", " " + CODE, "g" * 32):
            self.manage("add", stdin=invalid, success=False)
        self.manage("add", stdin=CODE.upper() + "\n")
        self.manage("add", stdin=CODE)
        self.assertEqual(self.manage("list"), DIGEST + "\n")
        self.assertEqual(self.private.stat().st_mode & 0o077, 0)
        for entry in self.private.iterdir():
            self.assertEqual(entry.stat().st_mode & 0o077, 0)
            self.assertNotIn(CODE.encode(), entry.read_bytes().lower())
        self.manage("remove", "--digest", DIGEST)
        self.assertEqual(self.manage("list"), "")
        self.manage("remove", stdin=CODE, success=False)
        entries = sorted(channels.digest_code(f"{n:032x}") for n in range(64))
        path = self.private / "allowlist.json"
        channels.save_private(path, entries)
        self.manage("add", stdin=CODE, success=False)
        self.assertEqual(channels.read_allowlist(self.private), entries)
        for malformed in ([DIGEST, DIGEST], entries[::-1], entries + [DIGEST], [CODE], ["A" * 64]):
            channels.save_private(path, malformed)
            self.manage("list", success=False)
        self.assertRaises(ValueError, channels.outside_repository, HERE)

    def test_two_sites(self):
        origin = self.work / "fixture"

        def local(*args, **kwargs):
            return cli("android_update_fixture.py", "--root", origin, *args, **kwargs)

        local("init")
        public = (origin / "key.b64").read_bytes()
        local("init")
        self.assertEqual(public, (origin / "key.b64").read_bytes())
        local("publish", "--apk", self.apk, success=False)
        local("publish", "--apk", self.debug, "--revision", "10")
        stable = (origin / "stable.json").read_bytes()
        self.assertEqual(stable, (origin / "mirror/stable.json").read_bytes())
        self.assertNotIn("allowlist", decode(stable))
        local("add", stdin=CODE)
        local("publish", "--channel", "rc", "--rc-number", "1", "--apk", self.debug, "--revision", "11")
        rc = (origin / "rc.json").read_bytes()
        body = decode(rc)
        self.assertEqual(body["allowlist"], [DIGEST])
        self.assertEqual(body["applicationId"], "com.hengduan.atlas.debug")
        filename = "Hengduan-Atlas-0.1.10-8.apk"
        self.assertEqual(body["url"], "https://localhost:18443/mirror/" + filename)
        apk = self.debug.read_bytes()
        for base in ("/", "/mirror/"):
            self.assertEqual(response(origin, base + "stable.json")[1], stable)
            self.assertEqual(response(origin, base + "rc.json")[1], rc)
            self.assertEqual(response(origin, base + filename)[1], apk)
            headers, tail = response(origin, base + filename, offset=1024)
            self.assertIn(b"206 Partial Content", headers)
            self.assertEqual(tail, apk[1024:])
            self.assertIn(b"416", response(origin, base + filename, offset=len(apk))[0])
        prefix = response(origin, "/" + filename, drop=1)[1]
        self.assertEqual(len(prefix), 1024)
        self.assertEqual(prefix + response(origin, "/mirror/" + filename, offset=1024)[1], apk)
        for forbidden in ("/signer.pem", "/private/allowlist.json", "/mirror/../signer.pem", "/stable.json?a",
                          "/key.b64", "/mirror/unknown.apk", "/localhost.key", "/new.apk"):
            self.assertIn(b"404", response(origin, forbidden)[0])
        local("remove", stdin=CODE)
        local("publish", "--channel", "rc", "--rc-number", "1", "--apk", self.debug, "--site", "primary")
        self.assertEqual(decode(response(origin, "/rc.json")[1])["allowlist"], [])
        self.assertEqual(response(origin, "/mirror/rc.json")[1], rc)
        local("withdraw", "--channel", "rc", "--through-version-code", "8", "--site", "mirror")
        self.assertEqual(decode(response(origin, "/mirror/rc.json")[1])["state"], "withdrawn")
        self.assertEqual(response(origin, "/stable.json")[1], stable)
        local("init", "--renew")
        for base in ("/", "/mirror/"):
            for channel in ("stable.json", "rc.json"):
                self.assertIn(b"404", response(origin, base + channel)[0])

    def test_offline_signer(self):
        self.manage("add", stdin=CODE)
        args = SimpleNamespace(cmd="sign", channel="rc", revision=2_000_000_000_001, apk=self.apk,
                               key=self.key, key_pass_file=self.password, notes="更新说明\n第二行", rc_number=2,
                               out=self.work / "first")
        self.assertRaisesRegex(ValueError, "签名证书", channels.prepare, args, self.private)
        self.assertFalse(args.out.exists())
        history = self.private / "history.json"
        self.assertFalse(history.exists())

        def issue(name, **changes):
            args.out = self.work / name
            vars(args).update(changes)
            channels.prepare(args, self.private)
            return decode((args.out / f"{args.channel}.json").read_bytes())

        # Only in this test process, pin the throwaway APK certificate and feed key.
        with (patch.object(android_update, "CERT", self.cert),
              patch.dict(os.environ, {"ATLAS_DROP_HOST": "test.gicp.fun"}),
              patch.object(android_apk, "PUBLIC", self.public),
              patch.object(channels, "PUBLIC", self.public), redirect_stdout(io.StringIO())):
            first = issue("first")
            filename = "Hengduan-Atlas-0.1.10-8.apk"
            self.assertEqual({item.name for item in args.out.iterdir()}, {filename, "rc.json"})
            self.assertEqual((args.out / filename).read_bytes(), self.apk.read_bytes())
            self.assertEqual(first["sha256"], hashlib.sha256(self.apk.read_bytes()).hexdigest())
            self.assertEqual(first["url"], channels.GITHUB + "android-v0.1.10-rc2/" + filename)
            self.assertEqual(first["schema"], 2)
            self.assertNotIn("expiresAt", first)
            self.assertEqual(first["allowlist"], [DIGEST])
            self.assertRaisesRegex(ValueError, "输出目录", issue, "first")
            self.assertRaisesRegex(ValueError, "修订号", issue, "stale")
            self.assertFalse(args.out.exists())
            self.manage("remove", stdin=CODE)
            second = issue("second", revision=None)
            self.assertEqual(second["allowlist"], [])
            self.assertGreater(second["revision"], first["revision"])
            self.assertEqual(second["sha256"], first["sha256"])
            stable = issue("stable", channel="stable", rc_number=None)
            self.assertEqual(stable["url"], channels.GITHUB + "android-v0.1.10/" + filename)
            self.assertEqual(stable["sha256"], first["sha256"])
            self.assertNotIn("allowlist", stable)
            self.assertNotIn("rcNumber", stable)
            withdrawn = issue("withdraw", cmd="withdraw", channel="rc", through_version_code=8)
            self.assertEqual(set(withdrawn), {"schema", "channel", "applicationId", "revision", "issuedAt",
                                              "state", "throughVersionCode"})
            self.assertEqual(withdrawn["state"], "withdrawn")
            self.assertEqual([p.name for p in args.out.iterdir()], ["rc.json"])
            self.assertRaisesRegex(ValueError, "撤回上限", issue, "lower", through_version_code=7)
            self.assertRaisesRegex(ValueError, "撤回范围", issue, "reuse", cmd="sign", rc_number=2)
            self.assertNotIn(CODE, history.read_text().lower())

    def test_signed_limits(self):
        self.assertRaisesRegex(ValueError, "10 KiB", channels.sign_feed, {"notes": "大" * 3000},
                               self.key, self.public, self.password)
        self.assertRaisesRegex(ValueError, "公钥", channels.sign_feed, {}, self.key, self.root / "apk.crt",
                               self.password)
        args = SimpleNamespace(cmd="sign", channel="rc", rc_number=1, notes="测试 " + CODE, apk=self.apk)
        self.assertRaisesRegex(ValueError, "设备码", channels.make_body, args, self.work, self.private, 1, 1)
        for channel, number, notes in (("rc", 0, "x"), ("rc", 1000000, "x"), ("rc", None, "x"),
                                       ("stable", 1, "x"), ("rc", 1, " "), ("rc", 1, "😀" * 401),
                                       ("stable", None, "x\r"), ("stable", None, "a\u202eb")):
            args.channel, args.rc_number, args.notes = channel, number, notes
            self.assertRaises(ValueError, channels.make_body, args, self.work, self.private, 1, 1)
        args.cmd = "withdraw"
        for revision, issued, code in ((0, 1, 1), (2**63, 1, 1), (1, 0, 1), (1, 1, -1), (1, 1, 2**31)):
            args.through_version_code = code
            self.assertRaises(ValueError, channels.make_body, args, self.work, self.private, revision, issued)

    def test_history(self):
        stable = dict(revision=1, versionCode=7, versionName="0.1.9", sha256="a" * 64)
        rc = dict(revision=2, versionCode=8, versionName="0.1.10", sha256="b" * 64, rcNumber=1)
        history = dict(stable=stable)
        release = dict(rc, channel="rc", state="release")
        history["rc"] = channels.next_record(history, release)
        for bad in (dict(revision=1), dict(versionCode=7), dict(versionName="0.1.9", versionCode=9),
                    dict(sha256="c" * 64), dict(rcNumber=2), dict(channel="stable", sha256="a" * 64)):
            candidate = dict(release, revision=3)
            candidate.update(bad)
            self.assertRaises(ValueError, channels.next_record, history, candidate)
        # A newer build for the same target must advertise an unambiguous RC number.
        second = dict(release, revision=3, versionCode=9, sha256="c" * 64)
        self.assertRaises(ValueError, channels.next_record, history, second)
        rc2 = channels.next_record(history, dict(second, rcNumber=2))
        self.assertEqual(rc2["rcNumber"], 2)
        self.assertRaises(ValueError, channels.next_record, dict(history, rc=rc2),
                          dict(second, revision=4, versionCode=10, sha256="d" * 64))
        self.assertEqual(channels.next_record(history, dict(second, versionName="0.2.0"))["rcNumber"], 1)
        # Even a hotfix with a lower display version supersedes the RC by build number.
        history["stable"] = dict(stable, versionCode=9)
        self.assertRaises(ValueError, channels.next_record, history, dict(release, revision=3))


if __name__ == "__main__":
    unittest.main(verbosity=2)
