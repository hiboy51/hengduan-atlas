package atlas.mobile

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.RandomAccessFile
import java.net.SocketTimeoutException
import java.net.URI
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicReference
import javax.net.ssl.HttpsURLConnection
import kotlin.concurrent.thread

internal const val NO_ROOM = "存储空间不足。请腾出空间后重试。"
internal const val BAD_APK = "安装包未通过校验。请重新检查更新。"
internal const val CHECK_TIMEOUT = "检查更新超时。请检查网络后重试。"
internal class UpdateRestartRequired : Exception()

private class InvalidRange : Exception()
private class LocalFailure(val error: Exception) : Exception(error)

/** Distinguish file and callback failures from socket errors during the copy. */
private inline fun <T> local(block: () -> T): T = try {
    block()
} catch (error: Exception) {
    throw LocalFailure(error)
}

private enum class Phase { ACTIVE, ASK, CORRUPT, RESETTING, EXHAUSTED, STOPPED }
private fun stateFile(file: File) = File(file.parentFile, file.name + ".transfer")

/** Private, per-approval budget. Never persist temporary redirects or trust it to authorize installation. */
private data class Attempt(
    val id: String, val source: String, val switched: Boolean = false,
    val restarted: Boolean = false, val phase: Phase = Phase.ACTIVE
) {
    fun save(file: File): Attempt {
        val target = stateFile(file)
        val temp = File(target.path + ".tmp")
        temp.outputStream().use {
            it.write(listOf(id, source, switched, restarted, phase).joinToString("\n").toByteArray())
            it.fd.sync()
        }
        Files.move(temp.toPath(), target.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        return this
    }

    companion object {
        fun read(file: File): Attempt? {
            val target = stateFile(file)
            if (!target.exists()) return null
            if (target.length() !in 1L..256L) throw UpdateProblem(BAD_APK)
            val fields = target.readLines()
            if (fields.size != 5) throw UpdateProblem(BAD_APK)
            return try {
                Attempt(fields[0], fields[1], fields[2].toBooleanStrict(), fields[3].toBooleanStrict(),
                    Phase.valueOf(fields[4]))
            } catch (_: IllegalArgumentException) {
                throw UpdateProblem(BAD_APK)
            }
        }
    }
}

/** One foreground operation. Interrupt socket reads away from the UI thread. */
internal class UpdateTransfer {
    @Volatile private var stopped = false
    private val active = AtomicReference<HttpsURLConnection?>()

    companion object {
        /** Start a new explicit task. Do not turn an ordinary update tap into restart consent. */
        fun discardState(file: File, release: UpdateRelease? = null) {
            val state = stateFile(file)
            val prior = try { Attempt.read(file) } catch (_: UpdateProblem) {
                Files.deleteIfExists(file.toPath())
                null
            }
            if (prior != null && release != null && prior.id == release.fileId) {
                when (prior.phase) {
                    Phase.ASK, Phase.CORRUPT, Phase.RESETTING -> return
                    Phase.EXHAUSTED, Phase.STOPPED -> if (prior.phase == Phase.EXHAUSTED || file.length() == 0L) {
                        Attempt(prior.id, prior.source, phase = Phase.ASK).save(file)
                        return
                    }
                    Phase.ACTIVE -> Unit
                }
            }
            if (prior != null && (prior.phase == Phase.CORRUPT || prior.phase == Phase.RESETTING ||
                    (release != null && prior.id != release.fileId))) Files.deleteIfExists(file.toPath())
            Files.deleteIfExists(state.toPath())
            Files.deleteIfExists(File(state.path + ".tmp").toPath())
        }
    }

    fun cancel() {
        stopped = true
        active.getAndSet(null)?.let(::abort)
    }

    private fun abort(connection: HttpsURLConnection) {
        thread(isDaemon = true, name = "update-disconnect") { runCatching { connection.disconnect() } }
    }

    private inline fun HttpsURLConnection.readBody(consume: (InputStream) -> Unit) {
        val stream = inputStream
        consume(stream)
        // Close synchronously only at EOF. On failure, request() disconnects in the background:
        // a blocking TLS close may otherwise wait out another read timeout before failover.
        stream.close()
    }

    fun ensureActive() {
        if (stopped) throw CancellationException()
    }

    private fun remaining(deadline: Long): Int {
        ensureActive()
        if (deadline == Long.MAX_VALUE) return 15_000
        val millis = (deadline - System.nanoTime()) / 1_000_000
        if (millis < 1) throw SocketTimeoutException()
        return millis.toInt()
    }

    private fun <T> request(
        origin: UpdateOrigin, start: URI, offset: Long, deadline: Long = Long.MAX_VALUE,
        consume: (HttpsURLConnection, Int) -> T
    ): T {
        var uri = start
        repeat(6) {
            remaining(deadline)
            val connection = uri.toURL().openConnection() as HttpsURLConnection
            active.set(connection)
            var complete = false
            try {
                connection.instanceFollowRedirects = false
                connection.useCaches = false
                connection.connectTimeout = minOf(remaining(deadline), 7_000)
                connection.readTimeout = remaining(deadline)
                connection.setRequestProperty("Accept-Encoding", "identity")
                connection.setRequestProperty("Cache-Control", "no-cache")
                connection.setRequestProperty("User-Agent", "HengduanAtlas/Android")
                if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-")
                val status = connection.responseCode
                remaining(deadline)
                if (status !in listOf(301, 302, 303, 307, 308))
                    return consume(connection, status).also { complete = true }
                uri = origin.redirect(uri, connection.getHeaderField("Location") ?: throw IOException())
            } finally {
                if (active.compareAndSet(connection, null)) {
                    if (complete) connection.disconnect() else abort(connection)
                }
            }
        }
        throw UpdateProblem("更新地址多次跳转，已停止请求。")
    }

    /** Reject ambiguous framing, compressed bodies and access pages before opening the destination. */
    private fun length(connection: HttpsURLConnection, problem: String): Long? {
        fun header(name: String): String? {
            val fields = connection.headerFields.filterKeys { name.equals(it, true) }.values.flatten()
            if (fields.size > 1) throw UpdateProblem(problem)
            return fields.singleOrNull()?.trim()
        }
        val coding = header("Content-Encoding")
        if (coding != null && !coding.equals("identity", true)) throw UpdateProblem(problem)
        val type = header("Content-Type")?.substringBefore(';')?.trim()?.lowercase()
        if (type in listOf("text/html", "application/xhtml+xml", "multipart/byteranges")) throw UpdateProblem(problem)
        val chunked = header("Transfer-Encoding")
        val size = header("Content-Length")
        if (chunked != null && (!chunked.equals("chunked", true) || size != null)) throw UpdateProblem(problem)
        if (size == null) return null
        if (size.any { it !in '0'..'9' }) throw UpdateProblem(problem)
        return size.toLongOrNull() ?: throw UpdateProblem(problem)
    }

    fun check(origin: UpdateOrigin, timeoutMillis: Long = 7_000): String {
        if (timeoutMillis <= 0) throw SocketTimeoutException()
        val deadline = System.nanoTime() + minOf(timeoutMillis, 7_000L) * 1_000_000
        return request(origin, origin.feed(), 0, deadline) { connection, status ->
            if (status == 404) throw UpdateProblem("暂未找到更新清单。请稍后再试。")
            if (status != 200) throw UpdateProblem("无法获取更新清单。请稍后重试。")
            val size = length(connection, INVALID_FEED)
            if ((size != null && size !in 1L..FEED_LIMIT.toLong()) || connection.getHeaderField("Content-Range") != null)
                throw UpdateProblem(INVALID_FEED)
            val bytes = ByteArrayOutputStream()
            val buf = ByteArray(4096)
            connection.readBody { stream ->
                while (true) {
                    remaining(deadline)
                    val n = stream.read(buf)
                    remaining(deadline)
                    if (n == -1) break
                    if (bytes.size() + n > FEED_LIMIT) throw UpdateProblem(INVALID_FEED)
                    bytes.write(buf, 0, n)
                }
            }
            if (bytes.size() == 0 || (size != null && size != bytes.size().toLong())) throw UpdateProblem(INVALID_FEED)
            bytes.toString("UTF-8")
        }
    }

    private fun firstChunk(input: InputStream, buf: ByteArray): Int {
        // A protection page may arrive in several small TLS records without a useful MIME type.
        var count = input.read(buf)
        if (count <= 0) return count
        while (count < 256) {
            ensureActive()
            val n = input.read(buf, count, 256 - count)
            if (n == -1) break
            count += n
        }
        val head = String(buf, 0, minOf(256, count), Charsets.UTF_8).trimStart { it.isWhitespace() || it == '\uFEFF' }
        if (listOf("<html", "<!doctype", "<head", "<body", "<script").any { head.startsWith(it, true) })
            throw UpdateProblem(BAD_APK)
        return count
    }

    private fun fetch(
        origin: UpdateOrigin, uri: URI, release: UpdateRelease, file: File, start: Long,
        report: (Long) -> Unit
    ) = request(origin, uri, start) { connection, status ->
        if (status == 416 || (start > 0 && status == 200)) throw InvalidRange()
        if (status != 200 && status != 206) throw UpdateProblem("暂时无法下载安装包。请稍后重试。")
        val ranges = connection.headerFields.filterKeys { "Content-Range".equals(it, true) }.values.flatten()
        val expected = "bytes " + start + "-" + (release.size - 1) + "/" + release.size
        if (start > 0 && ranges.singleOrNull() != expected) throw InvalidRange()
        if (start == 0L && (status != 200 || ranges.isNotEmpty())) throw UpdateProblem(BAD_APK)
        val length = length(connection, BAD_APK)
        if (length != null && length != release.size - start) {
            if (start > 0) throw InvalidRange()
            throw UpdateProblem(BAD_APK)
        }
        val buf = ByteArray(128 * 1024)
        var total = start
        var previous = 0L
        connection.readBody { input ->
            val output = local { RandomAccessFile(file, "rw") }
            try {
                local {
                    if (output.length() != start) throw IOException()
                    output.seek(start)
                }
                while (true) {
                    ensureActive()
                    val n = if (total == start) firstChunk(input, buf) else input.read(buf)
                    ensureActive()
                    if (n == -1) {
                        if (start > 0 && total < release.size && length == null) {
                            local { output.setLength(start) }
                            throw InvalidRange()
                        }
                        break
                    }
                    if (total + n > release.size || (total + n == release.size && length == null && input.read() != -1)) {
                        local { output.setLength(start) }
                        throw InvalidRange()
                    }
                    ensureActive()
                    local { output.write(buf, 0, n) }
                    total += n
                    val now = System.nanoTime()
                    if (now - previous >= 150_000_000) {
                        local { report(total) }
                        previous = now
                    }
                }
            } finally {
                local { output.close() }
            }
        }
        if (total != release.size) throw IOException()
        local { report(total) }
    }

    private fun space(file: File, release: UpdateRelease) {
        // Keep space for a second copy staged by the system installer.
        if (file.parentFile!!.usableSpace < 2 * release.size - file.length() + 16L * 1024 * 1024)
            throw UpdateProblem(NO_ROOM)
    }

    fun downloadMirrored(
        origins: List<UpdateOrigin>, release: UpdateRelease, file: File,
        restartConfirmed: Boolean = false, report: (Long) -> Unit
    ) {
        ensureActive()
        release.revalidate()
        // Identify the configured site, not a release path that can change on RC promotion.
        val sources = origins.associate {
            val site = it.feed().resolve(".").toString().toByteArray().sha256()
            site to (it to it.artifact(release))
        }
        if (sources.size !in 1..2) throw UpdateProblem(INVALID_FEED)
        if (file.exists() && !file.isFile) throw IOException()
        val id = release.fileId
        space(file, release)
        var attempt = Attempt.read(file) ?: Attempt(id, sources.keys.first()).save(file)
        if (attempt.id != id || attempt.phase == Phase.STOPPED || attempt.phase == Phase.EXHAUSTED)
            throw UpdateProblem(BAD_APK)
        if (attempt.phase == Phase.ASK || attempt.phase == Phase.CORRUPT) {
            if (!restartConfirmed) throw UpdateRestartRequired()
            // Persist approval and debit before truncation. A crash here may replay only the reset.
            attempt = attempt.copy(restarted = true, phase = Phase.RESETTING).save(file)
        }
        if (attempt.phase == Phase.RESETTING) {
            ensureActive()
            Files.deleteIfExists(file.toPath())
            attempt = attempt.copy(phase = Phase.ACTIVE).save(file)
        }
        val preferred = sources.keys.first()
        if (attempt.source != preferred && !attempt.switched && file.length() < release.size)
            attempt = attempt.copy(source = preferred, switched = true).save(file)
        while (true) {
            ensureActive()
            val (origin, uri) = sources[attempt.source] ?: throw UpdateProblem(INVALID_FEED)
            val alternative = sources.keys.firstOrNull { it != attempt.source && !attempt.switched }
            val offset = file.length()
            if (offset < release.size) {
                space(file, release)
                try {
                    fetch(origin, uri, release, file, offset, report)
                } catch (_: InvalidRange) {
                    restart(file, attempt, corrupt = false)
                } catch (error: LocalFailure) {
                    throw error.error
                } catch (error: Exception) {
                    ensureActive()
                    if (error !is IOException && error !is UpdateProblem) throw error
                    if (alternative == null) {
                        attempt.copy(phase = Phase.STOPPED).save(file)
                        throw error
                    }
                    attempt = attempt.copy(source = alternative, switched = true).save(file)
                    continue
                }
            }
            ensureActive()
            if (matches(release, file)) return
            if (alternative != null) attempt = attempt.copy(source = alternative, switched = true)
            restart(file, attempt, corrupt = true)
        }
    }

    private fun restart(file: File, attempt: Attempt, corrupt: Boolean): Nothing {
        ensureActive()
        if (attempt.restarted) {
            attempt.copy(phase = Phase.EXHAUSTED).save(file)
            if (corrupt) Files.deleteIfExists(file.toPath())
            throw UpdateProblem(BAD_APK)
        }
        // Keep the old bytes untouched until the user agrees to a new full transfer.
        attempt.copy(phase = if (corrupt) Phase.CORRUPT else Phase.ASK).save(file)
        throw UpdateRestartRequired()
    }

    fun download(origin: UpdateOrigin, release: UpdateRelease, file: File, report: (Long) -> Unit) =
        downloadMirrored(listOf(origin), release, file, report = report)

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
