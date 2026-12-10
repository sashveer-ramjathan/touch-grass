// The host's side of the conversation, run against a real folder but no IDE: a meadow opens and is
// handed its progress, saves reach the file, and other meadows and other hosts are kept in step.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path

class MeadowsTest {
  /** A page that remembers what it was sent. */
  private class Heard : Page {
    val messages = ArrayList<Map<*, *>>()

    override fun post(message: String) {
      messages.add(Json.parse(message) as Map<*, *>)
    }

    /** What was sent since this was last asked. */
    fun take(): List<Map<*, *>> = messages.toList().also { messages.clear() }
  }

  private val warnings = ArrayList<String>()
  private val summaries = ArrayList<Summary>()
  private var settings = MeadowSettings()
  private var now = 1_800_000_000.0

  private fun host(file: Path?) = Meadows(file, { settings }, warnings::add, summaries::add, now = { now })

  private fun progress(json: String, level: Int = 1) =
    Json.write(mapOf("type" to "progress", "json" to json, "summary" to mapOf("level" to level, "streak" to 2, "brushed" to 30)))

  private val ready = """{"type":"ready"}"""
  private val defaults = mapOf("frameRate" to 60.0, "renderer" to "auto", "region" to "", "showStats" to false, "city" to "")

  @Test
  fun `a new meadow is handed the saved progress, the settings and the limit`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    saveState(file, """{"xp":5}""")
    Files.writeString(limitPath(file), "1799999000")
    settings = MeadowSettings(frameRate = 30, city = "Durban")
    val page = Heard()
    val host = host(file)
    host.opened(page)
    host.received(page, ready)
    assertEquals(
      listOf(mapOf("type" to "init", "progress" to """{"xp":5}""", "settings" to defaults + mapOf("frameRate" to 30.0, "city" to "Durban"), "limit" to 1799999000.0)),
      page.take(),
    )
    assertEquals(emptyList<String>(), warnings)
  }

  @Test
  fun `with no saved progress a meadow starts afresh, and says nothing of it`(@TempDir dir: Path) {
    val page = Heard()
    val host = host(dir.resolve("state.json"))
    host.received(page, ready)
    assertEquals(listOf(mapOf("type" to "init", "progress" to "", "settings" to defaults, "limit" to 0.0)), page.take())
    assertEquals(emptyList<String>(), warnings)
  }

  @Test
  fun `progress is written to the file, and the status bar is told`(@TempDir dir: Path) {
    val file = dir.resolve("touch-grass").resolve("state.json")
    val page = Heard()
    val host = host(file)
    host.opened(page)
    host.received(page, ready)
    page.take()
    host.received(page, progress("""{"xp":6}""", level = 3))
    assertEquals("""{"xp":6}""", Files.readString(file))
    assertEquals(listOf(Summary(3, 2, 30)), summaries)
    assertEquals(emptyList<Map<*, *>>(), page.take(), "the meadow that saved needs no answer")
    // The same again changes nothing on disk.
    val written = Files.getLastModifiedTime(file)
    host.received(page, progress("""{"xp":6}""", level = 3))
    assertEquals(written, Files.getLastModifiedTime(file))
  }

  @Test
  fun `the other open meadows are told what one of them saved`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    val (first, second) = Heard() to Heard()
    val host = host(file)
    for (page in listOf(first, second)) {
      host.opened(page)
      host.received(page, ready)
      page.take()
    }
    host.received(first, progress("""{"xp":7}"""))
    assertEquals(emptyList<Map<*, *>>(), first.take())
    assertEquals(listOf(mapOf("type" to "merge", "json" to """{"xp":7}""")), second.take())
    // A meadow that has closed is told nothing more.
    host.closed(second)
    host.received(first, progress("""{"xp":8}"""))
    assertEquals(emptyList<Map<*, *>>(), second.take())
  }

  @Test
  fun `what another host saved is folded in before it is overwritten`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    saveState(file, """{"xp":5}""")
    val page = Heard()
    val host = host(file)
    host.opened(page)
    host.received(page, ready)
    page.take()

    // The terminal app saves while the meadow is open.
    saveState(file, """{"xp":50}""")
    host.received(page, progress("""{"xp":6}"""))
    assertEquals("""{"xp":50}""", Files.readString(file), "the other host's progress must not be overwritten")
    assertEquals(listOf(mapOf("type" to "merge", "json" to """{"xp":50}""", "reply" to true)), page.take())

    // The meadow folds it in and sends the result straight back: that is written.
    host.received(page, progress("""{"xp":56}"""))
    assertEquals("""{"xp":56}""", Files.readString(file))
    assertEquals(emptyList<Map<*, *>>(), page.take())
  }

  @Test
  fun `the meadows are told when a Claude limit starts and when it is over`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    val (first, second) = Heard() to Heard()
    val host = host(file)
    for (page in listOf(first, second)) {
      host.opened(page)
      host.received(page, ready)
      page.take()
    }
    Files.writeString(limitPath(file), "1799999990\n")
    host.received(first, progress("""{"xp":1}"""))
    assertEquals(listOf(mapOf("type" to "limit", "limit" to 1799999990.0)), first.take())
    assertTrue(mapOf("type" to "limit", "limit" to 1799999990.0) in second.take())
    // Nothing new: nothing said.
    host.received(first, progress("""{"xp":2}"""))
    assertFalse(first.take().any { it["type"] == "limit" })
    // Five hours on, the note is stale.
    now += LIMIT_WINDOW_SECS
    host.received(first, progress("""{"xp":3}"""))
    assertEquals(listOf(mapOf("type" to "limit", "limit" to 0.0)), first.take())
  }

  @Test
  fun `a file that is not progress is moved aside and the player is told once`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    Files.writeString(file, "not json at all")
    val page = Heard()
    val host = host(file)
    host.received(page, ready)
    assertEquals("", page.take().single()["progress"])
    assertTrue(Files.exists(dir.resolve("state.json.unreadable")))
    assertTrue(warnings.single().contains("moved to"), warnings.toString())
    // One warning is enough: later trouble does not pile more on.
    host.received(page, """{"type":"failed","message":"no WebGL"}""")
    assertEquals(1, warnings.size)
  }

  @Test
  fun `a meadow that could not start is reported, at a sensible length`() {
    val host = host(null)
    host.received(Heard(), Json.write(mapOf("type" to "failed", "message" to "x".repeat(1000))))
    assertEquals("The meadow could not start: " + "x".repeat(300), warnings.single())
  }

  @Test
  fun `with nowhere to keep progress the meadow still opens, and the player is told`() {
    val page = Heard()
    val host = host(null)
    host.opened(page)
    host.received(page, ready)
    assertEquals("", page.take().single()["progress"])
    assertTrue(warnings.single().contains("will not be saved"), warnings.toString())
    host.received(page, progress("""{"xp":1}""", level = 2))
    assertEquals(listOf(Summary(2, 2, 30)), summaries)
    assertEquals(emptyList<Map<*, *>>(), page.take())
  }

  @Test
  fun `progress that cannot be written is reported, not thrown`(@TempDir dir: Path) {
    // A folder where the temporary file should go: nothing can be written there.
    val file = dir.resolve("state.json")
    Files.createDirectory(dir.resolve("state.json.tmp"))
    val page = Heard()
    val host = host(file)
    host.received(page, ready)
    assertEquals(emptyList<String>(), warnings)
    host.received(page, progress("""{"xp":1}"""))
    assertTrue(warnings.single().startsWith("Progress could not be saved"), warnings.toString())
    assertFalse(Files.exists(file))
  }

  @Test
  fun `changed settings reach every open meadow`() {
    val (first, second) = Heard() to Heard()
    val host = host(null)
    host.opened(first)
    host.opened(second)
    settings = MeadowSettings(renderer = "software", showStats = true)
    host.settingsChanged()
    val expected = listOf(mapOf("type" to "settings", "settings" to defaults + mapOf("renderer" to "software", "showStats" to true)))
    assertEquals(expected, first.take())
    assertEquals(expected, second.take())
  }

  @Test
  fun `what is not a message is ignored`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    val page = Heard()
    val host = host(file)
    for (text in listOf("", "{", "[]", """{"type":"progress","json":"[1]"}""", """{"type":"unknown"}""")) host.received(page, text)
    assertEquals(emptyList<Map<*, *>>(), page.take())
    assertFalse(Files.exists(file))
    assertEquals(emptyList<String>(), warnings)
  }
}
