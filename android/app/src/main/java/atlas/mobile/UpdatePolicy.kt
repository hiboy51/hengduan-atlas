package atlas.mobile

import java.security.SecureRandom
import java.util.Properties

internal fun newDeviceCode() = ByteArray(16).also { SecureRandom().nextBytes(it) }.hex()

internal fun deviceHash(code: String): String {
    require(code.matches(Regex("[0-9a-fA-F]{32}")))
    return ("com.hengduan.atlas/rc/v1:" + code.lowercase()).toByteArray().sha256()
}

private const val DISPUTED = "!"
private val hash = Regex("[0-9a-f]{64}")

/** Per-channel history is evidence against rollback, never permission to install an offline APK. */
internal data class UpdateHistory(
    val channel: String,
    val revision: Long = 0,
    val fingerprint: String = "",
    val throughVersionCode: Long = 0,
    val highestVersion: Long = 0,
    val blocked: Boolean = false,
    val files: Map<Long, String> = emptyMap()
) {
    val fileId get() = files[highestVersion].orEmpty()

    fun write(record: Properties) {
        record.setProperty("$channel.revision", revision.toString())
        record.setProperty("$channel.fingerprint", fingerprint)
        record.setProperty("$channel.through", throughVersionCode.toString())
        record.setProperty("$channel.highest", highestVersion.toString())
        record.setProperty("$channel.blocked", blocked.toString())
        record.setProperty("$channel.files", files.toSortedMap().entries.joinToString(",") {
            it.key.toString() + ":" + it.value
        })
    }

    companion object {
        fun read(record: Properties, channel: String): UpdateHistory {
            require(channel == "stable" || channel == "rc")
            fun read(key: String) = requireNotNull(record.getProperty("$channel.$key"))
            try {
                val result = if (!record.containsKey("$channel.revision")) {
                    require(listOf("fingerprint", "through", "highest", "blocked", "files")
                        .none { record.containsKey("$channel.$it") })
                    // The v1 journal stored only stable's revision and payload fingerprint.
                    if (channel == "stable" && (record.containsKey("revision") || record.containsKey("fingerprint")))
                        UpdateHistory(channel, requireNotNull(record.getProperty("revision")).toLong(),
                            requireNotNull(record.getProperty("fingerprint")))
                    else UpdateHistory(channel)
                } else {
                    val files = mutableMapOf<Long, String>()
                    val encoded = read("files")
                    if (encoded.isNotEmpty()) for (pair in encoded.split(',')) {
                        val code = pair.substringBefore(':').toLong()
                        val id = pair.substringAfter(':')
                        require(code in 1..Int.MAX_VALUE.toLong() && (id == DISPUTED || hash.matches(id)))
                        require(files.put(code, id) == null)
                    }
                    UpdateHistory(channel, read("revision").toLong(), read("fingerprint"),
                        read("through").toLong(), read("highest").toLong(),
                        read("blocked").toBooleanStrict(), files)
                }
                require(result.revision > 0 && hash.matches(result.fingerprint) || result == UpdateHistory(channel))
                require(result.throughVersionCode in 0..Int.MAX_VALUE.toLong())
                require(result.highestVersion == (result.files.keys.maxOrNull() ?: 0L))
                return result
            } catch (_: Exception) {
                throw UpdateProblem(INVALID_FEED)
            }
        }
    }
}

internal enum class UpdateStatus {
    AVAILABLE, CURRENT, OLDER, UNAVAILABLE, STALE, INCOMPATIBLE, WITHDRAWN, BLOCKED
}

internal data class UpdateDecision(
    val history: UpdateHistory,
    val status: UpdateStatus,
    val release: UpdateRelease? = null,
    val synced: Boolean = false
) {
    val needsMirror get() = status != UpdateStatus.AVAILABLE && status != UpdateStatus.CURRENT
}

internal data class UpdateChoice(val stable: UpdateDecision, val rc: UpdateDecision, val target: UpdateRelease?)

internal class UpdatePolicy(private val installed: Long, private val sdk: Int) {
    /** Merge signed withdrawals *before* discarding stale revisions, even at installer handoff. */
    fun resolve(previous: UpdateHistory, entries: List<UpdateEntry>): UpdateDecision {
        require(entries.all { it.channel == previous.channel })
        if (entries.isEmpty()) return UpdateDecision(previous, UpdateStatus.UNAVAILABLE)
        val through = maxOf(previous.throughVersionCode, entries.maxOf { it.throughVersionCode })
        var history = previous.copy(throughVersionCode = through)
        val fresh = entries.filter { it.revision >= previous.revision }.sortedBy { it.revision }
        if (fresh.isEmpty()) {
            val revoked = history.highestVersion in 1..through && through > previous.throughVersionCode
            return UpdateDecision(history, if (revoked) UpdateStatus.WITHDRAWN else UpdateStatus.STALE)
        }

        val files = previous.files.toMutableMap()
        for (entry in fresh) {
            val release = entry.release
            var conflict = entry.revision == history.revision &&
                (history.blocked || history.fingerprint != entry.fingerprint)
            if (release != null) {
                val code = release.version
                val known = files[code]
                if (known != null && known != release.fileId) {
                    files[code] = DISPUTED
                    conflict = true
                } else {
                    files[code] = release.fileId
                }
                if (code < history.highestVersion) conflict = true
            }
            // Store a deterministic fingerprint for a blocked revision, regardless of response order.
            val fingerprint = if (entry.revision == history.revision)
                minOf(entry.fingerprint, history.fingerprint) else entry.fingerprint
            history = history.copy(revision = entry.revision, fingerprint = fingerprint,
                highestVersion = maxOf(history.highestVersion, release?.version ?: 0L),
                blocked = conflict, files = files)
        }
        if (history.blocked) return UpdateDecision(history, UpdateStatus.BLOCKED)
        val release = fresh.last().release
        val status = when {
            release == null || release.version <= through -> UpdateStatus.WITHDRAWN
            release.minSdk > sdk -> UpdateStatus.INCOMPATIBLE
            release.version < installed -> UpdateStatus.OLDER
            release.version == installed -> UpdateStatus.CURRENT
            else -> UpdateStatus.AVAILABLE
        }
        val synced = entries.size == 2 && entries[0].fingerprint == entries[1].fingerprint &&
            entries[0].revision == entries[1].revision && (release == null || release.version > through)
        // An installed RC can be ahead of stable. Retain that verified stable for numeric comparison.
        return UpdateDecision(history, status, release?.takeUnless {
            status == UpdateStatus.INCOMPATIBLE || status == UpdateStatus.WITHDRAWN
        }, synced)
    }

    /** Revisions and withdrawal ceilings are independent. Only package identity spans channels. */
    fun choose(stable: UpdateDecision, rc: UpdateDecision, deviceHash: String): UpdateChoice {
        require(stable.history.channel == "stable" && rc.history.channel == "rc")
        val a = stable.history
        val b = rc.history
        val disputed = a.files.keys.intersect(b.files.keys).filter { a.files[it] != b.files[it] }
        // An older RC may later be promoted. Remember its identity until neither channel can use it.
        val floor = maxOf(installed, minOf(a.highestVersion, b.highestVersion))
        fun merge(decision: UpdateDecision): UpdateDecision {
            val old = decision.history
            val files = old.files.filterKeys { it >= floor || it == old.highestVersion }.toMutableMap()
            for (code in disputed) if (code in files) files[code] = DISPUTED
            val conflict = old.highestVersion in disputed
            val history = old.copy(files = files, blocked = old.blocked || conflict)
            return if (conflict) UpdateDecision(history, UpdateStatus.BLOCKED)
                else decision.copy(history = history)
        }

        val main = merge(stable)
        val test = merge(rc)
        val baseline = main.release
        val preview = test.release
        val target = when {
            baseline == null -> null
            preview != null && deviceHash in preview.allowlist &&
                preview.version > maxOf(installed, baseline.version) &&
                newerName(preview.name, baseline.name) -> preview
            baseline.version > installed -> baseline
            else -> null
        }
        return UpdateChoice(main, test, target)
    }

    private fun newerName(rc: String, stable: String): Boolean {
        val parts = rc.split('.').zip(stable.split('.'))
        for ((a, b) in parts) {
            val order = a.toBigInteger().compareTo(b.toBigInteger())
            if (order != 0) return order > 0
        }
        return false
    }
}
