package atlas.mobile

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream

/** Give the atlas a stable origin for fetch and DOM storage, with no network fallback. */
internal class AtlasAssets(context: Context) {
    companion object {
        const val ORIGIN = "https://appassets.androidplatform.net"
        private const val ROOT = "/assets/atlas/"
        const val HOME = ORIGIN + ROOT + "index.html"
        private val tile = Regex("""/assets/atlas/tiles/[A-Za-z0-9_./+-]+""")
        fun local(uri: Uri): Boolean =
            uri.scheme == "https" && uri.encodedAuthority == WebViewAssetLoader.DEFAULT_DOMAIN
    }

    private val loader = WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context.applicationContext))
        .build()

    private fun reject(status: Int) = WebResourceResponse(
        "text/plain", "UTF-8", status, if (status == 404) "Not Found" else "Forbidden",
        mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(byteArrayOf())
    )

    fun read(request: WebResourceRequest): WebResourceResponse {
        val uri = request.url
        val path = uri.encodedPath.orEmpty()
        if (!local(uri) || request.method != "GET" || ".." in path ||
            (path != ROOT + "index.html" && (request.isForMainFrame || !tile.matches(path)))) {
            return reject(403)
        }
        val response = loader.shouldInterceptRequest(uri) ?: return reject(404)
        if (response.data == null) return reject(404)
        response.responseHeaders = mapOf(
            "Cache-Control" to "no-store",
            "X-Content-Type-Options" to "nosniff",
            "Referrer-Policy" to "no-referrer"
        )
        return response
    }
}
