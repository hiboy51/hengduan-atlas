package atlas.mobile

import java.net.URI
import java.net.SocketTimeoutException
import java.util.concurrent.CancellationException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.SynchronousQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

internal data class UpdateResult(
    val choice: UpdateChoice,
    val downloads: List<UpdateOrigin>,
    val compared: Boolean,
    val stableCount: Int,
    val rcCount: Int,
    val error: Throwable?
) {
    // A failed lookup never grants eligibility. A signed empty list or withdrawal is conclusive.
    val invitationUnknown get() = choice.rc.status in setOf(
        UpdateStatus.UNAVAILABLE, UpdateStatus.BLOCKED, UpdateStatus.STALE
    )
}

/** Single foreground round. Each HTTP request has its own socket and cancellation handle.
 * The coordinator owns the deadline, so a stalled resolver cannot hold up a different host. */
internal class UpdateCheck(
    primary: String, mirror: String,
    private val publicKey: String, private val appId: String,
    private val policy: UpdatePolicy,
    private val stable: UpdateHistory, private val rc: UpdateHistory,
    private val device: String, compareBoth: Boolean,
    private val budgetMs: Long = 7000L,
    private val firstMs: Long = 3000L
) {
    private companion object {
        val pool = ThreadPoolExecutor(0, 8, 15L, TimeUnit.SECONDS, SynchronousQueue()) { job ->
            Thread(job, "atlas-update-http").apply { isDaemon = true }
        }
    }

    private data class Reply(
        val source: UpdateOrigin? = null, val entry: UpdateEntry? = null,
        val problem: Throwable? = null
    )

    private val sources = listOf(primary, mirror).map { index ->
        val root = index.removeSuffix("stable.json")
        val host = URI(index).host.orEmpty()
        buildList {
            add(UpdateOrigin(index, host))
            if (device.isNotEmpty()) add(UpdateOrigin(root + "rc.json", host))
        }
    }
    private val events = LinkedBlockingQueue<Reply>()
    private val transfers = CopyOnWriteArrayList<UpdateTransfer>()
    @Volatile private var stopped = false
    // An enrolled installation compares both snapshots so invitation changes and promotions
    // are visible even if the first mirror still serves a previous RC.
    @Volatile private var both = compareBoth || device.isNotEmpty()

    fun compare() {
        both = true
        events.offer(Reply())
    }

    fun cancel() {
        stopped = true
        transfers.forEach { it.cancel() }
        events.offer(Reply())
    }

    private fun request(source: UpdateOrigin, until: Long) {
        val transfer = UpdateTransfer()
        transfers.add(transfer)
        if (stopped) throw CancellationException()
        try {
            pool.execute {
                try {
                    val remaining = TimeUnit.NANOSECONDS.toMillis(until - System.nanoTime())
                    if (remaining < 1) throw SocketTimeoutException()
                    val raw = transfer.check(source, remaining)
                    transfer.ensureActive()
                    val entry = UpdateFeed(source, publicKey, appId).verifyV2(raw)
                    if (!stopped && System.nanoTime() < until) events.offer(Reply(source, entry))
                    else if (!stopped) events.offer(Reply(source, problem = SocketTimeoutException()))
                } catch (error: Exception) {
                    if (!stopped) events.offer(Reply(source, problem = error))
                } finally {
                    transfers.remove(transfer)
                }
            }
        } catch (error: RejectedExecutionException) {
            transfers.remove(transfer)
            events.offer(Reply(source, problem = error))
        }
    }

    fun run(): UpdateResult {
        val start = System.nanoTime()
        val deadline = start + TimeUnit.MILLISECONDS.toNanos(budgetMs)
        val first = if (both) deadline else minOf(deadline, start + TimeUnit.MILLISECONDS.toNanos(firstMs))
        val received = mutableMapOf<UpdateOrigin, Reply>()
        val primary = sources[0][0]
        var compared = false
        try {
            sources[0].forEach { request(it, first) }
            while (!stopped) {
                val now = System.nanoTime()
                if (now >= deadline) break
                if (!compared) {
                    if (!both && now < first && primary in received) {
                        val entry = received.getValue(primary).entry
                        if (entry != null && !policy.resolve(stable, listOf(entry)).needsMirror) break
                        both = true
                    }
                    if (both || now >= first) {
                        compared = true
                        sources[1].forEach { request(it, deadline) }
                    }
                }
                val until = if (compared) deadline else first
                val waiting = (if (compared) sources.flatten() else sources[0]).any {
                    it !in received && (it !== primary || now < first)
                }
                if (!waiting && compared) break
                val event = events.poll(until - now, TimeUnit.NANOSECONDS) ?: continue
                if (event.source != null) received[event.source] = event
            }
            if (stopped) throw CancellationException()
            val entries = received.values.mapNotNull { it.entry }
            val good = entries.filter { it.channel == "stable" }
            val test = entries.filter { it.channel == "rc" }
            val selected = policy.choose(
                policy.resolve(stable, good),
                policy.resolve(rc, test),
                device
            )
            val target = selected.target
            val download = if (target == null) emptyList() else sources.flatten()
                .filter { it.channel == target.channel }
                .sortedByDescending { received[it]?.entry?.fingerprint == target.fingerprint }
            val error = if (good.isEmpty()) received[primary]?.problem
                ?: received[sources[1][0]]?.problem ?: SocketTimeoutException() else null
            return UpdateResult(selected, download, compared, good.size, test.size, error)
        } finally {
            cancel()
        }
    }
}
