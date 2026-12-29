@file:Suppress("DEPRECATION") // Keep the same PackageManager and Intent calls on Android 10–16.

package atlas.mobile

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.database.MatrixCursor
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import java.io.File
import java.io.FileNotFoundException
import java.lang.ref.WeakReference

private const val APK_TYPE = "application/vnd.android.package-archive"

internal fun Context.updateDirectory() = File(noBackupFilesDir, "updates").also { it.mkdirs() }

private fun packageUri(context: Context, name: String): Uri =
    Uri.Builder().scheme("content").authority(context.packageName + ".updates").appendPath(name).build()

/** Non-exported. The system's temporary grant to the explicit installer covers this one URI only. */
class UpdateProvider : ContentProvider() {
    override fun onCreate() = true

    private fun file(uri: Uri): File {
        val ctx = context ?: throw FileNotFoundException()
        val name = uri.lastPathSegment ?: throw FileNotFoundException()
        if (!name.matches(Regex("[a-f0-9]{64}\\.apk")) || uri != packageUri(ctx, name))
            throw FileNotFoundException()
        return File(ctx.updateDirectory(), name).also { if (!it.isFile) throw FileNotFoundException() }
    }

    override fun getType(uri: Uri) = APK_TYPE

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        if (mode != "r") throw FileNotFoundException()
        return ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.MODE_READ_ONLY)
    }

    override fun query(
        uri: Uri, projection: Array<out String>?, selection: String?,
        selectionArgs: Array<out String>?, sortOrder: String?
    ): MatrixCursor {
        val apk = file(uri)
        val columns = mapOf(OpenableColumns.DISPLAY_NAME to "atlas.apk", OpenableColumns.SIZE to apk.length())
        val names = projection?.filter { it in columns } ?: columns.keys
        return MatrixCursor(names.toTypedArray(), 1).apply { addRow(names.map { columns[it] }) }
    }

    override fun insert(uri: Uri, values: ContentValues?): Uri = throw UnsupportedOperationException()
    override fun delete(uri: Uri, selection: String?, args: Array<out String>?): Int = throw UnsupportedOperationException()
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?): Int =
        throw UnsupportedOperationException()
}

/** Only an explicit system-held PendingIntent may send a result. Never open a UI from the background. */
class UpdateReceiver : BroadcastReceiver() {
    companion object {
        internal var active = WeakReference<UpdateController>(null)
    }

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)
        if (id < 0 || intent.action != context.packageName + ".UPDATE." + id) return
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        val confirm = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
        if (active.get()?.sessionResult(id, status, confirm) != true &&
            status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            runCatching { context.packageManager.packageInstaller.abandonSession(id) }
        }
    }
}

internal fun Context.checkPackage(apk: File, release: UpdateRelease) {
    val flags = PackageManager.GET_SIGNING_CERTIFICATES
    val current = packageManager.getPackageInfo(packageName, flags)
    val next = packageManager.getPackageArchiveInfo(apk.path, flags) ?: throw UpdateProblem(BAD_APK)
    fun PackageInfo.certificates() = signingInfo?.apkContentsSigners?.toSet().orEmpty()
    if (next.packageName != packageName || next.longVersionCode != release.version ||
        next.versionName != release.name || next.applicationInfo?.minSdkVersion != release.minSdk ||
        next.longVersionCode <= current.longVersionCode || next.certificates().isEmpty() ||
        next.certificates() != current.certificates()) throw UpdateProblem(BAD_APK)
}

internal class UpdateInstall(private val context: Context) {
    private var view: Intent? = null
    private val installer = context.packageManager.packageInstaller
    var sessionId = -1
        private set

    fun prepare(apk: File, transfer: UpdateTransfer) {
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(packageUri(context, apk.name), APK_TYPE)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        val pm = context.packageManager
        val flags = PackageManager.MATCH_SYSTEM_ONLY or PackageManager.MATCH_DEFAULT_ONLY
        val handler = pm.queryIntentActivities(intent, flags).map { it.activityInfo }.firstOrNull {
            it.exported && pm.checkPermission(Manifest.permission.INSTALL_PACKAGES, it.packageName) ==
                PackageManager.PERMISSION_GRANTED
        }
        if (handler != null) {
            view = intent.setComponent(ComponentName(handler.packageName, handler.name))
            return
        }

        // Only fall back when there is no verified handler, never after a failed launch or refusal.
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(context.packageName)
            setSize(apk.length())
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
        }
        sessionId = installer.createSession(params)
        try {
            installer.openSession(sessionId).use { session ->
                session.openWrite("base.apk", 0, apk.length()).use { out ->
                    apk.inputStream().use { input ->
                        val buffer = ByteArray(128 * 1024)
                        while (true) {
                            transfer.ensureActive()
                            val n = input.read(buffer)
                            if (n == -1) break
                            out.write(buffer, 0, n)
                        }
                    }
                    session.fsync(out)
                }
            }
        } catch (error: Exception) {
            abandon()
            throw error
        }
    }

    fun launch(activity: Activity) {
        view?.let { activity.startActivity(it); return }
        val status = Intent(context, UpdateReceiver::class.java).setAction(context.packageName + ".UPDATE." + sessionId)
        val flags = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
        val reply = PendingIntent.getBroadcast(context, sessionId, status, flags)
        installer.openSession(sessionId).use { it.commit(reply.intentSender) }
    }

    fun abandon() {
        if (sessionId >= 0) runCatching { installer.abandonSession(sessionId) }
    }
}
