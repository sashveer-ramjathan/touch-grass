// What the embedded browser may load: the bundle's own files with the right content types, and
// nothing else. The last tests read the real copy of web/ that the build puts in the resources.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class BundleTest {
  private val bundle = Bundle(listOf("index.html", "style.css", "main.js", "host.js", "pkg/grass_wasm.js", "pkg/grass_wasm_bg.wasm"))

  private fun resource(name: String): ByteArray? = javaClass.getResourceAsStream(BUNDLE_RESOURCES + name)?.use { it.readBytes() }

  @Test
  fun `each kind of file is served as what it is`() {
    assertEquals(Bundle.Entry("index.html", "text/html"), bundle.resolve("https://touch-grass.local/index.html"))
    assertEquals(Bundle.Entry("index.html", "text/html"), bundle.resolve("https://touch-grass.local/"))
    assertEquals(Bundle.Entry("style.css", "text/css"), bundle.resolve("https://touch-grass.local/style.css"))
    assertEquals(Bundle.Entry("main.js", "text/javascript"), bundle.resolve("https://touch-grass.local/main.js"))
    assertEquals(Bundle.Entry("pkg/grass_wasm.js", "text/javascript"), bundle.resolve("https://touch-grass.local/pkg/grass_wasm.js"))
    assertEquals(Bundle.Entry("pkg/grass_wasm_bg.wasm", "application/wasm"), bundle.resolve("https://touch-grass.local/pkg/grass_wasm_bg.wasm"))
    assertEquals(Bundle.Entry(BRIDGE, "text/javascript"), bundle.resolve("https://touch-grass.local/$BRIDGE"))
  }

  @Test
  fun `a query or a fragment does not change which file is meant`() {
    assertEquals("main.js", bundle.resolve("https://touch-grass.local/main.js?v=2")?.name)
    assertEquals("main.js", bundle.resolve("https://touch-grass.local/main.js#top")?.name)
    assertEquals("index.html", bundle.resolve("https://touch-grass.local/?renderer=software")?.name)
  }

  @Test
  fun `anything that is not a bundle file is refused`() {
    val refused = listOf(
      "https://touch-grass.local",
      "https://touch-grass.local/missing.js",
      "https://touch-grass.local/files.txt",
      "https://touch-grass.local/../main.js",
      "https://touch-grass.local/pkg/../main.js",
      "https://touch-grass.local/pkg/../../META-INF/plugin.xml",
      "https://touch-grass.local/..%2f..%2fMETA-INF/plugin.xml",
      "https://touch-grass.local/%2e%2e/main.js",
      "https://touch-grass.local/./main.js",
      "https://touch-grass.local//main.js",
      "https://touch-grass.local/pkg\\grass_wasm.js",
      "https://touch-grass.local//etc/passwd",
      "https://touch-grass.local/C:/Windows/win.ini",
      "https://touch-grass.local/file:///etc/passwd",
      "https://touch-grass.local/MAIN.JS",
      "https://touch-grass.local/main.js/",
      "https://touch-grass.local/pkg/",
      "https://touch-grass.local/pkg/grass_wasm.d.ts",
      "http://touch-grass.local/main.js",
      "https://touch-grass.local.example.com/main.js",
      "https://touch-grass.local@example.com/main.js",
      "https://example.com/https://touch-grass.local/main.js",
      "file:///main.js",
      "main.js",
      "",
    )
    for (url in refused) assertNull(bundle.resolve(url), url)
  }

  @Test
  fun `a file of a kind the bundle does not have gets no content type, and is not served`() {
    assertNull(Bundle.mime("notes.txt"))
    assertNull(Bundle.mime("grass_wasm.d.ts"))
    assertNull(Bundle.mime("noextension"))
    assertNull(Bundle(listOf("notes.txt")).resolve("https://touch-grass.local/notes.txt"))
  }

  @Test
  fun `only the bundle's own origin is ours`() {
    assertTrue(Bundle.isOurs("https://touch-grass.local"))
    assertTrue(Bundle.isOurs("https://touch-grass.local/anything"))
    assertFalse(Bundle.isOurs("https://touch-grass.local.example.com/"))
    assertFalse(Bundle.isOurs("http://touch-grass.local/"))
    assertFalse(Bundle.isOurs("about:blank"))
  }

  @Test
  fun `the build's list names every file of the page, and each is in the resources`() {
    val list = checkNotNull(resource(BUNDLE_LIST)) { "the build did not write $BUNDLE_LIST" }.toString(Charsets.UTF_8)
    val names = list.lines().filter { it.isNotEmpty() }
    for (wanted in listOf("index.html", "style.css", "main.js", "app.js", "host.js", "pkg/grass_wasm.js", "pkg/grass_wasm_bg.wasm")) {
      assertTrue(wanted in names, "$wanted is not in $names")
    }
    // The bridge is made by the plugin. A file of that name in web/ would be hidden by it.
    assertFalse(BRIDGE in names)
    assertFalse(BUNDLE_LIST in names)
    val real = Bundle.fromList(list)
    for (name in names) {
      assertNotNull(real.resolve("$ORIGIN/$name"), "$name is listed but would not be served")
      assertTrue(resource(name)!!.isNotEmpty(), "$name is listed but not in the resources")
    }
  }

  @Test
  fun `the WebAssembly core in the resources is WebAssembly`() {
    val core = resource("pkg/grass_wasm_bg.wasm")!!
    assertEquals(listOf<Byte>(0x00, 0x61, 0x73, 0x6d), core.take(4))
  }
}
