#!/usr/bin/env python3
"""Run the release signer and Android-independent Kotlin checks on localhost.

From the project root: python3 scripts/android_update_test.py
Uses Android SDK 36, OpenSSL and Android Studio's JBR/Kotlin/org.json.
Outside macOS set ANDROID_HOME, JAVA_HOME, KOTLIN_HOME and JSON_JAR.
The temporary keys, package and HTTPS fixture are deleted at exit.
"""

import base64
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
import ssl
import subprocess
import sys
import tempfile
import threading
import time

from android_channels import sign_feed
from android_update import describe, tool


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
        if self.path in ("/mirror/stable.json", "/stable.json"):
            self.send_response(302)
            self.send_header("Location", "/mirror/feed")
            self.end_headers()
            return
        status, data, header = 200, self.server.feed, None
        if self.path == "/mirror/Hengduan-Atlas-0.1.1-2.apk":
            mode = self.server.mode.read_text()
            offset = int(self.headers.get("Range", "bytes=0-")[6:-1])
            self.server.requests.append((mode, offset))
            data = BODY
            if mode == "bad":
                data = b"x" + BODY[1:]
            if offset and mode != "ignore":
                status, data = 206, data[offset:]
                header = f"bytes {offset}-{len(BODY) - 1}/{len(BODY)}"
                if mode == "wrong":
                    header = "bytes 0-1/2"
                if mode == "range":
                    status, data, header = 416, b"", None
        elif self.path == "/rc.json":
            data = b" " * 10241
        elif self.path != "/mirror/feed":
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
    val origin = UpdateOrigin(base + "/mirror/stable.json")
    val feed = UpdateFeed(origin, pk, "atlas.fixture")
    val raw = UpdateTransfer().check(origin)
    val entry = feed.verifyV2(raw)
    val release = requireNotNull(entry.release)
    check(release.version == 2L && release.minSdk == 29 && release.revision == 10L)
    fun decide(installed: Long = 1, sdk: Int = 36, history: UpdateHistory = UpdateHistory("stable")) =
        UpdatePolicy(installed, sdk).resolve(history, listOf(entry))
    check(decide().status == UpdateStatus.AVAILABLE && decide(2).status == UpdateStatus.CURRENT)
    check(decide(3).status == UpdateStatus.OLDER && decide(sdk = 28).status == UpdateStatus.INCOMPATIBLE)
    check(decide(history = decide().history).release == release)
    check(decide(history = UpdateHistory("stable", 11, release.fingerprint)).status == UpdateStatus.STALE)
    check(decide(history = UpdateHistory("stable", 10, "a".repeat(64))).status == UpdateStatus.BLOCKED)
    fun reject(block: () -> Unit) {
        check(runCatching { block() }.exceptionOrNull() is UpdateProblem)
    }
    reject { feed.verifyV2(raw.replaceFirst("ey", "Zy")) }
    reject { feed.verifyV2(File(root, "v1.json").readText()) }
    reject { feed.verifyV2(raw, 1) }
    reject { UpdateFeed(origin, pk, "other.app").verifyV2(raw) }
    for (path in listOf("/mirror/rc.json", "/rc.json", "/stable.json")) {
        reject { UpdateTransfer().check(UpdateOrigin(base + path)) }
    }
    val gh = "https://github.com/hiboy51/hengduan-atlas/releases/download/"
    reject { UpdateOrigin(gh + "android-updates/stable.json") }
    val prod = UpdateOrigin(gh + "android-updates-v2/stable.json")
    val link = prod.download(gh + "android-v0.1.1/Hengduan-Atlas-0.1.1-2.apk")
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
    val sources = listOf(origin)
    val storage = runCatching { transfer.downloadMirrored(sources, source, blocked) {} }.exceptionOrNull()
    check(storage is UpdateProblem && storage.message == NO_ROOM && !blocked.exists())
    val mode = File(root, "mode")
    fun download(confirmed: Boolean = false) = transfer.downloadMirrored(sources, source, file, confirmed) {}
    for (name in listOf("normal", "ignore", "wrong", "range", "stale")) {
        mode.writeText(name)
        UpdateTransfer.discardState(file)
        val prefix = body.copyOf(4096)
        if (name == "stale") prefix[0] = 1
        file.writeBytes(prefix)
        if (name == "normal") download() else {
            check(runCatching { download() }.exceptionOrNull() is UpdateRestartRequired)
            check(file.readBytes().copyOfRange(0, prefix.size).contentEquals(prefix))
            download(true)
        }
        check(file.readBytes().contentEquals(body))
    }
    file.delete()
    UpdateTransfer.discardState(file)
    mode.writeText("bad")
    check(runCatching { download() }.exceptionOrNull() is UpdateRestartRequired)
    reject { download(true) }
    check(!file.exists())
    UpdateTransfer.discardState(file)
    mode.writeText("cancel")
    val cancel = UpdateTransfer()
    val failure = runCatching { cancel.downloadMirrored(sources, source, file) { cancel.cancel() } }.exceptionOrNull()
    check(failure is CancellationException && file.length() in 1 until source.size)
    println("PASS v2 signature, v1 refusal, app/version, SDK, rollback, HTTPS redirects, limits, storage, integrity, confirmed restart, cancellation")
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
        "--out", root / "v1.json")
    public_file = root / "public.der.b64"
    public_file.write_bytes(base64.b64encode(public))
    info = describe(apk, tool("aapt2", None), tool("apksigner", None))
    body = dict(schema=2, channel="stable", state="release", revision=10, issuedAt=int(time.time()) - 366*86400,
                notes="更新验证", url=base + "/mirror/Hengduan-Atlas-0.1.1-2.apk", **info,
                size=apk.stat().st_size, sha256=hashlib.sha256(apk.read_bytes()).hexdigest())
    host.feed = sign_feed(body, key, public_file, password)
    host.mode = root / "mode"
    host.requests = []
    (root / "fixture").write_bytes(BODY)
    (root / "Test.kt").write_text(HARNESS)
    run(KOTLIN / "bin/kotlinc", "-classpath", JSON, SRC / "UpdateFeed.kt", SRC / "UpdatePolicy.kt", SRC / "UpdateTransfer.kt",
        root / "Test.kt", "-include-runtime", "-d", root / "test.jar")
    threading.Thread(target=host.serve_forever, daemon=True).start()
    try:
        run(JAVA / "bin/java", f"-Djavax.net.ssl.trustStore={trust}", "-Djavax.net.ssl.trustStorePassword=test-only",
            "-classpath", str(root / "test.jar") + os.pathsep + str(JSON), "atlas.mobile.TestKt", base,
            base64.b64encode(public).decode(), root, timeout=40)
        assert host.requests == [("normal", 4096)] + [
            (mode, offset) for mode in ("ignore", "wrong", "range", "stale") for offset in (4096, 0)
        ] + [("bad", 0), ("bad", 0), ("cancel", 0)], host.requests
    finally:
        host.shutdown()


if __name__ == "__main__":
    temp = Path("dist/update-dev")
    temp.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=temp) as path, ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        test(Path(path), server)
