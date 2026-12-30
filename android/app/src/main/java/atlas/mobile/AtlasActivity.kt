package atlas.mobile

import android.annotation.SuppressLint
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.content.edit
import androidx.core.graphics.toColorInt
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import kotlin.math.roundToInt

class AtlasActivity : ComponentActivity() {
    private lateinit var frame: FrameLayout
    private lateinit var updates: UpdateController
    private val assetsLoader by lazy { AtlasAssets(applicationContext) }
    private val audio by lazy {
        AtlasAudio(this) { output ->
            send("audio", "muted" to (output != AtlasAudio.Output.ALLOWED), "reason" to output.name)
        }
    }
    private val preferences by lazy { getSharedPreferences("atlas-audio", MODE_PRIVATE) }
    private val ui = Handler(Looper.getMainLooper())
    private var page: WebView? = null
    private var port: JavaScriptReplyProxy? = null
    private var active = false
    private var darkAtlas = false
    private var immersive = false
    private var cutouts = emptyList<Rect>()
    private var wantsAudio = false
    private var rendered = false
    private var flat = false
    private var retries = 0
    private var sequence = 0L
    private val back = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            send("back", "id" to ++sequence)
        }
    }
    private val watchdog = Runnable { if (active && !rendered) recover() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.isNavigationBarContrastEnforced = false
        window.attributes = window.attributes.apply {
            layoutInDisplayCutoutMode = if (Build.VERSION.SDK_INT >= 30)
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            else WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        frame = FrameLayout(this)
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
            // In landscape temporary bars overlay the map. Only the keyboard
            // and a window caption can reduce its viewport. Keep the physical
            // camera rectangles for label placement, not as a strip of padding.
            val reserved = if (immersive) WindowInsetsCompat.Type.captionBar()
                else WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            val area = insets.getInsets(reserved or WindowInsetsCompat.Type.ime())
            view.setPadding(area.left, area.top, area.right, area.bottom)
            val holes = if (immersive) insets.displayCutout?.boundingRects.orEmpty() else emptyList()
            if (cutouts != holes) {
                cutouts = holes
                sendCutouts()
            }
            WindowInsetsCompat.CONSUMED
        }
        themeBars(resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES)
        onBackPressedDispatcher.addCallback(this, back)
        updates = UpdateController(this, { darkAtlas }) { send("save") }
        openAtlas(forceFlat = BuildConfig.DEBUG && intent.getBooleanExtra("flat", false))
    }

    private fun layoutWindow() {
        val config = resources.configuration
        val wide = page != null && !isInMultiWindowMode &&
            config.orientation == Configuration.ORIENTATION_LANDSCAPE &&
            config.screenWidthDp >= 480 && config.screenHeightDp <= 530
        if (!wide && !immersive) return
        immersive = wide
        val bars = WindowInsetsCompat.Type.systemBars()
        WindowCompat.getInsetsController(window, frame).apply {
            if (wide) {
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                hide(bars)
            } else {
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
                show(bars)
            }
        }
        ViewCompat.requestApplyInsets(frame)
    }

    private fun sendCutouts() {
        val bounds = JSONArray()
        for (rect in cutouts) {
            bounds.put(JSONArray().put(rect.left).put(rect.top).put(rect.right).put(rect.bottom))
        }
        send("viewport", "cutout" to bounds)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        layoutWindow()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && immersive) layoutWindow()
    }

    private fun themeBars(dark: Boolean) {
        darkAtlas = dark
        frame.setBackgroundColor((if (dark) "#142525" else "#F6F1E6").toColorInt())
        WindowCompat.getInsetsController(window, frame).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openAtlas(forceFlat: Boolean, fresh: Boolean = false) {
        closePage()
        frame.removeAllViews()
        flat = forceFlat
        try {
            WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
            val view = WebView(this)
            page = view
            layoutWindow()
            view.isSaveEnabled = false
            view.setBackgroundColor(getColor(R.color.paper))
            view.settings.apply {
                // Scale the atlas's rem text at the root. WebView textZoom
                // separately enlarges even the fixed labels that CSS bounds
                // to a phone toolbar, without expanding their touch targets.
                textZoom = 100
                defaultFontSize = (16f * resources.configuration.fontScale).roundToInt().coerceIn(1, 72)
                javaScriptEnabled = true
                // Playback still waits for foreground, sound policy and audio focus.
                mediaPlaybackRequiresUserGesture = false
                domStorageEnabled = true
                useWideViewPort = true
                allowFileAccess = false
                allowContentAccess = false
                blockNetworkLoads = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_NO_CACHE
                setGeolocationEnabled(false)
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
                safeBrowsingEnabled = false
            }
            view.setDownloadListener { _, _, _, _, _ -> }
            view.webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) = request.deny()
                override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                    if (BuildConfig.DEBUG) {
                        Log.d("AtlasWeb", "${message.messageLevel()} ${message.lineNumber()} ${message.message()}")
                    }
                    return true
                }
            }
            view.webViewClient = object : WebViewClient() {
                override fun onPageStarted(v: WebView, url: String, icon: Bitmap?) {
                    if (page !== v) return
                    // A local reload (for example, on a material expiry date) starts a new session.
                    disconnect()
                    watchStartup()
                }
                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest) = true
                override fun shouldInterceptRequest(v: WebView, request: WebResourceRequest): WebResourceResponse =
                    assetsLoader.read(request)
                override fun onReceivedError(v: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame) ui.post { if (v === page) showError() }
                }
                override fun onRenderProcessGone(v: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (v === page) recover()
                    return true
                }
            }
            if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                WebViewCompat.addWebMessageListener(view, "AtlasBridge", setOf(AtlasAssets.ORIGIN)) {
                    sender, message, origin, mainFrame, reply ->
                    if (sender === page && mainFrame && AtlasAssets.local(origin) &&
                        message.type == WebMessageCompat.TYPE_STRING) {
                        val data = message.data
                        if (data != null && data.length <= 1024) {
                            try {
                                receive(JSONObject(data), reply)
                            } catch (_: JSONException) {
                                // Ignore malformed messages, including those from an obsolete page.
                            }
                        }
                    }
                }
            } else {
                showError()
                return
            }
            frame.addView(view, MATCH_PARENT, MATCH_PARENT)
            val uri = AtlasAssets.HOME.toUri().buildUpon()
            // The WebView can lose its last localStorage write when killed
            // right after a tap. Pass the last explicit choice before the
            // page requests any audio focus, including on renderer recovery.
            preferences.getString("choice", null)?.let { uri.appendQueryParameter("sound", it) }
            if (flat) uri.appendQueryParameter("flat", "1")
            if (fresh) uri.appendQueryParameter("fresh", "1")
            view.loadUrl(uri.toString())
            watchStartup()
        } catch (error: RuntimeException) {
            if (BuildConfig.DEBUG) Log.e("Atlas", "WebView startup", error)
            showError()
        }
    }

    private fun send(type: String, vararg fields: Pair<String, Any?>) {
        val channel = port ?: return
        val message = JSONObject().put("v", 1).put("type", type)
        for ((key, value) in fields) message.put(key, value)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            channel.postMessage(message.toString())
        }
    }

    private fun receive(message: JSONObject, reply: JavaScriptReplyProxy) {
        if (message.optInt("v") != 1) return
        if (message.optString("type") == "loadFailed" && !rendered) {
            // A failed data or script load cannot be fixed by retrying in 2D.
            val old = page
            ui.post { if (page === old && old != null && !rendered) showError() }
            return
        }
        if (message.optString("type") == "ready") {
            port = reply
            send("capabilities", "about" to true)
            sendCutouts()
            send("visible", "value" to active)
            return
        }
        if (port !== reply) return
        when (message.optString("type")) {
            "soundChoice" -> {
                val music = message.opt("music") as? Boolean ?: return
                val cues = message.opt("cue") as? Boolean ?: return
                val volume = message.opt("volume") as? Int ?: return
                if (volume !in 0..100) return
                val choice = JSONObject().put("music", music).put("cue", cues).put("volume", volume)
                preferences.edit { putString("choice", choice.toString()) }
            }
            "state" -> {
                back.isEnabled = message.optBoolean("back")
                themeBars(message.optBoolean("dark"))
                wantsAudio = message.optBoolean("audio")
                audio.setActive(active && wantsAudio)
            }
            "rendered" -> {
                rendered = true
                ui.removeCallbacks(watchdog)
                reportFullyDrawn()
                if (BuildConfig.DEBUG) Log.i("Atlas", "Rendered " + message.optString("mode"))
            }
            "graphicsLost" -> {
                val old = page
                ui.post { if (page === old && old != null) recover(graphicsLost = true) }
            }
            "about" -> if (active) updates.showAbout()
        }
    }

    private fun watchStartup() {
        ui.removeCallbacks(watchdog)
        if (active && !rendered && page != null) ui.postDelayed(watchdog, 18_000L)
    }

    private fun recover(graphicsLost: Boolean = false) {
        if (flat || retries >= 2) {
            showError()
        } else {
            retries++
            openAtlas(graphicsLost || retries == 2 || !rendered)
        }
    }

    private fun disconnect() {
        ui.removeCallbacks(watchdog)
        back.isEnabled = false
        port = null
        wantsAudio = false
        rendered = false
        audio.setActive(false)
    }

    private fun closePage() {
        disconnect()
        val old = page ?: return
        page = null
        frame.removeView(old)
        old.destroy()
    }

    private fun showError() {
        closePage()
        layoutWindow()
        frame.removeAllViews()
        themeBars(resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES)
        val padding = (32 * resources.displayMetrics.density).toInt()
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(padding, padding, padding, padding)
        }
        panel.addView(TextView(this).apply {
            text = getString(R.string.cannot_start)
            textSize = 16f
            gravity = Gravity.CENTER
        })
        panel.addView(Button(this).apply {
            text = getString(R.string.retry)
            setOnClickListener { retries = 0; openAtlas(false) }
        })
        panel.addView(Button(this).apply {
            text = getString(R.string.start_flat)
            setOnClickListener { retries = 0; openAtlas(true, fresh = true) }
        })
        panel.addView(Button(this).apply {
            text = getString(R.string.check_version)
            setOnClickListener { updates.showAbout() }
        })
        frame.addView(android.widget.ScrollView(this).apply {
            isFillViewport = true
            addView(panel, MATCH_PARENT, android.view.ViewGroup.LayoutParams.WRAP_CONTENT)
        }, MATCH_PARENT, MATCH_PARENT)
    }

    override fun onStart() {
        super.onStart()
        updates.onForeground()
    }

    override fun onResume() {
        super.onResume()
        updates.onResume()
        active = true
        layoutWindow()
        page?.onResume()
        send("visible", "value" to true)
        audio.setActive(wantsAudio)
        watchStartup()
    }

    override fun onPause() {
        active = false
        ui.removeCallbacks(watchdog)
        send("visible", "value" to false)
        audio.setActive(false)
        page?.onPause()
        super.onPause()
    }

    override fun onStop() {
        updates.onBackground()
        super.onStop()
    }

    override fun onDestroy() {
        updates.onDestroy()
        closePage()
        super.onDestroy()
    }
}
