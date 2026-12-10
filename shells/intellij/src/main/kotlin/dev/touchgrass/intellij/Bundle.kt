// Which files the embedded browser may load, and as what. The page needs a real web address: ES
// modules and streamed WebAssembly are refused from file:// and need the right content types. So the
// plugin answers for one made-up https host out of its own resources (see BundleRequestHandler.kt);
// nothing listens on the network and the name is never looked up.

package dev.touchgrass.intellij

/** The made-up origin the meadow is served from. */
const val ORIGIN = "https://touch-grass.local"

/** The page, as the browser is told to open it. */
const val PAGE_URL = "$ORIGIN/index.html"

/** The script that stands in for VS Code's API (see Page.kt). It is made by the plugin, not copied from web/. */
const val BRIDGE = "intellij-bridge.js"

/** Where the Gradle build puts the copy of web/ in the plugin's resources, and the list of what is in it. */
const val BUNDLE_RESOURCES = "/touchgrass/web/"
const val BUNDLE_LIST = "files.txt"

/** The files of the bundle. Only these names are ever served: there is no path to walk out of. */
class Bundle(names: Collection<String>) {
  private val names: Set<String> = names.toSet() + BRIDGE

  /** A file the browser may have, and the content type to send it with. */
  data class Entry(val name: String, val mime: String)

  /**
   * The bundle file an address asks for, or null if it is not one. The address must match a name
   * on the list exactly, so "..", encoded dots, other hosts and absolute paths all come to nothing.
   */
  fun resolve(url: String): Entry? {
    if (!url.startsWith("$ORIGIN/")) return null
    val path = url.substring(ORIGIN.length + 1).substringBefore('#').substringBefore('?')
    val name = path.ifEmpty { "index.html" }
    if (name !in names) return null
    return Entry(name, mime(name) ?: return null)
  }

  companion object {
    /** A bundle from the list the build writes: one file name to a line. */
    fun fromList(text: String): Bundle = Bundle(text.lines().map { it.trim() }.filter { it.isNotEmpty() })

    /** True for addresses on the bundle's own origin, whether or not a file is there. */
    fun isOurs(url: String): Boolean = url == ORIGIN || url.startsWith("$ORIGIN/")

    /**
     * The content type for a file name, or null for a kind of file the bundle does not have.
     * Modules are refused unless they are served as JavaScript, and WebAssembly is only compiled
     * while it downloads if it is served as application/wasm.
     */
    fun mime(name: String): String? = when (name.substringAfterLast('.', "")) {
      "html" -> "text/html"
      "js" -> "text/javascript"
      "css" -> "text/css"
      "wasm" -> "application/wasm"
      else -> null
    }
  }
}
