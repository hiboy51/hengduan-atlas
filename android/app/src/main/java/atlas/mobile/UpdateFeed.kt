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

/** The local test origin can only be selected at compile time. Never follow a feed-provided host. */
internal class UpdateOrigin(private val index: String) {
    private val base = URI(index)
    private val local = base.host == "localhost" && base.port in 1..65535 &&
        base.rawAuthority == "localhost:" + base.port
    private val releases = "/hiboy51/hengduan-atlas/releases/download/"
    private val segment = "[A-Za-z0-9_+-][A-Za-z0-9._+-]*"
    private val cdn = setOf("release-assets.githubusercontent.com", "objects.githubusercontent.com",
        "github-releases.githubusercontent.com")

    init {
        if (index != "https://github.com" + releases + "android-updates/stable.json" &&
            !(local && valid(base) && base.rawQuery == null && base.path.endsWith(".json"))) {
            throw UpdateProblem("尚未配置更新地址。")
        }
    }

    private fun valid(uri: URI): Boolean {
        if (uri.scheme != "https" || uri.rawUserInfo != null || uri.rawFragment != null ||
            uri.rawPath.isNullOrEmpty()) return false
        if (local) return uri.rawAuthority == base.rawAuthority &&
            uri.rawPath.matches(Regex("(?:/" + segment + ")+"))
        return uri.rawAuthority in cdn || (uri.rawAuthority == "github.com" &&
            uri.rawPath.matches(Regex(releases + segment + "/" + segment)))
    }

    fun download(url: String): URI {
        val uri = URI(url)
        if (!valid(uri) || uri.rawQuery != null || !uri.rawPath.endsWith(".apk") ||
            (!local && uri.rawAuthority != "github.com")) throw UpdateProblem(INVALID_FEED)
        return uri
    }

    fun redirect(from: URI, location: String): URI {
        val uri = from.resolve(location)
        if (!valid(uri)) throw UpdateProblem("更新地址不受信任，已停止下载。")
        return uri
    }

    fun feed() = base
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
    val notes: String
) {
    fun revalidate(now: Long = System.currentTimeMillis() / 1000) {
        if (expires <= now) throw UpdateProblem("更新清单已过期。请检查系统日期，稍后重试。")
    }

    fun sameFile(other: UpdateRelease) = version == other.version && name == other.name &&
        minSdk == other.minSdk && sha256 == other.sha256 && size == other.size && url == other.url
}

/** Sign the exact UTF-8 payload. Check the signature before parsing content from the network. */
internal class UpdateFeed(
    val origin: UpdateOrigin,
    private val publicKey: String,
    private val app: String,
    private val installed: Long,
    private val sdk: Int
) {
    private val envelope = Regex("""\s*\{\s*"payload"\s*:\s*"([A-Za-z0-9+/=]+)"\s*,\s*"signature"\s*:\s*"([A-Za-z0-9+/=]+)"\s*\}\s*""")

    fun verify(
        raw: String, lastRevision: Long, lastFingerprint: String,
        now: Long = System.currentTimeMillis() / 1000
    ): UpdateRelease {
        try {
            require(raw.length <= FEED_LIMIT)
            val match = requireNotNull(envelope.matchEntire(raw))
            val decoder = Base64.getDecoder()
            val body = decoder.decode(match.groupValues[1])
            val key = KeyFactory.getInstance("RSA")
                .generatePublic(X509EncodedKeySpec(decoder.decode(publicKey))) as RSAPublicKey
            require(key.modulus.bitLength() >= 2048)
            val verifier = Signature.getInstance("SHA256withRSA")
            verifier.initVerify(key)
            verifier.update(body)
            require(verifier.verify(decoder.decode(match.groupValues[2])))

            val json = JSONObject(String(body, Charsets.UTF_8))
            fun number(field: String): Long {
                val value = json.get(field)
                require(value is Int || value is Long)
                return (value as Number).toLong()
            }
            fun text(field: String) = json.get(field) as String
            require(number("schema") == 1L && text("channel") == "stable" && text("applicationId") == app)
            val revision = number("revision")
            val fingerprint = MessageDigest.getInstance("SHA-256").digest(body).hex()
            require(revision > 0 && (revision > lastRevision ||
                (revision == lastRevision && fingerprint == lastFingerprint)))
            val issued = number("issuedAt")
            val expires = number("expiresAt")
            require(issued in 1..now + 300 && expires > issued && expires - issued <= 90L * 86400)
            val version = number("versionCode")
            require(version in installed..Int.MAX_VALUE.toLong() && version > 0)
            val name = text("versionName")
            require(name.matches(Regex("[A-Za-z0-9._+-]{1,64}")))
            val minSdk = number("minSdk")
            require(minSdk in 1..Int.MAX_VALUE.toLong())
            val size = number("size")
            val hash = text("sha256")
            require(size in 1..512L * 1024 * 1024 && hash.matches(Regex("[0-9a-f]{64}")))
            val notes = text("notes")
            require(notes.isNotBlank() && notes.length <= 800 && notes.none {
                (it.isISOControl() && it != '\n') || it in '\u202a'..'\u202e' || it in '\u2066'..'\u2069'
            })
            val release = UpdateRelease(raw, revision, fingerprint, expires, version, name,
                minSdk.toInt(), origin.download(text("url")), size, hash, notes)
            release.revalidate(now)
            if (minSdk > sdk) throw UpdateProblem("当前 Android 版本不支持这次更新。")
            return release
        } catch (error: UpdateProblem) {
            throw error
        } catch (_: Exception) {
            throw UpdateProblem(INVALID_FEED)
        }
    }
}
