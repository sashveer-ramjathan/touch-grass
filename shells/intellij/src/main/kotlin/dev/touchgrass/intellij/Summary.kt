// The few numbers the status bar shows. The meadow reports them each time it saves, so the level
// rules live in one place (the Rust core) and are not repeated here. Follows
// shells/vscode/src/summary.ts.

package dev.touchgrass.intellij

import java.util.Locale

data class Summary(val level: Long, val streak: Long, val brushed: Long) {
  /** As JSON, to remember it until the IDE is next started. [readSummary] reads it back. */
  fun toJson(): String = Json.write(mapOf("level" to level, "streak" to streak, "brushed" to brushed))
}

/**
 * Reads a summary sent by the meadow, or remembered from last time, once it has been through
 * [Json.parse]. Null if it is not one.
 */
fun readSummary(raw: Any?): Summary? {
  if (raw !is Map<*, *>) return null
  val whole = { value: Any? -> (value as? Double)?.takeIf { it.isFinite() && it >= 0 }?.let { Math.floor(it).toLong() } }
  return Summary(whole(raw["level"]) ?: return null, whole(raw["streak"]) ?: return null, whole(raw["brushed"]) ?: return null)
}

/** The summary remembered as text by [Summary.toJson], or null if the text is not one. */
fun readSummaryText(text: String?): Summary? {
  if (text.isNullOrEmpty()) return null
  return try {
    readSummary(Json.parse(text))
  } catch (_: NotJson) {
    null
  }
}

data class StatusText(val text: String, val tooltip: String)

/** The status bar text and its tooltip. */
fun statusText(summary: Summary?): StatusText {
  if (summary == null) return StatusText("Touch grass", "Open the meadow")
  val days = if (summary.streak == 1L) "1 day" else "${summary.streak} days"
  val brushed = String.format(Locale.US, "%,d", summary.brushed)
  return StatusText(
    "Lv ${summary.level} · $days",
    "Touch Grass: level ${summary.level}, $days in a row, $brushed blades brushed. Click to open the meadow.",
  )
}
