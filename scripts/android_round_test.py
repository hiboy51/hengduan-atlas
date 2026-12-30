#!/usr/bin/env python3
"""Integration checks for signed update rounds and on-disk history via a loopback HTTPS server.

The JVM stub below implements just the Android file API. Actual AtomicFile and Activity
lifecycle behaviour are also exercised in the separate Android emulator acceptance run.
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
import ssl
import subprocess
import tempfile
import threading
import time

from android_channels import APP, digest_code, sign_feed
import android_update_fixture as fixture
from android_update_test import JAVA, JSON, KOTLIN, SRC, run


ATOMIC_FILE = r'''
package android.util

import java.io.File
import java.io.FileOutputStream

class AtomicFile(val baseFile: File) {
    private val next = File(baseFile.parentFile, baseFile.name + ".new")
    fun openRead() = baseFile.inputStream()
    fun startWrite() = next.outputStream()
    fun finishWrite(out: FileOutputStream) { out.close(); check(next.renameTo(baseFile)) }
    fun failWrite(out: FileOutputStream) { out.close(); next.delete() }
}
'''


HARNESS = r'''
package atlas.mobile

import java.io.File
import java.util.concurrent.CancellationException
import java.util.concurrent.FutureTask
import kotlin.concurrent.thread

fun main(args: Array<String>) {
    val root = File(args[0])
    val host = args[1]
    val key = File(root, "key.b64").readText()
    val seen = File(root, "requests")
    val dir = File(root, "journal").also { it.mkdir() }
    var journal = UpdateJournal(dir)
    val policy = UpdatePolicy(7, 36)
    fun begin(compare: Boolean = false, ms: Long = 3000, first: Long = 1100) =
        UpdateCheck("$host/stable.json", "$host/mirror/stable.json", key, "TEST_APP", policy,
            journal.history("stable"), journal.history("rc"), journal.device, compare, ms, first)
    fun serve(a: String, b: String = a, c: String = "missing", d: String = c) {
        seen.writeText("")
        File(root, "config").writeText("$a $b $c $d")
    }
    fun run(compare: Boolean = false) = begin(compare).run().also { journal.remember(it) }
    fun saved() { journal = UpdateJournal(dir) }
    fun requested(vararg paths: String) = check(seen.readLines().sorted() == paths.sorted()) { seen.readText() }

    check(journal.device.isEmpty() && journal.compareDue())
    serve("stable")
    check(run(true).choice.target?.version == 8L)
    requested("/stable.json", "/mirror/stable.json")
    saved()
    check(!journal.compareDue() && journal.compareDue(0) && journal.compareDue(System.currentTimeMillis() + 604800001L))
    serve("stable")
    check(!run().compared)
    requested("/stable.json")
    serve("bad", "stable")
    check(run().stableCount == 1 && journal.compareDue())
    requested("/stable.json", "/mirror/stable.json")

    serve("slow", "stable")
    val timeout = begin(ms = 1500, first = 300).run()
    check(timeout.compared && timeout.stableCount == 1 && timeout.choice.target?.name == "0.1.4")
    requested("/stable.json", "/mirror/stable.json")
    serve("wait", "stable")
    val manual = begin()
    val asking = FutureTask { manual.run() }
    thread { asking.run() }
    fun pending() {
        val until = System.nanoTime() + 2_000_000_000L
        while (seen.length() == 0L && System.nanoTime() < until) Thread.sleep(5)
        check(seen.length() != 0L)
    }
    pending()
    manual.compare()
    check(asking.get().choice.stable.synced)
    requested("/stable.json", "/mirror/stable.json")
    serve("slow", "stable")
    val leave = begin()
    val leaving = FutureTask { runCatching { leave.run() }.exceptionOrNull() }
    thread { leaving.run() }
    pending()
    leave.cancel()
    check(leaving.get() is CancellationException)

    val raw = journal.invitation()
    saved()
    check(raw == journal.invitation() && journal.device == deviceHash(raw))
    serve("stable", c = "allow")
    check(run().choice.target?.channel == "stable")
    journal.forgetInvitation()
    saved()
    check(journal.device.isEmpty() && journal.invitation() != raw)
    // Simulate the invitation that the publisher actually signed into the local test feed.
    File(dir, "state").appendText("invitation=" + File(root, "invited").readText() + "\n")
    saved()
    serve("stable", c = "allow", d = "new")
    val newer = run()
    val rc = checkNotNull(newer.choice.target)
    check(rc.version == 10L && rc.channel == "rc" && rc.rcNumber == 2)
    check(newer.downloads.first().feed().path == "/mirror/rc.json")
    requested("/stable.json", "/mirror/stable.json", "/rc.json", "/mirror/rc.json")
    check(journal.canRemind(rc))
    journal.save(rc, "download", reminded = true)
    saved()
    check(journal.approved(rc) && !journal.canRemind(rc))
    // A translucent system installer can cancel without stopping the Activity.
    // A manual check may never reuse a handoff that already reached the installer.
    journal.save(rc, "install")
    saved()
    check(!journal.approved(rc))
    journal.save(rc, "download")
    serve("stable", c = "removed", d = "new")
    check(run().choice.target?.channel == "stable")
    saved()
    check(runCatching { journal.save(rc, "install") }.exceptionOrNull() is UpdateProblem)
    serve("stable", c = "new")
    check(run().invitationUnknown)
    serve("stable", c = "bad")
    check(run().let { it.invitationUnknown && it.rcCount == 0 && it.choice.target?.channel == "stable" })
    serve("missing", c = "back")
    check(run().let { it.error != null && it.choice.target == null })
    saved()
    serve("stable", c = "back")
    check(run().choice.target?.let { it.sameFile(rc) && journal.approved(it) } == true)
    serve("promote", c = "back")
    check(run().choice.target?.let { it.channel == "stable" && it.sameFile(rc) && journal.approved(it) } == true)
    serve("promote", c = "stop", d = "back")
    check(run().choice.rc.status == UpdateStatus.WITHDRAWN)
    saved()
    check(journal.history("rc").throughVersionCode == 10L)
    journal.save()
    check(journal.stage.isEmpty() && journal.target == 0L)
    println("PASS signed dual-source rounds, check schedule, deadlines, manual coalescing, cancellation, " +
        "invitation, mirror RC2, removal, partial failure, stale replay, approval, promotion and withdrawal")
}
'''

ROUTES = ("/stable.json", "/mirror/stable.json", "/rc.json", "/mirror/rc.json")


class Server(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        root = self.server.root
        with self.server.guard:
            with (root / "requests").open("a") as stream:
                stream.write(self.path + "\n")
            name = (root / "config").read_text().split()[ROUTES.index(self.path)]
        if name in ("slow", "wait"):
            time.sleep(2.5 if name == "slow" else 0.35)
            name = "stable"
        body = self.server.data.get(name, b"")
        self.send_response(200 if body else 404)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except (ConnectionError, ssl.SSLError):
            pass


def exercise(root, server):
    original = fixture.ROOT
    try:
        fixture.ROOT = root
        fixture.init(False)
    finally:
        fixture.ROOT = original
    server.root = root
    server.guard = threading.Lock()
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(root / "localhost.pem", root / "localhost.key")
    server.socket = context.wrap_socket(server.socket, server_side=True)
    trust = root / "local.p12"
    run(JAVA / "bin/keytool", "-importcert", "-noprompt", "-file", root / fixture.CA,
        "-keystore", trust, "-storepass", "test-only", stderr=subprocess.PIPE)
    host = f"https://localhost:{server.server_port}"
    code = secrets.token_hex(16)
    (root / "invited").write_text(code)

    def feed(revision, build, channel="rc", invited=True, withdrawn=False):
        body = dict(schema=2, channel=channel, applicationId=APP, revision=revision,
                    issuedAt=int(time.time()), state="withdrawn" if withdrawn else "release")
        if withdrawn:
            body["throughVersionCode"] = build
        else:
            version = "0.1.4" if build == 8 else "0.1.5"
            body.update(versionCode=build, versionName=version, minSdk=29, size=1234, notes="本机测试",
                        sha256=format(build, "064x"), url=f"{host}/mirror/Hengduan-Atlas-{version}-{build}.apk")
            if channel == "rc":
                body.update(rcNumber=build - 8, allowlist=[digest_code(code)] if invited else [])
        return sign_feed(body, root / "signer.pem", root / "key.b64")

    server.data = dict(stable=feed(100, 8, "stable"), promote=feed(101, 10, "stable"), bad=b"invalid",
                       allow=feed(200, 9), new=feed(201, 10), removed=feed(202, 10, invited=False),
                       back=feed(203, 10), stop=feed(204, 10, withdrawn=True))
    (root / "Round.kt").write_text(HARNESS.replace("TEST_APP", APP))
    (root / "AtomicFile.kt").write_text(ATOMIC_FILE)
    jar = root / "check.jar"
    run(KOTLIN / "bin/kotlinc", "-classpath", JSON,
        *(SRC / f"Update{name}.kt" for name in ("Check", "Feed", "Policy", "Transfer", "Journal")),
        root / "AtomicFile.kt", root / "Round.kt", "-include-runtime", "-d", jar, timeout=90)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        run(JAVA / "bin/java", f"-Djavax.net.ssl.trustStore={trust}", "-Djavax.net.ssl.trustStorePassword=test-only",
            "-classpath", str(jar) + os.pathsep + str(JSON), "atlas.mobile.RoundKt", root, host, timeout=35)
    finally:
        server.shutdown()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory, ThreadingHTTPServer(("127.0.0.1", 0), Server) as local:
        exercise(Path(directory), local)
