// One meadow: an embedded browser (JCEF) showing the shared page, and the two-way bridge between
// that page and MeadowService. The page is web/ as it is; see Page.kt for the two lines added to
// index.html and for the bridge script.

package dev.touchgrass.intellij

import com.intellij.openapi.Disposable
import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefClient
import com.intellij.ui.jcef.JBCefJSQuery
import java.nio.charset.StandardCharsets
import javax.swing.JComponent

/** Throws if the browser cannot be started; whatever was started by then is disposed of again. */
class MeadowPanel(val project: Project, parent: Disposable) : Disposable, Page {
  private val service = MeadowService.getInstance()
  private val client: JBCefClient = JBCefApp.getInstance().createClient()
  private val browser: JBCefBrowser
  private val toHost: JBCefJSQuery

  @Volatile
  private var disposed = false

  val component: JComponent get() = browser.component

  init {
    Disposer.register(parent, this)
    Disposer.register(this, client)
    try {
      // A query made after the browser has started needs a slot set aside beforehand. Whether it
      // has started by the time the query is made depends on how the IDE draws the browser, so one
      // is set aside either way.
      client.setProperty(JBCefClient.Properties.JS_QUERY_POOL_SIZE, 1)
      // The browser makes itself the client's child, so disposing of this panel takes the query,
      // then the browser, then the client with it.
      browser = JBCefBrowser.createBuilder().setClient(client).build()

      toHost = JBCefJSQuery.create(browser as JBCefBrowserBase)
      Disposer.register(browser, toHost)
      toHost.addHandler { text ->
        service.received(this, text)
        null
      }

      val bundle = Bundle.fromList(resource(BUNDLE_LIST)?.toString(StandardCharsets.UTF_8).orEmpty())
      client.addRequestHandler(BundleRequestHandler(bundle, ::content), browser.cefBrowser)
    } catch (error: Exception) {
      Disposer.dispose(this)
      throw error
    }
    service.opened(this)
    browser.loadURL(PAGE_URL)
  }

  /** Hands a message to the page, where web/host.js is listening for it. */
  override fun post(message: String) {
    if (disposed) return
    browser.cefBrowser.executeJavaScript(postMessageScript(message), PAGE_URL, 0)
  }

  override fun dispose() {
    disposed = true
    service.closed(this)
  }

  /**
   * The bytes the browser gets for a bundle file, or null (which it is told as "not found"). Two of
   * the files are made here, not just read. This runs on one of the browser's threads, where an
   * exception would help nobody, so a failure is logged instead.
   */
  private fun content(name: String): ByteArray? = try {
    when (name) {
      BRIDGE -> bridgeScript(toHost.inject("text")).toByteArray(StandardCharsets.UTF_8)
      "index.html" -> resource(name)?.let { hostPage(it.toString(StandardCharsets.UTF_8)).toByteArray(StandardCharsets.UTF_8) }
      else -> resource(name)
    }
  } catch (error: Exception) {
    thisLogger().warn("Touch Grass could not serve $name to the meadow", error)
    null
  }

  private fun resource(name: String): ByteArray? =
    MeadowPanel::class.java.getResourceAsStream(BUNDLE_RESOURCES + name)?.use { it.readBytes() }
}
