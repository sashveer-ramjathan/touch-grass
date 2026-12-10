// What the page and the IDE say to each other. The page's side is web/host.js, which was written
// for VS Code; the messages here are the ones shells/vscode/src/extension.ts exchanges with it.

package dev.touchgrass.intellij

/** The settings the meadow understands (web/host.js reads them). */
data class MeadowSettings(
  /** Frames a second to aim for; 0 means as fast as the display. */
  val frameRate: Int = 60,
  /** "auto", "gpu" or "software". */
  val renderer: String = "auto",
  /** A region's short name, or "" to reopen the last one. */
  val region: String = "",
  /** Show the renderer and frame-rate readout. */
  val showStats: Boolean = false,
  /** The city whose real weather "live" shows, or "". */
  val city: String = "",
) {
  /** The settings tidied the way the page expects them, whatever was typed into the settings page. */
  fun tidy(): MeadowSettings = copy(
    frameRate = frameRate.coerceIn(0, MAX_FRAME_RATE),
    renderer = if (renderer in RENDERERS) renderer else "auto",
    region = region.trim().lowercase(),
    city = city.trim(),
  )

  fun toMap(): Map<String, Any?> = tidy().run {
    mapOf("frameRate" to frameRate, "renderer" to renderer, "region" to region, "showStats" to showStats, "city" to city)
  }

  companion object {
    const val MAX_FRAME_RATE = 240
    val RENDERERS = listOf("auto", "gpu", "software")
  }
}

/** What a page can say to its host. */
sealed interface FromPage {
  /** The page has loaded and wants the saved progress and the settings. */
  data object Ready : FromPage

  /** Progress to keep, and the numbers for the status bar (null if they were not sensible). */
  data class Progress(val json: String, val summary: Summary?) : FromPage

  /** The meadow has drawn its first frame. */
  data class Started(val renderer: String, val blades: Double, val level: Double) : FromPage

  /** The meadow could not start. */
  data class Failed(val message: String) : FromPage

  /** A picture to save (the recap card), or null if what was sent is not a picture that may be saved. */
  data class Image(val picture: Picture?) : FromPage
}

/**
 * The longest thing a page sends is a picture, of at most MAX_IMAGE_BYTES and a third longer than
 * that as text. Anything longer than this is not a message from the meadow, and is not worth reading.
 */
private const val MAX_MESSAGE = 2 * MAX_IMAGE_BYTES

/** Reads what a page sent (JSON text). Null for anything the host has no use for. */
fun readMessage(text: String): FromPage? {
  if (text.length > MAX_MESSAGE) return null
  val message = try {
    Json.parse(text) as? Map<*, *> ?: return null
  } catch (_: NotJson) {
    return null
  }
  return when (message["type"]) {
    "ready" -> FromPage.Ready
    "progress" -> (message["json"] as? String)?.takeIf(::looksLikeProgress)?.let { FromPage.Progress(it, readSummary(message["summary"])) }
    "started" -> FromPage.Started(message["renderer"].toString(), number(message["blades"]), number(message["level"]))
    "failed" -> FromPage.Failed(message["message"].toString())
    "image" -> FromPage.Image(readPicture(message))
    else -> null
  }
}

private fun number(value: Any?): Double = value as? Double ?: Double.NaN

/** The answer to "ready": the saved progress, the settings, and when a Claude limit was reached (0: none). */
fun initMessage(progress: String, settings: MeadowSettings, limit: Long): String =
  Json.write(mapOf("type" to "init", "progress" to progress, "settings" to settings.toMap(), "limit" to limit))

/** The settings changed. */
fun settingsMessage(settings: MeadowSettings): String = Json.write(mapOf("type" to "settings", "settings" to settings.toMap()))

/**
 * Another host saved this progress: fold it in. With `reply`, the page saves straight afterwards,
 * because the host is waiting to write the result.
 */
fun mergeMessage(json: String, reply: Boolean = false): String =
  Json.write(if (reply) mapOf("type" to "merge", "json" to json, "reply" to true) else mapOf("type" to "merge", "json" to json))

/** A Claude limit was reached then (0: none is running). */
fun limitMessage(limit: Long): String = Json.write(mapOf("type" to "limit", "limit" to limit))

/**
 * JavaScript that hands a message from [Json.write] to the page, as VS Code's `webview.postMessage`
 * does. [Json.write] leaves nothing in the text that could end the script or a string in it. The
 * message is addressed to the bundle's own origin, so no other page could ever receive it.
 */
fun postMessageScript(message: String): String = "window.postMessage($message, ${Json.write(ORIGIN)});"
