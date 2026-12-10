// The page as the IDE serves it: web/index.html with a content security policy and the bridge
// script added. The policy is checked as shells/vscode/src/test/shell.test.ts checks VS Code's.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class PageTest {
  private val index = """
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Touch Grass</title>
        <link rel="stylesheet" href="style.css" />
      </head>
      <body>
        <div id="meadow"></div>
        <script type="module" src="main.js"></script>
      </body>
    </html>
  """.trimIndent()

  @Test
  fun `the page loads only from the plugin and allows WebAssembly`() {
    val policy = contentSecurityPolicy()
    assertTrue(policy.startsWith("default-src 'none';"), policy)
    assertTrue("script-src 'self' 'wasm-unsafe-eval'" in policy, policy)
    assertTrue("style-src 'self'" in policy, policy)
    assertTrue(Regex("connect-src 'self' https://api\\.open-meteo\\.com https://geocoding-api\\.open-meteo\\.com https://get\\.geojs\\.io(;|$)").containsMatchIn(policy), policy)
    assertFalse(Regex("'unsafe-inline'|'unsafe-eval'|\\*|http:").containsMatchIn(policy), policy)
    assertEquals(3, Regex("https:").findAll(policy).count())
  }

  @Test
  fun `only the weather and Find me services may be reached on the network`() {
    assertTrue(mayReach("https://api.open-meteo.com/v1/forecast?latitude=1"))
    assertTrue(mayReach("https://geocoding-api.open-meteo.com/v1/search?name=x"))
    assertTrue(mayReach("https://get.geojs.io/v1/ip/geo.json"))
    for (url in listOf("https://example.com/", "http://api.open-meteo.com/v1", "https://api.open-meteo.com.example.com/", "https://api.open-meteo.com@example.com/", "https://open-meteo.com/")) {
      assertFalse(mayReach(url), url)
    }
  }

  @Test
  fun `the policy comes before everything else in the head, and the bridge before the page's script`() {
    val page = hostPage(index)
    val policy = page.indexOf("""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; """)
    val bridge = page.indexOf("""<script src="$BRIDGE"></script>""")
    val main = page.indexOf("""<script type="module" src="main.js"></script>""")
    assertTrue(policy > page.indexOf("<head>"), page)
    assertTrue(policy < page.indexOf("<meta charset"), page)
    assertTrue(bridge in (policy + 1) until main, page)
    assertEquals(2, Regex("<script").findAll(page).count())
    // Nothing was taken away: without the two added lines it is the page it was.
    val added = Regex("\\s*<meta http-equiv=[^>]*>|<script src=\"$BRIDGE\"></script>\\s*")
    assertEquals(index, page.replace(added, ""))
  }

  @Test
  fun `the policy is written so that it cannot end its attribute`() {
    val content = Regex("""content="([^"]*)"""").find(hostPage(index))!!.groupValues[1]
    assertEquals(contentSecurityPolicy(), content)
  }

  @Test
  fun `a page laid out some other way is refused, not guessed at`() {
    assertThrows(IllegalStateException::class.java) { hostPage("<html><body><script src=\"main.js\"></script></body></html>") }
    assertThrows(IllegalStateException::class.java) { hostPage("<html><head></head><body></body></html>") }
    assertThrows(IllegalStateException::class.java) { hostPage("<html><script src=\"a.js\"></script><head></head></html>") }
    assertThrows(IllegalStateException::class.java) { hostPage(index.replace("<title>", "<meta http-equiv=\"content-security-policy\" content=\"x\" /><title>")) }
  }

  @Test
  fun `the real page can be made ready`() {
    val real = checkNotNull(javaClass.getResourceAsStream(BUNDLE_RESOURCES + "index.html")) { "the build did not copy index.html" }
      .use { it.readBytes().toString(Charsets.UTF_8) }
    val page = hostPage(real)
    val bridge = page.indexOf("""<script src="$BRIDGE"></script>""")
    assertTrue(page.indexOf("Content-Security-Policy") in 0 until bridge, page)
    assertTrue(bridge < page.indexOf("main.js"), page)
    assertTrue("<div id=\"meadow\"></div>" in page, page)
    // The policy allows no inline script, so the page must not have one.
    assertFalse(Regex("<script(?![^>]*\\ssrc=)[^>]*>").containsMatchIn(page), page)
    assertFalse(Regex("\\son[a-z]+\\s*=").containsMatchIn(page), page)
  }

  @Test
  fun `the bridge gives the page what it asks VS Code for`() {
    val script = bridgeScript("window.cefQuery_1({request: text});")
    assertTrue("window.acquireVsCodeApi = function ()" in script, script)
    for (name in listOf("postMessage: function (message)", "getState: function ()", "setState: function (state)")) {
      assertTrue(name in script, "$name is missing")
    }
    // What is sent is the message as JSON, in the variable the IDE's sending code reads.
    assertTrue(Regex("var text = JSON\\.stringify\\(message\\);\\s*window\\.cefQuery_1\\(\\{request: text}\\);").containsMatchIn(script), script)
    assertTrue(script.all { it == '\n' || it in ' '..'~' }, "the bridge should be plain ASCII")
  }
}
