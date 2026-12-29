package atlas.mobile

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager

/** Request focus only while the reader has enabled sounds and the atlas is active. */
internal class AtlasAudio(context: Context, private val mute: (Boolean) -> Unit) {
    private val audio = context.getSystemService(AudioManager::class.java)
    private var wanted = false
    private var held = false
    private val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
        .setWillPauseWhenDucked(true)
        .setOnAudioFocusChangeListener { state ->
            if (wanted) {
                if (state == AudioManager.AUDIOFOCUS_LOSS) held = false
                mute(state != AudioManager.AUDIOFOCUS_GAIN)
            }
        }.build()

    fun setActive(active: Boolean) {
        if (wanted == active) return
        wanted = active
        if (active) {
            held = audio.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            mute(!held)
        } else {
            if (held) audio.abandonAudioFocusRequest(request)
            held = false
            mute(false)
        }
    }
}
