package atlas.mobile

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URI
import java.security.MessageDigest
import java.util.concurrent.CancellationException
import javax.net.ssl.HttpsURLConnection
import kotlin.concurrent.thread

internal const val NO_ROOM = "存储空间不足。请腾出空间后重试。"
internal const val BAD_APK = "安装包未通过校验。请重新检查更新。"
internal const val CHECK_TIMEOUT = "检查更新超时。请检查网络后重试。"

/** One foreground operation. Interrupt socket reads away from the UI thread. */
internal class UpdateTransfer {
    @Volatile private var stopped = false
    @Volatile private var active: HttpsURLConnection? = null

    fun cancel() {
        stopped = true
        active?.let { connection ->
            thread(isDaemon = true, name = "update-disconnect") { runCatching { connection.disconnect() } }
        }
    }

    fun ensureActive() {
        if (stopped) throw CancellationException()
    }

    private fun <T> request(
        origin: UpdateOrigin, start: URI, offset: Long, deadline: Long = Long.MAX_VALUE,
        consume: (HttpsURLConnection, Int) -> T
    ): T {
        var uri = start
        repeat(6) {
            ensureActive()
            val remaining = if (deadline == Long.MAX_VALUE) 15_000L else (deadline - System.nanoTime()) / 1_000_000
            if (remaining < 1) throw SocketTimeoutException()
            val connection = uri.toURL().openConnection() as HttpsURLConnection
            active = connection
            try {
                ensureActive()
                connection.instanceFollowRedirects = false
                connection.useCaches = false
                connection.connectTimeout = minOf(remaining, 7_000L).toInt()
                connection.readTimeout = remaining.toInt()
                connection.setRequestProperty("Accept-Encoding", "identity")
                connection.setRequestProperty("Cache-Control", "no-cache")
                connection.setRequestProperty("User-Agent", "HengduanAtlas/Android")
                if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-")
                val status = connection.responseCode
                if (status !in listOf(301, 302, 303, 307, 308)) {
                    ensureActive()
                    return consume(connection, status)
                }
                uri = origin.redirect(uri, connection.getHeaderField("Location") ?: throw IOException())
            } finally {
                active = null
                connection.disconnect()
            }
        }
        throw UpdateProblem("更新地址多次跳转，已停止请求。")
    }

    fun check(origin: UpdateOrigin): String {
        val deadline = System.nanoTime() + 7_000_000_000
        return request(origin, origin.feed(), 0, deadline) { connection, status ->
            if (status == 404) throw UpdateProblem("暂未找到更新清单。请稍后再试。")
            if (status != 200) throw UpdateProblem("无法获取更新清单。请稍后重试。")
            if (connection.contentLengthLong > FEED_LIMIT) throw UpdateProblem(INVALID_FEED)
            val bytes = ByteArrayOutputStream()
            val buf = ByteArray(4096)
            connection.inputStream.use { stream ->
                while (true) {
                    ensureActive()
                    if (System.nanoTime() >= deadline) throw SocketTimeoutException()
                    val n = stream.read(buf)
                    if (n == -1) break
                    if (bytes.size() + n > FEED_LIMIT) throw UpdateProblem(INVALID_FEED)
                    bytes.write(buf, 0, n)
                }
            }
            bytes.toString("UTF-8")
        }
    }

    /** Resume only at an authenticated file's expected offset. A 200 restarts from byte zero. */
    private fun fetch(
        origin: UpdateOrigin, release: UpdateRelease, file: File, offset: Long, report: (Long) -> Unit
    ): Boolean = request(origin, release.url, offset) { connection, status ->
        val append = offset > 0 && status == 206
        if (offset > 0 && (status == 416 || (append && connection.getHeaderField("Content-Range") !=
                "bytes " + offset + "-" + (release.size - 1) + "/" + release.size))) return@request false
        if (!append && status != 200) throw UpdateProblem("暂时无法下载安装包。请稍后重试。")
        var total = if (append) offset else 0
        val length = connection.contentLengthLong
        if (length >= 0 && length != release.size - total) throw UpdateProblem(BAD_APK)
        val buf = ByteArray(128 * 1024)
        var previous = 0L
        connection.inputStream.use { input ->
            FileOutputStream(file, append).use { output ->
                while (true) {
                    ensureActive()
                    val n = input.read(buf)
                    if (n == -1) break
                    ensureActive()
                    total += n
                    if (total > release.size) throw UpdateProblem(BAD_APK)
                    output.write(buf, 0, n)
                    val now = System.nanoTime()
                    if (now - previous >= 150_000_000) {
                        report(total)
                        previous = now
                    }
                }
            }
        }
        if (total != release.size) throw IOException()
        report(total)
        true
    }

    fun download(
        origin: UpdateOrigin, release: UpdateRelease, file: File, report: (Long) -> Unit
    ) {
        ensureActive()
        release.revalidate()
        if (file.length() > release.size) file.delete()
        val offset = file.length()
        // Keep space for a second copy staged by the system installer.
        if (file.parentFile!!.usableSpace < 2 * release.size - offset + 16L * 1024 * 1024)
            throw UpdateProblem(NO_ROOM)
        if (offset < release.size && !fetch(origin, release, file, offset, report)) {
            ensureActive()
            fetch(origin, release, file, 0, report)
        }
        if (!matches(release, file)) {
            file.delete()
            if (offset == 0L) throw UpdateProblem(BAD_APK)
            // A mismatch in a partial file could predate this request. Retry once from scratch.
            fetch(origin, release, file, 0, report)
            verify(release, file)
        }
    }

    fun verify(release: UpdateRelease, file: File) {
        ensureActive()
        release.revalidate()
        if (!matches(release, file)) {
            file.delete()
            throw UpdateProblem(BAD_APK)
        }
    }

    private fun matches(release: UpdateRelease, file: File): Boolean {
        if (file.length() != release.size) return false
        val digest = MessageDigest.getInstance("SHA-256")
        val buf = ByteArray(128 * 1024)
        file.inputStream().use {
            while (true) {
                ensureActive()
                val n = it.read(buf)
                if (n == -1) break
                digest.update(buf, 0, n)
            }
        }
        return release.sha256 == digest.digest().hex()
    }
}
