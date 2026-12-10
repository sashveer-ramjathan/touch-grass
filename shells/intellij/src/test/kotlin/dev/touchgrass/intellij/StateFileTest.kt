// The state file, tested the way shells/vscode/src/test/shell.test.ts tests state.ts: the two must
// behave alike, because they share the file.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.IOException
import java.nio.file.Files
import java.nio.file.Path

class StateFileTest {
  private fun env(vararg pairs: Pair<String, String>): (String) -> String? = mapOf(*pairs)::get

  private fun names(dir: Path): List<String> = Files.list(dir).use { all -> all.map { it.fileName.toString() }.sorted().toList() }

  @Test
  fun `the state file is where the terminal app keeps it`() {
    assertEquals(
      "C:\\Users\\me\\AppData\\Roaming\\touch-grass\\state.json",
      statePath(env("APPDATA" to "C:\\Users\\me\\AppData\\Roaming"), Os.WINDOWS),
    )
    assertEquals("/Users/me/Library/Application Support/touch-grass/state.json", statePath(env("HOME" to "/Users/me"), Os.MAC))
    assertEquals("/home/me/.local/state/touch-grass/state.json", statePath(env("HOME" to "/home/me"), Os.LINUX))
    assertEquals("/state/touch-grass/state.json", statePath(env("HOME" to "/home/me", "XDG_STATE_HOME" to "/state"), Os.LINUX))
  }

  @Test
  fun `a folder given with a separator at its end does not get a second one`() {
    assertEquals("C:\\Roaming\\touch-grass\\state.json", statePath(env("APPDATA" to "C:\\Roaming\\"), Os.WINDOWS))
    assertEquals("/home/me/.local/state/touch-grass/state.json", statePath(env("HOME" to "/home/me/"), Os.LINUX))
    assertEquals("/.local/state/touch-grass/state.json", statePath(env("HOME" to "/"), Os.LINUX))
  }

  @Test
  fun `TOUCHGRASS_STATE overrides the usual place, and an empty value does not`() {
    assertEquals("/tmp/x.json", statePath(env("TOUCHGRASS_STATE" to "/tmp/x.json", "HOME" to "/home/me"), Os.LINUX))
    assertEquals(
      "/home/me/.local/state/touch-grass/state.json",
      statePath(env("TOUCHGRASS_STATE" to "", "HOME" to "/home/me"), Os.LINUX),
    )
  }

  @Test
  fun `no known folder means no state file`() {
    assertNull(statePath(env(), Os.WINDOWS))
    assertNull(statePath(env(), Os.MAC))
    assertNull(statePath(env(), Os.LINUX))
  }

  @Test
  fun `the kind of machine is read from its name`() {
    assertEquals(Os.WINDOWS, Os.current("Windows 11"))
    assertEquals(Os.MAC, Os.current("Mac OS X"))
    assertEquals(Os.LINUX, Os.current("Linux"))
    assertEquals(Os.LINUX, Os.current("FreeBSD"))
  }

  @Test
  fun `progress survives a save and a load, and leaves no temporary file`(@TempDir dir: Path) {
    val file = dir.resolve("nested").resolve("state.json")
    val progress = """{"version":1,"xp":77,"city":"São Paulo"}"""
    saveState(file, progress)
    saveState(file, progress)
    assertEquals(Loaded(progress), loadState(file))
    assertEquals(listOf("state.json"), names(file.parent))
  }

  @Test
  fun `a missing file is a fresh start`(@TempDir dir: Path) {
    assertEquals(Loaded(""), loadState(dir.resolve("state.json")))
    assertEquals(Loaded(""), loadState(dir.resolve("no such folder").resolve("state.json")))
  }

  @Test
  fun `a file that is not progress is moved aside, not overwritten`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    Files.writeString(file, "not json at all")
    val loaded = loadState(file)
    assertEquals("", loaded.progress)
    assertTrue(loaded.problem.orEmpty().contains("moved to"), loaded.problem)
    assertEquals("not json at all", Files.readString(dir.resolve("state.json.unreadable")))
    assertEquals(listOf("state.json.unreadable"), names(dir))
  }

  @Test
  fun `a file that cannot be read is reported and left where it is`(@TempDir dir: Path) {
    // A folder where the file should be: reading it fails, but not because it is missing.
    val file = Files.createDirectory(dir.resolve("state.json"))
    val loaded = loadState(file)
    assertEquals("", loaded.progress)
    assertTrue(loaded.problem.orEmpty().startsWith("Could not read"), loaded.problem)
    assertEquals(listOf("state.json"), names(dir))
    assertEquals("", peekState(file))
  }

  @Test
  fun `a file far too large to be progress is moved aside without being taken for progress`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    Files.writeString(file, "{\"x\":\"${"y".repeat(5 * MAX_BYTES)}\"}")
    assertEquals("", peekState(file))
    assertTrue(loadState(file).problem.orEmpty().contains("moved to"))
    assertEquals(listOf("state.json.unreadable"), names(dir))
  }

  @Test
  fun `only a JSON object of a sensible size is saved`(@TempDir dir: Path) {
    assertTrue(looksLikeProgress("""{"xp":1}"""))
    assertTrue(looksLikeProgress(" {\"xp\":1}\n"))
    val bad = listOf("", "[]", "7", "null", "{", "{xp:1}", "{'xp':1}", """{"xp":1} x""", null, mapOf("xp" to 1), "{\"x\":\"${"y".repeat(2_000_000)}\"}")
    for (text in bad) assertFalse(looksLikeProgress(text), text.toString().take(40))
    assertThrows(IOException::class.java) { saveState(dir.resolve("state.json"), "[1,2]") }
    assertEquals(emptyList<String>(), names(dir))
  }

  @Test
  fun `progress another host saved is folded in before it is overwritten`(@TempDir dir: Path) {
    val mine = """{"xp":5}"""
    val theirs = """{"xp":9}"""
    // Nothing on disk yet, or only what this IDE last wrote: write.
    assertEquals(Step.WRITE, saveStep(mine, "", ""))
    assertEquals(Step.WRITE, saveStep(mine, """{"xp":4}""", """{"xp":4}"""))
    // Nothing new to write.
    assertEquals(Step.SKIP, saveStep(mine, mine, mine))
    // The file changed under this IDE: merge first, whatever is wanted.
    assertEquals(Step.MERGE, saveStep(mine, theirs, """{"xp":4}"""))
    assertEquals(Step.MERGE, saveStep(mine, theirs, ""))

    val file = dir.resolve("state.json")
    assertEquals("", peekState(file))
    saveState(file, theirs)
    assertEquals(theirs, peekState(file))
    Files.writeString(file, "not progress")
    assertEquals("", peekState(file))
  }

  @Test
  fun `a Claude limit counts only while its note is fresh`(@TempDir dir: Path) {
    val file = dir.resolve("state.json")
    val reached = 1_800_000_000L
    assertEquals(dir.resolve("claude-limit"), limitPath(file))
    assertEquals(0, readLimit(file, reached + 10.0), "no note")
    Files.writeString(limitPath(file), "$reached\n")
    assertEquals(reached, readLimit(file, reached + 10.0))
    assertEquals(reached, readLimit(file, reached + LIMIT_WINDOW_SECS - 1.0))
    assertEquals(0, readLimit(file, (reached + LIMIT_WINDOW_SECS).toDouble()), "stale")
    assertEquals(0, readLimit(file, reached - 3600.0), "from the future")
    assertEquals(reached, readLimit(file, reached - 30.0), "a clock a little behind")
    for (bad in listOf("", "soon", "-5", "1e9", "18000000001800000000", "١٨٠٠٠٠٠٠٠٠", "1800000000 1800000000", " ".repeat(2000))) {
      Files.writeString(limitPath(file), bad)
      assertEquals(0, readLimit(file, reached + 10.0), bad)
    }
  }
}
