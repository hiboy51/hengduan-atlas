package atlas.mobile

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper

/** The foreground reader's preference is a request, never permission to play. */
internal class AtlasAudio(private val context: Context, private val notifyOutput: (Output) -> Unit) {
    enum class Output { INACTIVE, ALLOWED, SILENT, VOLUME, DND, CALL, MEDIA, WAITING, DENIED, UNKNOWN }

    private val audio = context.getSystemService(AudioManager::class.java)
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val ui = Handler(Looper.getMainLooper())
    private var wanted = false
    private var output = Output.INACTIVE
    private var denied = false
    private var request: AudioFocusRequest? = null
    private val check = Runnable { refresh() }
    private val ringer = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = refresh()
    }

    fun setActive(active: Boolean) {
        if (wanted == active) return
        wanted = active
        denied = false
        if (!active) {
            context.unregisterReceiver(ringer)
            release(Output.INACTIVE)
            return
        }
        val filter = IntentFilter(AudioManager.RINGER_MODE_CHANGED_ACTION)
        if (Build.VERSION.SDK_INT >= 33) {
            context.registerReceiver(ringer, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            context.registerReceiver(ringer, filter)
        }
        refresh()
    }

    private fun restriction(): Output? = try {
        val ring = audio.ringerMode
        val mode = audio.mode
        val filter = notifications.currentInterruptionFilter
        when {
            // Do Not Disturb can also expose SILENT as the public ringer
            // mode, even if the device's underlying ringer is normal.
            filter == NotificationManager.INTERRUPTION_FILTER_UNKNOWN -> Output.UNKNOWN
            filter != NotificationManager.INTERRUPTION_FILTER_ALL -> Output.DND
            // Vibrate applies to the ringer. A non-muted media stream remains usable.
            ring == AudioManager.RINGER_MODE_SILENT -> Output.SILENT
            ring != AudioManager.RINGER_MODE_NORMAL && ring != AudioManager.RINGER_MODE_VIBRATE -> Output.UNKNOWN
            mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL ||
                mode == AudioManager.MODE_IN_COMMUNICATION -> Output.CALL
            mode != AudioManager.MODE_NORMAL -> Output.WAITING
            audio.isStreamMute(AudioManager.STREAM_MUSIC) ||
                audio.getStreamVolume(AudioManager.STREAM_MUSIC) <= 0 -> Output.VOLUME
            // Once focus is ours, an active music stream can be our own.
            request == null && audio.isMusicActive -> Output.MEDIA
            else -> null
        }
    } catch (_: RuntimeException) {
        Output.UNKNOWN
    }

    private fun publish(next: Output) {
        if (output == next) return
        output = next
        notifyOutput(next)
    }

    private fun release(reason: Output) {
        ui.removeCallbacks(check)
        publish(reason)
        val old = request ?: return
        request = null
        audio.abandonAudioFocusRequest(old)
    }

    private fun refresh() {
        if (!wanted || denied) return
        val blocked = restriction()
        if (blocked != null) {
            release(blocked)
        } else if (request == null) {
            acquire()
        }
        // Android 10+ restricts DND broadcasts, and there is no public media
        // volume broadcast. Only check while the visible atlas wants sound.
        ui.removeCallbacks(check)
        if (!denied) ui.postDelayed(check, 750L)
    }

    // Unrelated page state changes must not fight a denial or permanent loss.
    private fun stopUntilReactivated() {
        denied = true
        release(Output.DENIED)
    }

    private fun acquire() {
        lateinit var next: AudioFocusRequest
        next = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
            .setWillPauseWhenDucked(true)
            .setAcceptsDelayedFocusGain(true)
            .setOnAudioFocusChangeListener({ state ->
                if (request === next && wanted) {
                    when (state) {
                        AudioManager.AUDIOFOCUS_GAIN -> if (restriction() == null) publish(Output.ALLOWED) else refresh()
                        AudioManager.AUDIOFOCUS_LOSS -> stopUntilReactivated()
                        else -> publish(Output.WAITING)
                    }
                }
            }, ui).build()
        request = next
        val result = try {
            audio.requestAudioFocus(next)
        } catch (_: RuntimeException) {
            AudioManager.AUDIOFOCUS_REQUEST_FAILED
        }
        when (result) {
            AudioManager.AUDIOFOCUS_REQUEST_GRANTED -> publish(Output.ALLOWED)
            AudioManager.AUDIOFOCUS_REQUEST_DELAYED -> publish(Output.WAITING)
            else -> stopUntilReactivated()
        }
    }
}
