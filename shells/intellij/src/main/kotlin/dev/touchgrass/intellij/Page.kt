// The page the browser shows: web/index.html as it is, with two lines added on its way out. One is
// a content security policy (the same one the VS Code webview gets), the other loads the bridge
// script that lets web/host.js talk to the IDE the way it talks to VS Code. Nothing in web/ is
// changed for this.

package dev.touchgrass.intellij

/** The only places the page may reach on the network: Open-Meteo, for live weather (web/sky.js). */
val WEATHER_HOSTS = listOf("https://api.open-meteo.com", "https://geocoding-api.open-meteo.com")

/** GeoJS, which "Find me" asks for the city the player's IP address suggests (web/sky.js). */
const val LOCATE_HOST = "https://get.geojs.io"

/**
 * What the page may load: its own files, and nothing else but the weather and "Find me" services.
 * There is no inline script. `wasm-unsafe-eval` is what lets the WebAssembly core be compiled.
 */
fun contentSecurityPolicy(): String = listOf(
  "default-src 'none'",
  "style-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self' ${WEATHER_HOSTS.joinToString(" ")} $LOCATE_HOST",
  "img-src 'self' data:",
).joinToString("; ")

/**
 * True if the browser may ask the network for this address. The policy above already says so to
 * the page; the request handler asks again here, so the rule does not rest on the page alone.
 */
fun mayReach(url: String): Boolean = (WEATHER_HOSTS + LOCATE_HOST).any { url == it || url.startsWith("$it/") }

private val HEAD = Regex("<head(\\s[^>]*)?>", RegexOption.IGNORE_CASE)
private val SCRIPT = Regex("<script[\\s>]", RegexOption.IGNORE_CASE)

/**
 * web/index.html made ready for the IDE: the policy goes first in the head, so it governs all that
 * follows, and the bridge goes before the first script, so `acquireVsCodeApi` is there when
 * web/host.js looks for it. Throws if the page is not laid out in a way that allows this, which a
 * test checks against the real file at build time.
 */
fun hostPage(index: String): String {
  val head = HEAD.findAll(index).singleOrNull() ?: error("web/index.html should have one <head>")
  val script = SCRIPT.find(index) ?: error("web/index.html should load a script")
  check(script.range.first > head.range.last) { "web/index.html should load its scripts after <head>" }
  check(!index.contains("Content-Security-Policy", ignoreCase = true)) {
    "web/index.html now has a content security policy of its own: shells/intellij/.../Page.kt must be made to agree with it"
  }
  val policy = """<meta http-equiv="Content-Security-Policy" content="${attr(contentSecurityPolicy())}" />"""
  val bridge = """<script src="$BRIDGE"></script>"""
  return buildString {
    append(index, 0, head.range.last + 1)
    append("\n    ").append(policy)
    append(index, head.range.last + 1, script.range.first)
    append(bridge).append("\n    ")
    append(index, script.range.first, index.length)
  }
}

/** Escapes text for use inside a double-quoted HTML attribute. */
private fun attr(text: String): String =
  text.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;").replace(">", "&gt;")

/**
 * The bridge script. web/host.js asks for `acquireVsCodeApi()` and uses three things from it:
 * `postMessage` (to the host), and `getState`/`setState` (the view the player last chose). Here
 * `postMessage` goes to the IDE through `send`, which is JavaScript that passes the variable `text`
 * to Kotlin (JBCefJSQuery writes it), and the view is kept in this origin's local storage.
 *
 * Messages the other way need no help: the IDE runs `window.postMessage(...)` in the page and
 * web/host.js already listens for that.
 */
fun bridgeScript(send: String): String = """
// Touch Grass: stands in for the VS Code API that web/host.js expects. Made by the IntelliJ plugin.
(function () {
  'use strict';
  var VIEW_KEY = 'touch-grass-intellij-view';
  var api = {
    postMessage: function (message) {
      var text = JSON.stringify(message);
      $send
    },
    getState: function () {
      try {
        var raw = localStorage.getItem(VIEW_KEY);
        return raw === null ? undefined : JSON.parse(raw);
      } catch (problem) {
        return undefined;
      }
    },
    setState: function (state) {
      try {
        localStorage.setItem(VIEW_KEY, JSON.stringify(state));
      } catch (problem) {
        // Storage can be blocked; the meadow still works, it just forgets the view.
      }
      return state;
    }
  };
  window.acquireVsCodeApi = function () {
    return api;
  };
})();
""".trimStart()
