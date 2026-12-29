#!/usr/bin/env python3
"""Run the release signer and Android-independent Kotlin checks on localhost.

From the project root: python3 scripts/android_update_test.py
Uses Android SDK 36, OpenSSL and Android Studio's JBR/Kotlin/org.json.
Outside macOS set ANDROID_HOME, JAVA_HOME, KOTLIN_HOME and JSON_JAR.
The temporary keys, package and HTTPS fixture are deleted at exit.
"""

import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
import ssl
import subprocess
import sys
import tempfile
import threading

from android_update import tool


STUDIO = Path("/Applications/Android Studio.app/Contents")
JAVA = Path(os.environ.get("JAVA_HOME") or STUDIO / "jbr/Contents/Home")
KOTLIN = Path(os.environ.get("KOTLIN_HOME") or STUDIO / "plugins/Kotlin/kotlinc")
JSON = Path(os.environ.get("JSON_JAR") or STUDIO / "plugins/grazie/lib/org.json-json.jar")
SDK = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or Path.home() / "Library/Android/sdk")
SRC = Path("android/app/src/main/java/atlas/mobile")
BODY = bytes(range(256)) * 8192


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path in ("/stable.json", "/blocked.json"):
            self.send_response(302)
            self.send_header("Location", "/feed" if self.path == "/stable.json" else "http://localhost/off")
            self.end_headers()
            return
        status, data, header = 200, self.server.feed, None
        if self.path.endswith(".apk"):
            offset = int(self.headers.get("Range", "bytes=0-")[6:-1])
            self.server.requests.append((self.path, offset))
            data = BODY
            if self.path == "/bad.apk":
                data = b"x" + BODY[1:]
            if offset and self.path != "/ignore.apk":
                status, data = 206, data[offset:]
                header = f"bytes {offset}-{len(BODY) - 1}/{len(BODY)}"
                if self.path == "/wrong.apk":
                    header = "bytes 0-1/2"
                if self.path == "/range.apk":
                    status, data, header = 416, b"", None
        elif self.path == "/huge.json":
            data = b" " * 10241
        elif self.path != "/feed":
            status, data = 404, b""
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        if header:
            self.send_header("Content-Range", header)
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ssl.SSLError):
            pass


HARNESS = r'''
package atlas.mobile
import java.io.File
import java.util.concurrent.CancellationException

fun main(args: Array<String>) {
    val (base, pk, path) = args
    val root = File(path)
    val origin = UpdateOrigin(base + "/stable.json")
    val feed = UpdateFeed(origin, pk, "atlas.fixture", 1, 36)
    val raw = UpdateTransfer().check(origin)
    val release = feed.verify(raw, 0, "")
    check(release.version == 2L && release.minSdk == 29 && release.revision == 10L)
    check(feed.verify(raw, release.revision, release.fingerprint) == release)
    check(UpdateFeed(origin, pk, "atlas.fixture", 2, 36).verify(raw, 0, "").version == 2L)
    fun reject(block: () -> Unit) {
        check(runCatching { block() }.exceptionOrNull() is UpdateProblem)
    }
    reject { feed.verify(raw.replaceFirst("ey", "Zy"), 0, "") }
    reject { feed.verify(raw, 11, "") }
    reject { feed.verify(raw, 10, "different") }
    reject { feed.verify(raw, 0, "", release.expires) }
    reject { feed.verify(raw, 0, "", 1) }
    reject { UpdateFeed(origin, pk, "other.app", 1, 36).verify(raw, 0, "") }
    reject { UpdateFeed(origin, pk, "atlas.fixture", 3, 36).verify(raw, 0, "") }
    reject { UpdateFeed(origin, pk, "atlas.fixture", 1, 28).verify(raw, 0, "") }
    for (name in listOf("missing", "huge", "blocked")) {
        reject { UpdateTransfer().check(UpdateOrigin(base + "/" + name + ".json")) }
    }
    val gh = "https://github.com/hiboy51/hengduan-atlas/releases/download/"
    val prod = UpdateOrigin(gh + "android-updates/stable.json")
    val link = prod.download(gh + "v1.2.3/atlas-1.2.3.apk")
    prod.redirect(link, "https://release-assets.githubusercontent.com/files/a?token=signed")
    for (url in listOf("http://github.com/a.apk", "https://github.com.evil/a.apk",
        "https://user@github.com/a.apk", base + "/a.apk", "https://github.com/other/r/a.apk",
        "https://github.com:8443/a.apk", gh + "x/../a.apk", gh + "v1/other%2Fa.apk")) {
        reject { prod.redirect(link, url) }
    }
    reject { origin.download(gh + "v1/app.apk") }
    reject { origin.download("https://localhost:1/download.apk") }
    val apk = File(root, "signed.apk")
    val transfer = UpdateTransfer()
    transfer.verify(release, apk)
    val file = File(root, "partial")
    val body = File(root, "fixture").readBytes()
    val source = release.copy(size = body.size.toLong(),
        sha256 = java.security.MessageDigest.getInstance("SHA-256").digest(body).hex())
    // Test the preflight without filling an emulator's disk.
    val full = object : File(root, "full") {
        override fun getUsableSpace() = 0L
    }
    val blocked = object : File(root, "blocked.apk") {
        override fun getParentFile() = full
    }
    val storage = runCatching { transfer.download(origin, source, blocked) {} }.exceptionOrNull()
    check(storage is UpdateProblem && storage.message == NO_ROOM && !blocked.exists())
    for (name in listOf("normal", "ignore", "wrong", "range", "stale")) {
        val prefix = body.copyOf(4096)
        if (name == "stale") prefix[0] = 1
        file.writeBytes(prefix)
        val download = source.copy(url = origin.download(base + "/" + name + ".apk"))
        transfer.download(origin, download, file) {}
        check(file.readBytes().contentEquals(body))
    }
    file.delete()
    reject { transfer.download(origin, source.copy(url = origin.download(base + "/bad.apk")), file) {} }
    check(!file.exists())
    val cancel = UpdateTransfer()
    val failure = runCatching { cancel.download(origin, source, file) { cancel.cancel() } }.exceptionOrNull()
    check(failure is CancellationException && file.length() in 1 until source.size)
    println("PASS signature, app/version, SDK, expiry, rollback, HTTPS redirects, limits, storage, integrity, resume, cancellation")
}
'''


def run(*args, **kwargs):
    return subprocess.run(args, check=True, env={**os.environ, "JAVA_HOME": str(JAVA)}, **kwargs)


def test(root, host):
    def openssl(*args):
        return run("openssl", *args, stderr=subprocess.PIPE, stdout=subprocess.PIPE).stdout

    cert, tls, key, password = [root / name for name in ("localhost.crt", "localhost.pem", "feed.pem", "pass")]
    password.write_text(secrets.token_hex(24))
    openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
            "-addext", "subjectAltName=DNS:localhost", "-keyout", tls, "-out", cert)
    openssl("genpkey", "-algorithm", "RSA", "-aes-256-cbc", "-pass", f"file:{password}", "-out", key)
    public = openssl("pkey", "-in", key, "-passin", f"file:{password}", "-pubout", "-outform", "DER")
    trust = root / "test-trust.p12"
    run(JAVA / "bin/keytool", "-importcert", "-noprompt", "-file", cert, "-keystore", trust,
        "-storepass", "test-only", stderr=subprocess.PIPE)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, tls)
    host.socket = context.wrap_socket(host.socket, server_side=True)
    base = f"https://localhost:{host.server_port}"
    manifest = root / "AndroidManifest.xml"
    manifest.write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android" '
                        'package="atlas.fixture" android:versionCode="2" android:versionName="0.1.1">'
                        '<uses-sdk android:minSdkVersion="29" android:targetSdkVersion="36"/>'
                        '<application android:hasCode="false"/></manifest>')
    apk = root / "signed.apk"
    run(tool("aapt2", None), "link", "--manifest", manifest, "-I", SDK / "platforms/android-36/android.jar",
        "-o", root / "fixture.apk")
    openssl("pkcs8", "-topk8", "-nocrypt", "-outform", "DER", "-in", tls, "-out", root / "fixture.pk8")
    run(tool("apksigner", None), "sign", "--key", root / "fixture.pk8", "--cert", cert,
        "--out", apk, root / "fixture.apk")
    run(sys.executable, "scripts/android_update.py", "--apk", apk, "--url", base + "/test.apk",
        "--key", key, "--key-pass-file", password, "--notes", "更新验证", "--revision", "10",
        "--out", root / "stable.json")
    host.feed = (root / "stable.json").read_bytes()
    host.requests = []
    (root / "fixture").write_bytes(BODY)
    (root / "Test.kt").write_text(HARNESS)
    run(KOTLIN / "bin/kotlinc", "-classpath", JSON, SRC / "UpdateFeed.kt", SRC / "UpdateTransfer.kt",
        root / "Test.kt", "-include-runtime", "-d", root / "test.jar")
    threading.Thread(target=host.serve_forever, daemon=True).start()
    try:
        run(JAVA / "bin/java", f"-Djavax.net.ssl.trustStore={trust}", "-Djavax.net.ssl.trustStorePassword=test-only",
            "-classpath", str(root / "test.jar") + os.pathsep + str(JSON), "atlas.mobile.TestKt", base,
            base64.b64encode(public).decode(), root, timeout=40)
        assert [n for _, n in host.requests] == [4096, 4096, 4096, 0, 4096, 0, 4096, 0, 0, 0], host.requests
    finally:
        host.shutdown()


if __name__ == "__main__":
    temp = Path("dist/update-dev")
    temp.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=temp) as path, ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        test(Path(path), server)
