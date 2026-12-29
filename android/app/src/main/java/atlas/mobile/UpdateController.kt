@file:Suppress("DEPRECATION")

package atlas.mobile

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import java.io.IOException
import java.lang.ref.WeakReference
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.Locale
import java.util.concurrent.Executors
import javax.net.ssl.SSLException
import kotlin.concurrent.thread

private const val DOWNLOAD = "download"
private const val SETTINGS = "settings"
private const val INSTALL = "install"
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
    private val feed by lazy {
        UpdateFeed(UpdateOrigin(UpdateConfig.INDEX_URL), UpdateConfig.PUBLIC_KEY,
            app.packageName, version.longVersionCode, Build.VERSION.SDK_INT)
    }
    private val ui = Handler(Looper.getMainLooper())
    private var foreground = false
    private var destroyed = false
    private var task: UpdateTransfer? = null
    private var checking = false
    private var manual = false
    private var install: UpdateInstall? = null
    private var dialog: AlertDialog? = null
    private var panel = ""
    private var status = "还未检查更新。"
    private val timeout = Runnable {
        if (checking) {
            stopTask()
            failure(UpdateProblem(CHECK_TIMEOUT), manual)
        }
    }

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
                SETTINGS -> {
                    if (canInstall()) prepare(null) else denied()
                }
                INSTALL -> {
                    // The previous process only survives cancellation or an incomplete installation.
                    journal.save()
                    install = null
                    status = "仍在使用 " + version.versionName + "。"
                }
                DOWNLOAD -> check(true)
                else -> check(false)
            }
        } catch (error: Exception) {
            failure(error, journal.stage.isNotEmpty())
        }
    }

    fun onBackground() {
        if (!foreground) return
        foreground = false
        if (UpdateReceiver.active.get() === this) UpdateReceiver.active.clear()
        stopTask()
        if (panel == "progress" || panel == "offer") dismiss()
    }

    fun onDestroy() {
        onBackground()
        destroyed = true
        dismiss()
        ui.removeCallbacksAndMessages(null)
    }

    private fun aboutText(): String {
        val source = if (UpdateConfig.INDEX_URL.startsWith("https://localhost:")) "本机测试源" else " GitHub "
        return "当前版本 " + version.versionName + "（" + version.longVersionCode + "）\n\n" +
            "图集离线可用。每次进入时从" + source +
            "检查更新。\n\n" + (if (checking) "正在检查更新…" else status)
    }

    fun showAbout() {
        if (!foreground || dialog != null || (task != null && !checking)) return
        show("about", "关于穿行横断", aboutText(), "检查更新", { check(true) })
    }

    private fun check(interactive: Boolean) {
        if (!foreground || (task != null && !checking)) return
        manual = interactive || (checking && manual)
        if (manual) progress("检查更新", "正在获取更新清单…")
        if (checking) return
        checking = true
        if (panel == "about") dialog?.setMessage(aboutText())
        val work = UpdateTransfer()
        task = work
        val revision = journal.revision
        val fingerprint = journal.fingerprint
        val previous = if (journal.stage == DOWNLOAD) journal.pending else ""
        ui.postDelayed(timeout, 7600)
        thread(name = "update-check", isDaemon = true) {
            val result = runCatching {
                val release = feed.verify(work.check(feed.origin), revision, fingerprint)
                val resume = previous.isNotEmpty() &&
                    runCatching { feed.verify(previous, revision, fingerprint).sameFile(release) }.getOrDefault(false)
                release to resume
            }
            ui.post {
                if (!foreground || task !== work) return@post
                task = null
                checking = false
                ui.removeCallbacks(timeout)
                try {
                    val (release, resume) = result.getOrThrow()
                    val newer = release.version > version.longVersionCode
                    val prompt = newer && !resume && (manual || journal.canRemind(release))
                    journal.save(release, if (resume) DOWNLOAD else "", prompt)
                    if (!newer) worker.execute { journal.discardExcept() }
                    status = if (newer) "可更新至 " + release.name + "。" else "已是最新版本。"
                    when {
                        resume -> prepare(release)
                        prompt -> offer(release)
                        manual -> show("result", "检查更新", status)
                        panel == "about" -> dialog?.setMessage(aboutText())
                    }
                } catch (error: Exception) {
                    failure(error, manual)
                }
            }
        }
    }

    private fun stopTask() {
        ui.removeCallbacks(timeout)
        task?.cancel()
        task = null
        checking = false
    }

    private fun offer(release: UpdateRelease) {
        val note = if (canInstall()) "" else "\n\n下载后，请在系统设置中允许安装应用，再返回图集。"
        show("offer", "发现新版本", release.name + "  ·  " + size(release.size) + "\n\n" + release.notes + note,
            "立即更新", { prepare(release) }, "稍后")
    }

    private fun size(bytes: Long) = String.format(Locale.ROOT, "%.1f MiB", bytes / 1048576.0)
    private fun canInstall() = runCatching { app.packageManager.canRequestPackageInstalls() }.getOrDefault(false)

    /** A null release means we just returned from Settings. Use the approved signed feed and
     * re-check the installed app, file and permission locally, without another network request. */
    private fun prepare(download: UpdateRelease?) {
        if (!foreground || task != null) return
        try {
            if (download != null) {
                download.revalidate()
                journal.save(download, DOWNLOAD)
                progress("下载更新", "准备下载 " + size(download.size) + "…")
            } else {
                progress("安装更新", "正在核对安装包…")
            }
        } catch (error: Exception) {
            failure(error, true)
            return
        }
        val work = UpdateTransfer()
        task = work
        val revision = journal.revision
        val fingerprint = journal.fingerprint
        val envelope = journal.pending
        worker.execute {
            val staged = UpdateInstall(app)
            val result = runCatching {
                val release = download ?: feed.verify(envelope, revision, fingerprint)
                val apk = journal.apk(release)
                work.ensureActive()
                if (download != null) {
                    journal.discardExcept(apk)
                    work.download(feed.origin, release, apk) { done ->
                        ui.post {
                            if (task === work) dialog?.setMessage(
                                if (done == release.size) "正在核对安装包…"
                                else (100 * done / release.size).toString() + "%  ·  " + size(done) + " / " + size(release.size))
                        }
                    }
                } else {
                    work.verify(release, apk)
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
                if (allowed) staged.prepare(apk, work)
                release to allowed
            }
            ui.post {
                if (!foreground || task !== work) {
                    staged.abandon()
                    return@post
                }
                task = null
                try {
                    val (release, allowed) = result.getOrThrow()
                    release.revalidate()
                    dismiss()
                    if (allowed && canInstall()) {
                        journal.save(release, INSTALL)
                        savePlace()
                        install = staged
                        staged.launch(activity)
                    } else if (download != null && !allowed) {
                        journal.save(release, SETTINGS)
                        savePlace()
                        activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.fromParts("package", app.packageName, null)))
                    } else {
                        staged.abandon()
                        denied()
                    }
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
                runCatching { journal.save() }
                worker.execute { journal.discardExcept() }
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
        cancel: String = "关闭", onCancel: () -> Unit = {}
    ) {
        if (!foreground || activity.isFinishing || activity.isDestroyed) return
        dismiss()
        val theme = if (dark()) AlertDialog.THEME_DEVICE_DEFAULT_DARK
            else AlertDialog.THEME_DEVICE_DEFAULT_LIGHT
        val builder = AlertDialog.Builder(activity, theme).setTitle(title).setMessage(message)
            .setNegativeButton(cancel) { _, _ -> onCancel() }
            .setOnCancelListener { onCancel() }
        if (ok != null) builder.setPositiveButton(ok) { _, _ -> confirm() }
        panel = kind
        dialog = builder.show().apply {
            setCanceledOnTouchOutside(kind != "progress")
            setOnDismissListener { if (dialog === this) { dialog = null; panel = "" } }
        }
    }
}
