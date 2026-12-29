package atlas.mobile

import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.time.LocalDate
import java.util.Properties

/** Persist the high-water mark and the user's approval across process death, outside backups.
 * Main-thread only. Write when the feed changes, a prompt is shown or a handoff must be durable. */
internal class UpdateJournal(private val root: File) {
    private val file = AtomicFile(File(root, "state"))
    private val record = Properties()
    private val ready = try {
        file.openRead().use { record.load(it) }
        true
    } catch (_: FileNotFoundException) {
        !file.baseFile.exists()
    } catch (_: Exception) {
        false
    }

    val revision get() = record.getProperty("revision")?.toLongOrNull() ?: 0L
    val fingerprint: String get() = record.getProperty("fingerprint", "")
    val stage: String get() = record.getProperty("stage", "")
    val pending: String get() = record.getProperty("envelope", "")
    val target get() = record.getProperty("target")?.toLongOrNull() ?: 0L

    fun canRemind(release: UpdateRelease): Boolean =
        record.getProperty("reminder." + release.version) != LocalDate.now().toString()

    fun save(release: UpdateRelease? = null, stage: String = "", reminded: Boolean = false) {
        if (!ready) throw UpdateProblem("无法读取本机更新记录。")
        val next = Properties().apply { putAll(record) }
        if (release != null) {
            // A previously displayed dialog must never overwrite a more recent verified feed.
            if (release.revision < revision ||
                (release.revision == revision && release.fingerprint != fingerprint))
                throw UpdateProblem(INVALID_FEED)
            next.setProperty("revision", release.revision.toString())
            next.setProperty("fingerprint", release.fingerprint)
            if (reminded) {
                val day = LocalDate.now().toString()
                next.stringPropertyNames().filter {
                    it.startsWith("reminder.") && next.getProperty(it) != day
                }.forEach { next.remove(it) }
                next.setProperty("reminder." + release.version, day)
            }
        }
        if (stage.isEmpty()) {
            next.remove("stage")
            next.remove("envelope")
            next.remove("target")
        } else {
            next.setProperty("stage", stage)
            next.setProperty("envelope", requireNotNull(release).envelope)
            next.setProperty("target", release.version.toString())
        }
        if (next == record) return
        try {
            val out = file.startWrite()
            try {
                next.store(out, null)
                file.finishWrite(out)
            } catch (error: Exception) {
                file.failWrite(out)
                throw error
            }
        } catch (_: Exception) {
            throw UpdateProblem("无法保存更新记录。请检查存储空间后重试。")
        }
        record.clear()
        record.putAll(next)
    }

    fun apk(release: UpdateRelease) = File(root, release.sha256 + ".apk")

    fun discardExcept(keep: File? = null) {
        root.listFiles()?.filter { it != keep && it.extension == "apk" }?.forEach { it.delete() }
    }
}
