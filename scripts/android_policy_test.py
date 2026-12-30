#!/usr/bin/env python3
"""Exercise the shipped v2 parser and policy with in-memory keys, no device or network.

Run python3 -B scripts/android_policy_test.py. See android_update_test.py for JBR,
Kotlin and org.json location overrides. No APK, Android SDK or signing files needed.
"""

import os
from pathlib import Path
import tempfile

from android_update_test import JAVA, JSON, KOTLIN, SRC, run


HARNESS = r'''
package atlas.mobile

import java.io.ByteArrayOutputStream
import java.security.KeyPairGenerator
import java.security.Signature
import java.util.Base64
import java.util.Properties
import org.json.JSONArray
import org.json.JSONObject

private const val APP = "com.hengduan.atlas"
private const val GH = "https://github.com/hiboy51/hengduan-atlas/releases/download/"
private const val DROP = "updates.example.test"
private const val LOCAL = "https://localhost:18443"
private const val NOW = 1_800_000_000L
private val keys = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()
private fun b64(bytes: ByteArray) = Base64.getEncoder().encodeToString(bytes)
private val publicKey = b64(keys.public.encoded)
private val code = "0123456789abcdef0123456789abcdef"
private val hash = deviceHash(code)
private val stable = UpdateOrigin("https://$DROP/android/stable.json", DROP)
private val rc = UpdateOrigin(GH + "android-updates-v2/rc.json")
private val policy = UpdatePolicy(7, 36)
private var rejections = 0

private fun reject(block: () -> Unit) {
    check(runCatching(block).exceptionOrNull() is UpdateProblem) { "Expected UpdateProblem" }
    rejections++
}

private fun sign(data: ByteArray): String {
    val signer = Signature.getInstance("SHA256withRSA")
    signer.initSign(keys.private)
    signer.update(data)
    return """{"payload":"${b64(data)}","signature":"${b64(signer.sign())}"}"""
}

private fun common(rev: Long, channel: String) = JSONObject().put("schema", 2).put("channel", channel)
    .put("revision", rev).put("issuedAt", NOW - 366 * 86400).put("applicationId", APP)

private fun body(rev: Long = 101, version: Int = 8, name: String = "0.9.99", test: Boolean = false): JSONObject {
    val suffix = if (test) "-rc1" else ""
    val obj = common(rev, if (test) "rc" else "stable").put("state", "release").put("versionName", name)
        .put("versionCode", version).put("minSdk", 29).put("notes", "山口、河谷\n\"雪山\" 与 🌍")
        .put("size", 2_000_000).put("sha256", "a".repeat(64))
        .put("url", GH + "android-v$name$suffix/Hengduan-Atlas-$name-$version.apk")
    if (test) obj.put("rcNumber", 1).put("allowlist", JSONArray().put(hash))
    return obj
}

private fun parse(obj: JSONObject, origin: UpdateOrigin = if (obj.get("channel") == "rc") rc else stable) =
    UpdateFeed(origin, publicKey, APP).verifyV2(sign(obj.toString().toByteArray()), NOW)

private fun withdraw(rev: Long, version: Int, channel: String = "stable") =
    parse(common(rev, channel).put("state", "withdrawn").put("throughVersionCode", version))

private fun reload(history: UpdateHistory): UpdateHistory {
    val bytes = ByteArrayOutputStream()
    Properties().apply { history.write(this); store(bytes, null) }
    val restored = UpdateHistory.read(Properties().apply { load(bytes.toByteArray().inputStream()) }, history.channel)
    check(restored == history)
    return restored
}

private fun resolve(vararg entries: UpdateEntry, old: UpdateHistory = UpdateHistory("stable")) =
    policy.resolve(old, entries.toList())

private fun protocol() {
    val feed = UpdateFeed(stable, publicKey, APP)
    val json = body().toString()
    val signed = sign(json.toByteArray())
    val release = requireNotNull(feed.verifyV2(signed, NOW).release)
    release.revalidate(NOW + 10L * 365 * 86400)
    check(feed.verifyV2(signed.padEnd(FEED_LIMIT), NOW).release!!.sameFile(release))
    reject { feed.verifyV2(signed.padEnd(FEED_LIMIT + 1), NOW) }
    reject { feed.verifyV2(signed.replace(b64(json.toByteArray()), b64(body(200).toString().toByteArray())), NOW) }
    reject { feed.verifyV2(signed.replace("signature", "payload"), NOW) }
    reject { feed.verifyV2(signed + "{}", NOW) }
    reject { feed.verifyV2(sign(json.toByteArray() + 0xFF.toByte()), NOW) }
    for (invalid in listOf(json + "{}", """{"schema":2,""" + json.drop(1),
        json.replace("\"size\":2000000", "\"size\":2e6"), json.replace("\"schema\":2", "\"schema\":02"))) {
        reject { feed.verifyV2(sign(invalid.toByteArray()), NOW) }
    }
    for (key in body().keys().asSequence()) reject { parse(body().apply { remove(key) }, stable) }
    for ((key, value) in listOf("schema" to 1, "channel" to "rc", "state" to "inactive", "issuedAt" to 0,
        "issuedAt" to NOW + 301, "revision" to "22", "versionCode" to 0, "versionCode" to 2147483648L,
        "versionName" to "1.2.3-rc1", "minSdk" to -1, "minSdk" to 2147483648L, "size" to 200_000_000,
        "size" to 0, "applicationId" to "$APP.debug", "sha256" to "A".repeat(64), "notes" to " ",
        "notes" to "a".repeat(801), "notes" to "\u202Etest", "notes" to "\tHello", "extra" to 1,
        "expiresAt" to NOW, "rcNumber" to 1, "allowlist" to JSONArray(), "throughVersionCode" to 8)) {
        reject { parse(body().put(key, value), stable) }
    }
    for (expiry in listOf(NOW - 1, NOW + 1)) reject { parse(body().put("schema", 1).put("expiresAt", expiry)) }
    val good = body().put("issuedAt", NOW + 300).put("size", 199_999_999)
    check(parse(good).release!!.size == 199_999_999L)
    check(parse(body(Long.MAX_VALUE)).revision == Long.MAX_VALUE)
    val revoked = common(103, "stable").put("state", "withdrawn").put("throughVersionCode", 8)
    reject { parse(revoked.put("notes", "unexpected")) }
    reject { withdraw(103, 0) }
    reject { parse(body(test = true), stable) }
    for (key in listOf("rcNumber", "allowlist")) reject { parse(body(test = true).apply { remove(key) }) }
    for (number in listOf(-1, 0, 1_000_000)) reject { parse(body(test = true).put("rcNumber", number)) }
    fun allow(values: List<String>) = parse(body(test = true).put("allowlist", JSONArray(values)))
    val hashes = (1..65).map { it.toString(16).padStart(64, '0') }
    check(allow(emptyList()).release!!.allowlist.isEmpty())
    check(allow(hashes.take(64)).release!!.allowlist.size == 64)
    for (list in listOf(hashes, listOf(hash, hash), hashes.take(2).reversed(),
        listOf(hash.uppercase()), listOf(code), listOf("g".repeat(64)))) reject { allow(list) }
    check(hash == "4ff0dd9f791acd71e4ab914cd0fafe1eac5cdc7760a0cd6890dbaa3a6ef7fe7c")
    check(deviceHash(code.uppercase()) == hash)
    check(List(8) { newDeviceCode() }.distinct().filter { it.matches(Regex("[0-9a-f]{32}")) }.size == 8)
    for (bad in listOf("", " $code", code.drop(1), hash, "g".repeat(32)))
        check(runCatching { deviceHash(bad) }.isFailure)
}

private fun origins() {
    val file = "Hengduan-Atlas-0.9.99-8.apk"
    val release = parse(body()).release!!
    val github = UpdateOrigin(GH + "android-updates-v2/stable.json")
    check(stable.artifact(release).toString() == "https://$DROP/$file")
    check(github.artifact(release) == release.url)
    check(rc.artifact(parse(body(test = true)).release!!).toString() == GH + "android-v0.9.99-rc1/$file")
    reject { rc.artifact(release) }
    reject { stable.redirect(stable.feed(), "/android/stable.json") }
    reject { stable.redirect(stable.artifact(release), release.url.toString()) }
    val url = release.url.toString()
    for (bad in listOf("https://$DROP/$file", "$LOCAL/mirror/$file", url + "?key=test", url + "#fragment",
        url.replace("-8.apk", "-9.apk"), url.replace("/android-v", "/other-v"), url.replace("99/", "99-rc1/"),
        url.replace("github.com", "github.com:443"), url.replace("/$file", "/%2F$file"))) {
        reject { parse(body().put("url", bad)) }
    }
    for (bad in listOf("http://$DROP", "https://user@$DROP", "https://$DROP:443", "https://$DROP.evil",
        "https://sub.$DROP", "https://$DROP/android/..")) reject { UpdateOrigin("$bad/android/stable.json", DROP) }
    for (path in listOf("/stable.json", "/android/../android/stable.json", "/android%2Fstable.json",
        "/android/stable.json?x", "/android/stable.json#ref", "/android/foo.json"))
        reject { UpdateOrigin("https://$DROP$path", DROP) }
    reject { UpdateOrigin("https://$DROP/android/stable.json") }
    reject { UpdateOrigin(GH + "android-updates/stable.json") }
    reject { github.redirect(github.feed(), GH + "android-updates/stable.json") }
    reject { github.redirect(release.url, GH + "android-v0.8.0/$file") }
    reject { stable.artifact(release.copy(rcNumber = 1)) }
    for (host in listOf("release-assets.githubusercontent.com", "github-releases.githubusercontent.com",
        "objects.githubusercontent.com")) github.redirect(release.url, "https://$host/asset/1?x=a%2Fb")
    for (bad in listOf("https://release-assets.githubusercontent.com.evil/a", "https://user@github.com/a",
        "https://objects.githubusercontent.com:443/x", "../secret/file", "/other/repo/a", "file:///tmp/feed"))
        reject { github.redirect(release.url, bad) }
    val primary = UpdateOrigin("$LOCAL/stable.json")
    val mirror = UpdateOrigin("$LOCAL/mirror/stable.json")
    val local = body().put("url", "$LOCAL/mirror/$file").put("applicationId", "$APP.debug")
    val test = UpdateFeed(primary, publicKey, "$APP.debug").verifyV2(sign(local.toString().toByteArray()), NOW).release!!
    check(primary.artifact(test).toString() == "$LOCAL/$file" && mirror.artifact(test) == test.url)
    reject { UpdateOrigin("https://localhost:18444/stable.json").artifact(test) }
    reject { parse(body(), primary) }
    reject { UpdateOrigin("$LOCAL/other/stable.json") }
    reject { UpdateOrigin("https://localhost:0001/stable.json") }
}

private fun history() {
    val first = parse(body())
    val second = parse(body(102, 9))
    val stale = resolve(first, second)
    check(stale.release == second.release && !stale.synced)
    check(resolve(second, first) == stale)
    check(resolve(second, second).synced && !resolve(second).needsMirror)
    check(resolve(first, old = reload(stale.history)).status == UpdateStatus.STALE)
    check(resolve().status == UpdateStatus.UNAVAILABLE)
    val incompatible = resolve(first, parse(body(102, 9).put("minSdk", 37)))
    check(incompatible.status == UpdateStatus.INCOMPATIBLE && incompatible.needsMirror)
    check(resolve(first, old = reload(incompatible.history)).release == null)
    val other = parse(body(101).put("notes", "修订说明"))
    val collision = resolve(first, other)
    check(collision.status == UpdateStatus.BLOCKED)
    check(collision == resolve(other, first))
    check(resolve(first, old = reload(collision.history)).status == UpdateStatus.BLOCKED)
    check(resolve(second, old = reload(collision.history)).release == second.release)
    check(resolve(first, parse(body(102).put("notes", "修订说明"))).release!!.sameFile(first.release!!))
    val rollback = resolve(parse(body(101, 9)), parse(body(102, 8)))
    check(rollback.status == UpdateStatus.BLOCKED && rollback.history.highestVersion == 9L)
    check(resolve(parse(body(103, 8)), old = reload(rollback.history)).status == UpdateStatus.BLOCKED)
    for (otherFile in listOf(body(102).put("sha256", "b".repeat(64)), body(102).put("minSdk", 30),
        body(102).put("size", 12345), body(102, 8, "0.9.98"))) {
        val blocked = resolve(first, parse(otherFile))
        check(blocked.status == UpdateStatus.BLOCKED)
        check(resolve(parse(body(103)), old = reload(blocked.history)).status == UpdateStatus.BLOCKED)
        check(resolve(parse(body(104, 9)), old = blocked.history).status == UpdateStatus.AVAILABLE)
    }
    val old = resolve(parse(body(104, 8))).history
    val late = resolve(withdraw(103, 8), old = reload(old))
    check(late.status == UpdateStatus.WITHDRAWN && late.history.revision == 104L)
    check(reload(late.history).throughVersionCode == 8L)
    val stopped = resolve(withdraw(102, 7), parse(body(104, 8)), old = reload(late.history))
    check(stopped.status == UpdateStatus.WITHDRAWN && stopped.history.throughVersionCode == 8L)
    check(resolve(parse(body(105, 9)), old = stopped.history).status == UpdateStatus.AVAILABLE)
    check(resolve(first, withdraw(102, 8)).status == UpdateStatus.WITHDRAWN)
    val legacy = Properties().apply { setProperty("revision", "1800000000001"); setProperty("fingerprint", hash) }
    val migrated = UpdateHistory.read(legacy, "stable")
    check(reload(migrated).revision == 1800000000001L && UpdateHistory.read(legacy, "rc") == UpdateHistory("rc"))
    check(resolve(first, old = migrated).status == UpdateStatus.STALE)
    check(resolve(parse(body(1800000000002)), old = migrated).release != null)
    migrated.write(legacy)
    legacy.setProperty("stable.highest", "9")
    reject { UpdateHistory.read(legacy, "stable") }
    migrated.write(legacy)
    legacy.remove("stable.revision")
    reject { UpdateHistory.read(legacy, "stable") }
    reject { UpdateHistory.read(Properties().apply { setProperty("fingerprint", hash) }, "stable") }
}

private fun selection() {
    val main = parse(body())
    val test = parse(body(1, 9, "0.10.0", true))
    fun choose(a: UpdateEntry? = main, b: UpdateEntry? = test, member: String = hash, installed: Long = 7,
        previous: UpdateChoice? = null): UpdateChoice {
        val p = UpdatePolicy(installed, 36)
        return p.choose(
            p.resolve(previous?.stable?.history?.let(::reload) ?: UpdateHistory("stable"), listOfNotNull(a)),
            p.resolve(previous?.rc?.history?.let(::reload) ?: UpdateHistory("rc"), listOfNotNull(b)), member)
    }
    check(choose().target == test.release)
    check(choose(a = null).target == null && choose(a = withdraw(103, 8)).target == null)
    check(choose(b = null).target == main.release && choose(member = "").target == main.release)
    check(choose(member = "f".repeat(64)).target == main.release)
    check(choose(installed = 9).target == null)
    val next = parse(body(2, 10, "0.10.0", true))
    check(choose(b = next, installed = 9).target == next.release)
    for (name in listOf("0.9.99", "0.09.099", "0.9.10", "0.8.100"))
        check(choose(b = parse(body(2, 10, name, true))).target == main.release)
    check(choose(b = parse(body(2, 7, "1.0.0", true))).target == main.release)
    check(choose(b = parse(body(2, 9, "0.10.0", true).put("minSdk", 37))).target == main.release)
    val removed = parse(body(2, 9, "0.10.0", true).put("allowlist", JSONArray()))
    val empty = choose(b = removed, previous = choose())
    check(empty.target == main.release && choose(previous = empty).target == main.release)
    val withdrawn = choose(b = withdraw(3, 10, "rc"), previous = empty)
    check(withdrawn.target == main.release && choose(previous = withdrawn).target == main.release)
    val promoted = parse(body(103, 9, "0.10.0"))
    check(promoted.release!!.sameFile(test.release!!))
    check(choose(a = promoted).target == promoted.release)
    check(choose(a = promoted, installed = 9).target == null)
    val changed = parse(body(103, 9, "0.10.0").put("sha256", "b".repeat(64)))
    val collision = choose(a = changed)
    check(collision.target == null && collision.rc.history.blocked && collision.stable.history.blocked)
    check(choose(a = changed, b = null, previous = collision).target == null)
    val moved = choose(b = next, previous = choose())
    check(choose(a = changed, b = null, previous = moved).target == null)
    check(choose(a = promoted, b = null, previous = moved).target == promoted.release)
}

fun main() {
    protocol()
    origins()
    history()
    selection()
    println("PASS signed v2 stable/RC, $rejections rejected inputs, origins, migration, restart, rollback, late withdrawal, allowlist and promotion")
}
'''


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as path:
        harness = Path(path) / "Policy.kt"
        jar = Path(path) / "policy.jar"
        harness.write_text(HARNESS, encoding="utf-8")
        run(KOTLIN / "bin/kotlinc", "-classpath", JSON, SRC / "UpdateFeed.kt", SRC / "UpdatePolicy.kt",
            harness, "-include-runtime", "-d", jar, timeout=90)
        run(JAVA / "bin/java", "-classpath", str(jar) + os.pathsep + str(JSON), "atlas.mobile.PolicyKt", timeout=30)
