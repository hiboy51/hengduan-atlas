package atlas.mobile

import org.json.JSONObject
import java.net.URI
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.Signature
import java.security.interfaces.RSAPublicKey
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

internal const val FEED_LIMIT = 10 * 1024
internal const val INVALID_FEED = "更新清单未通过校验。请稍后再试。"
internal class UpdateProblem(val reason: String) : Exception(reason)

internal fun ByteArray.hex() = joinToString("") { "%02x".format(it) }
internal fun ByteArray.sha256() = MessageDigest.getInstance("SHA-256").digest(this).hex()

private const val GITHUB = "https://github.com/hiboy51/hengduan-atlas/releases/download/"
private val releasePath = URI(GITHUB).rawPath
private val cdn = setOf("release-assets.githubusercontent.com", "objects.githubusercontent.com",
    "github-releases.githubusercontent.com")
private val hostName = Regex("""(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}""")
private val safePath = Regex("""(?:/[A-Za-z0-9_+-][A-Za-z0-9._+-]*)+""")
private val digest = Regex("[0-9a-f]{64}")
private val versionName = Regex("""[0-9]+\.[0-9]+\.[0-9]+""")

/** The two feed hosts come from build configuration. Never derive an origin from the payload. */
internal class UpdateOrigin(index: String, dropHost: String = "") {
    private val base = try { URI(index) } catch (_: Exception) { throw UpdateProblem(INVALID_FEED) }
    private val local = base.host == "localhost" && base.port in 1..65535
    private val loopback = "https://localhost:" + base.port + "/"
    val channel = base.rawPath.orEmpty().substringAfterLast('/').removeSuffix(".json")
    private val mirror = if (local) loopback + "mirror/" else GITHUB + "android-updates-v2/"
    private val primary = if (local) loopback else "https://$dropHost/android/"
    private val isMirror = index == "$mirror$channel.json"

    init {
        val pinned = local || (dropHost.length <= 253 && hostName.matches(dropHost) &&
            dropHost != "github.com" && dropHost !in cdn)
        if (channel !in setOf("stable", "rc") || (!isMirror && !(pinned && index == "$primary$channel.json"))) {
            throw UpdateProblem("尚未配置更新地址。")
        }
    }

    fun feed() = base

    private fun trusted(uri: URI): Boolean {
        if (uri.scheme != "https" || uri.rawUserInfo != null || uri.rawFragment != null ||
            !safePath.matches(uri.rawPath.orEmpty())) return false
        if (local) return uri.rawAuthority == base.rawAuthority && uri.rawPath.startsWith("/mirror/")
        return uri.rawAuthority in cdn || (uri.rawAuthority == "github.com" &&
            uri.rawPath.startsWith(releasePath) && uri.rawPath.removePrefix(releasePath).count { it == '/' } == 1)
    }

    fun download(url: String): URI {
        val uri = try { URI(url) } catch (_: Exception) { throw UpdateProblem(INVALID_FEED) }
        if (!trusted(uri) || uri.rawQuery != null || !uri.rawPath.endsWith(".apk") ||
            (!local && uri.rawAuthority != "github.com")) throw UpdateProblem(INVALID_FEED)
        return uri
    }

    fun redirect(from: URI, location: String): URI {
        try {
            require(isMirror && trusted(from))
            val next = URI(location)
            require(next.rawPath.orEmpty().split('/').none { it == "." || it == ".." })
            val target = from.resolve(next)
            require(trusted(target))
            if (target.rawAuthority == "github.com") {
                require(from.rawAuthority == "github.com" && target.rawPath == from.rawPath)
            }
            return target
        } catch (_: Exception) {
            throw UpdateProblem("更新地址不受信任，已停止下载。")
        }
    }

    /** Recheck the signed canonical URL before using either endpoint, including after resume. */
    fun artifact(release: UpdateRelease): URI {
        val name = release.name
        val version = release.version
        val suffix = if (channel == "rc") "-rc" + release.rcNumber else ""
        val file = "Hengduan-Atlas-$name-$version.apk"
        val canonical = if (local) loopback + "mirror/" + file else GITHUB + "android-v$name$suffix/$file"
        val validNumber = if (channel == "rc") release.rcNumber in 1..999_999 else release.rcNumber == 0
        if (release.channel != channel || !validNumber || version !in 1..Int.MAX_VALUE.toLong() ||
            name.length > 64 || !versionName.matches(name) ||
            release.url.toString() != canonical) throw UpdateProblem(INVALID_FEED)
        return if (isMirror) release.url else base.resolve("/$file")
    }
}

internal data class UpdateRelease(
    val envelope: String,
    val revision: Long,
    val fingerprint: String,
    val expires: Long,
    val version: Long,
    val name: String,
    val minSdk: Int,
    val url: URI,
    val size: Long,
    val sha256: String,
    val notes: String,
    val channel: String = "stable",
    val rcNumber: Int = 0,
    val allowlist: Set<String> = emptySet()
) {
    // App identity is checked by the feed. A promotion or a note correction can change URLs.
    val fileId = "$version/$name/$minSdk/$size/$sha256".toByteArray().sha256()
    fun sameFile(other: UpdateRelease) = fileId == other.fileId

    fun revalidate(now: Long = System.currentTimeMillis() / 1000) {
        if (expires != Long.MAX_VALUE && expires <= now) throw UpdateProblem("更新清单已过期。请检查系统日期，稍后重试。")
    }
}

internal data class UpdateEntry(
    val channel: String,
    val revision: Long,
    val fingerprint: String,
    val release: UpdateRelease?,
    val throughVersionCode: Long = 0
)

private val common = setOf("schema", "channel", "applicationId", "revision", "issuedAt", "state")
private val published = common + setOf("versionCode", "versionName", "minSdk", "url", "size", "sha256", "notes")
private val candidate = published + setOf("rcNumber", "allowlist")
private val withdrawn = common + "throughVersionCode"

// Android's JSONObject accepts duplicate keys, comments, bare words and trailing data.
// v2 is a flat JSON object of positive integers, strings and one optional string list.
private const val WS = """[ \t\r\n]*"""
private const val STRING = """"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*+""""
private const val ARRAY = """\[$WS(?:$STRING$WS(?:,$WS$STRING$WS)*+)?\]"""
private val member = Regex("""$WS"([a-zA-Z0-9]+)"$WS:$WS(?:[1-9][0-9]*+|$STRING|$ARRAY)$WS([},])""")
private val envelope = Regex("""$WS\{$WS"payload"$WS:$WS"([A-Za-z0-9+/=]+)"$WS,$WS"signature"$WS:$WS"([A-Za-z0-9+/=]+)"$WS\}$WS""")

private fun parseBody(body: ByteArray): JSONObject {
    val text = body.decodeToString(throwOnInvalidSequence = true).trim(' ', '\t', '\r', '\n')
    require(text.startsWith('{'))
    val keys = mutableSetOf<String>()
    var end = 0
    do {
        val match = requireNotNull(member.matchAt(text, end + 1))
        require(keys.add(match.groupValues[1]))
        end = match.range.last
    } while (text[end] == ',')
    require(end == text.lastIndex)
    return JSONObject(text)
}

/** Verify the exact UTF-8 bytes first. History, installed version and SDK are separate decisions. */
internal class UpdateFeed(val origin: UpdateOrigin, private val publicKey: String, private val app: String) {
    private fun verifiedPayload(raw: String): ByteArray {
        require(raw.length <= FEED_LIMIT)
        val match = requireNotNull(envelope.matchEntire(raw))
        val decoder = Base64.getDecoder()
        fun field(i: Int) = decoder.decode(match.groupValues[i]).also {
            require(Base64.getEncoder().encodeToString(it) == match.groupValues[i])
        }
        val body = field(1)
        val key = KeyFactory.getInstance("RSA")
            .generatePublic(X509EncodedKeySpec(decoder.decode(publicKey))) as RSAPublicKey
        require(key.modulus.bitLength() >= 2048)
        val verifier = Signature.getInstance("SHA256withRSA")
        verifier.initVerify(key)
        verifier.update(body)
        require(verifier.verify(field(2)))
        return body
    }

    fun verifyV2(raw: String, now: Long = System.currentTimeMillis() / 1000): UpdateEntry {
        try {
            val body = verifiedPayload(raw)
            val json = parseBody(body)
            fun number(field: String, max: Long = Long.MAX_VALUE): Long {
                val value = json.get(field)
                require(value is Int || value is Long)
                return (value as Number).toLong().also { require(it in 1..max) }
            }
            fun text(field: String) = json.get(field) as String
            val channel = origin.channel
            val rc = channel == "rc"
            require(number("schema") == 2L && text("channel") == channel && text("applicationId") == app)
            require(number("issuedAt") - 300 <= now)
            val revision = number("revision")
            val fingerprint = body.sha256()
            val fields = json.keys().asSequence().toSet()
            val max = Int.MAX_VALUE.toLong()
            if (text("state") == "withdrawn") {
                require(fields == withdrawn)
                return UpdateEntry(channel, revision, fingerprint, null, number("throughVersionCode", max))
            }
            require(text("state") == "release" && fields == (if (rc) candidate else published))
            val name = text("versionName")
            val hash = text("sha256")
            require(name.length <= 64 && versionName.matches(name) && digest.matches(hash))
            val notes = text("notes")
            require(notes.isNotBlank() && notes.length <= 800 && Charsets.UTF_8.newEncoder().canEncode(notes) &&
                notes.none { (it.isISOControl() && it != '\n') || it in '\u202a'..'\u202e' || it in '\u2066'..'\u2069' })
            val allowed = if (rc) {
                val list = json.getJSONArray("allowlist")
                require(list.length() <= 64)
                val hashes = List(list.length()) { list.get(it) as String }
                require(hashes.all { digest.matches(it) } && hashes.zipWithNext().all { (a, b) -> a < b })
                hashes.toSet()
            } else emptySet()
            val release = UpdateRelease(raw, revision, fingerprint, Long.MAX_VALUE,
                number("versionCode", max), name, number("minSdk", max).toInt(), origin.download(text("url")),
                number("size", 199_999_999), hash, notes, channel,
                if (rc) number("rcNumber", 999_999).toInt() else 0, allowed)
            origin.artifact(release)
            return UpdateEntry(channel, revision, fingerprint, release)
        } catch (_: Exception) {
            throw UpdateProblem(INVALID_FEED)
        }
    }
}
