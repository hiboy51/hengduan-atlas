package atlas.mobile

import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.time.LocalDate
import java.util.Properties

internal const val DOWNLOAD = "download"
internal const val VERIFY = "verify"
internal const val SETTINGS = "settings"
internal const val INSTALL = "install"

/** Keep the local invitation, both revision histories and the approved file outside backups.
 * Only the main thread changes the journal. The worker only touches APKs and transfer sidecars. */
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

    private fun commit(change: Properties.() -> Unit) {
        if (!ready) throw UpdateProblem("无法读取本机更新记录。")
        val next = Properties().apply { putAll(record) }.apply(change)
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

    val stage get() = record.getProperty("stage", "")
    val target get() = record.getProperty("target")?.toLongOrNull() ?: 0L
    private val code get() = record.getProperty("invitation", "")
    val device get() = code.takeIf { it.matches(Regex("[0-9a-f]{32}")) }?.let(::deviceHash).orEmpty()

    fun invitation(): String {
        if (device.isEmpty()) commit { setProperty("invitation", newDeviceCode()) }
        return code
    }

    fun forgetInvitation() = commit { remove("invitation") }
    fun history(channel: String) = UpdateHistory.read(record, channel)

    fun compareDue(now: Long = System.currentTimeMillis()): Boolean {
        val previous = record.getProperty("compared")?.toLongOrNull() ?: return true
        return now < previous || now - previous >= 7L * 24 * 60 * 60 * 1000
    }

    fun canRemind(release: UpdateRelease): Boolean =
        record.getProperty("reminder." + release.version) != LocalDate.now().toString()

    fun remember(result: UpdateResult) = commit {
        result.choice.stable.history.write(this)
        result.choice.rc.history.write(this)
        // Legacy records have now been migrated. Old v1 approvals cannot start a v2 transfer.
        remove("revision")
        remove("fingerprint")
        remove("envelope")
        if (result.compared) {
            if (result.choice.stable.synced) setProperty("compared", System.currentTimeMillis().toString())
            else remove("compared")
        }
    }

    fun approved(release: UpdateRelease): Boolean =
        (stage == DOWNLOAD || stage == VERIFY || stage == SETTINGS) &&
            record.getProperty("approval") == release.fileId &&
            (record.getProperty("channel") == release.channel ||
                (record.getProperty("channel") == "rc" && release.channel == "stable"))

    fun save(release: UpdateRelease? = null, stage: String = "", reminded: Boolean = false) = commit {
        if (release != null) {
            val known = history(release.channel)
            // No late dialog, recalled package, or removed device can grant approval.
            if (known.blocked || known.revision != release.revision || known.fingerprint != release.fingerprint ||
                release.version <= known.throughVersionCode || known.fileId != release.fileId ||
                (release.channel == "rc" && device !in release.allowlist)) throw UpdateProblem(INVALID_FEED)
            if (reminded) {
                val day = LocalDate.now().toString()
                stringPropertyNames().filter {
                    it.startsWith("reminder.") && getProperty(it) != day
                }.forEach { remove(it) }
                setProperty("reminder." + release.version, day)
            }
        }
        remove("envelope")
        if (stage.isEmpty()) {
            listOf("stage", "approval", "channel", "target").forEach { remove(it) }
        } else {
            val target = requireNotNull(release)
            setProperty("stage", stage)
            if (stage == INSTALL) remove("approval") else setProperty("approval", target.fileId)
            setProperty("channel", target.channel)
            setProperty("target", target.version.toString())
        }
    }

    fun apk(release: UpdateRelease) = File(root, release.sha256 + ".apk")

    fun discardExcept(keep: File? = null) {
        root.listFiles()?.forEach { file ->
            val name = file.name.substringBefore(".apk") + ".apk"
            if (name != keep?.name && file.name in listOf(name, "$name.transfer", "$name.transfer.tmp")) {
                file.delete()
            }
        }
    }
}
