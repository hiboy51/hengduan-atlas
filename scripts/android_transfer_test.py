#!/usr/bin/env python3
"""Exercise the real Kotlin transfer layer against two loopback HTTPS paths. No device or release keys."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import ssl
import subprocess
import tempfile
import threading
import time

STUDIO = Path("/Applications/Android Studio.app/Contents")
JAVA = Path(os.environ.get("JAVA_HOME") or STUDIO / "jbr/Contents/Home")
KOTLIN = Path(os.environ.get("KOTLIN_HOME") or STUDIO / "plugins/Kotlin/kotlinc")
JSON = Path(os.environ.get("JSON_JAR") or STUDIO / "plugins/grazie/lib/org.json-json.jar")
SRC = Path("android/app/src/main/java/atlas/mobile")
BODY = bytes(range(256)) * 2048
PREFIX = 4096


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Cache-Control") != "no-cache" or self.headers.get("Accept-Encoding") != "identity":
            self.send_error(400)
            return
        try:
            if self.path.endswith(".json"):
                self.feed()
            else:
                self.artifact()
        except (BrokenPipeError, ConnectionResetError, ssl.SSLError):
            pass

    def feed(self):
        mode = self.server.feeds.pop(0)
        if mode == "slow":
            time.sleep(0.4)
        self.send_response(206 if mode == "partial" else 200)
        data = b"{}"
        if mode == "huge":
            data = b"x" * 10241
        if mode == "gzip":
            self.send_header("Content-Encoding", "gzip")
        if mode == "html":
            self.send_header("Content-Type", "text/html; charset=UTF-8")
        if mode != "huge":
            self.send_header("Content-Length", str(len(data) + (mode == "short")))
        self.end_headers()
        self.wfile.write(data)

    def artifact(self):
        number = int(self.path.split("-")[-1].split(".")[0])
        site = "B" if self.path.startswith("/mirror/") else "A"
        offset = int(self.headers.get("Range", "bytes=0-")[6:-1])
        self.server.requests.setdefault(number, []).append((site, offset))
        status = 206 if offset else 200
        data = BODY[offset:]
        size = len(data)
        content_range = f"bytes {offset}-{len(BODY) - 1}/{len(BODY)}" if offset else None
        if (number == 1 and site == "A") or (number == 2 and site == "B") or number == 16:
            data = data[:PREFIX]  # Interrupted response with correct initial headers.
        elif site == "A" and number in (3, 4, 5, 6, 17, 18, 19, 20, 28):
            if number in (3, 17, 18):
                self.send_error(404)
                return
            if number == 4:
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write(b"<body>blocked</body>")
                return
            if number in (6, 28):
                data = b"<html>" + data[6:]
            if number == 19:
                size += 1
            if number == 20:
                self.send_response(302)
                self.send_header("Location", "/mirror/blocked")
                self.end_headers()
                return
        elif number in (7, 8, 9, 10, 14, 17, 21, 22, 30, 31, 35) and offset:
            if number in (7, 14, 17, 35):
                status, data, size, content_range = 200, BODY, len(BODY), None
            elif number == 8:
                status, data, size, content_range = 416, b"", 0, None
            elif number == 9:
                content_range = "bytes 0-1/2"
            elif number == 10:
                size -= 1
            elif number == 21:
                data += b"!"
                size = None
            elif number in (30, 31):
                if number == 30:
                    data = data[:PREFIX]
                size = None
        elif number in (11, 12, 14) and (site == "A" or number == 12):
            data = b"x" + data[1:]
        self.send_response(status)
        if site == "A" and number == 5:
            self.send_header("Content-Encoding", "gzip")
        if size is not None:
            self.send_header("Content-Length", str(size))
        if content_range:
            self.send_header("Content-Range", content_range)
            if number == 22:
                self.send_header("Content-Range", content_range)
        self.end_headers()
        if number == 32:
            # Receive data for over 15 s. A total-duration timeout would break this download.
            for _ in range(4):
                self.wfile.write(data[:PREFIX])
                data = data[PREFIX:]
                time.sleep(4)
        if site == "A" and number == 33:
            self.wfile.write(data[:PREFIX])
            time.sleep(18)
            return
        if site == "A" and number == 28:
            self.wfile.write(data[:2])
            time.sleep(0.02)
            data = data[2:]
        self.wfile.write(data)


HARNESS = r'''
package atlas.mobile

import java.io.File
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URI
import java.util.concurrent.CancellationException
import java.util.concurrent.FutureTask
import kotlin.concurrent.thread

inline fun <reified T : Exception> expect(block: () -> Unit): T {
    val error = runCatching(block).exceptionOrNull()
    check(error is T) { "Expected ${T::class.simpleName}, got $error" }
    return error
}

fun main(args: Array<String>) {
    val (base, dir) = args
    val root = File(dir)
    fun sources(name: String) = listOf(UpdateOrigin("$base/$name.json"), UpdateOrigin("$base/mirror/$name.json"))
    val sites = sources("stable")
    val body = File(root, "body").readBytes()
    val prefix = body.copyOf(4096)
    fun release(n: Int) = UpdateRelease("", 1, "", Long.MAX_VALUE, n.toLong(), "1.0.0", 29,
        URI("$base/mirror/Hengduan-Atlas-1.0.0-$n.apk"), body.size.toLong(), body.sha256(), "")
    fun file(n: Int) = File(root, "$n.apk")
    fun run(n: Int, confirm: Boolean = false, reverse: Boolean = false) {
        UpdateTransfer().downloadMirrored(if (reverse) sites.reversed() else sites, release(n), file(n), confirm) {}
        check(file(n).readBytes().contentEquals(body))
    }
    if (args.last() == "stage") {
        file(35).writeBytes(prefix)
        expect<UpdateRestartRequired> { run(35) }
        return
    }
    // The preceding JVM exited while waiting for consent. An ordinary new tap cannot bypass it.
    UpdateTransfer.discardState(file(35), release(35))
    expect<UpdateRestartRequired> { run(35) }
    check(file(35).readBytes().contentEquals(prefix))
    run(35, confirm = true)
    check(UpdateTransfer().check(sites[0]) == "{}")
    repeat(4) { expect<UpdateProblem> { UpdateTransfer().check(sites[0]) } }
    val truncated = expect<Exception> { UpdateTransfer().check(sites[0]) }
    check(truncated is IOException || truncated is UpdateProblem)
    expect<SocketTimeoutException> { UpdateTransfer().check(sites[0], 100L) }
    expect<SocketTimeoutException> { UpdateTransfer().check(sites[1], 0L) }

    for (n in listOf(1, 2, 3, 4, 5, 6, 19, 20, 28)) run(n, reverse = n == 2)
    // No truncation, no second GET or extra source until explicit approval.
    for (n in listOf(7, 8, 9, 10, 17, 21, 22, 30)) {
        file(n).writeBytes(prefix)
        repeat(2) { expect<UpdateRestartRequired> { run(n) } }
        check(file(n).readBytes().contentEquals(prefix))
        run(n, confirm = true)
    }
    expect<UpdateRestartRequired> { run(11) }
    check(file(11).length() == body.size.toLong())
    UpdateTransfer.discardState(file(11), release(11))
    expect<UpdateRestartRequired> { run(11) }
    run(11, confirm = true)

    // A second invalid digest or a bad digest after an ignored Range cannot spend another restart.
    for (n in listOf(12, 14)) {
        if (n == 14) file(n).writeBytes(prefix)
        expect<UpdateRestartRequired> { run(n) }
        repeat(2) { expect<UpdateProblem> { run(n, confirm = true) } }
        check(!file(n).exists())
        UpdateTransfer.discardState(file(n), release(n))
        expect<UpdateRestartRequired> { run(n) }
    }
    file(13).writeBytes(prefix.clone().also { it[0] = 1 })
    expect<UpdateRestartRequired> { run(13) }
    UpdateTransfer.discardState(file(13))
    check(!file(13).exists())
    run(13)

    // A cancelled task keeps its prefix, rejects a different file, and can resume after RC promotion.
    val work = UpdateTransfer()
    val rc = release(15).copy(channel = "rc", rcNumber = 1)
    expect<CancellationException> {
        work.downloadMirrored(sources("rc"), rc, file(15)) { work.cancel() }
    }
    val done = file(15).length()
    check(done in 1 until rc.size)
    File(root, "cancelled").writeText(done.toString())
    expect<UpdateProblem> {
        UpdateTransfer().downloadMirrored(sites, release(15).copy(minSdk = 30), file(15)) {}
    }
    check(file(15).length() == done)
    run(15)

    expect<IOException> { run(16) }
    expect<UpdateProblem> { run(16, reverse = true) }
    check(file(16).length() == 8192L)
    UpdateTransfer.discardState(file(16))
    check(file(16).length() == 8192L)

    // After switching, a foreground pause cannot reset the consumed switch.
    val pause = UpdateTransfer()
    expect<CancellationException> {
        pause.downloadMirrored(sites, release(18), file(18)) { pause.cancel() }
    }
    File(root, "switched").writeText(file(18).length().toString())
    run(18)

    val full = object : File(root, "full") { override fun getUsableSpace() = 0L }
    val blocked = object : File(root, "blocked.apk") { override fun getParentFile() = full }
    check(expect<UpdateProblem> {
        UpdateTransfer().downloadMirrored(sites, release(23), blocked) {}
    }.reason == NO_ROOM)
    check(!blocked.exists())

    // A directory, a broken sidecar and a mid-write callback error are all local failures.
    check(file(24).mkdir())
    expect<IOException> { run(24) }
    val stopped = UpdateTransfer()
    stopped.cancel()
    expect<CancellationException> { stopped.downloadMirrored(sites, release(25), file(25)) {} }
    File(root, "26.apk.transfer").writeText("broken")
    expect<UpdateProblem> { run(26) }
    UpdateTransfer.discardState(file(26))
    run(26)

    UpdateTransfer().download(sites[1], release(27), file(27)) {}
    UpdateTransfer().verify(release(27), file(27))
    expect<IOException> {
        UpdateTransfer().downloadMirrored(sites, release(29), file(29)) { throw IOException() }
    }
    file(31).writeBytes(prefix)
    run(31)
    val change = UpdateTransfer()
    expect<CancellationException> {
        change.downloadMirrored(sites, release(34), file(34)) { change.cancel() }
    }
    File(root, "reordered").writeText(file(34).length().toString())
    run(34, reverse = true)

    val timeout = FutureTask {
        val started = System.nanoTime()
        run(33)
        val elapsed = (System.nanoTime() - started) / 1_000_000
        check(elapsed in 14_500L..17_900L) { "idle timeout: $elapsed ms" }
        println("PASS idle failover after $elapsed ms")
    }
    thread { timeout.run() }
    run(32)
    timeout.get()
}
'''


def test(root, server):
    def run(*args, **options):
        subprocess.run(args, check=True, env={**os.environ, "JAVA_HOME": str(JAVA)}, **options)

    cert, key, trust = [root / name for name in ("localhost.crt", "localhost.pem", "test.p12")]
    run("openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
        "-addext", "subjectAltName=DNS:localhost", "-keyout", key, "-out", cert, stderr=subprocess.PIPE)
    run(JAVA / "bin/keytool", "-importcert", "-noprompt", "-file", cert, "-keystore", trust,
        "-storepass", "test-only", stderr=subprocess.PIPE)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, key)
    server.socket = context.wrap_socket(server.socket, server_side=True)
    server.requests = {}
    server.feeds = ["ok", "partial", "huge", "gzip", "html", "short", "slow"]
    (root / "body").write_bytes(BODY)
    (root / "Test.kt").write_text(HARNESS)
    run(KOTLIN / "bin/kotlinc", "-classpath", JSON, SRC / "UpdateFeed.kt", SRC / "UpdateTransfer.kt",
        root / "Test.kt", "-include-runtime", "-d", root / "test.jar", timeout=90)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        for phase in ("stage", "resume"):
            run(JAVA / "bin/java", f"-Djavax.net.ssl.trustStore={trust}", "-Djavax.net.ssl.trustStorePassword=test-only",
                "-classpath", str(root / "test.jar") + os.pathsep + str(JSON), "atlas.mobile.TestKt",
                f"https://localhost:{server.server_port}", root, phase, timeout=45)
    finally:
        server.shutdown()
    a, b = ("A", 0), ("B", 0)
    pa, pb = ("A", PREFIX), ("B", PREFIX)
    expected = {n: [a, b] for n in (3, 4, 5, 6, 11, 12, 19, 20, 28)}
    expected.update({n: [pa, a] for n in (7, 8, 9, 10, 13, 14, 21, 22, 30)})
    expected.update({1: [a, pb], 2: [b, pa], 15: [a, ("A", int((root / "cancelled").read_text()))],
                     16: [a, pb], 17: [pa, pb, b], 18: [a, b, ("B", int((root / "switched").read_text()))],
                     26: [a], 27: [b], 29: [a], 31: [pa], 32: [a], 33: [a, pb],
                     34: [a, ("B", int((root / "reordered").read_text()))], 35: [pa, a]})
    assert not server.feeds and server.requests == expected, server.requests
    print("PASS HTTPS feed limits, bidirectional resume, cancellation, promotion, restart consent, "
          "persistent budgets, storage and integrity; all source and byte offsets matched")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as host:
        test(Path(folder), host)
