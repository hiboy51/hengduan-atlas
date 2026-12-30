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
internal class AtlasAudio(private val context: Context, private val mute: (Boolean) -> Unit) {
    private val audio = context.getSystemService(AudioManager::class.java)
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val ui = Handler(Looper.getMainLooper())
    private var wanted = false
    private var playing = false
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
            release()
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

    private fun systemAllowsSound(): Boolean = try {
        audio.ringerMode == AudioManager.RINGER_MODE_NORMAL &&
            audio.mode == AudioManager.MODE_NORMAL &&
            !audio.isStreamMute(AudioManager.STREAM_MUSIC) &&
            audio.getStreamVolume(AudioManager.STREAM_MUSIC) > 0 &&
            notifications.currentInterruptionFilter == NotificationManager.INTERRUPTION_FILTER_ALL &&
            // Once focus is ours, an active music stream can be our own.
            (request != null || !audio.isMusicActive)
    } catch (_: RuntimeException) {
        false
    }

    private fun output(enabled: Boolean) {
        if (playing == enabled) return
        playing = enabled
        mute(!enabled)
    }

    private fun release() {
        ui.removeCallbacks(check)
        output(false)
        val old = request ?: return
        request = null
        audio.abandonAudioFocusRequest(old)
    }

    private fun refresh() {
        if (!wanted || denied) return
        if (!systemAllowsSound()) {
            release()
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
        release()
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
                        AudioManager.AUDIOFOCUS_GAIN -> if (systemAllowsSound()) output(true) else refresh()
                        AudioManager.AUDIOFOCUS_LOSS -> stopUntilReactivated()
                        else -> output(false)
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
            AudioManager.AUDIOFOCUS_REQUEST_GRANTED -> output(true)
            AudioManager.AUDIOFOCUS_REQUEST_DELAYED -> output(false)
            else -> stopUntilReactivated()
        }
    }
}
