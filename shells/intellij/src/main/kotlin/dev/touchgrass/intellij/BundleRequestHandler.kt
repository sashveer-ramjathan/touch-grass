// Answers the embedded browser's requests. Addresses on the bundle's made-up origin are served out
// of the plugin's resources and never reach the network; the weather and "Find me" services go out
// as usual; everything else is refused. The browser is also kept on the meadow's page: a link that
// led elsewhere would open in the system browser, not in the tool window.

package dev.touchgrass.intellij

import com.intellij.ide.BrowserUtil
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.callback.CefCallback
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceHandlerAdapter
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.misc.IntRef
import org.cef.misc.StringRef
import org.cef.network.CefRequest
import org.cef.network.CefResponse

/**
 * `content` gives the bytes of a bundle file by name, or null if it cannot be had. It is called on
 * one of the browser's own threads.
 */
class BundleRequestHandler(private val bundle: Bundle, private val content: (String) -> ByteArray?) : CefRequestHandlerAdapter() {
  /** Returning true stops the browser from going to the address. */
  override fun onBeforeBrowse(browser: CefBrowser?, frame: CefFrame?, request: CefRequest?, userGesture: Boolean, isRedirect: Boolean): Boolean {
    val url = request?.url ?: return true
    if (Bundle.isOurs(url)) return false
    // The blank page a browser starts on, and the IDE's own "could not load" page, are not web addresses.
    if (!url.startsWith("http:", ignoreCase = true) && !url.startsWith("https:", ignoreCase = true)) return false
    if (userGesture) BrowserUtil.browse(url)
    return true
  }

  override fun getResourceRequestHandler(
    browser: CefBrowser?,
    frame: CefFrame?,
    request: CefRequest?,
    isNavigation: Boolean,
    isDownload: Boolean,
    requestInitiator: String?,
    disableDefaultHandling: BoolRef?,
  ): CefResourceRequestHandler? {
    val url = request?.url ?: return null
    if (Bundle.isOurs(url)) return ours
    if (url.startsWith("http:", ignoreCase = true) || url.startsWith("https:", ignoreCase = true)) return if (mayReach(url)) null else refused
    return null
  }

  private val ours = object : CefResourceRequestHandlerAdapter() {
    override fun getResourceHandler(browser: CefBrowser?, frame: CefFrame?, request: CefRequest?): CefResourceHandler {
      val entry = request?.url?.let(bundle::resolve)
      return BundleResourceHandler(entry?.mime, entry?.let { content(it.name) })
    }
  }

  private val refused = object : CefResourceRequestHandlerAdapter() {
    /** Returning true cancels the request. */
    override fun onBeforeResourceLoad(browser: CefBrowser?, frame: CefFrame?, request: CefRequest?): Boolean = true
  }
}

/** Sends one file's bytes, or "not found" when there are none. */
private class BundleResourceHandler(private val mime: String?, private val bytes: ByteArray?) : CefResourceHandlerAdapter() {
  private var sent = 0

  override fun processRequest(request: CefRequest?, callback: CefCallback?): Boolean {
    // The bytes are already in memory, so the answer is ready at once.
    callback?.Continue()
    return true
  }

  override fun getResponseHeaders(response: CefResponse?, responseLength: IntRef?, redirectUrl: StringRef?) {
    if (response == null) return
    if (bytes == null || mime == null) {
      response.status = 404
      response.statusText = "Not Found"
      response.mimeType = "text/plain"
      responseLength?.set(0)
      return
    }
    response.status = 200
    response.statusText = "OK"
    response.mimeType = mime
    // After the plugin is updated the same addresses hold new files: nothing may be kept from before.
    response.setHeaderByName("Cache-Control", "no-store", true)
    // A script or style sheet is only ever used as the kind of file it is served as.
    response.setHeaderByName("X-Content-Type-Options", "nosniff", true)
    responseLength?.set(bytes.size)
  }

  override fun readResponse(dataOut: ByteArray?, bytesToRead: Int, bytesRead: IntRef?, callback: CefCallback?): Boolean {
    val left = (bytes?.size ?: 0) - sent
    if (bytes == null || dataOut == null || left <= 0) {
      bytesRead?.set(0)
      return false
    }
    val count = minOf(left, bytesToRead, dataOut.size)
    System.arraycopy(bytes, sent, dataOut, 0, count)
    sent += count
    bytesRead?.set(count)
    return true
  }
}
