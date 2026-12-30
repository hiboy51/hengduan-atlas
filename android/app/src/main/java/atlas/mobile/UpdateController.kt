@file:Suppress("DEPRECATION")

package atlas.mobile

import android.app.Activity
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.widget.Toast
import java.io.IOException
import java.lang.ref.WeakReference
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.Locale
import java.util.concurrent.Executors
import javax.net.ssl.SSLException
import kotlin.concurrent.thread

private const val INSTALL_ERROR = "无法打开系统安装器。请检查安装权限后重试。"

internal class UpdateController(
    private val activity: Activity,
    private val dark: () -> Boolean,
    private val savePlace: () -> Unit
) {
    companion object {
        // Never write a partial file concurrently with a cancelled Activity's last write.
        private val worker = Executors.newSingleThreadExecutor()
    }

    private val app = activity.applicationContext
    private val version = app.packageManager.getPackageInfo(app.packageName, 0)
    private val journal = UpdateJournal(app.updateDirectory())
    private val policy = UpdatePolicy(version.longVersionCode, Build.VERSION.SDK_INT)
    private val ui = Handler(Looper.getMainLooper())
    private var foreground = false
    private var destroyed = false
    private var task: UpdateTransfer? = null
    private var probe: UpdateCheck? = null
    private var manual = false
    private var install: UpdateInstall? = null
    private var dialog: AlertDialog? = null
    private var panel = ""
    private var status = "还未检查更新。"
    private var installedLabel = version.versionName.orEmpty()

    fun onForeground() {
        if (foreground || destroyed) return
        foreground = true
        UpdateReceiver.active = WeakReference(this)
        try {
            if (journal.target > 0 && journal.target <= version.longVersionCode) {
                journal.save()
                worker.execute { journal.discardExcept() }
            }
            when (journal.stage) {
                SETTINGS -> Unit // Check once on resume, also for a translucent Settings screen.
                INSTALL -> {
                    // The previous process only survives cancellation or an incomplete installation.
                    finishHandoff()
                    check(false)
                }
                DOWNLOAD, VERIFY -> check(true)
                else -> check(false)
            }
        } catch (error: Exception) {
            failure(error, journal.stage.isNotEmpty())
        }
    }

    private fun finishHandoff() {
        install = null
        journal.save()
        status = "仍在使用 " + version.versionName + "。"
    }

    fun onResume() {
        // A system panel may pause the Activity without triggering onStop/onStart.
        if (!foreground || task != null || probe != null) return
        try {
            when (journal.stage) {
                SETTINGS -> if (canInstall()) check(true) else denied()
                INSTALL -> finishHandoff()
            }
        } catch (error: Exception) {
            failure(error, true)
        }
    }

    fun onBackground() {
        if (!foreground) return
        foreground = false
        if (UpdateReceiver.active.get() === this) UpdateReceiver.active.clear()
        stopTask()
        if (panel == "progress" || panel == "offer" || panel == "restart") dismiss()
    }

    fun onDestroy() {
        onBackground()
        destroyed = true
        dismiss()
        ui.removeCallbacksAndMessages(null)
    }

    private fun aboutText(): String =
        "当前版本 " + installedLabel + "（" + version.longVersionCode + "）\n" +
            (if (probe != null) "正在检查更新…" else status) +
            "\n\n图集离线可用。每次进入时自动检查更新。"

    fun showAbout() {
        if (!foreground || dialog != null || task != null) return
        show("about", "关于穿行横断", aboutText(), "检查更新", { check(true) },
            extra = "测试设备码", onExtra = { invitation() })
    }

    private fun invitation() {
        stopTask()
        try {
            val code = journal.invitation()
            val message = code.chunked(16).joinToString("\n") + "\n\n" +
                "把设备码发给发布者。加入测试后，有更新的 RC 候选版时会自动提示。卸载或清除数据后需重新加入。"
            show("invitation", "测试设备码", message, "复制", {
                app.getSystemService(ClipboardManager::class.java)
                    .setPrimaryClip(ClipData.newPlainText("穿行横断测试设备码", code))
                if (Build.VERSION.SDK_INT < 33) {
                    Toast.makeText(app, "已复制设备码", Toast.LENGTH_SHORT).show()
                }
            }, "返回", {
                dismiss()
                showAbout()
            }, "停用此码", {
                show("forget", "停用测试设备码？", "此设备将只接收正式版。重新加入测试需要新的设备码。",
                    "停用", {
                        stopTask()
                        runCatching { journal.forgetInvitation() }
                            .onSuccess {
                                status = "已停用测试设备码。"
                                installedLabel = version.versionName.orEmpty()
                                dismiss()
                                showAbout()
                            }.onFailure { failure(it, true) }
                    }, "取消", { invitation() })
            })
        } catch (error: Exception) {
            failure(error, true)
        }
    }

    private fun check(interactive: Boolean, fresh: Boolean = false, restart: Boolean = false) {
        if (!foreground || task != null) return
        val running = probe
        if (interactive) progress("检查更新", "正在核对更新清单…")
        if (running != null) {
            if (interactive) {
                manual = true
                running.compare()
            }
            return
        }
        manual = interactive
        val round = try {
            UpdateCheck(UpdateConfig.INDEX_URL, UpdateConfig.MIRROR_URL, UpdateConfig.PUBLIC_KEY,
                app.packageName, policy, journal.history("stable"), journal.history("rc"),
                journal.device, interactive || journal.compareDue())
        } catch (error: Exception) {
            failure(error, interactive)
            return
        }
        probe = round
        if (panel == "about") dialog?.setMessage(aboutText())
        thread(name = "update-check", isDaemon = true) {
            val result = runCatching { round.run() }
            ui.post {
                if (!foreground || probe !== round) return@post
                probe = null
                try {
                    val checked = result.getOrThrow()
                    journal.remember(checked)
                    // A manual request can arrive after the silent round returned on its worker.
                    if (manual && !checked.compared) check(true, fresh, restart)
                    else handle(checked, fresh, restart)
                } catch (error: Exception) {
                    failure(error, manual)
                }
            }
        }
    }

    private fun handle(result: UpdateResult, fresh: Boolean, restart: Boolean) {
        result.error?.let { throw it }
        val release = result.choice.target
        val pending = journal.stage.isNotEmpty()
        if (pending && release != null && journal.approved(release)) {
            val verify = journal.stage != DOWNLOAD
            journal.save(release, if (verify) VERIFY else DOWNLOAD)
            prepare(release, result.downloads, verify, fresh, restart)
            return
        }
        if (pending) journal.save()
        val stable = result.choice.stable.release
        val test = result.choice.rc.release
        installedLabel = if (stable != null && test != null && test.version == version.longVersionCode &&
            test.name == version.versionName && stable.version < test.version && journal.device in test.allowlist)
            label(test) else version.versionName.orEmpty()
        val incomplete = journal.device.isNotEmpty() && result.invitationUnknown
        val note = when {
            incomplete -> "未能核对测试资格，请稍后重试。"
            !manual -> ""
            result.stableCount == 1 -> "仅从一个更新源核实了正式版。"
            result.rcCount == 1 -> "仅从一个更新源核实了测试资格。"
            else -> ""
        }
        val keep = release?.let(journal::apk)
        worker.execute { journal.discardExcept(keep) }
        status = when {
            release != null -> "可更新至 " + label(release) + "。"
            pending -> "上次选择的更新已不可用，已停止安装。"
            else -> when (result.choice.stable.status) {
                UpdateStatus.BLOCKED, UpdateStatus.STALE -> throw UpdateProblem(INVALID_FEED)
                UpdateStatus.UNAVAILABLE -> throw UpdateProblem("暂时无法获取正式版信息。")
                UpdateStatus.INCOMPATIBLE -> "新版需要更高的 Android 版本。"
                UpdateStatus.WITHDRAWN -> "本次更新已撤回。"
                else -> if (incomplete) "暂无可用的正式版更新。" else "暂无可用更新。"
            }
        } + if (note.isEmpty()) "" else "\n" + note
        when {
            release != null && panel !in setOf("invitation", "forget") &&
                (manual || journal.canRemind(release)) -> {
                journal.save(release, reminded = true)
                offer(release, if (manual) note else "")
            }
            manual && incomplete -> show("result", "检查更新", status, "重试", { check(true) }, "关闭")
            manual -> show("result", "检查更新", status)
            panel == "about" -> dialog?.setMessage(aboutText())
        }
    }

    private fun stopTask() {
        probe?.cancel()
        probe = null
        task?.cancel()
        task = null
    }

    private fun label(release: UpdateRelease) = release.name +
        (if (release.channel == "rc") " RC" + release.rcNumber else "")

    private fun offer(release: UpdateRelease, scope: String) {
        val title = if (release.channel == "rc") "发现 RC 候选版" else "发现新版本"
        val note = if (canInstall()) "" else "\n\n下载后，请在系统设置中允许安装应用，再返回图集。"
        val details = listOf(release.notes, scope).filter { it.isNotBlank() }.joinToString("\n\n")
        show("offer", title, label(release) + "  ·  " + size(release.size) + "\n\n" + details + note,
            "立即更新", { approve(release) }, "稍后")
    }

    private fun approve(release: UpdateRelease, restart: Boolean = false) {
        try {
            // The invitation or the package may have changed while this dialog was open.
            journal.save(release, DOWNLOAD)
            check(true, fresh = !restart, restart = restart)
        } catch (error: Exception) {
            failure(error, true)
        }
    }

    private fun size(bytes: Long) = String.format(Locale.ROOT, "%.1f MiB", bytes / 1048576.0)
    private fun canInstall() = runCatching { app.packageManager.canRequestPackageInstalls() }.getOrDefault(false)

    private fun prepare(
        release: UpdateRelease, origins: List<UpdateOrigin>, verify: Boolean, fresh: Boolean, restart: Boolean
    ) {
        release.revalidate()
        if (verify) progress("安装更新", "正在核对安装包…")
        else progress("下载更新", "准备下载 " + size(release.size) + "…")
        val work = UpdateTransfer()
        task = work
        worker.execute {
            val staged = UpdateInstall(app)
            val result = runCatching {
                val apk = journal.apk(release)
                work.ensureActive()
                if (verify) {
                    work.verify(release, apk)
                } else {
                    journal.discardExcept(apk)
                    if (fresh) UpdateTransfer.discardState(apk, release)
                    work.downloadMirrored(origins, release, apk, restart) { done ->
                        ui.post {
                            if (task === work) dialog?.setMessage(
                                if (done == release.size) "正在核对安装包…"
                                else (100 * done / release.size).toString() + "%  ·  " + size(done) + " / " + size(release.size))
                        }
                    }
                }
                work.ensureActive()
                try {
                    app.checkPackage(apk, release)
                } catch (error: UpdateProblem) {
                    apk.delete()
                    throw error
                }
                work.ensureActive()
                val allowed = canInstall()
                if (verify && allowed) staged.prepare(apk, work)
                allowed
            }
            ui.post {
                if (!foreground || task !== work) {
                    staged.abandon()
                    return@post
                }
                task = null
                try {
                    val allowed = result.getOrThrow()
                    release.revalidate()
                    dismiss()
                    when {
                        verify && allowed && canInstall() -> {
                            journal.save(release, INSTALL)
                            savePlace()
                            install = staged
                            staged.launch(activity)
                        }
                        verify -> {
                            staged.abandon()
                            denied()
                        }
                        !allowed -> {
                            journal.save(release, SETTINGS)
                            savePlace()
                            activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.fromParts("package", app.packageName, null)))
                        }
                        else -> {
                            // Always re-fetch signed state before handing control to the installer.
                            journal.save(release, VERIFY)
                            check(true)
                        }
                    }
                } catch (_: UpdateRestartRequired) {
                    staged.abandon()
                    runCatching { journal.save() }.onSuccess {
                        show("restart", "需要重新下载", "无法继续上次的下载。重新下载将使用 " + size(release.size) + " 流量。",
                            "重新下载", { approve(release, restart = true) }, "取消")
                    }.onFailure { failure(it, true) }
                } catch (error: Exception) {
                    staged.abandon()
                    install = null
                    val problem = when {
                        result.isFailure || error is UpdateProblem -> error
                        journal.stage == SETTINGS -> UpdateProblem("无法打开安装来源设置。请在系统设置中允许安装后重试。")
                        else -> UpdateProblem(INSTALL_ERROR)
                    }
                    failure(problem, true)
                }
            }
        }
    }

    internal fun sessionResult(id: Int, statusCode: Int, confirmation: Intent?): Boolean {
        if (!foreground || install?.sessionId != id) return false
        when (statusCode) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                try {
                    savePlace()
                    activity.startActivity(requireNotNull(confirmation))
                } catch (_: Exception) {
                    install?.abandon()
                    failure(UpdateProblem(INSTALL_ERROR), true)
                }
            }
            PackageInstaller.STATUS_SUCCESS -> Unit // Only the version installed on next launch is authoritative.
            PackageInstaller.STATUS_FAILURE_ABORTED -> {
                runCatching { journal.save() }
                status = "已取消安装。"
            }
            PackageInstaller.STATUS_FAILURE_STORAGE -> failure(UpdateProblem(NO_ROOM), true)
            else -> failure(UpdateProblem("系统未能完成安装。请稍后重试。"), true)
        }
        return true
    }

    private fun denied() {
        journal.save()
        status = "未获安装许可。"
        show("result", "未安装更新", "系统未允许安装。需要更新时，可从「关于穿行横断」重试。", cancel = "继续读图")
    }

    private fun failure(error: Throwable, interactive: Boolean) {
        val downloading = journal.stage == DOWNLOAD
        if (interactive && journal.stage.isNotEmpty()) runCatching { journal.save() }
        status = when (error) {
            is UpdateProblem -> error.reason
            is SocketTimeoutException -> if (downloading) "下载超时。请检查网络后重试。" else CHECK_TIMEOUT
            is SSLException -> "无法安全连接更新源。请检查网络和系统日期。"
            is UnknownHostException, is ConnectException -> "连不上更新源。请检查网络后重试。"
            is IOException -> if (downloading) "下载中断。请检查网络和存储空间后重试。"
                else "无法获取更新清单。请检查网络后重试。"
            else -> "暂时无法检查更新。请稍后重试。"
        }
        if (interactive) show("result", "更新未完成", status, "重试", { check(true) }, "继续读图")
        else if (panel == "about") dialog?.setMessage(aboutText())
    }

    private fun progress(title: String, message: String) {
        show("progress", title, message, cancel = "取消", onCancel = {
            stopTask()
            if (journal.stage.isNotEmpty()) {
                // Keep the partial file and any outstanding requirement to confirm a full retry.
                runCatching { journal.save() }
            }
            status = "已取消。"
        })
    }

    private fun dismiss() {
        dialog?.dismiss()
        dialog = null
        panel = ""
    }

    private fun show(
        kind: String, title: String, message: String, ok: String? = null, confirm: () -> Unit = {},
        cancel: String = "关闭", onCancel: () -> Unit = {}, extra: String? = null, onExtra: () -> Unit = {}
    ) {
        if (!foreground || activity.isFinishing || activity.isDestroyed) return
        dismiss()
        val theme = if (dark()) AlertDialog.THEME_DEVICE_DEFAULT_DARK
            else AlertDialog.THEME_DEVICE_DEFAULT_LIGHT
        val builder = AlertDialog.Builder(activity, theme).setTitle(title).setMessage(message)
            .setNegativeButton(cancel) { _, _ -> onCancel() }
            .setOnCancelListener { onCancel() }
        if (ok != null) builder.setPositiveButton(ok) { _, _ -> confirm() }
        if (extra != null) builder.setNeutralButton(extra) { _, _ -> onExtra() }
        panel = kind
        dialog = builder.show().apply {
            setCanceledOnTouchOutside(kind != "progress")
            setOnDismissListener { if (dialog === this) { dialog = null; panel = "" } }
        }
    }
}
